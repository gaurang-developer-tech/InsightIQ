const { PrismaClient } = require('@prisma/client');
const bcrypt = require('bcryptjs');
const { seedDatasetsForUser } = require('../src/utils/sampleDatasets');

const prisma = new PrismaClient();

async function main() {
  const usersToSeed = [
    {
      email: 'admin@insightiq.com',
      plainPassword: process.env.SEED_ADMIN_PASSWORD || 'Gau093670',
      fullName: 'System Admin',
      role: 'ADMIN',
      company: 'InsightIQ',
    },
    {
      email: 'demo@insightiq.ai',
      plainPassword: process.env.SEED_DEMO_PASSWORD || 'Demo@1234',
      fullName: 'Demo Analyst',
      role: 'USER',
      company: 'InsightIQ Demo',
    },
  ];

  let demoUser = null;

  for (const u of usersToSeed) {
    const hashedPassword = await bcrypt.hash(u.plainPassword, 10);
    const seeded = await prisma.user.upsert({
      where: { email: u.email },
      update: {
        password: hashedPassword,
        fullName: u.fullName,
        role: u.role,
        company: u.company,
        isActive: true,
      },
      create: {
        email: u.email,
        password: hashedPassword,
        fullName: u.fullName,
        role: u.role,
        company: u.company,
        isActive: true,
        apiCount: 0,
      },
    });
    if (seeded.email === 'demo@insightiq.ai') {
      demoUser = seeded;
    }
    console.log(`Seeded ${seeded.role} user: ${seeded.email}`);
  }

  if (demoUser) {
    const datasetResults = await seedDatasetsForUser(prisma, demoUser.id);
    for (const ds of datasetResults) {
      console.log(`Dataset [${ds.status}]: ${ds.name} (${ds.rows} rows, id=${ds.id})`);
    }
  }
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
