const { PrismaClient } = require('@prisma/client');
const prisma = new PrismaClient();
const datasetService = require('./src/services/datasetService');

async function test() {
  const datasetId = 'cmrp34ebk00097fqwoehlkwq6'; // An earlier failed dataset
  const filePath = '../Global_Superstore(CSV).csv';
  const userId = 'cmrozoi1r0000w473v6984z17'; // I need to know the admin userId, but maybe I can just get it from the dataset

  const dataset = await prisma.dataset.findUnique({ where: { id: datasetId } });
  if (!dataset) return console.log("Dataset not found");
  
  await prisma.datasetVersion.deleteMany({ where: { datasetId } });
  
  try {
    await datasetService.processDataset(dataset.id, filePath, dataset.userId);
    console.log("Success");
  } catch (err) {
    console.error("FAILED processing:", err);
  }
}
test();
