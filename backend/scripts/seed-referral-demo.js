require("dotenv/config");

const prisma = require("../src/lib/prisma");

async function main() {
  if (
    process.env.NODE_ENV === "production" ||
    process.env.DEV_AUTH_ENABLED !== "true"
  ) {
    throw new Error("Run this only locally with DEV_AUTH_ENABLED=true.");
  }

  await prisma.$transaction(async (tx) => {
    const provider = await tx.user.findUniqueOrThrow({
      where: { email: "test.provider@patientpath.dev" },
    });

    const patientUser = await tx.user.findUniqueOrThrow({
      where: { email: "test.patient@patientpath.dev" },
    });

    const patient = await tx.patient.findUniqueOrThrow({
      where: { userId: patientUser.userId },
    });

    const providerRole = await tx.role.findUniqueOrThrow({
      where: { roleName: "PROVIDER" },
    });

    const specialist = await tx.user.upsert({
      where: { email: "test.specialist@patientpath.dev" },
      update: {},
      create: {
        email: "test.specialist@patientpath.dev",
        name: "Test Specialist",
        orgId: provider.orgId,
        roleId: providerRole.roleId,
      },
    });

    const referralId = "00000000-0000-4000-8000-000000000101";

    const existing = await tx.referral.findUnique({
      where: { referralId },
    });

    if (existing) {
      if (
        existing.patientId !== patient.patientId ||
        existing.refProviderId !== provider.userId ||
        existing.recProviderId !== specialist.userId
      ) {
        throw new Error("Demo referral ID is already used by another referral.");
      }

      console.log("Demo referral already exists; left unchanged.");
      return;
    }

    await tx.referral.create({
      data: {
        referralId,
        patientId: patient.patientId,
        refProviderId: provider.userId,
        recProviderId: specialist.userId,
        status: "PENDING",
        statusHistory: {
          create: {
            changedBy: provider.userId,
            newStatus: "PENDING",
          },
        },
      },
    });

    console.log("Created demo referral with Pending status history.");
  });
}

main()
  .catch((error) => {
    console.error(error);
    process.exitCode = 1;
  })
  .finally(() => prisma.$disconnect());