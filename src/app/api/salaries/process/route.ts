import { NextResponse } from "next/server";
import { prisma } from "../../../../lib/db";
import { ensureSeeded } from "../../../../lib/dbSeeder";

export async function POST(req: Request) {
  try {
    await ensureSeeded();
    const body = await req.json();
    const { month, year, cashWorkRate = 80, checkrollRate = 60 } = body;
    const mNum = Number(month);
    const yNum = Number(year);

    if (!mNum || !yNum) {
      return NextResponse.json({ error: "Month and Year are required." }, { status: 400 });
    }

    const rates = {
      cash: Number(cashWorkRate),
      checkroll: Number(checkrollRate),
    };

    // Formulate start/end bounds for range filters
    const startOfPeriod = new Date(yNum, mNum - 1, 1);
    const endOfPeriod = new Date(yNum, mNum, 0, 23, 59, 59, 999);

    const result = await prisma.$transaction(async (tx) => {
      // 1. Clear existing salaries for this period to allow re-processing
      await tx.salary.deleteMany({
        where: {
          month: mNum,
          year: yNum,
        },
      });

      // 2. Fetch all labours
      const labours = await tx.labour.findMany();
      const results: any[] = [];

      for (const lab of labours) {
        // 3. Aggregate work entries weights for this labour & period
        const workEntries = await tx.workEntry.findMany({
          where: {
            labour_id: lab.id,
            date: {
              gte: startOfPeriod,
              lte: endOfPeriod,
            },
          },
        });

        let cashKg = 0;
        let checkrollKg = 0;
        let unregisteredKg = 0;

        for (const entry of workEntries) {
          const kg = Number(entry.kg_amount);
          if (entry.work_type === "CASH_WORK") cashKg += kg;
          else if (entry.work_type === "CHECKROLL") checkrollKg += kg;
          else if (entry.work_type === "UNREGISTERED") unregisteredKg += kg;
        }

        // 4. Aggregate sundry works for this labour & period
        const sundryWorks = await tx.sundryWork.findMany({
          where: {
            labour_id: lab.id,
            date: {
              gte: startOfPeriod,
              lte: endOfPeriod,
            },
          },
        });

        let sundryPay = 0;
        let sundryEtf = 0;
        let sundryEpf = 0;

        for (const sw of sundryWorks) {
          sundryPay += Number(sw.total_salary);
          sundryEtf += Number(sw.etf_amount);
          sundryEpf += Number(sw.epf_amount);
        }

        // Only process salary if there are active work records for the labour in this period
        if (cashKg > 0 || checkrollKg > 0 || unregisteredKg > 0 || sundryPay > 0) {
          const cashEarnings = cashKg * rates.cash;
          const checkrollEarnings = checkrollKg * rates.checkroll;
          const unregisteredEarnings = unregisteredKg * rates.cash; // unregistered gets flat cash rates

          const pluckGross = cashEarnings + checkrollEarnings + unregisteredEarnings;
          const totalGross = pluckGross + sundryPay;

          // Apply EPF / ETF (Estate Standards: 8% EPF, 3% ETF)
          const epfRate = 0.08;
          const etfRate = 0.03;

          const epfAmount = (checkrollEarnings + sundryPay) * epfRate + sundryEpf;
          const etfAmount = (checkrollEarnings + sundryPay) * etfRate + sundryEtf;

          const netSalary = totalGross - epfAmount; // EPF is deducted, ETF is paid by employer

          const newSal = await tx.salary.create({
            data: {
              labour_id: lab.id,
              month: mNum,
              year: yNum,
              checkroll_kg: checkrollKg,
              cash_work_kg: cashKg + unregisteredKg,
              other_amount: sundryPay,
              gross_salary: totalGross,
              etf_amount: etfAmount,
              epf_amount: epfAmount,
              net_salary: netSalary,
              apply_etf_epf: 1,
              created_at: new Date(),
            },
          });

          results.push({
            labour_id: lab.id,
            gross: totalGross,
            net: netSalary,
          });
        }
      }

      return results;
    });

    return NextResponse.json({ success: true, count: result.length });
  } catch (err: any) {
    return NextResponse.json({ error: err.message }, { status: 500 });
  }
}
