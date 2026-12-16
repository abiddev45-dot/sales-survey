import "dotenv/config";
import bcrypt from "bcryptjs";
import { PrismaMariaDb } from "@prisma/adapter-mariadb";
import { PrismaClient } from "../generated/prisma/client";

const adapter = new PrismaMariaDb(process.env.DATABASE_URL!);
const prisma = new PrismaClient({ adapter });

async function main() {
  await prisma.stockMovement.deleteMany();
  await prisma.surveyItem.deleteMany();
  await prisma.survey.deleteMany();
  await prisma.stock.deleteMany();
  await prisma.sku.deleteMany();
  await prisma.user.deleteMany({ where: { role: "FIELD" } });
  await prisma.user.deleteMany({ where: { role: "MANAGER" } });
  await prisma.user.deleteMany({ where: { role: "DISTRIBUTOR" } });
  await prisma.user.deleteMany({ where: { role: "COMPANY_ADMIN" } });
  await prisma.region.deleteMany();
  await prisma.company.deleteMany();

  const passwordHash = await bcrypt.hash("demo123", 10);

  const company = await prisma.company.create({
    data: { name: "Lucky Cement" },
  });

  const region = await prisma.region.create({
    data: { companyId: company.id, name: "North Region" },
  });

  const admin = await prisma.user.create({
    data: {
      email: "admin@lucky.com",
      passwordHash,
      name: "Company Admin",
      role: "COMPANY_ADMIN",
      companyId: company.id,
    },
  });

  const skuNames = [
    "Lucky Cement 50kg OPC",
    "Lucky Cement 50kg SRC",
    "Lucky Cement Bulk 25kg",
    "Lucky Cement Premium 50kg",
    "Lucky Cement Rapid 50kg",
  ];
  const skus = [];
  for (const name of skuNames) {
    skus.push(
      await prisma.sku.create({ data: { companyId: company.id, name } }),
    );
  }

  for (let d = 1; d <= 2; d++) {
    const distributor = await prisma.user.create({
      data: {
        email: `dist${d}@lucky.com`,
        passwordHash,
        name: `Distributor ${d}`,
        role: "DISTRIBUTOR",
        companyId: company.id,
        regionId: region.id,
      },
    });

    for (let m = 1; m <= 2; m++) {
      const manager = await prisma.user.create({
        data: {
          email: `manager${d}${m}@lucky.com`,
          passwordHash,
          name: `Manager ${d}-${m}`,
          role: "MANAGER",
          parentId: distributor.id,
          companyId: company.id,
        },
      });

      for (let f = 1; f <= 2; f++) {
        await prisma.user.create({
          data: {
            email: `field${d}${m}${f}@lucky.com`,
            passwordHash,
            name: `Field ${d}-${m}-${f}`,
            role: "FIELD",
            parentId: manager.id,
            companyId: company.id,
          },
        });
      }
    }

    for (const sku of skus) {
      await prisma.stock.create({
        data: {
          distributorId: distributor.id,
          skuId: sku.id,
          companyId: company.id,
          quantity: 1000,
        },
      });
      await prisma.stockMovement.create({
        data: {
          distributorId: distributor.id,
          skuId: sku.id,
          companyId: company.id,
          qty: 1000,
          type: "RESTOCK",
          userId: admin.id,
          balanceAfter: 1000,
        },
      });
    }
  }

  console.log("Seed complete. Password for all users: demo123");
  console.log("Admin:        admin@lucky.com");
  console.log("Distributors: dist1@lucky.com, dist2@lucky.com");
  console.log(
    "Managers:     manager11@lucky.com, manager12@lucky.com, manager21@lucky.com, manager22@lucky.com",
  );
  console.log(
    "Field users:  field111@lucky.com ... field222@lucky.com (8 total)",
  );
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
