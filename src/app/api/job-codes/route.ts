import { NextResponse } from "next/server";
import { prisma } from "../../../lib/db";
import { ensureSeeded } from "../../../lib/dbSeeder";

export async function GET() {
  try {
    await ensureSeeded();
    const jobCodes = await prisma.jobCode.findMany({
      orderBy: {
        code: "asc",
      },
    });
    return NextResponse.json(jobCodes);
  } catch (err: any) {
    return NextResponse.json({ error: err.message }, { status: 500 });
  }
}

export async function POST(req: Request) {
  try {
    await ensureSeeded();
    const body = await req.json();
    const { code, description, repeat_days } = body;

    const newJobCode = await prisma.jobCode.create({
      data: {
        code,
        description,
        repeat_days: repeat_days ? Number(repeat_days) : 1,
      },
    });

    return NextResponse.json({ success: true, job_code: newJobCode });
  } catch (err: any) {
    return NextResponse.json({ error: err.message }, { status: 500 });
  }
}
