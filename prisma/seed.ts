import "dotenv/config";
import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "../src/generated/prisma/client";

const connectionString = process.env.DATABASE_URL;

if (!connectionString) {
  throw new Error("DATABASE_URL est requis pour initialiser la boutique.");
}

const adapter = new PrismaPg({ connectionString });
const prisma = new PrismaClient({ adapter });

const initialCategories = [
  { name: "Boissons", slug: "boissons", sortOrder: 1 },
  { name: "Vins", slug: "vins", sortOrder: 2 },
  { name: "Cannettes", slug: "cannettes", sortOrder: 3 },
  { name: "Parfums", slug: "parfums", sortOrder: 4 },
  { name: "Pagnes", slug: "pagnes", sortOrder: 5 },
];

const initialExpenseCategories = [
  { name: "Transport", slug: "transport" },
  { name: "Électricité", slug: "electricite" },
  { name: "Loyer", slug: "loyer" },
  { name: "Salaires", slug: "salaires" },
  { name: "Réparations", slug: "reparations" },
  { name: "Divers", slug: "divers" },
];

async function seedInitialSettings(): Promise<void> {
  await prisma.shopSettings.upsert({
    where: { id: "singleton" },
    create: {
      id: "singleton",
      name: "LA GRÂCE SHOP",
      phone: "+228 90 62 37 19",
      currency: "XOF",
      timeZone: "Africa/Lome",
    },
    update: {},
  });

  for (const category of initialCategories) {
    await prisma.category.upsert({
      where: { slug: category.slug },
      create: category,
      update: {},
    });
  }

  for (const category of initialExpenseCategories) {
    await prisma.expenseCategory.upsert({
      where: { slug: category.slug },
      create: { ...category, isSystem: true },
      update: {},
    });
  }
}

seedInitialSettings()
  .catch((error: unknown) => {
    console.error("Échec du seed initial de la boutique :", error);
    process.exitCode = 1;
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
