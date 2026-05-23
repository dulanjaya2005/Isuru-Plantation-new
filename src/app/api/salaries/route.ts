import { NextResponse } from "next/server";
import { prisma } from "../../../lib/db";
import { ensureSeeded } from "../../../lib/dbSeeder";

export async function GET(req: Request) {
  try {
    await ensureSeeded();
    const { searchParams } = new URL(req.url);
    const month = searchParams.get("month");
    const year = searchParams.get("year");

    const where: any = {};
    if (month && year) {
      where.month = Number(month);
      where.year = Number(year);
    }

    const salaries = await prisma.salary.findMany({
      where,
      include: {
        labour: true,
      },
      orderBy: [
        { year: "desc" },
        { month: "desc" },
      ],
    });

    // Map relations & cast Decimal for frontend components
    const mapped = salaries.map((s) => ({
      ...s,
      checkroll_kg: Number(s.checkroll_kg),
      cash_work_kg: Number(s.cash_work_kg),
      other_amount: Number(s.other_amount),
      gross_salary: Number(s.gross_salary),
      etf_amount: Number(s.etf_amount),
      epf_amount: Number(s.epf_amount),
      net_salary: Number(s.net_salary),
      full_name: s.labour?.full_name || "",
      labour_number: s.labour?.labour_number || "",
    }));

    // If no client filter, sort by labour number manually to guarantee consistent hierarchy
    if (!month || !year) {
      mapped.sort((a, b) => a.labour_number.localeCompare(b.labour_number));
    } else {
      mapped.sort((a, b) => a.labour_number.localeCompare(b.labour_number));
    }

    return NextResponse.json(mapped);
  } catch (err: any) {
    return NextResponse.json({ error: err.message }, { status: 500 });
  }
}
