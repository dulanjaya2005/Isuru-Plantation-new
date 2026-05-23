import { NextResponse } from "next/server";
import { prisma } from "../../../lib/db";
import { ensureSeeded } from "../../../lib/dbSeeder";

export async function GET() {
  try {
    await ensureSeeded();
    const sundryWorks = await prisma.sundryWork.findMany({
      take: 100,
      orderBy: [
        { date: "desc" },
        { id: "desc" },
      ],
      include: {
        labour: true,
        job_code: true,
      },
    });

    const mapped = sundryWorks.map((sw) => ({
      ...sw,
      daily_wages: Number(sw.daily_wages),
      total_salary: Number(sw.total_salary),
      deduction: Number(sw.deduction),
      etf_amount: Number(sw.etf_amount),
      epf_amount: Number(sw.epf_amount),
      gratuity_amount: Number(sw.gratuity_amount),
      labour_name: sw.labour?.full_name || "",
      labour_number: sw.labour?.labour_number || "",
      job_code: sw.job_code?.code || "",
      job_description: sw.job_code?.description || "",
    }));

    return NextResponse.json(mapped);
  } catch (err: any) {
    return NextResponse.json({ error: err.message }, { status: 500 });
  }
}

export async function POST(req: Request) {
  try {
    await ensureSeeded();
    const body = await req.json();
    const {
      labour_id,
      date,
      daily_wages,
      deduction,
      deduct_reason,
      job_code_id,
      field_name,
      apply_etf_epf,
      etf_amount,
      epf_amount,
      gratuity_amount,
      day,
    } = body;

    const formattedDate = date ? new Date(date) : new Date();
    const total_salary = Number(daily_wages) - (Number(deduction) || 0);

    const newSundry = await prisma.sundryWork.create({
      data: {
        labour_id: Number(labour_id),
        date: formattedDate,
        daily_wages: Number(daily_wages),
        total_salary: Number(total_salary),
        deduction: deduction ? Number(deduction) : 0,
        deduct_reason: deduct_reason || null,
        job_code_id: Number(job_code_id),
        field_name: field_name || null,
        apply_etf_epf: apply_etf_epf ? 1 : 0,
        etf_amount: etf_amount ? Number(etf_amount) : 0,
        epf_amount: epf_amount ? Number(epf_amount) : 0,
        gratuity_amount: gratuity_amount ? Number(gratuity_amount) : 0,
        day: day ? Number(day) : new Date(formattedDate).getDate(),
        created_at: new Date(),
      },
    });

    return NextResponse.json({ success: true, id: newSundry.id });
  } catch (err: any) {
    return NextResponse.json({ error: err.message }, { status: 500 });
  }
}
