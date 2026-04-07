import { PrismaClient, UserRole } from "@prisma/client";
import bcrypt from "bcryptjs";

const prisma = new PrismaClient();

async function main() {
  console.log("🌱 Seeding database...");

  // 비밀번호 해시 생성
  const hashedPassword = await bcrypt.hash("Test1234!", 12);

  // 1. 테스트 고객 계정
  const customer = await prisma.user.upsert({
    where: { email: "customer@test.com" },
    update: {},
    create: {
      email: "customer@test.com",
      password: hashedPassword,
      name: "테스트 고객",
      phone: "010-1234-5678",
      role: UserRole.CUSTOMER,
      isActive: true,
    },
  });
  console.log(`✅ Customer: ${customer.email}`);

  // 2. 테스트 창고 직원 계정
  const warehouse = await prisma.user.upsert({
    where: { email: "warehouse@test.com" },
    update: {},
    create: {
      email: "warehouse@test.com",
      password: hashedPassword,
      name: "창고 직원",
      phone: "010-2345-6789",
      role: UserRole.WAREHOUSE,
      isActive: true,
    },
  });
  console.log(`✅ Warehouse: ${warehouse.email}`);

  // 3. 테스트 관리자 계정
  const admin = await prisma.user.upsert({
    where: { email: "admin@test.com" },
    update: {},
    create: {
      email: "admin@test.com",
      password: hashedPassword,
      name: "관리자",
      phone: "010-3456-7890",
      role: UserRole.ADMIN,
      isActive: true,
    },
  });
  console.log(`✅ Admin: ${admin.email}`);

  // 4. 창고 생성
  const warehouseW = await prisma.warehouse.upsert({
    where: { code: "W" },
    update: {},
    create: {
      code: "W",
      name: "웨이하이 창고",
      nameEn: "Weihai Warehouse",
      country: "CN",
      city: "Weihai",
      address: "山东省威海市环翠区xx路xx号",
      isActive: true,
    },
  });
  console.log(`✅ Warehouse: ${warehouseW.name}`);

  const warehouseQ = await prisma.warehouse.upsert({
    where: { code: "Q" },
    update: {},
    create: {
      code: "Q",
      name: "칭다오 창고",
      nameEn: "Qingdao Warehouse",
      country: "CN",
      city: "Qingdao",
      address: "山东省青岛市市南区xx路xx号",
      isActive: true,
    },
  });
  console.log(`✅ Warehouse: ${warehouseQ.name}`);

  // 5. 고객 배송지 생성
  const address = await prisma.address.upsert({
    where: { id: "test-address-1" },
    update: {},
    create: {
      id: "test-address-1",
      userId: customer.id,
      recipientName: "홍길동",
      phone: "010-1234-5678",
      postalCode: "06234",
      address1: "서울특별시 강남구 테헤란로 123",
      address2: "456호",
      customsCode: "P123456789012",
      isDefault: true,
    },
  });
  console.log(`✅ Address: ${address.address1}`);

  // 6. 부가서비스 요금 설정
  const services = [
    { code: "INSPECTION", name: "정밀검수", price: 3000 },
    { code: "REPACKAGING", name: "재포장", price: 2000 },
    { code: "PHOTO", name: "추가 사진", price: 1000 },
  ];

  for (const service of services) {
    await prisma.extraServicePrice.upsert({
      where: { code: service.code },
      update: { price: service.price },
      create: {
        code: service.code,
        name: service.name,
        price: service.price,
        isActive: true,
      },
    });
    console.log(`✅ Service: ${service.name}`);
  }

  // 7. 배송 요금 설정 (항공)
  const airPricing = await prisma.pricingRule.create({
    data: {
      shippingMethod: "AIR",
      minValue: 0,
      maxValue: 100,
      basePrice: 5000,
      unitPrice: 8000, // kg당
      isActive: true,
    },
  });
  console.log(`✅ Pricing (AIR): base ${airPricing.basePrice}, unit ${airPricing.unitPrice}/kg`);

  // 8. 배송 요금 설정 (해운)
  const seaPricing = await prisma.pricingRule.create({
    data: {
      shippingMethod: "SEA",
      minValue: 0,
      maxValue: 10,
      basePrice: 30000,
      unitPrice: 150000, // cbm당
      isActive: true,
    },
  });
  console.log(`✅ Pricing (SEA): base ${seaPricing.basePrice}, unit ${seaPricing.unitPrice}/cbm`);

  // 9. 환율 설정
  const exchangeRate = await prisma.exchangeRate.create({
    data: {
      fromCurrency: "CNY",
      toCurrency: "KRW",
      rate: 190.5, // 1 CNY = 190.5 KRW
      effectiveDate: new Date(),
    },
  });
  console.log(`✅ Exchange Rate: 1 CNY = ${exchangeRate.rate} KRW`);

  // 10. 계좌 정보 설정
  const bankSettings = [
    { key: "bank_name", value: "국민은행" },
    { key: "bank_account", value: "123-456-789012" },
    { key: "bank_holder", value: "주식회사 타입디" },
  ];

  for (const setting of bankSettings) {
    await prisma.systemSetting.upsert({
      where: { key: setting.key },
      update: { value: setting.value },
      create: { key: setting.key, value: setting.value },
    });
    console.log(`✅ Setting: ${setting.key} = ${setting.value}`);
  }

  console.log("\n🎉 Seeding completed!");
  console.log("\n📋 Test Accounts:");
  console.log("━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━");
  console.log("| Role       | Email              | Password   |");
  console.log("━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━");
  console.log("| Customer   | customer@test.com  | Test1234!  |");
  console.log("| Warehouse  | warehouse@test.com | Test1234!  |");
  console.log("| Admin      | admin@test.com     | Test1234!  |");
  console.log("━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━");
}

main()
  .catch((e) => {
    console.error("❌ Seeding failed:", e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
