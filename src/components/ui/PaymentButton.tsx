"use client";

import { useState } from "react";
import { CreditCard, Loader2 } from "lucide-react";
import { useSiteConfig } from "@/hooks/useSiteConfig";

interface PaymentButtonProps {
  orderId: string;
  orderNumber: string;
  amount: number;
  customerName?: string;
  customerEmail?: string;
  customerPhone?: string;
  onSuccess?: () => void;
}

export function PaymentButton({
  orderId,
  orderNumber,
  amount,
  customerName,
  customerEmail,
  customerPhone,
  onSuccess,
}: PaymentButtonProps) {
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const { siteConfig } = useSiteConfig();

  const handleCardPayment = async () => {
    setLoading(true);
    setError(null);

    try {
      const PortOne = await import("@portone/browser-sdk/v2");

      const storeId = process.env.NEXT_PUBLIC_PORTONE_STORE_ID;
      const channelKey = process.env.NEXT_PUBLIC_PORTONE_CHANNEL_KEY;

      if (!storeId || !channelKey) {
        setError("결제 설정이 올바르지 않습니다. 관리자에게 문의해주세요.");
        setLoading(false);
        return;
      }

      const paymentId = `payment-${orderId}-${Date.now()}`;

      const response = await PortOne.requestPayment({
        storeId,
        channelKey,
        paymentId,
        orderName: `${siteConfig.siteName} 배송대행 - ${orderNumber}`,
        totalAmount: amount,
        currency: "CURRENCY_KRW",
        payMethod: "CARD",
        // 모바일 결제 후 복귀 URL (필수)
        redirectUrl: `${window.location.origin}/orders/${orderId}`,
        // 고객 정보 (PG사별 필요, UX 개선)
        customer: {
          fullName: customerName,
          email: customerEmail,
          phoneNumber: customerPhone,
        },
        // 서버 검증 시 orderId 식별용
        customData: { orderId },
      });

      if (response?.code !== undefined) {
        // 에러 발생 — pgCode/pgMessage 포함하여 표시
        const detail = response.pgMessage || response.message || "결제가 취소되었습니다.";
        setError(detail);
        setLoading(false);
        return;
      }

      // 서버에서 결제 검증
      const verifyRes = await fetch("/api/payments/portone", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ orderId, paymentId }),
      });

      const verifyResult = await verifyRes.json();

      if (verifyResult.success) {
        onSuccess?.();
      } else {
        setError(verifyResult.error?.message || "결제 검증에 실패했습니다.");
      }
    } catch (err) {
      console.error("Payment error:", err);
      setError("결제 처리 중 오류가 발생했습니다.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="space-y-3">
      <p className="text-sm font-medium text-gray-700 dark:text-gray-300">결제 방법 선택</p>

      {error && (
        <div className="bg-red-50 dark:bg-red-900/20 border border-red-200 dark:border-red-800 rounded-lg p-3">
          <p className="text-sm text-red-600 dark:text-red-400">{error}</p>
        </div>
      )}

      <div className="flex gap-2">
        <button
          onClick={handleCardPayment}
          disabled={loading}
          className="flex-1 flex items-center justify-center gap-2 px-4 py-3 bg-blue-600 hover:bg-blue-700 text-white rounded-lg text-sm font-medium transition-colors disabled:opacity-50"
        >
          {loading ? (
            <Loader2 className="w-4 h-4 animate-spin" />
          ) : (
            <CreditCard className="w-4 h-4" />
          )}
          {loading ? "결제 진행 중..." : `카드 결제 (${amount.toLocaleString()}원)`}
        </button>
      </div>

      <p className="text-xs text-gray-500 dark:text-gray-400 text-center">
        무통장 입금은 위의 계좌 정보로 직접 입금해주세요
      </p>
    </div>
  );
}
