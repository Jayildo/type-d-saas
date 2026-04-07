"use client";

import { useState, useEffect, useCallback } from "react";
import {
  Calculator,
  Plus,
  Edit2,
  Trash2,
  Package,
  Warehouse,
  ShoppingCart,
} from "lucide-react";
import { Button, Input, Card, CardBody, Alert, Badge, Modal, ModalBody, ModalFooter } from "@/components/ui";
import { ConfirmDialog } from "@/components/ui/ConfirmDialog";
import { formatCurrency } from "@/lib/utils";

const TIER_TYPE_INFO: Record<string, { label: string; color: string; icon: React.ElementType }> = {
  STORAGE: { label: "보관료", color: "bg-blue-100 text-blue-700", icon: Warehouse },
  OUTBOUND: { label: "출고 수수료", color: "bg-green-100 text-green-700", icon: Package },
  PURCHASE: { label: "구매대행", color: "bg-purple-100 text-purple-700", icon: ShoppingCart },
};

interface PricingTierItem {
  id: string;
  type: string;
  name: string;
  description: string | null;
  minValue: number;
  maxValue: number | null;
  basePrice: number;
  unitPrice: number;
  unit: string;
  freeDays: number;
  currency: string;
  isActive: boolean;
  priority: number;
  createdAt: string;
  updatedAt: string;
}

const emptyForm = {
  type: "STORAGE",
  name: "",
  description: "",
  minValue: "0",
  maxValue: "",
  basePrice: "0",
  unitPrice: "0",
  unit: "CBM",
  freeDays: "7",
  priority: "0",
};

export default function PricingTiersPage() {
  const [tiers, setTiers] = useState<PricingTierItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [typeFilter, setTypeFilter] = useState("");
  const [showModal, setShowModal] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [form, setForm] = useState(emptyForm);
  const [submitting, setSubmitting] = useState(false);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);

  const fetchTiers = useCallback(async () => {
    setLoading(true);
    try {
      const params = new URLSearchParams({ activeOnly: "false" });
      if (typeFilter) params.set("type", typeFilter);
      const res = await fetch(`/api/pricing-tiers?${params}`);
      const data = await res.json();
      if (data.success) setTiers(data.data);
    } catch {
      setError("요금제 목록을 불러오는데 실패했습니다.");
    } finally {
      setLoading(false);
    }
  }, [typeFilter]);

  useEffect(() => {
    fetchTiers();
  }, [fetchTiers]);

  const openCreateModal = () => {
    setEditingId(null);
    setForm(emptyForm);
    setShowModal(true);
  };

  const openEditModal = (tier: PricingTierItem) => {
    setEditingId(tier.id);
    setForm({
      type: tier.type,
      name: tier.name,
      description: tier.description || "",
      minValue: String(tier.minValue),
      maxValue: tier.maxValue ? String(tier.maxValue) : "",
      basePrice: String(tier.basePrice),
      unitPrice: String(tier.unitPrice),
      unit: tier.unit,
      freeDays: String(tier.freeDays),
      priority: String(tier.priority),
    });
    setShowModal(true);
  };

  const handleSubmit = async () => {
    if (!form.name || !form.type) {
      setError("이름과 유형을 입력해주세요.");
      return;
    }
    setSubmitting(true);
    setError("");
    try {
      const payload = {
        type: form.type,
        name: form.name,
        description: form.description || null,
        minValue: Number(form.minValue),
        maxValue: form.maxValue ? Number(form.maxValue) : null,
        basePrice: Number(form.basePrice),
        unitPrice: Number(form.unitPrice),
        unit: form.unit,
        freeDays: Number(form.freeDays),
        priority: Number(form.priority),
      };

      const url = editingId ? `/api/pricing-tiers/${editingId}` : "/api/pricing-tiers";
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
        setError(data.error?.message || "저장 실패");
      }
    } catch {
      setError("요금제 저장 중 오류가 발생했습니다.");
    } finally {
      setSubmitting(false);
    }
  };

  const handleDelete = async (id: string) => {
    try {
      const res = await fetch(`/api/pricing-tiers/${id}`, { method: "DELETE" });
      const data = await res.json();
      if (data.success) {
        fetchTiers();
      } else {
        setError(data.error?.message || "삭제 실패");
      }
    } catch {
      setError("요금제 삭제 중 오류가 발생했습니다.");
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">요금제 관리</h1>
          <p className="text-gray-500 mt-1">보관료, 출고 수수료, 구매대행 수수료 요금 설정</p>
        </div>
        <Button onClick={openCreateModal}>
          <Plus className="w-4 h-4 mr-1" />
          요금제 추가
        </Button>
      </div>

      {error && (
        <Alert variant="error">
          {error}
        </Alert>
      )}

      {/* 유형 필터 */}
      <div className="flex gap-2">
        <Button
          variant={typeFilter === "" ? "primary" : "outline"}
          size="sm"
          onClick={() => setTypeFilter("")}
        >
          전체
        </Button>
        {Object.entries(TIER_TYPE_INFO).map(([key, { label }]) => (
          <Button
            key={key}
            variant={typeFilter === key ? "primary" : "outline"}
            size="sm"
            onClick={() => setTypeFilter(key)}
          >
            {label}
          </Button>
        ))}
      </div>

      {/* 요금제 목록 */}
      {loading ? (
        <div className="text-center py-12 text-gray-500">로딩 중...</div>
      ) : tiers.length === 0 ? (
        <Card>
          <CardBody className="text-center py-12">
            <Calculator className="w-12 h-12 text-gray-300 mx-auto mb-3" />
            <p className="text-gray-500">등록된 요금제가 없습니다.</p>
          </CardBody>
        </Card>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {tiers.map((tier) => {
            const typeInfo = TIER_TYPE_INFO[tier.type] || TIER_TYPE_INFO.STORAGE;
            const TypeIcon = typeInfo.icon;
            return (
              <Card
                key={tier.id}
                className={tier.isActive ? "" : "opacity-60"}
              >
                <CardBody className="space-y-3">
                  <div className="flex items-start justify-between">
                    <div className="flex items-center gap-2">
                      <div className={`p-2 rounded-lg ${typeInfo.color}`}>
                        <TypeIcon className="w-4 h-4" />
                      </div>
                      <div>
                        <div className="font-semibold text-gray-900">{tier.name}</div>
                        <Badge className={typeInfo.color}>{typeInfo.label}</Badge>
                      </div>
                    </div>
                    <div className="flex gap-1">
                      <button
                        onClick={() => openEditModal(tier)}
                        className="p-1.5 text-gray-400 hover:text-blue-600 rounded"
                      >
                        <Edit2 className="w-4 h-4" />
                      </button>
                      <button
                        onClick={() => setConfirmDeleteId(tier.id)}
                        className="p-1.5 text-gray-400 hover:text-red-600 rounded"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  </div>

                  {tier.description && (
                    <p className="text-sm text-gray-500">{tier.description}</p>
                  )}

                  <div className="grid grid-cols-2 gap-2 text-sm">
                    <div className="bg-gray-50 rounded p-2">
                      <div className="text-gray-500">구간</div>
                      <div className="font-medium">
                        {tier.minValue} ~ {tier.maxValue ?? "∞"} {tier.unit}
                      </div>
                    </div>
                    <div className="bg-gray-50 rounded p-2">
                      <div className="text-gray-500">단가</div>
                      <div className="font-medium">
                        {formatCurrency(tier.unitPrice)} / {tier.unit}
                      </div>
                    </div>
                    <div className="bg-gray-50 rounded p-2">
                      <div className="text-gray-500">기본 요금</div>
                      <div className="font-medium">
                        {formatCurrency(tier.basePrice)}
                      </div>
                    </div>
                    <div className="bg-gray-50 rounded p-2">
                      <div className="text-gray-500">무료 기간</div>
                      <div className="font-medium">{tier.freeDays}일</div>
                    </div>
                  </div>

                  {!tier.isActive && (
                    <Badge className="bg-red-100 text-red-700">비활성</Badge>
                  )}
                </CardBody>
              </Card>
            );
          })}
        </div>
      )}

      {/* 생성/수정 모달 */}
      {showModal && (
        <Modal
          isOpen={showModal}
          onClose={() => setShowModal(false)}
          title={editingId ? "요금제 수정" : "요금제 추가"}
        >
          <ModalBody className="space-y-4">
            <div className="grid grid-cols-2 gap-4">
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  유형 *
                </label>
                <select
                  className="w-full border rounded-lg px-3 py-2 text-sm"
                  value={form.type}
                  onChange={(e) => setForm((p) => ({ ...p, type: e.target.value }))}
                  disabled={!!editingId}
                >
                  <option value="STORAGE">보관료</option>
                  <option value="OUTBOUND">출고 수수료</option>
                  <option value="PURCHASE">구매대행 수수료</option>
                </select>
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  이름 *
                </label>
                <Input
                  value={form.name}
                  onChange={(e) => setForm((p) => ({ ...p, name: e.target.value }))}
                  placeholder="예: 기본 보관료"
                />
              </div>
            </div>

            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">
                설명
              </label>
              <Input
                value={form.description}
                onChange={(e) =>
                  setForm((p) => ({ ...p, description: e.target.value }))
                }
                placeholder="요금제 설명"
              />
            </div>

            <div className="grid grid-cols-2 gap-4">
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  최소값
                </label>
                <Input
                  type="number"
                  step="0.0001"
                  value={form.minValue}
                  onChange={(e) =>
                    setForm((p) => ({ ...p, minValue: e.target.value }))
                  }
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  최대값 (비워두면 무제한)
                </label>
                <Input
                  type="number"
                  step="0.0001"
                  value={form.maxValue}
                  onChange={(e) =>
                    setForm((p) => ({ ...p, maxValue: e.target.value }))
                  }
                  placeholder="∞"
                />
              </div>
            </div>

            <div className="grid grid-cols-3 gap-4">
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  기본 요금
                </label>
                <Input
                  type="number"
                  value={form.basePrice}
                  onChange={(e) =>
                    setForm((p) => ({ ...p, basePrice: e.target.value }))
                  }
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  단위 요금
                </label>
                <Input
                  type="number"
                  step="0.0001"
                  value={form.unitPrice}
                  onChange={(e) =>
                    setForm((p) => ({ ...p, unitPrice: e.target.value }))
                  }
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  단위
                </label>
                <Input
                  value={form.unit}
                  onChange={(e) => setForm((p) => ({ ...p, unit: e.target.value }))}
                  placeholder="CBM"
                />
              </div>
            </div>

            <div className="grid grid-cols-2 gap-4">
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  무료 기간 (일)
                </label>
                <Input
                  type="number"
                  value={form.freeDays}
                  onChange={(e) =>
                    setForm((p) => ({ ...p, freeDays: e.target.value }))
                  }
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  우선순위
                </label>
                <Input
                  type="number"
                  value={form.priority}
                  onChange={(e) =>
                    setForm((p) => ({ ...p, priority: e.target.value }))
                  }
                />
              </div>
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

      <ConfirmDialog
        isOpen={confirmDeleteId !== null}
        onClose={() => setConfirmDeleteId(null)}
        onConfirm={() => {
          if (confirmDeleteId) handleDelete(confirmDeleteId);
          setConfirmDeleteId(null);
        }}
        title="요금제 비활성화"
        message="이 요금제를 비활성화하시겠습니까?"
        confirmText="비활성화"
        variant="warning"
      />
    </div>
  );
}
