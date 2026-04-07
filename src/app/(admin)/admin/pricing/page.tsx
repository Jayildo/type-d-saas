"use client";

import { useState, useEffect, useCallback } from "react";
import {
  DollarSign,
  Plus,
  Edit2,
  RefreshCw,
  Users,
  ToggleLeft,
  ToggleRight,
  Loader2,
} from "lucide-react";
import {
  Button,
  Card,
  CardBody,
  Badge,
  Input,
  Modal,
  ModalBody,
  ModalFooter,
  Alert,
} from "@/components/ui";
import { formatCurrency } from "@/lib/utils";

interface PricingTier {
  id: string;
  name: string;
  description: string | null;
  purchaseFeeRate: number;
  storageDiscount: number;
  shippingDiscount: number;
  paymentTermDays: number;
  creditLimit: number | null;
  isActive: boolean;
  userCount: number;
  createdAt: string;
  updatedAt: string;
}

interface TierForm {
  name: string;
  description: string;
  purchaseFeeRate: string;
  storageDiscount: string;
  shippingDiscount: string;
  paymentTermDays: string;
  creditLimit: string;
}

const emptyForm: TierForm = {
  name: "",
  description: "",
  purchaseFeeRate: "0",
  storageDiscount: "0",
  shippingDiscount: "0",
  paymentTermDays: "0",
  creditLimit: "",
};

function formatPercent(rate: number): string {
  return `${(rate * 100).toFixed(1)}%`;
}

export default function PricingPage() {
  const [tiers, setTiers] = useState<PricingTier[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [showModal, setShowModal] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [form, setForm] = useState<TierForm>(emptyForm);
  const [submitting, setSubmitting] = useState(false);
  const [toggling, setToggling] = useState<string | null>(null);

  const fetchTiers = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const res = await fetch("/api/pricing-tiers?activeOnly=false");
      const data = await res.json();
      if (data.success) {
        setTiers(data.data);
      } else {
        setError(data.error?.message || "요금제 목록을 불러오는데 실패했습니다.");
      }
    } catch {
      setError("요금제 목록을 불러오는데 실패했습니다.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchTiers();
  }, [fetchTiers]);

  const activeTiers = tiers.filter((t) => t.isActive);
  const inactiveTiers = tiers.filter((t) => !t.isActive);
  const totalUsers = tiers.reduce((sum, t) => sum + t.userCount, 0);

  const openCreateModal = () => {
    setEditingId(null);
    setForm(emptyForm);
    setShowModal(true);
  };

  const openEditModal = (tier: PricingTier) => {
    setEditingId(tier.id);
    setForm({
      name: tier.name,
      description: tier.description || "",
      purchaseFeeRate: String(tier.purchaseFeeRate),
      storageDiscount: String(tier.storageDiscount),
      shippingDiscount: String(tier.shippingDiscount),
      paymentTermDays: String(tier.paymentTermDays),
      creditLimit: tier.creditLimit !== null ? String(tier.creditLimit) : "",
    });
    setShowModal(true);
  };

  const handleSubmit = async () => {
    if (!form.name.trim()) {
      setError("요금제 이름을 입력해주세요.");
      return;
    }
    setSubmitting(true);
    setError("");
    try {
      const payload = {
        name: form.name.trim(),
        description: form.description.trim() || null,
        purchaseFeeRate: Number(form.purchaseFeeRate) || 0,
        storageDiscount: Number(form.storageDiscount) || 0,
        shippingDiscount: Number(form.shippingDiscount) || 0,
        paymentTermDays: Number(form.paymentTermDays) || 0,
        creditLimit: form.creditLimit ? Number(form.creditLimit) : null,
      };

      const url = editingId
        ? `/api/pricing-tiers/${editingId}`
        : "/api/pricing-tiers";
      const method = editingId ? "PATCH" : "POST";

      const res = await fetch(url, {
        method,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const data = await res.json();

      if (data.success) {
        setShowModal(false);
        fetchTiers();
      } else {
        setError(data.error?.message || "저장에 실패했습니다.");
      }
    } catch {
      setError("요금제 저장 중 오류가 발생했습니다.");
    } finally {
      setSubmitting(false);
    }
  };

  const handleToggleActive = async (tier: PricingTier) => {
    setToggling(tier.id);
    setError("");
    try {
      if (tier.isActive) {
        // Deactivate via DELETE (soft delete)
        const res = await fetch(`/api/pricing-tiers/${tier.id}`, {
          method: "DELETE",
        });
        const data = await res.json();
        if (data.success) {
          fetchTiers();
        } else {
          setError(data.error?.message || "비활성화에 실패했습니다.");
        }
      } else {
        // Reactivate via PATCH
        const res = await fetch(`/api/pricing-tiers/${tier.id}`, {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ isActive: true }),
        });
        const data = await res.json();
        if (data.success) {
          fetchTiers();
        } else {
          setError(data.error?.message || "활성화에 실패했습니다.");
        }
      }
    } catch {
      setError("상태 변경 중 오류가 발생했습니다.");
    } finally {
      setToggling(null);
    }
  };

  const updateField = (field: keyof TierForm, value: string) => {
    setForm((prev) => ({ ...prev, [field]: value }));
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">요금 설정</h1>
          <p className="text-gray-500 mt-1">
            고객 등급별 요금제를 관리합니다
          </p>
        </div>
        <div className="flex gap-2">
          <Button variant="outline" onClick={fetchTiers} disabled={loading}>
            <RefreshCw
              className={`w-4 h-4 mr-1 ${loading ? "animate-spin" : ""}`}
            />
            새로고침
          </Button>
          <Button onClick={openCreateModal}>
            <Plus className="w-4 h-4 mr-1" />
            요금제 추가
          </Button>
        </div>
      </div>

      {error && <Alert variant="error">{error}</Alert>}

      {/* Summary Cards */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        <Card>
          <CardBody className="text-center">
            <DollarSign className="w-8 h-8 mx-auto text-blue-500 mb-2" />
            <p className="text-2xl font-bold text-gray-900">{tiers.length}</p>
            <p className="text-sm text-gray-500">전체 요금제</p>
          </CardBody>
        </Card>
        <Card>
          <CardBody className="text-center">
            <div className="w-8 h-8 mx-auto bg-green-100 rounded-full flex items-center justify-center mb-2">
              <ToggleRight className="w-5 h-5 text-green-600" />
            </div>
            <p className="text-2xl font-bold text-gray-900">
              {activeTiers.length}
            </p>
            <p className="text-sm text-gray-500">활성</p>
          </CardBody>
        </Card>
        <Card>
          <CardBody className="text-center">
            <div className="w-8 h-8 mx-auto bg-gray-100 rounded-full flex items-center justify-center mb-2">
              <ToggleLeft className="w-5 h-5 text-gray-400" />
            </div>
            <p className="text-2xl font-bold text-gray-900">
              {inactiveTiers.length}
            </p>
            <p className="text-sm text-gray-500">비활성</p>
          </CardBody>
        </Card>
        <Card>
          <CardBody className="text-center">
            <Users className="w-8 h-8 mx-auto text-purple-500 mb-2" />
            <p className="text-2xl font-bold text-gray-900">{totalUsers}</p>
            <p className="text-sm text-gray-500">총 사용자</p>
          </CardBody>
        </Card>
      </div>

      {/* Tiers Table */}
      {loading ? (
        <div className="text-center py-12">
          <Loader2 className="w-8 h-8 animate-spin mx-auto text-gray-400" />
          <p className="text-sm text-gray-500 mt-2">로딩 중...</p>
        </div>
      ) : tiers.length === 0 ? (
        <Card>
          <CardBody className="text-center py-12">
            <DollarSign className="w-12 h-12 text-gray-300 mx-auto mb-3" />
            <p className="text-gray-500">등록된 요금제가 없습니다.</p>
            <Button className="mt-4" onClick={openCreateModal}>
              <Plus className="w-4 h-4 mr-1" />
              첫 요금제 추가
            </Button>
          </CardBody>
        </Card>
      ) : (
        <Card>
          <div className="overflow-x-auto">
            <table className="w-full">
              <thead>
                <tr className="border-b border-gray-200 bg-gray-50">
                  <th className="text-left py-3 px-4 text-sm font-medium text-gray-500">
                    요금제명
                  </th>
                  <th className="text-right py-3 px-4 text-sm font-medium text-gray-500">
                    구매수수료
                  </th>
                  <th className="text-right py-3 px-4 text-sm font-medium text-gray-500">
                    보관할인
                  </th>
                  <th className="text-right py-3 px-4 text-sm font-medium text-gray-500">
                    배송할인
                  </th>
                  <th className="text-right py-3 px-4 text-sm font-medium text-gray-500">
                    결제기한
                  </th>
                  <th className="text-right py-3 px-4 text-sm font-medium text-gray-500">
                    신용한도
                  </th>
                  <th className="text-right py-3 px-4 text-sm font-medium text-gray-500">
                    사용자
                  </th>
                  <th className="text-center py-3 px-4 text-sm font-medium text-gray-500">
                    상태
                  </th>
                  <th className="text-center py-3 px-4 text-sm font-medium text-gray-500">
                    액션
                  </th>
                </tr>
              </thead>
              <tbody>
                {tiers.map((tier) => (
                  <tr
                    key={tier.id}
                    className={`border-b border-gray-100 hover:bg-gray-50 ${
                      !tier.isActive ? "opacity-60" : ""
                    }`}
                  >
                    <td className="py-3 px-4">
                      <div>
                        <p className="text-sm font-medium text-gray-900">
                          {tier.name}
                        </p>
                        {tier.description && (
                          <p className="text-xs text-gray-500 mt-0.5">
                            {tier.description}
                          </p>
                        )}
                      </div>
                    </td>
                    <td className="py-3 px-4 text-sm text-gray-900 text-right">
                      {formatPercent(tier.purchaseFeeRate)}
                    </td>
                    <td className="py-3 px-4 text-sm text-gray-900 text-right">
                      {formatPercent(tier.storageDiscount)}
                    </td>
                    <td className="py-3 px-4 text-sm text-gray-900 text-right">
                      {formatPercent(tier.shippingDiscount)}
                    </td>
                    <td className="py-3 px-4 text-sm text-gray-900 text-right">
                      {tier.paymentTermDays}일
                    </td>
                    <td className="py-3 px-4 text-sm text-gray-900 text-right">
                      {tier.creditLimit !== null
                        ? formatCurrency(tier.creditLimit)
                        : "-"}
                    </td>
                    <td className="py-3 px-4 text-sm text-gray-900 text-right">
                      {tier.userCount}명
                    </td>
                    <td className="py-3 px-4 text-center">
                      <Badge
                        className={
                          tier.isActive
                            ? "bg-green-100 text-green-700"
                            : "bg-gray-100 text-gray-500"
                        }
                      >
                        {tier.isActive ? "활성" : "비활성"}
                      </Badge>
                    </td>
                    <td className="py-3 px-4">
                      <div className="flex items-center justify-center gap-1">
                        <Button
                          variant="ghost"
                          size="sm"
                          onClick={() => openEditModal(tier)}
                          title="수정"
                        >
                          <Edit2 className="w-4 h-4" />
                        </Button>
                        <Button
                          variant="ghost"
                          size="sm"
                          onClick={() => handleToggleActive(tier)}
                          disabled={toggling === tier.id}
                          title={tier.isActive ? "비활성화" : "활성화"}
                        >
                          {toggling === tier.id ? (
                            <Loader2 className="w-4 h-4 animate-spin" />
                          ) : tier.isActive ? (
                            <ToggleRight className="w-4 h-4 text-green-600" />
                          ) : (
                            <ToggleLeft className="w-4 h-4 text-gray-400" />
                          )}
                        </Button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Card>
      )}

      {/* Create/Edit Modal */}
      {showModal && (
        <Modal
          isOpen={showModal}
          onClose={() => setShowModal(false)}
          title={editingId ? "요금제 수정" : "요금제 추가"}
        >
          <ModalBody className="space-y-4">
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">
                요금제 이름 *
              </label>
              <Input
                value={form.name}
                onChange={(e) => updateField("name", e.target.value)}
                placeholder="예: VIP 등급"
              />
            </div>

            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">
                설명
              </label>
              <Input
                value={form.description}
                onChange={(e) => updateField("description", e.target.value)}
                placeholder="요금제에 대한 설명"
              />
            </div>

            <div className="grid grid-cols-2 gap-4">
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  구매수수료율 (소수, 예: 0.05 = 5%)
                </label>
                <Input
                  type="number"
                  step="0.001"
                  min="0"
                  max="1"
                  value={form.purchaseFeeRate}
                  onChange={(e) =>
                    updateField("purchaseFeeRate", e.target.value)
                  }
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  보관할인율 (소수, 예: 0.1 = 10%)
                </label>
                <Input
                  type="number"
                  step="0.001"
                  min="0"
                  max="1"
                  value={form.storageDiscount}
                  onChange={(e) =>
                    updateField("storageDiscount", e.target.value)
                  }
                />
              </div>
            </div>

            <div className="grid grid-cols-2 gap-4">
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  배송할인율 (소수, 예: 0.15 = 15%)
                </label>
                <Input
                  type="number"
                  step="0.001"
                  min="0"
                  max="1"
                  value={form.shippingDiscount}
                  onChange={(e) =>
                    updateField("shippingDiscount", e.target.value)
                  }
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  결제 기한 (일)
                </label>
                <Input
                  type="number"
                  min="0"
                  value={form.paymentTermDays}
                  onChange={(e) =>
                    updateField("paymentTermDays", e.target.value)
                  }
                />
              </div>
            </div>

            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">
                신용 한도 (원, 비워두면 제한 없음)
              </label>
              <Input
                type="number"
                min="0"
                value={form.creditLimit}
                onChange={(e) => updateField("creditLimit", e.target.value)}
                placeholder="제한 없음"
              />
            </div>
          </ModalBody>
          <ModalFooter>
            <Button variant="outline" onClick={() => setShowModal(false)}>
              취소
            </Button>
            <Button onClick={handleSubmit} disabled={submitting}>
              {submitting ? "저장 중..." : editingId ? "수정" : "추가"}
            </Button>
          </ModalFooter>
        </Modal>
      )}
    </div>
  );
}
