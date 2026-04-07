"use client";

import { Truck } from "lucide-react";
import { SHIPPING_METHOD_LABELS } from "@/types";
import { OrderDetailData } from "./types";

interface ShippingInfoCardProps {
  order: Pick<OrderDetailData, "shippingMethod" | "warehouse" | "shipment">;
}

export default function ShippingInfoCard({ order }: ShippingInfoCardProps) {
  return (
    <div className="bg-white dark:bg-gray-800 rounded-xl shadow-sm border dark:border-gray-700">
      <div className="px-6 py-4 border-b dark:border-gray-700 flex items-center gap-2">
        <Truck className="w-5 h-5 text-gray-600 dark:text-gray-400" />
        <h2 className="font-semibold text-gray-900 dark:text-white">배송 정보</h2>
      </div>
      <div className="p-6 space-y-3">
        <div>
          <p className="text-xs text-gray-500 dark:text-gray-400">배송 방법</p>
          <p className="text-sm font-medium text-gray-900 dark:text-white">
            {SHIPPING_METHOD_LABELS[order.shippingMethod]}
          </p>
        </div>
        {order.warehouse && (
          <div>
            <p className="text-xs text-gray-500 dark:text-gray-400">발송 창고</p>
            <p className="text-sm text-gray-900 dark:text-white">
              {order.warehouse.name} ({order.warehouse.city})
            </p>
          </div>
        )}
        {order.shipment && (
          <>
            {order.shipment.intlCarrier && (
              <div>
                <p className="text-xs text-gray-500 dark:text-gray-400">국제배송사</p>
                <p className="text-sm text-gray-900 dark:text-white">
                  {order.shipment.intlCarrier} - {order.shipment.intlTrackingNumber}
                </p>
              </div>
            )}
            {order.shipment.domesticCarrier && (
              <div>
                <p className="text-xs text-gray-500 dark:text-gray-400">국내배송사</p>
                <p className="text-sm text-gray-900 dark:text-white">
                  {order.shipment.domesticCarrier} - {order.shipment.domesticTrackingNo}
                </p>
              </div>
            )}
          </>
        )}
      </div>
    </div>
  );
}
