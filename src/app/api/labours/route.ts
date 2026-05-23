import { NextResponse } from "next/server";
import { prisma } from "../../../lib/db";
import { ensureSeeded } from "../../../lib/dbSeeder";

export async function GET() {
  try {
    await ensureSeeded();
    const labours = await prisma.labour.findMany({
      orderBy: {
        labour_number: "asc",
      },
    });
    return NextResponse.json(labours);
  } catch (err: any) {
    return NextResponse.json({ error: err.message }, { status: 500 });
  }
}

export async function POST(req: Request) {
  try {
    await ensureSeeded();
    const body = await req.json();
    const { labour_number, full_name, nic_number, status } = body;

    const newLabour = await prisma.labour.create({
      data: {
        labour_number,
        full_name,
        nic_number,
        status: status || "ACTIVE",
        updated_at: new Date(),
      },
    });

    return NextResponse.json({ success: true, labour: newLabour });
  } catch (err: any) {
    return NextResponse.json({ error: err.message }, { status: 500 });
  }
}
