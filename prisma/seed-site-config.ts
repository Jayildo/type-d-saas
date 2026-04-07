import { PrismaClient } from "@prisma/client";

const prisma = new PrismaClient();

async function main() {
  const defaults = [
    { key: "site_name", value: "Type D" },
    { key: "site_description", value: "중국 배송대행 플랫폼" },
    { key: "site_tagline", value: "중국에서 한국으로 쉽고 빠른 배송대행 서비스" },
    { key: "site_logo_url", value: "" },
    { key: "site_logo_initial", value: "T" },
    { key: "site_contact_email", value: "support@typed.com" },
    { key: "site_contact_phone", value: "" },
    { key: "site_copyright", value: "2026 Type D" },
    { key: "site_theme_preset", value: "blue" },
  ];

  for (const item of defaults) {
    await prisma.systemSetting.upsert({
      where: { key: item.key },
      update: {},
      create: item,
    });
  }

  console.log("Site config seeded successfully");
}

main()
  .catch(console.error)
  .finally(() => prisma.$disconnect());
