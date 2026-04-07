"use client";

import { Clock } from "lucide-react";
import { ORDER_STATUS_LABELS, ORDER_STATUS_COLORS } from "@/types";
import { formatDate } from "@/lib/utils";
import { OrderDetailData } from "./types";

interface StatusHistoryProps {
  history: OrderDetailData["statusHistory"];
}

export default function StatusHistory({ history }: StatusHistoryProps) {
  return (
    <div className="bg-white dark:bg-gray-800 rounded-xl shadow-sm border dark:border-gray-700">
      <div className="px-6 py-4 border-b dark:border-gray-700 flex items-center gap-2">
        <Clock className="w-5 h-5 text-gray-600 dark:text-gray-400" />
        <h2 className="font-semibold text-gray-900 dark:text-white">진행 이력</h2>
      </div>
      <div className="p-6">
        {history.length === 0 ? (
          <p className="text-sm text-gray-400">이력이 없습니다.</p>
        ) : (
          <div className="space-y-3">
            {history.map((h) => (
              <div key={h.id} className="flex items-start gap-3">
                <div className="w-2 h-2 rounded-full bg-blue-500 mt-2 flex-shrink-0" />
                <div className="flex-1">
                  <div className="flex items-center gap-2 flex-wrap">
                    {h.fromStatus && (
                      <>
                        <span className={`text-xs px-2 py-0.5 rounded-full ${ORDER_STATUS_COLORS[h.fromStatus]}`}>
                          {ORDER_STATUS_LABELS[h.fromStatus]}
                        </span>
                        <span className="text-gray-400">→</span>
                      </>
                    )}
                    <span className={`text-xs px-2 py-0.5 rounded-full ${ORDER_STATUS_COLORS[h.toStatus]}`}>
                      {ORDER_STATUS_LABELS[h.toStatus]}
                    </span>
                  </div>
                  {h.note && (
                    <p className="text-sm text-gray-600 dark:text-gray-400 mt-1">{h.note}</p>
                  )}
                  <p className="text-xs text-gray-400 dark:text-gray-500 mt-0.5">
                    {formatDate(h.createdAt, "long")}
                  </p>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
