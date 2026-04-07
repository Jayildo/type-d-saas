"use client";

import { useState } from "react";
import { useParams, useRouter } from "next/navigation";
import useSWR from "swr";
import { AlertCircle, Loader2 } from "lucide-react";
import { Button, useToast } from "@/components/ui";
import { OrderStatus } from "@/types";
import { OrderDetailData, NEXT_STATUS_MAP, PREV_STATUS_MAP } from "./_components/types";
import OrderDetailHeader from "./_components/OrderDetailHeader";
import OrderProgressBar from "./_components/OrderProgressBar";
import OrderItemsTable from "./_components/OrderItemsTable";
import InspectionInfo from "./_components/InspectionInfo";
import StatusHistory from "./_components/StatusHistory";
import CustomerInfoCard from "./_components/CustomerInfoCard";
import ShippingInfoCard from "./_components/ShippingInfoCard";
import AddressCard from "./_components/AddressCard";
import PaymentInfoCard from "./_components/PaymentInfoCard";
import NotesCard from "./_components/NotesCard";
import StatusChangeModal from "./_components/StatusChangeModal";
import PaymentConfirmModal from "./_components/PaymentConfirmModal";
import RevertModal from "./_components/RevertModal";
import PricingModal from "./_components/PricingModal";
import RefundModal from "./_components/RefundModal";

export default function AdminOrderDetailPage() {
  const params = useParams();
  const router = useRouter();
  const id = params.id as string;
  const toast = useToast();

  const { data: json, error: fetchError, isLoading, mutate } = useSWR<{
    success: boolean;
    data: OrderDetailData;
  }>(`/api/admin/orders/${id}`);

  const [statusModalOpen, setStatusModalOpen] = useState(false);
  const [targetStatus, setTargetStatus] = useState<OrderStatus | null>(null);
  const [statusNote, setStatusNote] = useState("");
  const [updating, setUpdating] = useState(false);

  const [paymentModalOpen, setPaymentModalOpen] = useState(false);
  const [depositorName, setDepositorName] = useState("");
  const [confirmingPayment, setConfirmingPayment] = useState(false);

  const [pricingModalOpen, setPricingModalOpen] = useState(false);
  const [shippingFeeInput, setShippingFeeInput] = useState("");
  const [extraServiceFeeInput, setExtraServiceFeeInput] = useState("");
  const [settingPrice, setSettingPrice] = useState(false);

  const [revertModalOpen, setRevertModalOpen] = useState(false);
  const [revertReason, setRevertReason] = useState("");
  const [reverting, setReverting] = useState(false);

  const [refundModalOpen, setRefundModalOpen] = useState(false);
  const [refundReason, setRefundReason] = useState("");
  const [refunding, setRefunding] = useState(false);

  const order = json?.data ?? null;
  const error = fetchError?.message || (json && !json.success ? "데이터를 불러올 수 없습니다." : null);

  const handleStatusChange = (newStatus: OrderStatus) => {
    if (order?.status === OrderStatus.INSPECTED && newStatus === OrderStatus.PAYMENT_PENDING) {
      setShippingFeeInput("");
      setExtraServiceFeeInput("");
      setPricingModalOpen(true);
      return;
    }
    setTargetStatus(newStatus);
    setStatusNote("");
    setStatusModalOpen(true);
  };

  const confirmStatusChange = async () => {
    if (!targetStatus) return;
    setUpdating(true);
    try {
      const res = await fetch(`/api/admin/orders/${id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status: targetStatus, note: statusNote || undefined }),
      });
      const result = await res.json();
      if (result.success) {
        mutate();
        setStatusModalOpen(false);
      } else {
        toast.error(result.error?.message || "상태 변경에 실패했습니다.");
      }
    } catch {
      toast.error("서버 오류가 발생했습니다.");
    } finally {
      setUpdating(false);
    }
  };

  const confirmPayment = async () => {
    if (!depositorName.trim()) {
      toast.warning("입금자명을 입력해주세요.");
      return;
    }
    setConfirmingPayment(true);
    try {
      const res = await fetch(`/api/orders/${id}/confirm-payment`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ depositorName: depositorName.trim() }),
      });
      const result = await res.json();
      if (result.success) {
        mutate();
        setPaymentModalOpen(false);
        setDepositorName("");
      } else {
        toast.error(result.error?.message || "입금 확인에 실패했습니다.");
      }
    } catch {
      toast.error("서버 오류가 발생했습니다.");
    } finally {
      setConfirmingPayment(false);
    }
  };

  const confirmSetPrice = async () => {
    const shippingFee = Number(shippingFeeInput);
    if (!shippingFeeInput || isNaN(shippingFee) || shippingFee < 0) {
      toast.warning("배송비를 올바르게 입력해주세요.");
      return;
    }
    const extraServiceFee = extraServiceFeeInput ? Number(extraServiceFeeInput) : 0;
    if (isNaN(extraServiceFee) || extraServiceFee < 0) {
      toast.warning("부가서비스비를 올바르게 입력해주세요.");
      return;
    }
    setSettingPrice(true);
    try {
      const res = await fetch(`/api/orders/${id}/set-price`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ shippingFee, extraServiceFee }),
      });
      const result = await res.json();
      if (result.success) {
        mutate();
        setPricingModalOpen(false);
      } else {
        toast.error(result.error?.message || "금액 설정에 실패했습니다.");
      }
    } catch {
      toast.error("서버 오류가 발생했습니다.");
    } finally {
      setSettingPrice(false);
    }
  };

  const confirmRevert = async () => {
    setReverting(true);
    try {
      const res = await fetch(`/api/admin/orders/${id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ revert: true, reason: revertReason || undefined }),
      });
      const result = await res.json();
      if (result.success) {
        mutate();
        setRevertModalOpen(false);
        setRevertReason("");
      } else {
        toast.error(result.error?.message || "되돌리기에 실패했습니다.");
      }
    } catch {
      toast.error("서버 오류가 발생했습니다.");
    } finally {
      setReverting(false);
    }
  };

  const confirmRefund = async () => {
    if (!refundReason.trim()) {
      toast.warning("환불 사유를 입력해주세요.");
      return;
    }
    setRefunding(true);
    try {
      const res = await fetch(`/api/orders/${id}/refund`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ reason: refundReason.trim() }),
      });
      const result = await res.json();
      if (result.success) {
        mutate();
        setRefundModalOpen(false);
        setRefundReason("");
      } else {
        toast.error(result.error?.message || "환불 처리에 실패했습니다.");
      }
    } catch {
      toast.error("서버 오류가 발생했습니다.");
    } finally {
      setRefunding(false);
    }
  };

  if (isLoading) {
    return (
      <div className="flex justify-center items-center py-20">
        <Loader2 className="w-8 h-8 animate-spin text-blue-600" />
      </div>
    );
  }

  if (error || !order) {
    return (
      <div className="p-6 max-w-5xl mx-auto">
        <div className="bg-red-50 dark:bg-red-900/20 border border-red-200 dark:border-red-800 rounded-xl p-6 text-center">
          <AlertCircle className="w-10 h-10 text-red-400 mx-auto mb-3" />
          <p className="text-red-700 dark:text-red-400 font-medium">{error || "주문을 찾을 수 없습니다."}</p>
          <Button variant="secondary" className="mt-4" onClick={() => router.push("/admin/orders")}>
            목록으로 돌아가기
          </Button>
        </div>
      </div>
    );
  }

  const nextStatus = NEXT_STATUS_MAP[order.status];
  const prevStatus = PREV_STATUS_MAP[order.status];
  const isRevertible = !!prevStatus;
  const isFinalOrCancelled =
    order.status === OrderStatus.DELIVERED ||
    order.status === OrderStatus.CANCELLED ||
    order.status === OrderStatus.REFUNDED;

  return (
    <div className="p-6 max-w-7xl mx-auto space-y-6">
      <OrderDetailHeader
        order={order}
        nextStatus={nextStatus}
        isRevertible={isRevertible}
        isFinalOrCancelled={isFinalOrCancelled}
        onBack={() => router.push("/admin/orders")}
        onStatusChange={handleStatusChange}
        onPaymentConfirm={() => { setDepositorName(""); setPaymentModalOpen(true); }}
        onRevert={() => { setRevertReason(""); setRevertModalOpen(true); }}
        onRefund={() => { setRefundReason(""); setRefundModalOpen(true); }}
        onCancel={() => handleStatusChange(OrderStatus.CANCELLED)}
        onSetPrice={() => { setShippingFeeInput(""); setExtraServiceFeeInput(""); setPricingModalOpen(true); }}
      />

      <OrderProgressBar currentStatus={order.status} />

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="lg:col-span-2 space-y-6">
          <OrderItemsTable items={order.items} declaredValue={order.declaredValue} />
          {order.inspection && <InspectionInfo inspection={order.inspection} />}
          <StatusHistory history={order.statusHistory} />
        </div>

        <div className="space-y-6">
          <CustomerInfoCard user={order.user} />
          <ShippingInfoCard order={order} />
          {order.address && <AddressCard address={order.address} />}
          <PaymentInfoCard
            order={order}
            onSetPrice={() => { setShippingFeeInput(""); setExtraServiceFeeInput(""); setPricingModalOpen(true); }}
          />
          {(order.customerNote || order.internalNote) && (
            <NotesCard customerNote={order.customerNote} internalNote={order.internalNote} />
          )}
        </div>
      </div>

      <StatusChangeModal
        isOpen={statusModalOpen}
        onClose={() => setStatusModalOpen(false)}
        order={order}
        targetStatus={targetStatus}
        note={statusNote}
        onNoteChange={setStatusNote}
        onConfirm={confirmStatusChange}
        isUpdating={updating}
      />

      <PaymentConfirmModal
        isOpen={paymentModalOpen}
        onClose={() => setPaymentModalOpen(false)}
        order={order}
        depositorName={depositorName}
        onDepositorChange={setDepositorName}
        onConfirm={confirmPayment}
        isConfirming={confirmingPayment}
      />

      <RevertModal
        isOpen={revertModalOpen}
        onClose={() => setRevertModalOpen(false)}
        order={order}
        prevStatus={prevStatus}
        reason={revertReason}
        onReasonChange={setRevertReason}
        onConfirm={confirmRevert}
        isReverting={reverting}
      />

      <PricingModal
        isOpen={pricingModalOpen}
        onClose={() => setPricingModalOpen(false)}
        order={order}
        shippingFeeInput={shippingFeeInput}
        extraServiceFeeInput={extraServiceFeeInput}
        onShippingFeeChange={setShippingFeeInput}
        onExtraServiceFeeChange={setExtraServiceFeeInput}
        onConfirm={confirmSetPrice}
        isSettingPrice={settingPrice}
      />

      <RefundModal
        isOpen={refundModalOpen}
        onClose={() => setRefundModalOpen(false)}
        order={order}
        reason={refundReason}
        onReasonChange={setRefundReason}
        onConfirm={confirmRefund}
        isRefunding={refunding}
      />
    </div>
  );
}
