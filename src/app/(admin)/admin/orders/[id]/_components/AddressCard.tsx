"use client";

import { MapPin } from "lucide-react";
import { OrderDetailData } from "./types";

interface AddressCardProps {
  address: NonNullable<OrderDetailData["address"]>;
}

export default function AddressCard({ address }: AddressCardProps) {
  return (
    <div className="bg-white dark:bg-gray-800 rounded-xl shadow-sm border dark:border-gray-700">
      <div className="px-6 py-4 border-b dark:border-gray-700 flex items-center gap-2">
        <MapPin className="w-5 h-5 text-gray-600 dark:text-gray-400" />
        <h2 className="font-semibold text-gray-900 dark:text-white">배송지</h2>
      </div>
      <div className="p-6 space-y-2">
        <p className="text-sm font-medium text-gray-900 dark:text-white">
          {address.recipientName} ({address.phone})
        </p>
        <p className="text-sm text-gray-600 dark:text-gray-400">
          [{address.postalCode}] {address.address1}
          {address.address2 && ` ${address.address2}`}
        </p>
        <p className="text-xs text-gray-500 dark:text-gray-400">
          통관부호: {address.customsCode}
        </p>
      </div>
    </div>
  );
}
