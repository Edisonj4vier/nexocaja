import { PrismaClient } from '@prisma/client';

const prisma = new PrismaClient();

async function main() {
  const clients = await prisma.client.findMany();
  for (const client of clients) {
    await prisma.client.update({
      where: { id: client.id },
      data: {
        firstName: client.firstName?.trim().toUpperCase(),
        lastName: client.lastName?.trim().toUpperCase(),
        address: client.address ? client.address.trim().toUpperCase() : client.address,
        addressReference: client.addressReference ? client.addressReference.trim().toUpperCase() : client.addressReference,
        occupation: client.occupation ? client.occupation.trim().toUpperCase() : client.occupation,
        profession: client.profession ? client.profession.trim().toUpperCase() : client.profession,
        employerCompany: client.employerCompany ? client.employerCompany.trim().toUpperCase() : client.employerCompany,
        economicActivity: client.economicActivity ? client.economicActivity.trim().toUpperCase() : client.economicActivity,
        workAddress: client.workAddress ? client.workAddress.trim().toUpperCase() : client.workAddress,
        emergencyContactName: client.emergencyContactName ? client.emergencyContactName.trim().toUpperCase() : client.emergencyContactName,
        emergencyContactRelationship: client.emergencyContactRelationship ? client.emergencyContactRelationship.trim().toUpperCase() : client.emergencyContactRelationship,
        email: client.email ? client.email.trim().toLowerCase() : client.email,
      },
    });
  }

  const users = await prisma.user.findMany();
  for (const user of users) {
    await prisma.user.update({
      where: { id: user.id },
      data: {
        firstName: user.firstName?.trim().toUpperCase(),
        lastName: user.lastName?.trim().toUpperCase(),
        email: user.email?.trim().toLowerCase(),
      },
    });
  }

  const beneficiaries = await prisma.beneficiary.findMany();
  for (const b of beneficiaries) {
    await prisma.beneficiary.update({
      where: { id: b.id },
      data: {
        fullName: b.fullName?.trim().toUpperCase(),
        relationship: b.relationship?.trim().toUpperCase(),
      },
    });
  }

  console.log(`Sanitized ${clients.length} clients, ${users.length} users, and ${beneficiaries.length} beneficiaries.`);
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });

