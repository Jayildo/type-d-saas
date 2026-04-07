/**
 * seed-load-test.ts
 * 부하 테스트용 시드 데이터: 10명 고객 + 100개 주문
 *
 * 사용법:
 *   npx tsx prisma/seed-load-test.ts          # 시드 데이터 생성
 *   npx tsx prisma/seed-load-test.ts --clean  # 기존 부하테스트 데이터 삭제 후 재생성
 */

import { PrismaClient, OrderStatus, ShippingMethod, PaymentMethod, PaymentStatus, PurchaseStatus, StorageStatus } from "@prisma/client";
import bcrypt from "bcryptjs";

const prisma = new PrismaClient();
const isClean = process.argv.includes("--clean");

// ==================== 상수 데이터 ====================

const LOAD_TEST_EMAIL_PREFIX = "loadtest";
const DATE_PREFIX = "260225";

const USERS_DATA = [
  { email: "loadtest01@test.com", name: "김민수", phone: "010-1234-5678" },
  { email: "loadtest02@test.com", name: "이지은", phone: "010-2345-6789" },
  { email: "loadtest03@test.com", name: "박서준", phone: "010-3456-7890" },
  { email: "loadtest04@test.com", name: "최수아", phone: "010-4567-8901" },
  { email: "loadtest05@test.com", name: "정도윤", phone: "010-5678-9012" },
  { email: "loadtest06@test.com", name: "강하늘", phone: "010-6789-0123" },
  { email: "loadtest07@test.com", name: "윤서영", phone: "010-7890-1234" },
  { email: "loadtest08@test.com", name: "임재현", phone: "010-8901-2345" },
  { email: "loadtest09@test.com", name: "한소희", phone: "010-9012-3456" },
  { email: "loadtest10@test.com", name: "오준혁", phone: "010-0123-4567" },
];

const ADDRESSES_DATA = [
  { recipientName: "김민수", postalCode: "06141", address1: "서울특별시 강남구 테헤란로 152", address2: "강남파이낸스센터 10층" },
  { recipientName: "이지은", postalCode: "48058", address1: "부산광역시 해운대구 해운대해변로 264", address2: "해운대 오션뷰 아파트 301호" },
  { recipientName: "박서준", postalCode: "21565", address1: "인천광역시 남동구 인하로 100", address2: "인하대 캠퍼스 기숙사 205호" },
  { recipientName: "최수아", postalCode: "61452", address1: "광주광역시 동구 금남로 245", address2: "금남타워 5층" },
  { recipientName: "정도윤", postalCode: "35234", address1: "대전광역시 유성구 대학로 99", address2: "유성 현대아파트 1102호" },
  { recipientName: "강하늘", postalCode: "41566", address1: "대구광역시 북구 대학로 80", address2: "경북대 교수아파트 302호" },
  { recipientName: "윤서영", postalCode: "16499", address1: "경기도 수원시 영통구 덕영대로 1556", address2: "수원 아이파크시티 2단지 805호" },
  { recipientName: "임재현", postalCode: "14118", address1: "경기도 안양시 만안구 안양로 223", address2: "안양 래미안 아파트 701호" },
  { recipientName: "한소희", postalCode: "13630", address1: "경기도 성남시 분당구 판교역로 166", address2: "카카오 판교아지트 2층" },
  { recipientName: "오준혁", postalCode: "03051", address1: "서울특별시 종로구 종로 1", address2: "종로타워 15층" },
];

const PRODUCTS = [
  { ko: "여성 캐시미어 코트", en: "Women's Cashmere Coat", category: "의류" },
  { ko: "남성 청바지", en: "Men's Denim Jeans", category: "의류" },
  { ko: "아동 패딩 점퍼", en: "Kids Padded Jacket", category: "의류" },
  { ko: "무선 블루투스 이어폰", en: "Wireless Bluetooth Earphones", category: "전자제품" },
  { ko: "스마트워치", en: "Smart Watch", category: "전자제품" },
  { ko: "휴대용 보조배터리", en: "Portable Power Bank", category: "전자제품" },
  { ko: "세럼 에센스 10종 세트", en: "Serum Essence 10-piece Set", category: "화장품" },
  { ko: "비비크림 SPF50", en: "BB Cream SPF50", category: "화장품" },
  { ko: "콜라겐 마스크팩 30매", en: "Collagen Mask Pack 30pcs", category: "화장품" },
  { ko: "홍삼 정 엑기스", en: "Red Ginseng Extract", category: "식품" },
  { ko: "유기농 녹차 선물세트", en: "Organic Green Tea Gift Set", category: "식품" },
  { ko: "전통 곶감 선물세트", en: "Traditional Dried Persimmon Gift Set", category: "식품" },
  { ko: "스테인리스 텀블러", en: "Stainless Steel Tumbler", category: "생활용품" },
  { ko: "에어프라이어 5.5L", en: "Air Fryer 5.5L", category: "생활용품" },
  { ko: "실리콘 주방용품 세트", en: "Silicone Kitchen Utensil Set", category: "생활용품" },
  { ko: "레고 테크닉 세트", en: "LEGO Technic Set", category: "완구" },
  { ko: "보드게임 세트", en: "Board Game Set", category: "완구" },
  { ko: "요가 매트", en: "Yoga Mat", category: "스포츠" },
  { ko: "운동화 러닝화", en: "Running Sneakers", category: "스포츠" },
  { ko: "책상 미니 선풍기", en: "Desktop Mini Fan", category: "전자제품" },
];

// 상품 시드 데이터 (20개)
const SEED_PRODUCTS = [
  { sku: "LT-CLT-001", name: "여성 캐시미어 코트", nameEn: "Women's Cashmere Coat", category: "의류", weight: 1.2, purchasePrice: 299 },
  { sku: "LT-CLT-002", name: "남성 청바지", nameEn: "Men's Denim Jeans", category: "의류", weight: 0.8, purchasePrice: 89 },
  { sku: "LT-CLT-003", name: "아동 패딩 점퍼", nameEn: "Kids Padded Jacket", category: "의류", weight: 0.6, purchasePrice: 159 },
  { sku: "LT-ELC-001", name: "무선 블루투스 이어폰", nameEn: "Wireless Bluetooth Earphones", category: "전자제품", weight: 0.15, purchasePrice: 45 },
  { sku: "LT-ELC-002", name: "스마트워치 프로", nameEn: "Smart Watch Pro", category: "전자제품", weight: 0.12, purchasePrice: 380 },
  { sku: "LT-ELC-003", name: "휴대용 보조배터리 20000mAh", nameEn: "Power Bank 20000mAh", category: "전자제품", weight: 0.45, purchasePrice: 68 },
  { sku: "LT-ELC-004", name: "책상 미니 선풍기", nameEn: "Desktop Mini Fan", category: "전자제품", weight: 0.35, purchasePrice: 25 },
  { sku: "LT-COS-001", name: "세럼 에센스 10종 세트", nameEn: "Serum Essence 10pc Set", category: "화장품", weight: 1.5, purchasePrice: 120 },
  { sku: "LT-COS-002", name: "비비크림 SPF50", nameEn: "BB Cream SPF50", category: "화장품", weight: 0.08, purchasePrice: 35 },
  { sku: "LT-COS-003", name: "콜라겐 마스크팩 30매", nameEn: "Collagen Mask 30pcs", category: "화장품", weight: 0.6, purchasePrice: 42 },
  { sku: "LT-FOD-001", name: "홍삼 정 엑기스", nameEn: "Red Ginseng Extract", category: "식품", weight: 2.0, purchasePrice: 198 },
  { sku: "LT-FOD-002", name: "유기농 녹차 선물세트", nameEn: "Organic Green Tea Gift Set", category: "식품", weight: 1.2, purchasePrice: 85 },
  { sku: "LT-HOM-001", name: "스테인리스 텀블러", nameEn: "Stainless Tumbler", category: "생활용품", weight: 0.35, purchasePrice: 28 },
  { sku: "LT-HOM-002", name: "에어프라이어 5.5L", nameEn: "Air Fryer 5.5L", category: "생활용품", weight: 5.0, purchasePrice: 220 },
  { sku: "LT-HOM-003", name: "실리콘 주방용품 세트", nameEn: "Silicone Kitchen Set", category: "생활용품", weight: 0.8, purchasePrice: 38 },
  { sku: "LT-TOY-001", name: "레고 테크닉 세트", nameEn: "LEGO Technic Set", category: "완구", weight: 1.8, purchasePrice: 180 },
  { sku: "LT-TOY-002", name: "보드게임 세트", nameEn: "Board Game Set", category: "완구", weight: 1.2, purchasePrice: 65 },
  { sku: "LT-SPT-001", name: "요가 매트 10mm", nameEn: "Yoga Mat 10mm", category: "스포츠", weight: 1.5, purchasePrice: 45 },
  { sku: "LT-SPT-002", name: "운동화 러닝화", nameEn: "Running Sneakers", category: "스포츠", weight: 0.7, purchasePrice: 120 },
  { sku: "LT-BAG-001", name: "크로스바디 가방", nameEn: "Crossbody Bag", category: "잡화", weight: 0.4, purchasePrice: 55 },
];

// 구매대행 상태 분배 (30개)
const PO_STATUS_DISTRIBUTION: PurchaseStatus[] = [
  ...Array(4).fill("REQUESTED" as PurchaseStatus),
  ...Array(3).fill("ACCEPTED" as PurchaseStatus),
  ...Array(3).fill("PAYMENT_WAITING" as PurchaseStatus),
  ...Array(2).fill("PAYMENT_COMPLETED" as PurchaseStatus),
  ...Array(2).fill("PURCHASING" as PurchaseStatus),
  ...Array(3).fill("CN_SHIPPING" as PurchaseStatus),
  ...Array(5).fill("ARRIVED_WAREHOUSE" as PurchaseStatus),
  ...Array(8).fill("COMPLETED" as PurchaseStatus),
];

// 주문 상태 분배 (총 100개)
const STATUS_DISTRIBUTION: OrderStatus[] = [
  ...Array(15).fill("REGISTERED" as OrderStatus),
  ...Array(10).fill("INBOUND_WAITING" as OrderStatus),
  ...Array(8).fill("INSPECTING" as OrderStatus),
  ...Array(7).fill("INSPECTED" as OrderStatus),
  ...Array(10).fill("PAYMENT_PENDING" as OrderStatus),
  ...Array(10).fill("PAYMENT_COMPLETED" as OrderStatus),
  ...Array(8).fill("PACKING" as OrderStatus),
  ...Array(15).fill("SHIPPED" as OrderStatus),
  ...Array(12).fill("DELIVERED" as OrderStatus),
  ...Array(3).fill("CANCELLED" as OrderStatus),
  ...Array(2).fill("STORED" as OrderStatus),
];

// ==================== 헬퍼 함수 ====================

function randomInt(min: number, max: number): number {
  return Math.floor(Math.random() * (max - min + 1)) + min;
}

function randomItem<T>(arr: T[]): T {
  return arr[Math.floor(Math.random() * arr.length)];
}

function randomDigits(length: number): string {
  return Array.from({ length }, () => Math.floor(Math.random() * 10)).join("");
}

function randomTrackingNumber(): string {
  const prefix = randomItem(["SF", "YT", "JT", "BD"]);
  return `${prefix}${randomDigits(12)}`;
}

function customsCode(index: number): string {
  // P + 12자리 (index 기반으로 유니크하게)
  const base = String(index + 1).padStart(4, "0");
  const rand = randomDigits(8);
  return `P${base}${rand}`;
}

function hoursAgo(hours: number): Date {
  return new Date(Date.now() - hours * 60 * 60 * 1000);
}

function daysAgo(days: number): Date {
  return hoursAgo(days * 24);
}

// 상태에 따른 타임스탬프 계산
function buildTimestamps(status: OrderStatus): {
  createdAt: Date;
  inboundAt?: Date;
  inspectedAt?: Date;
  paidAt?: Date;
  shippedAt?: Date;
  deliveredAt?: Date;
} {
  const base = daysAgo(randomInt(1, 30));

  const requiresInbound = [
    "INBOUND_WAITING", "INSPECTING", "INSPECTED",
    "PAYMENT_PENDING", "PAYMENT_COMPLETED", "PACKING",
    "SHIPPED", "DELIVERED", "STORED",
  ].includes(status);

  const requiresInspected = [
    "INSPECTED", "PAYMENT_PENDING", "PAYMENT_COMPLETED",
    "PACKING", "SHIPPED", "DELIVERED", "STORED",
  ].includes(status);

  const requiresPaid = [
    "PAYMENT_COMPLETED", "PACKING", "SHIPPED", "DELIVERED",
  ].includes(status);

  const requiresShipped = ["SHIPPED", "DELIVERED"].includes(status);
  const requiresDelivered = status === "DELIVERED";

  const inboundAt = requiresInbound ? new Date(base.getTime() + randomInt(1, 6) * 3600000) : undefined;
  const inspectedAt = requiresInspected ? new Date((inboundAt?.getTime() ?? base.getTime()) + randomInt(1, 12) * 3600000) : undefined;
  const paidAt = requiresPaid ? new Date((inspectedAt?.getTime() ?? base.getTime()) + randomInt(1, 24) * 3600000) : undefined;
  const shippedAt = requiresShipped ? new Date((paidAt?.getTime() ?? base.getTime()) + randomInt(1, 48) * 3600000) : undefined;
  const deliveredAt = requiresDelivered ? new Date((shippedAt?.getTime() ?? base.getTime()) + randomInt(24, 96) * 3600000) : undefined;

  return { createdAt: base, inboundAt, inspectedAt, paidAt, shippedAt, deliveredAt };
}

function buildPurchaseTimestamps(status: PurchaseStatus): {
  createdAt: Date;
  acceptedAt?: Date;
  pricedAt?: Date;
  paidAt?: Date;
  purchasedAt?: Date;
  cnShippedAt?: Date;
  arrivedAt?: Date;
  completedAt?: Date;
} {
  const base = daysAgo(randomInt(3, 45));
  const flow: PurchaseStatus[] = [
    "REQUESTED", "ACCEPTED", "PAYMENT_WAITING", "PAYMENT_COMPLETED",
    "PURCHASING", "CN_SHIPPING", "ARRIVED_WAREHOUSE", "COMPLETED",
  ];
  const idx = flow.indexOf(status);

  const acceptedAt = idx >= 1 ? new Date(base.getTime() + randomInt(1, 12) * 3600000) : undefined;
  const pricedAt = idx >= 2 ? new Date((acceptedAt?.getTime() ?? base.getTime()) + randomInt(1, 6) * 3600000) : undefined;
  const paidAt = idx >= 3 ? new Date((pricedAt?.getTime() ?? base.getTime()) + randomInt(2, 24) * 3600000) : undefined;
  const purchasedAt = idx >= 4 ? new Date((paidAt?.getTime() ?? base.getTime()) + randomInt(1, 12) * 3600000) : undefined;
  const cnShippedAt = idx >= 5 ? new Date((purchasedAt?.getTime() ?? base.getTime()) + randomInt(12, 48) * 3600000) : undefined;
  const arrivedAt = idx >= 6 ? new Date((cnShippedAt?.getTime() ?? base.getTime()) + randomInt(48, 168) * 3600000) : undefined;
  const completedAt = idx >= 7 ? new Date((arrivedAt?.getTime() ?? base.getTime()) + randomInt(1, 24) * 3600000) : undefined;

  return { createdAt: base, acceptedAt, pricedAt, paidAt, purchasedAt, cnShippedAt, arrivedAt, completedAt };
}

// ==================== 데이터 정리 ====================

async function clean() {
  console.log("🗑️  기존 부하테스트 데이터 삭제 중...");

  const loadTestUsers = await prisma.user.findMany({
    where: { email: { contains: LOAD_TEST_EMAIL_PREFIX } },
    select: { id: true },
  });

  const userIds = loadTestUsers.map((u) => u.id);

  if (userIds.length === 0) {
    console.log("   삭제할 부하테스트 데이터 없음");
    return;
  }

  // 주문 관련 데이터 삭제 (cascade 적용되지만 명시적으로)
  const orders = await prisma.order.findMany({
    where: { userId: { in: userIds } },
    select: { id: true },
  });
  const orderIds = orders.map((o) => o.id);

  if (orderIds.length > 0) {
    await prisma.payment.deleteMany({ where: { orderId: { in: orderIds } } });
    await prisma.orderItem.deleteMany({ where: { orderId: { in: orderIds } } });
    await prisma.orderStatusHistory.deleteMany({ where: { orderId: { in: orderIds } } });
    await prisma.order.deleteMany({ where: { id: { in: orderIds } } });
  }

  // 재고 및 트랜잭션 삭제
  const stocks = await prisma.stock.findMany({
    where: { userId: { in: userIds } },
    select: { id: true },
  });
  const stockIds = stocks.map((s) => s.id);
  if (stockIds.length > 0) {
    await prisma.stockTransaction.deleteMany({ where: { stockId: { in: stockIds } } });
    await prisma.stock.deleteMany({ where: { id: { in: stockIds } } });
  }

  // 구매대행 삭제
  const purchaseOrders = await prisma.purchaseOrder.findMany({
    where: { userId: { in: userIds } },
    select: { id: true },
  });
  const poIds = purchaseOrders.map((po) => po.id);
  if (poIds.length > 0) {
    await prisma.purchaseOrderItem.deleteMany({ where: { purchaseOrderId: { in: poIds } } });
    await prisma.purchasePayment.deleteMany({ where: { purchaseOrderId: { in: poIds } } });
    await prisma.purchaseOrder.deleteMany({ where: { id: { in: poIds } } });
  }

  // 상품 삭제
  await prisma.product.deleteMany({ where: { userId: { in: userIds } } });

  await prisma.address.deleteMany({ where: { userId: { in: userIds } } });
  await prisma.user.deleteMany({ where: { id: { in: userIds } } });

  console.log(`   ✅ 사용자 ${userIds.length}명, 주문 ${orderIds.length}건, 구매대행 ${poIds.length}건, 재고 ${stockIds.length}건, 상품 삭제 완료`);
}

// ==================== 메인 ====================

async function main() {
  console.log("========================================");
  console.log("  Type D 부하 테스트 시드 데이터 생성");
  console.log("========================================\n");

  if (isClean) {
    await clean();
    console.log("");
  }

  // 창고 조회 (base seed 의존)
  console.log("🏭  창고 데이터 조회 중...");
  const warehouses = await prisma.warehouse.findMany({
    where: { code: { in: ["W", "Q"] } },
  });

  if (warehouses.length < 2) {
    throw new Error(
      `창고 데이터가 부족합니다 (발견: ${warehouses.length}개). ` +
      "먼저 base seed를 실행하세요: npm run db:seed"
    );
  }

  const warehouseW = warehouses.find((w) => w.code === "W")!;
  const warehouseQ = warehouses.find((w) => w.code === "Q")!;
  console.log(`   ✅ 창고 확인: ${warehouseW.name} (W), ${warehouseQ.name} (Q)\n`);

  // ==================== 1. 사용자 생성 ====================
  console.log("👥  사용자 10명 생성 중...");
  const hashedPassword = await bcrypt.hash("Test1234!", 12);

  const createdUsers: { id: string; email: string; name: string }[] = [];

  for (const userData of USERS_DATA) {
    const user = await prisma.user.upsert({
      where: { email: userData.email },
      update: {
        name: userData.name,
        phone: userData.phone,
      },
      create: {
        email: userData.email,
        password: hashedPassword,
        name: userData.name,
        phone: userData.phone,
        role: "CUSTOMER",
      },
    });
    createdUsers.push({ id: user.id, email: user.email, name: user.name });
    process.stdout.write(`   ✅ ${user.name} (${user.email})\n`);
  }

  // ==================== 2. 주소 생성 ====================
  console.log("\n📮  배송지 10개 생성 중...");
  const createdAddresses: { id: string; userId: string }[] = [];

  for (let i = 0; i < createdUsers.length; i++) {
    const user = createdUsers[i];
    const addrData = ADDRESSES_DATA[i];

    // 기존 주소 확인 (upsert 대신 find+create로 처리 — customsCode unique 제약)
    const existing = await prisma.address.findFirst({
      where: { userId: user.id, isDefault: true },
    });

    if (existing) {
      createdAddresses.push({ id: existing.id, userId: user.id });
      process.stdout.write(`   ↩️  ${user.name} 기존 주소 재사용\n`);
    } else {
      const addr = await prisma.address.create({
        data: {
          user: { connect: { id: user.id } },
          recipientName: addrData.recipientName,
          phone: USERS_DATA[i].phone,
          postalCode: addrData.postalCode,
          address1: addrData.address1,
          address2: addrData.address2,
          customsCode: customsCode(i),
          isDefault: true,
        },
      });
      createdAddresses.push({ id: addr.id, userId: user.id });
      process.stdout.write(`   ✅ ${user.name}: ${addrData.address1}\n`);
    }
  }

  // ==================== 3. 주문 100개 생성 ====================
  console.log("\n📦  주문 100개 생성 중...");

  // 상태 배열 셔플 (Fisher-Yates)
  const shuffledStatuses = [...STATUS_DISTRIBUTION];
  for (let i = shuffledStatuses.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [shuffledStatuses[i], shuffledStatuses[j]] = [shuffledStatuses[j], shuffledStatuses[i]];
  }

  let totalOrders = 0;
  let totalItems = 0;
  let totalPayments = 0;

  for (let orderIdx = 0; orderIdx < 100; orderIdx++) {
    // 유저를 순환 배분 (~10개씩)
    const userIndex = orderIdx % createdUsers.length;
    const user = createdUsers[userIndex];
    const address = createdAddresses[userIndex];
    const status = shuffledStatuses[orderIdx];

    // 창고 랜덤 선택
    const warehouse = Math.random() < 0.5 ? warehouseW : warehouseQ;
    const warehouseCode = warehouse.code;

    // 주문 번호 (YYMMDD-{W|Q}-D-{0001~0100})
    const orderNumber = `${DATE_PREFIX}-${warehouseCode}-D-${String(orderIdx + 1).padStart(4, "0")}`;

    // 운송장 번호
    const trackingNumber = randomTrackingNumber();

    // 금액
    const declaredValue = randomInt(50, 5000);
    const shippingMethod: ShippingMethod = Math.random() < 0.6 ? "AIR" : "SEA";

    // 결제 완료 이상 상태의 금액
    const needsPaymentAmounts = [
      "PAYMENT_COMPLETED", "PACKING", "SHIPPED", "DELIVERED",
    ].includes(status);

    const shippingFee = needsPaymentAmounts ? randomInt(15000, 80000) : null;
    const totalAmount = needsPaymentAmounts ? shippingFee! + randomInt(0, 5000) : null;

    // 타임스탬프
    const timestamps = buildTimestamps(status);

    // 주문 생성
    const order = await prisma.order.create({
      data: {
        orderNumber,
        trackingNumber,
        status,
        shippingMethod,
        declaredValue,
        shippingFee: shippingFee ?? undefined,
        extraServiceFee: null,
        totalAmount: totalAmount ?? undefined,
        createdAt: timestamps.createdAt,
        inboundAt: timestamps.inboundAt,
        inspectedAt: timestamps.inspectedAt,
        paidAt: timestamps.paidAt,
        shippedAt: timestamps.shippedAt,
        deliveredAt: timestamps.deliveredAt,
        user: { connect: { id: user.id } },
        warehouse: { connect: { id: warehouse.id } },
        address: { connect: { id: address.id } },
      },
    });

    totalOrders++;

    // ==================== 주문 아이템 (1~3개) ====================
    const itemCount = randomInt(1, 3);
    for (let itemIdx = 0; itemIdx < itemCount; itemIdx++) {
      const product = randomItem(PRODUCTS);
      await prisma.orderItem.create({
        data: {
          order: { connect: { id: order.id } },
          productNameKo: product.ko,
          productNameEn: product.en,
          category: product.category,
          quantity: randomInt(1, 5),
          unitPrice: randomInt(10, 500),
        },
      });
      totalItems++;
    }

    // ==================== 결제 정보 ====================
    const needsPayment = [
      "PAYMENT_COMPLETED", "PACKING", "SHIPPED", "DELIVERED",
    ].includes(status);

    if (needsPayment && totalAmount !== null && timestamps.paidAt) {
      const method: PaymentMethod = Math.random() < 0.5 ? "BANK_TRANSFER" : "CARD";
      await prisma.payment.create({
        data: {
          order: { connect: { id: order.id } },
          method,
          status: "COMPLETED" as PaymentStatus,
          amount: totalAmount,
          paidAt: timestamps.paidAt,
        },
      });
      totalPayments++;
    }

    // 진행 출력 (10개마다)
    if ((orderIdx + 1) % 10 === 0) {
      process.stdout.write(`   📊 ${orderIdx + 1}/100 주문 생성 완료\n`);
    }
  }

  // ==================== 4. 상품 등록 ====================
  console.log("\n🏷️  상품 20개 등록 중...");
  const createdProducts: { id: string; sku: string; name: string; userId: string }[] = [];

  for (let i = 0; i < SEED_PRODUCTS.length; i++) {
    const pd = SEED_PRODUCTS[i];
    const ownerUser = createdUsers[i % createdUsers.length];

    const product = await prisma.product.upsert({
      where: { sku: pd.sku },
      update: {},
      create: {
        sku: pd.sku,
        name: pd.name,
        nameEn: pd.nameEn,
        category: pd.category,
        weight: pd.weight,
        purchasePrice: pd.purchasePrice,
        user: { connect: { id: ownerUser.id } },
        isActive: true,
        isNoData: false,
        isCompanyOwned: false,
      },
    });
    createdProducts.push({ id: product.id, sku: product.sku, name: pd.name, userId: ownerUser.id });
  }
  console.log(`   ✅ 상품 ${createdProducts.length}개 등록 완료`);

  // ==================== 5. 구매대행 30건 생성 ====================
  console.log("\n🛒  구매대행 30건 생성 중...");

  const shuffledPOStatuses = [...PO_STATUS_DISTRIBUTION];
  for (let i = shuffledPOStatuses.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [shuffledPOStatuses[i], shuffledPOStatuses[j]] = [shuffledPOStatuses[j], shuffledPOStatuses[i]];
  }

  let totalPOs = 0;
  let totalPOItems = 0;
  const completedPOs: { id: string; userId: string; items: { productId: string; quantity: number }[] }[] = [];

  for (let poIdx = 0; poIdx < 30; poIdx++) {
    const userIndex = poIdx % createdUsers.length;
    const user = createdUsers[userIndex];
    const status = shuffledPOStatuses[poIdx];
    const warehouse = Math.random() < 0.6 ? warehouseW : warehouseQ;
    const timestamps = buildPurchaseTimestamps(status);

    const poNumber = `PO-${DATE_PREFIX}-${String(poIdx + 1).padStart(4, "0")}`;

    // 가격 정보 (PAYMENT_WAITING 이상 상태)
    const needsPrice = ["PAYMENT_WAITING", "PAYMENT_COMPLETED", "PURCHASING", "CN_SHIPPING", "ARRIVED_WAREHOUSE", "COMPLETED"].includes(status);
    const totalProductCostCNY = needsPrice ? randomInt(100, 2000) : null;
    const exchangeRate = needsPrice ? 190 + Math.random() * 5 : null;
    const purchaseFeeKRW = needsPrice ? randomInt(3000, 15000) : null;
    const domesticShippingCNY = needsPrice ? randomInt(10, 50) : null;
    const totalAmountKRW = needsPrice && totalProductCostCNY && exchangeRate
      ? Math.round(totalProductCostCNY * exchangeRate + (purchaseFeeKRW ?? 0))
      : null;

    // 배송 포함 여부 (COMPLETED 중 절반은 배송 포함)
    const includeShipping = status === "COMPLETED" && poIdx % 2 === 0;

    const cnTrackingNumber = ["CN_SHIPPING", "ARRIVED_WAREHOUSE", "COMPLETED"].includes(status)
      ? `CN${randomDigits(12)}`
      : null;

    const po = await prisma.purchaseOrder.create({
      data: {
        purchaseOrderNumber: poNumber,
        user: { connect: { id: user.id } },
        status,
        totalProductCostCNY: totalProductCostCNY ?? undefined,
        domesticShippingCNY: domesticShippingCNY ?? undefined,
        purchaseFeeKRW: purchaseFeeKRW ?? undefined,
        exchangeRate: exchangeRate ?? undefined,
        totalAmountKRW: totalAmountKRW ?? undefined,
        cnTrackingNumber,
        cnCarrier: cnTrackingNumber ? randomItem(["순풍", "원통", "중통", "윈다"]) : undefined,
        destinationWarehouse: { connect: { id: warehouse.id } },
        customerNote: randomItem(["빠른 구매 부탁드립니다", "포장 꼼꼼하게 해주세요", null, null]),
        includeShipping,
        shippingMethod: includeShipping ? randomItem(["AIR", "SEA"] as ShippingMethod[]) : undefined,
        shippingAddress: includeShipping ? { connect: { id: createdAddresses[userIndex].id } } : undefined,
        createdAt: timestamps.createdAt,
        acceptedAt: timestamps.acceptedAt,
        pricedAt: timestamps.pricedAt,
        paidAt: timestamps.paidAt,
        purchasedAt: timestamps.purchasedAt,
        cnShippedAt: timestamps.cnShippedAt,
        arrivedAt: timestamps.arrivedAt,
        completedAt: timestamps.completedAt,
      },
    });

    // 구매 아이템 1~3개
    const itemCount = randomInt(1, 3);
    const poItems: { productId: string; quantity: number }[] = [];

    for (let itemIdx = 0; itemIdx < itemCount; itemIdx++) {
      const product = createdProducts[(poIdx * 3 + itemIdx) % createdProducts.length];
      const quantity = randomInt(2, 15);
      const receivedQty = ["ARRIVED_WAREHOUSE", "COMPLETED"].includes(status) ? quantity : null;

      await prisma.purchaseOrderItem.create({
        data: {
          purchaseOrder: { connect: { id: po.id } },
          product: { connect: { id: product.id } },
          productUrl: `https://item.taobao.com/item.htm?id=${randomDigits(12)}`,
          productName: product.name,
          productOptions: randomItem([null, "색상: 블랙", "사이즈: M / 색상: 네이비", "기본"]),
          category: SEED_PRODUCTS.find(p => p.sku === product.sku)?.category ?? "기타",
          quantity,
          unitPriceCNY: needsPrice ? randomInt(20, 500) : undefined,
          receivedQuantity: receivedQty ?? undefined,
          note: null,
        },
      });
      totalPOItems++;
      poItems.push({ productId: product.id, quantity });
    }

    // ARRIVED_WAREHOUSE 또는 COMPLETED → 나중에 재고 생성용
    if (["ARRIVED_WAREHOUSE", "COMPLETED"].includes(status)) {
      completedPOs.push({ id: po.id, userId: user.id, items: poItems });
    }

    totalPOs++;

    if ((poIdx + 1) % 10 === 0) {
      process.stdout.write(`   📊 ${poIdx + 1}/30 구매대행 생성 완료\n`);
    }
  }
  console.log(`   ✅ 구매대행 ${totalPOs}건, 아이템 ${totalPOItems}개 생성 완료`);

  // ==================== 6. 재고 생성 ====================
  console.log("\n📦  재고 데이터 생성 중...");

  let totalStocks = 0;
  let totalTransactions = 0;

  /**
   * 시나리오 분배:
   * A. 구매만 → 전량 보관 (purchased 10, stock 10) — completedPOs 전반부
   * B. 구매 + 부분배송 (purchased 10, shipped 3, stock 7) — completedPOs 중간
   * C. 구매 + 전량배송 (purchased 5, shipped 5, stock 0 → OUTBOUND_COMPLETED) — completedPOs 후반 일부
   */
  for (let cpIdx = 0; cpIdx < completedPOs.length; cpIdx++) {
    const cp = completedPOs[cpIdx];
    const warehouse = Math.random() < 0.6 ? warehouseW : warehouseQ;

    for (const item of cp.items) {
      let availableQty: number;
      let reservedQty: number;
      let totalQty: number;
      let storageStatus: StorageStatus;
      let scenario: string;

      if (cpIdx < completedPOs.length * 0.5) {
        // 시나리오 A: 전량 보관
        availableQty = item.quantity;
        reservedQty = 0;
        totalQty = item.quantity;
        storageStatus = "STORED" as StorageStatus;
        scenario = "A-전량보관";
      } else if (cpIdx < completedPOs.length * 0.8) {
        // 시나리오 B: 부분 배송 (30% 출고)
        const shipped = Math.max(1, Math.floor(item.quantity * 0.3));
        availableQty = item.quantity - shipped;
        reservedQty = 0;
        totalQty = item.quantity - shipped;
        storageStatus = "STORED" as StorageStatus;
        scenario = `B-부분배송(${item.quantity}→${shipped}출고,${availableQty}잔여)`;
      } else {
        // 시나리오 C: 전량 배송
        availableQty = 0;
        reservedQty = 0;
        totalQty = 0;
        storageStatus = "OUTBOUND_COMPLETED" as StorageStatus;
        scenario = `C-전량배송(${item.quantity}전량출고)`;
      }

      const stock = await prisma.stock.create({
        data: {
          product: { connect: { id: item.productId } },
          user: { connect: { id: cp.userId } },
          warehouse: { connect: { id: warehouse.id } },
          availableQty,
          reservedQty,
          totalQty,
          storageStatus,
          storedAt: daysAgo(randomInt(1, 20)),
        },
      });

      // StockTransaction 생성 (입고 기록)
      await prisma.stockTransaction.create({
        data: {
          stockId: stock.id,
          type: "INBOUND",
          quantity: item.quantity,
          beforeAvailable: 0,
          afterAvailable: availableQty,
          beforeReserved: 0,
          afterReserved: 0,
          referenceType: "PurchaseOrder",
          referenceId: cp.id,
          note: `구매대행 입고 [${scenario}]`,
          createdBy: cp.userId,
        },
      });
      totalTransactions++;

      totalStocks++;
    }
  }

  console.log(`   ✅ 재고 ${totalStocks}건 + 트랜잭션 ${totalTransactions}건 생성 완료`);
  console.log(`      시나리오 A (전량보관): ${Math.floor(completedPOs.length * 0.5)}건`);
  console.log(`      시나리오 B (부분배송): ${Math.floor(completedPOs.length * 0.3)}건`);
  console.log(`      시나리오 C (전량배송): ${completedPOs.length - Math.floor(completedPOs.length * 0.8)}건`);

  // ==================== 결과 요약 ====================
  console.log("\n========================================");
  console.log("  생성 완료 요약");
  console.log("========================================");
  console.log(`  👥 사용자     : ${createdUsers.length}명`);
  console.log(`  📮 배송지     : ${createdAddresses.length}개`);
  console.log(`  📦 주문       : ${totalOrders}건`);
  console.log(`  🛒 주문 아이템: ${totalItems}개 (평균 ${(totalItems / totalOrders).toFixed(1)}개/주문)`);
  console.log(`  💳 결제       : ${totalPayments}건`);
  console.log(`  🏷️  상품       : ${createdProducts.length}개`);
  console.log(`  🛒 구매대행   : ${totalPOs}건 (아이템 ${totalPOItems}개)`);
  console.log(`  📦 재고       : ${totalStocks}건 (트랜잭션 ${totalTransactions}건)`);
  console.log("");

  // 상태별 분포 출력
  console.log("  📊 상태별 분포:");
  const statusCount: Partial<Record<OrderStatus, number>> = {};
  for (const s of STATUS_DISTRIBUTION) {
    statusCount[s] = (statusCount[s] ?? 0) + 1;
  }
  const statusLabels: Partial<Record<OrderStatus, string>> = {
    REGISTERED: "등록",
    INBOUND_WAITING: "입고대기",
    INSPECTING: "검수중",
    INSPECTED: "검수완료",
    PAYMENT_PENDING: "결제대기",
    PAYMENT_COMPLETED: "결제완료",
    PACKING: "포장중",
    SHIPPED: "발송완료",
    DELIVERED: "배송완료",
    CANCELLED: "취소",
    STORED: "보관",
  };
  for (const [status, count] of Object.entries(statusCount)) {
    const label = statusLabels[status as OrderStatus] ?? status;
    const bar = "█".repeat(count ?? 0);
    console.log(`     ${label.padEnd(8)}: ${String(count).padStart(3)}개  ${bar}`);
  }

  console.log("\n  테스트 계정 (비밀번호: Test1234!):");
  for (const u of createdUsers) {
    console.log(`     ${u.email}`);
  }
  console.log("\n========================================\n");
}

main()
  .catch((e) => {
    console.error("\n❌ 시드 실행 실패:", e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
