"use client";

import { formatDate } from "@/lib/utils";
import { StatusBadge } from "@/components/ui";
import { ArrowRight } from "lucide-react";

interface TimelineEntry {
  fromStatus?: string | null;
  toStatus: string;
  changedBy: string;
  changedByName?: string;
  note?: string | null;
  createdAt: string;
}

interface OrderTimelineProps {
  history: TimelineEntry[];
}

export function OrderTimeline({ history }: OrderTimelineProps) {
  if (!history.length) {
    return <p className="text-sm text-gray-500 dark:text-gray-400">상태 변경 이력이 없습니다.</p>;
  }

  return (
    <div className="relative">
      {/* Vertical line */}
      <div className="absolute left-4 top-2 bottom-2 w-0.5 bg-gray-200 dark:bg-gray-700" />

      <div className="space-y-4">
        {history.map((entry, i) => (
          <div key={i} className="relative flex gap-4 pl-10">
            {/* Dot */}
            <div className="absolute left-2.5 top-1.5 w-3 h-3 rounded-full bg-blue-600 ring-2 ring-white dark:ring-gray-800" />

            <div className="flex-1 bg-gray-50 dark:bg-gray-800/60 border border-gray-100 dark:border-gray-700 rounded-lg p-3">
              {/* Status change */}
              <div className="flex items-center gap-2 flex-wrap">
                {entry.fromStatus && (
                  <>
                    {/* eslint-disable-next-line @typescript-eslint/no-explicit-any */}
                    <StatusBadge status={entry.fromStatus as any} />
                    <ArrowRight className="w-3 h-3 text-gray-400 flex-shrink-0" />
                  </>
                )}
                {/* eslint-disable-next-line @typescript-eslint/no-explicit-any */}
                <StatusBadge status={entry.toStatus as any} />
              </div>

              {/* Meta */}
              <div className="mt-2 flex items-center gap-3 text-xs text-gray-500 dark:text-gray-400">
                <span>{formatDate(entry.createdAt, "long")}</span>
                <span className="font-medium">{entry.changedByName || entry.changedBy}</span>
              </div>

              {/* Note */}
              {entry.note && (
                <p className="mt-1.5 text-sm text-gray-600 dark:text-gray-300">{entry.note}</p>
              )}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
