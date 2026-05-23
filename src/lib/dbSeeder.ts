import { prisma } from "./db";

export async function ensureSeeded() {
  try {
    const laboursCount = await prisma.labour.count();
    if (laboursCount === 0) {
      console.log("Seeding sample estate labours...");
      const sampleLabours = [
        { labour_number: "LAB001", full_name: "M. Selvam", nic_number: "198425896325", status: "ACTIVE" },
        { labour_number: "LAB002", full_name: "R. Priyadharshini", nic_number: "199185296314", status: "ACTIVE" },
        { labour_number: "LAB003", full_name: "K. Ramanathan", nic_number: "197845612398", status: "ACTIVE" },
        { labour_number: "LAB004", full_name: "P. Jayasiri", nic_number: "198945612344", status: "ACTIVE" },
        { labour_number: "LAB005", full_name: "S. Yogarani", nic_number: "199378945612", status: "ACTIVE" }
      ];
      for (const lab of sampleLabours) {
        await prisma.labour.create({
          data: {
            labour_number: lab.labour_number,
            full_name: lab.full_name,
            nic_number: lab.nic_number,
            status: lab.status,
            updated_at: new Date()
          }
        });
      }
    }

    const jobCodesCount = await prisma.jobCode.count();
    if (jobCodesCount === 0) {
      console.log("Seeding standard estate job codes...");
      const sampleJobCodes = [
        { code: "PL001", description: "Tea Plucking - Normal", repeat_days: 1 },
        { code: "PL002", description: "Tea Plucking - Cash Work", repeat_days: 1 },
        { code: "SN001", description: "Weeding & Cleaning", repeat_days: 7 },
        { code: "SN002", description: "Fertilizer Application", repeat_days: 14 },
        { code: "SN003", description: "Estate Pruning", repeat_days: 30 },
        { code: "SN004", description: "Drainage & Soil Management", repeat_days: 30 }
      ];
      for (const jc of sampleJobCodes) {
        await prisma.jobCode.create({
          data: jc
        });
      }
    }
  } catch (err: any) {
    console.error("Failed database seeding:", err);
  }
}
