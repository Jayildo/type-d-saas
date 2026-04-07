"use client";

import { AlertCircle, CheckCircle } from "lucide-react";
import { getCustomsInfo } from "@/lib/customs";

interface CustomsAlertProps {
  declaredValueCNY: number;
  className?: string;
}

export function CustomsAlert({ declaredValueCNY, className = "" }: CustomsAlertProps) {
  if (declaredValueCNY <= 0) return null;

  const info = getCustomsInfo(declaredValueCNY);

  if (info.isDutyFree) {
    return (
      <div className={`flex items-start gap-2 bg-green-50 dark:bg-green-900/20 border border-green-200 dark:border-green-800 rounded-lg p-3 ${className}`}>
        <CheckCircle className="w-4 h-4 text-green-600 dark:text-green-400 flex-shrink-0 mt-0.5" />
        <div>
          <p className="text-sm font-medium text-green-700 dark:text-green-300">면세 예상</p>
          <p className="text-xs text-green-600 dark:text-green-400 mt-0.5">{info.message}</p>
        </div>
      </div>
    );
  }

  return (
    <div className={`flex items-start gap-2 bg-amber-50 dark:bg-amber-900/20 border border-amber-200 dark:border-amber-800 rounded-lg p-3 ${className}`}>
      <AlertCircle className="w-4 h-4 text-amber-600 dark:text-amber-400 flex-shrink-0 mt-0.5" />
      <div>
        <p className="text-sm font-medium text-amber-700 dark:text-amber-300">관세 부과 예상</p>
        <p className="text-xs text-amber-600 dark:text-amber-400 mt-0.5">{info.message}</p>
      </div>
    </div>
  );
}
