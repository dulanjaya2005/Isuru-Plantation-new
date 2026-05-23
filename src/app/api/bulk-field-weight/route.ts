import { NextResponse } from "next/server";
import { prisma } from "../../../lib/db";

export async function POST(req: Request) {
  try {
    const body = await req.json();
    const { date, field_name, field_weight } = body;
    const dateObj = date ? new Date(date) : new Date();
    // Normalize date to date-only component matching MySQL standard
    const startOfDate = new Date(dateObj.getFullYear(), dateObj.getMonth(), dateObj.getDate());

    const result = await prisma.workEntry.updateMany({
      where: {
        date: startOfDate,
        field_name: field_name,
      },
      data: {
        field_weight: Number(field_weight),
      },
    });

    return NextResponse.json({
      success: true,
      message: `Field weight of ${field_weight} kg saved for ${field_name} on ${dateObj.toISOString().split('T')[0]}.`,
      updatedCount: result.count,
    });
  } catch (err: any) {
    return NextResponse.json({ error: err.message }, { status: 500 });
  }
}
