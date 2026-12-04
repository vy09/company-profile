import "./load-env";
import { createMysqlAdapter } from "../src/mysql-adapter";
import { PrismaClient } from "../src/generated/prisma/client";
import { products, services } from "../../../src/app/data/data";

const connectionString = process.env.DATABASE_URL;
if (!connectionString) {
  throw new Error("DATABASE_URL is required to seed the database.");
}

const prisma = new PrismaClient({
  adapter: createMysqlAdapter(connectionString),
});

const slugify = (value: string) =>
  value
    .toLowerCase()
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");

try {
  for (const service of services) {
    await prisma.service.upsert({
      where: { slug: slugify(service.name) },
      create: {
        slug: slugify(service.name),
        ...service,
      },
      update: {
        description: service.description,
        price: service.price,
        priceLabel: service.priceLabel,
        note: service.note,
        tone: service.tone,
        checklist: service.checklist,
        parts: service.parts,
        isActive: true,
      },
    });
  }

  for (const product of products) {
    await prisma.product.upsert({
      where: { sku: product.model },
      create: {
        sku: product.model,
        brand: product.brand,
        name: product.name,
        model: product.model,
        description:
          product.description ??
          `${product.name}, ${product.capacity}. ${product.energy}. ${product.warranty}.`,
        condition: product.condition === "Baru" ? "NEW" : "SECOND",
        capacity: product.capacity,
        pk: product.pk,
        price: product.price,
        energy: product.energy,
        warranty: product.warranty,
        tone: product.tone,
      },
      update: {},
    });
  }
} finally {
  await prisma.$disconnect();
}
