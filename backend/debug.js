const { PrismaClient } = require('@prisma/client');
const prisma = new PrismaClient();

async function main() {
  const issues = await prisma.validationIssue.findMany({
    take: 10,
    orderBy: { createdAt: 'desc' }
  });
  console.log(issues);
  
  const datasets = await prisma.dataset.findMany({
    select: { id: true, name: true, status: true, deletedAt: true },
    orderBy: { uploadedAt: 'desc' },
    take: 10
  });
  console.log("Datasets:", datasets);
}

main().catch(console.error).finally(() => prisma.$disconnect());
