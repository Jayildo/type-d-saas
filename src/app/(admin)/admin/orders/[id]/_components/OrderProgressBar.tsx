"use client";

import { CheckCircle } from "lucide-react";
import { OrderStatus, ORDER_STATUS_LABELS } from "@/types";
import { STATUS_STEPS } from "./types";

interface OrderProgressBarProps {
  currentStatus: OrderStatus;
}

export default function OrderProgressBar({ currentStatus }: OrderProgressBarProps) {
  const currentStepIndex = STATUS_STEPS.indexOf(currentStatus);

  return (
    <div className="bg-white dark:bg-gray-800 rounded-xl shadow-sm border dark:border-gray-700 p-6">
      <h2 className="text-sm font-semibold text-gray-700 dark:text-gray-300 mb-4">진행 상태</h2>
      <div className="flex items-center overflow-x-auto pb-2">
        {STATUS_STEPS.map((step, i) => {
          const isCompleted = currentStepIndex >= 0 && i < currentStepIndex;
          const isCurrent = i === currentStepIndex;
          return (
            <div key={step} className="flex items-center flex-shrink-0">
              <div className="flex flex-col items-center">
                <div
                  className={`w-8 h-8 rounded-full flex items-center justify-center text-xs font-bold ${
                    isCurrent
                      ? "bg-blue-600 text-white"
                      : isCompleted
                        ? "bg-green-500 text-white"
                        : "bg-gray-200 dark:bg-gray-600 text-gray-500 dark:text-gray-400"
                  }`}
                >
                  {isCompleted ? (
                    <CheckCircle className="w-4 h-4" />
                  ) : (
                    i + 1
                  )}
                </div>
                <span
                  className={`text-xs mt-1 whitespace-nowrap ${
                    isCurrent
                      ? "text-blue-600 dark:text-blue-400 font-semibold"
                      : "text-gray-400 dark:text-gray-500"
                  }`}
                >
                  {ORDER_STATUS_LABELS[step]}
                </span>
              </div>
              {i < STATUS_STEPS.length - 1 && (
                <div
                  className={`w-8 h-0.5 mx-1 ${
                    isCompleted ? "bg-green-500" : "bg-gray-200 dark:bg-gray-600"
                  }`}
                />
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}
