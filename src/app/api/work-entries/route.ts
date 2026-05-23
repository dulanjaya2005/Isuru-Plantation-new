import { NextResponse } from "next/server";
import { prisma } from "../../../lib/db";
import { ensureSeeded } from "../../../lib/dbSeeder";

export async function GET() {
  try {
    await ensureSeeded();
    const entries = await prisma.workEntry.findMany({
      take: 100,
      orderBy: [
        { date: "desc" },
        { id: "desc" },
      ],
      include: {
        labour: true,
        job_code: true,
        kg_deductions: true,
      },
    });

    const mapped = entries.map((entry) => {
      const sumDeductions = entry.kg_deductions.reduce(
        (sum, d) => sum + Number(d.kg_amount),
        0
      );
      return {
        ...entry,
        kg_amount: Number(entry.kg_amount),
        field_weight: entry.field_weight ? Number(entry.field_weight) : null,
        labour_name: entry.labour?.full_name || "",
        labour_number: entry.labour?.labour_number || "",
        job_code: entry.job_code?.code || "",
        job_description: entry.job_code?.description || "",
        total_deductions: sumDeductions,
        deductions: entry.kg_deductions.map(d => ({
          ...d,
          kg_amount: Number(d.kg_amount),
        })),
      };
    });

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
      kg_amount,
      work_type,
      field_name,
      job_code_id,
      collection_time,
      field_weight,
      deductions,
    } = body;

    const parsedDate = date ? new Date(date) : new Date();

    const result = await prisma.$transaction(async (tx) => {
      const workEntry = await tx.workEntry.create({
        data: {
          labour_id: Number(labour_id),
          date: parsedDate,
          kg_amount: Number(kg_amount),
          work_type,
          field_name: field_name || null,
          job_code_id: Number(job_code_id),
          collection_time: collection_time || new Date().toLocaleTimeString(),
          field_weight: field_weight ? Number(field_weight) : null,
          created_at: new Date(),
        },
      });

      if (deductions && Array.isArray(deductions)) {
        for (const ded of deductions) {
          if (Number(ded.kg_amount) > 0) {
            await tx.kgDeduction.create({
              data: {
                work_entry_id: workEntry.id,
                deduction_type: ded.deduction_type,
                kg_amount: Number(ded.kg_amount),
                notes: ded.notes || "",
                created_at: new Date(),
              },
            });
          }
        }
      }

      return workEntry;
    });

    return NextResponse.json({ success: true, work_entry_id: result.id });
  } catch (err: any) {
    return NextResponse.json({ error: err.message }, { status: 500 });
  }
}
