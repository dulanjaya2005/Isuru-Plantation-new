import { NextResponse } from "next/server";
import { prisma } from "../../../lib/db";
import { ensureSeeded } from "../../../lib/dbSeeder";

export async function GET() {
  try {
    await ensureSeeded();

    // 1. Total labours status
    const activeCount = await prisma.labour.count({ where: { status: "ACTIVE" } });
    const inactiveCount = await prisma.labour.count({ where: { status: "INACTIVE" } });

    // 2. Today's total harvested leaf
    const startOfToday = new Date();
    startOfToday.setHours(0, 0, 0, 0);
    const endOfToday = new Date();
    endOfToday.setHours(23, 59, 59, 999);

    const todayEntries = await prisma.workEntry.findMany({
      where: {
        date: {
          gte: startOfToday,
          lte: endOfToday,
        },
      },
    });
    const todayTotalKg = todayEntries.reduce((sum, we) => sum + Number(we.kg_amount), 0);

    // 3. Total plucked leaf by work types
    const allWorkEntries = await prisma.workEntry.findMany();
    const typeMap: Record<string, number> = {};
    for (const we of allWorkEntries) {
      typeMap[we.work_type] = (typeMap[we.work_type] || 0) + Number(we.kg_amount);
    }
    const typeDistribution = Object.keys(typeMap).map((work_type) => ({
      work_type,
      total_kg: typeMap[work_type],
    }));

    // 4. Daily pluck rates trend (Grouped by date, order desc limit 12)
    const dailyMap: Record<string, number> = {};
    for (const we of allWorkEntries) {
      const dateStr = we.date.toISOString().split("T")[0];
      dailyMap[dateStr] = (dailyMap[dateStr] || 0) + Number(we.kg_amount);
    }
    const dailyTrend = Object.keys(dailyMap)
      .map((date) => ({
        date,
        total_kg: dailyMap[date],
      }))
      .sort((a, b) => a.date.localeCompare(b.date))
      .slice(-12);

    // 5. Sundry work allocations by job code
    const sundryWorks = await prisma.sundryWork.findMany({
      include: {
        job_code: true,
      },
    });
    const sundryMap: Record<number, { code: string; description: string; count: number; total_wages: number }> = {};
    for (const sw of sundryWorks) {
      const jcId = sw.job_code_id;
      if (!sundryMap[jcId]) {
        sundryMap[jcId] = {
          code: sw.job_code?.code || "UNKNOWN",
          description: sw.job_code?.description || "Sundry job",
          count: 0,
          total_wages: 0,
        };
      }
      sundryMap[jcId].count += 1;
      sundryMap[jcId].total_wages += Number(sw.total_salary);
    }
    const sundryJobs = Object.values(sundryMap);

    // 6. Weight variance list grouped by date & field (only matching CHECKROLL work)
    const checkrollFields = allWorkEntries.filter(
      (we) => we.work_type === "CHECKROLL" && we.field_name && we.field_name.trim() !== ""
    );

    const varianceMap: Record<string, { date: string; field_name: string; checkroll_weight: number; field_weight: number | null }> = {};
    for (const we of checkrollFields) {
      const fieldKey = `${we.date.toISOString().split("T")[0]}_${we.field_name}`;
      if (!varianceMap[fieldKey]) {
        varianceMap[fieldKey] = {
          date: we.date.toISOString().split("T")[0],
          field_name: we.field_name!,
          checkroll_weight: 0,
          field_weight: null,
        };
      }
      varianceMap[fieldKey].checkroll_weight += Number(we.kg_amount);
      if (we.field_weight !== null) {
        // Find maximum or first associated field weight
        const curWeight = Number(we.field_weight);
        if (varianceMap[fieldKey].field_weight === null || curWeight > varianceMap[fieldKey].field_weight!) {
          varianceMap[fieldKey].field_weight = curWeight;
        }
      }
    }

    const varianceReport = Object.values(varianceMap)
      .filter((v) => v.field_weight !== null && v.field_weight > 0)
      .map((v) => ({
        date: v.date,
        field_name: v.field_name,
        checkroll_weight: v.checkroll_weight,
        field_weight: v.field_weight!,
        variance: v.checkroll_weight - v.field_weight!,
      }))
      .sort((a, b) => b.date.localeCompare(a.date))
      .slice(0, 30);

    return NextResponse.json({
      labours: { active: activeCount, inactive: inactiveCount },
      todayTotalKg,
      typeDistribution,
      dailyTrend,
      sundryJobs,
      varianceReport,
    });
  } catch (err: any) {
    return NextResponse.json({ error: err.message }, { status: 500 });
  }
}
