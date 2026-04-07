"use client";

import { CreditCard } from "lucide-react";
import { Card, CardBody } from "@/components/ui";

export interface PaymentSettings {
  bankName: string;
  accountNumber: string;
  accountHolder: string;
  autoPaymentReminder: boolean;
  reminderDays: number;
}

interface PaymentsTabProps {
  payments: PaymentSettings;
  setPayments: (value: PaymentSettings) => void;
}

export function PaymentsTab({ payments, setPayments }: PaymentsTabProps) {
  return (
    <Card>
      <CardBody>
        <h2 className="text-lg font-semibold text-gray-900 mb-6">
          <CreditCard className="w-5 h-5 inline mr-2" />
          결제 계좌 정보
        </h2>

        <div className="space-y-4">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">
                은행명
              </label>
              <select
                value={payments.bankName}
                onChange={(e) =>
                  setPayments({ ...payments, bankName: e.target.value })
                }
                className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
              >
                <option value="신한은행">신한은행</option>
                <option value="국민은행">국민은행</option>
                <option value="우리은행">우리은행</option>
                <option value="하나은행">하나은행</option>
                <option value="기업은행">기업은행</option>
                <option value="농협은행">농협은행</option>
              </select>
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">
                계좌번호
              </label>
              <input
                type="text"
                value={payments.accountNumber}
                onChange={(e) =>
                  setPayments({ ...payments, accountNumber: e.target.value })
                }
                className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
              />
            </div>
            <div className="md:col-span-2">
              <label className="block text-sm font-medium text-gray-700 mb-1">
                예금주
              </label>
              <input
                type="text"
                value={payments.accountHolder}
                onChange={(e) =>
                  setPayments({ ...payments, accountHolder: e.target.value })
                }
                className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
              />
            </div>
          </div>

          <div className="border-t pt-6 mt-6">
            <h3 className="text-sm font-medium text-gray-900 mb-4">결제 알림</h3>
            <div className="space-y-4">
              <label className="flex items-center justify-between">
                <div>
                  <p className="text-sm font-medium text-gray-700">
                    자동 결제 안내 발송
                  </p>
                  <p className="text-xs text-gray-500">
                    결제 대기 주문에 대해 자동으로 안내 메일을 발송합니다
                  </p>
                </div>
                <input
                  type="checkbox"
                  checked={payments.autoPaymentReminder}
                  onChange={(e) =>
                    setPayments({
                      ...payments,
                      autoPaymentReminder: e.target.checked,
                    })
                  }
                  className="h-4 w-4 text-blue-600 focus:ring-blue-500 border-gray-300 rounded"
                />
              </label>

              {payments.autoPaymentReminder && (
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">
                    안내 발송 후 재발송 간격 (일)
                  </label>
                  <input
                    type="number"
                    value={payments.reminderDays}
                    onChange={(e) =>
                      setPayments({
                        ...payments,
                        reminderDays: parseInt(e.target.value) || 3,
                      })
                    }
                    min="1"
                    max="14"
                    className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
                  />
                </div>
              )}
            </div>
          </div>
        </div>
      </CardBody>
    </Card>
  );
}
