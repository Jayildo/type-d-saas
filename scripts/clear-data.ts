import { PrismaClient } from "@prisma/client";

const prisma = new PrismaClient();

async function main() {
  console.log("🗑️  주문 & 재고 데이터 전체 삭제 시작...\n");

  // 삭제 순서: FK 의존성 역순 (자식 → 부모)
  const tables = [
    // 알림
    "Notification",
    // 출고
    "OutboundStatusHistory",
    "OutboundShipment",
    "OutboundPayment",
    "OutboundItem",
    "OutboundRequest",
    // 재고
    "StockTransaction",
    "Stock",
    "StorageLocation",
    // 보관료
    "StorageInvoice",
    // 검수
    "InspectionPhoto",
    "Inspection",
    // 주문 관련
    "OrderStatusHistory",
    "Shipment",
    "Payment",
    "Issue",
    "OrderItem",
    // 구매대행
    "PurchasePayment",
    "PurchaseOrderItem",
    "PurchaseOrder",
    // 주문
    "Order",
    // 상품
    "Product",
  ];

  for (const table of tables) {
    try {
      await prisma.$executeRawUnsafe(`TRUNCATE TABLE "${table}" CASCADE`);
      console.log(`  ✅ ${table}`);
    } catch (e: unknown) {
      const msg = e instanceof Error ? e.message : String(e);
      console.log(`  ⚠️  ${table} — ${msg.slice(0, 80)}`);
    }
  }

  // 삭제 결과 확인
  console.log("\n📊 남은 데이터 확인:");
  const users = await prisma.user.count();
  const orders = await prisma.order.count();
  const pos = await prisma.purchaseOrder.count();
  const stocks = await prisma.stock.count();
  const products = await prisma.product.count();
  const warehouses = await prisma.warehouse.count();

  console.log(`  사용자: ${users}개 (유지)`);
  console.log(`  창고: ${warehouses}개 (유지)`);
  console.log(`  주문: ${orders}개`);
  console.log(`  구매대행: ${pos}개`);
  console.log(`  재고: ${stocks}개`);
  console.log(`  상품: ${products}개`);

  console.log("\n✅ 완료");
}

main()
  .catch(console.error)
  .finally(() => prisma.$disconnect());
