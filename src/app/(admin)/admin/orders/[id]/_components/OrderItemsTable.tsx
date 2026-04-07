"use client";

import { Package } from "lucide-react";
import { formatCurrency } from "@/lib/utils";
import { OrderDetailData } from "./types";

interface OrderItemsTableProps {
  items: OrderDetailData["items"];
  declaredValue: number;
}

export default function OrderItemsTable({ items, declaredValue }: OrderItemsTableProps) {
  return (
    <div className="bg-white dark:bg-gray-800 rounded-xl shadow-sm border dark:border-gray-700 overflow-hidden">
      <div className="px-6 py-4 border-b dark:border-gray-700 flex items-center gap-2">
        <Package className="w-5 h-5 text-gray-600 dark:text-gray-400" />
        <h2 className="font-semibold text-gray-900 dark:text-white">상품 정보</h2>
        <span className="text-sm text-gray-500 dark:text-gray-400">({items.length}건)</span>
      </div>
      <div className="overflow-x-auto">
        <table className="w-full">
          <thead className="bg-gray-50 dark:bg-gray-700">
            <tr>
              <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 dark:text-gray-400">상품명</th>
              <th className="px-4 py-3 text-center text-xs font-medium text-gray-500 dark:text-gray-400">카테고리</th>
              <th className="px-4 py-3 text-center text-xs font-medium text-gray-500 dark:text-gray-400">수량</th>
              <th className="px-4 py-3 text-right text-xs font-medium text-gray-500 dark:text-gray-400">단가</th>
              <th className="px-4 py-3 text-right text-xs font-medium text-gray-500 dark:text-gray-400">소계</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-gray-200 dark:divide-gray-700">
            {items.map((item) => (
              <tr key={item.id}>
                <td className="px-4 py-3">
                  <p className="text-sm font-medium text-gray-900 dark:text-white">{item.productNameKo}</p>
                  <p className="text-xs text-gray-500 dark:text-gray-400">{item.productNameEn}</p>
                </td>
                <td className="px-4 py-3 text-center text-sm text-gray-600 dark:text-gray-400">{item.category}</td>
                <td className="px-4 py-3 text-center text-sm text-gray-900 dark:text-white">{item.quantity}</td>
                <td className="px-4 py-3 text-right text-sm text-gray-900 dark:text-white">
                  {formatCurrency(item.unitPrice, "CNY")}
                </td>
                <td className="px-4 py-3 text-right text-sm font-medium text-gray-900 dark:text-white">
                  {formatCurrency(item.unitPrice * item.quantity, "CNY")}
                </td>
              </tr>
            ))}
          </tbody>
          <tfoot>
            <tr className="bg-gray-50 dark:bg-gray-700">
              <td colSpan={4} className="px-4 py-3 text-right text-sm font-semibold text-gray-900 dark:text-white">
                신고금액 합계
              </td>
              <td className="px-4 py-3 text-right text-sm font-bold text-gray-900 dark:text-white">
                {formatCurrency(declaredValue, "CNY")}
              </td>
            </tr>
          </tfoot>
        </table>
      </div>
    </div>
  );
}
