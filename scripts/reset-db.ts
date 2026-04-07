import { PrismaClient } from "@prisma/client";

const prisma = new PrismaClient();

async function reset() {
  console.log("🗑️  DB 초기화 시작...\n");

  // FK 의존성 역순으로 삭제 (자식 → 부모)
  const steps = [
    ["Notification", () => prisma.notification.deleteMany()],
    ["InspectionPhoto", () => prisma.inspectionPhoto.deleteMany()],
    ["Inspection", () => prisma.inspection.deleteMany()],
    ["Issue", () => prisma.issue.deleteMany()],
    ["OrderStatusHistory", () => prisma.orderStatusHistory.deleteMany()],
    ["Payment", () => prisma.payment.deleteMany()],
    ["Shipment", () => prisma.shipment.deleteMany()],
    ["OrderItem", () => prisma.orderItem.deleteMany()],
    ["Order", () => prisma.order.deleteMany()],
    ["PurchasePayment", () => prisma.purchasePayment.deleteMany()],
    ["PurchaseOrderItem", () => prisma.purchaseOrderItem.deleteMany()],
    ["PurchaseOrder", () => prisma.purchaseOrder.deleteMany()],
    ["OutboundShipment", () => prisma.outboundShipment.deleteMany()],
    ["OutboundStatusHistory", () => prisma.outboundStatusHistory.deleteMany()],
    ["OutboundPayment", () => prisma.outboundPayment.deleteMany()],
    ["OutboundItem", () => prisma.outboundItem.deleteMany()],
    ["OutboundRequest", () => prisma.outboundRequest.deleteMany()],
    ["StockTransaction", () => prisma.stockTransaction.deleteMany()],
    ["Stock", () => prisma.stock.deleteMany()],
    ["StorageInvoice", () => prisma.storageInvoice.deleteMany()],
    ["StorageLocation", () => prisma.storageLocation.deleteMany()],
    ["Product", () => prisma.product.deleteMany()],
    ["Address", () => prisma.address.deleteMany()],
    ["ExchangeRate", () => prisma.exchangeRate.deleteMany()],
    ["PricingRule", () => prisma.pricingRule.deleteMany()],
    ["PricingTier", () => prisma.pricingTier.deleteMany()],
    ["ExtraServicePrice", () => prisma.extraServicePrice.deleteMany()],
    ["Session", () => prisma.session.deleteMany()],
    ["Account", () => prisma.account.deleteMany()],
    ["VerificationToken", () => prisma.verificationToken.deleteMany()],
    ["SystemSetting", () => prisma.systemSetting.deleteMany()],
    ["Warehouse", () => prisma.warehouse.deleteMany()],
    [
      "User (테스트 3계정 제외)",
      () =>
        prisma.user.deleteMany({
          where: {
            email: {
              notIn: [
                "customer@test.com",
                "warehouse@test.com",
                "admin@test.com",
              ],
            },
          },
        }),
    ],
  ] as const;

  for (const [name, fn] of steps) {
    const result = await (fn as () => Promise<{ count: number }>)();
    if (result.count > 0) {
      console.log(`  ✓ ${name}: ${result.count}건 삭제`);
    }
  }

  console.log("\n✅ DB 초기화 완료! 테스트 3계정만 남았습니다.\n");
}

reset()
  .catch((e) => {
    console.error("❌ Reset failed:", e);
    process.exit(1);
  })
  .finally(() => prisma.$disconnect());
