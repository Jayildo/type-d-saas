"use client";

import { useState } from "react";
import useSWR from "swr";
import { Plus, MapPin, Trash2, Edit2, Star, Loader2 } from "lucide-react";
import { Button, Card, CardBody, Alert } from "@/components/ui";
import { AddressFormModal } from "@/components/ui/AddressFormModal";
import { ConfirmDialog } from "@/components/ui/ConfirmDialog";
import { fetcher } from "@/lib/fetcher";
import { useToast } from "@/components/ui/Toast";

interface Address {
  id: string;
  recipientName: string;
  phone: string;
  postalCode: string;
  address1: string;
  address2: string | null;
  customsCode: string;
  isDefault: boolean;
}

export default function AddressesPage() {
  const toast = useToast();
  const { data, error: fetchError, isLoading, mutate } = useSWR<{ success: boolean; data: Address[] }>("/api/addresses", fetcher);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingAddress, setEditingAddress] = useState<Address | null>(null);
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);

  const addresses = data?.data || [];

  const openAddModal = () => {
    setEditingAddress(null);
    setIsModalOpen(true);
  };

  const openEditModal = (address: Address) => {
    setEditingAddress(address);
    setIsModalOpen(true);
  };

  const deleteAddress = async (id: string) => {
    setDeletingId(id);
    try {
      const res = await fetch(`/api/addresses/${id}`, { method: "DELETE" });
      const result = await res.json();
      if (result.success) {
        mutate();
      } else {
        toast.error(result.error?.message || "삭제에 실패했습니다.");
      }
    } catch {
      toast.error("삭제 중 오류가 발생했습니다.");
    } finally {
      setDeletingId(null);
    }
  };

  const setDefaultAddress = async (id: string) => {
    const address = addresses.find((a) => a.id === id);
    if (!address) return;

    try {
      const res = await fetch(`/api/addresses/${id}`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          recipientName: address.recipientName,
          phone: address.phone,
          postalCode: address.postalCode,
          address1: address.address1,
          address2: address.address2 || "",
          customsCode: address.customsCode,
          isDefault: true,
        }),
      });
      const result = await res.json();
      if (result.success) {
        mutate();
      } else {
        toast.error(result.error?.message || "기본 배송지 설정에 실패했습니다.");
      }
    } catch {
      toast.error("기본 배송지 설정 중 오류가 발생했습니다.");
    }
  };

  if (isLoading) {
    return (
      <div className="flex items-center justify-center py-24">
        <Loader2 className="w-8 h-8 animate-spin text-gray-400" />
      </div>
    );
  }

  return (
    <div>
      <div className="flex items-center justify-between mb-6">
        <h1 className="text-2xl font-bold text-gray-900">배송지 관리</h1>
        <Button onClick={openAddModal}>
          <Plus className="w-4 h-4 mr-2" />
          새 배송지 추가
        </Button>
      </div>

      <Alert variant="info" className="mb-6">
        배송지 정보와 개인통관고유부호는 정확하게 입력해주세요. 통관 시 필요한 정보입니다.
      </Alert>

      {fetchError && (
        <Alert variant="error" className="mb-6">
          배송지 목록을 불러오는데 실패했습니다.
        </Alert>
      )}

      {/* 배송지 목록 */}
      <div className="grid gap-4">
        {addresses.length === 0 ? (
          <Card>
            <CardBody className="text-center py-12">
              <MapPin className="w-12 h-12 mx-auto text-gray-300 mb-4" />
              <p className="text-gray-500">등록된 배송지가 없습니다.</p>
              <Button onClick={openAddModal} className="mt-4">
                배송지 추가하기
              </Button>
            </CardBody>
          </Card>
        ) : (
          addresses.map((address) => (
            <Card key={address.id} className={address.isDefault ? "ring-2 ring-blue-500" : ""}>
              <CardBody>
                <div className="flex items-start justify-between">
                  <div className="flex-1">
                    <div className="flex items-center gap-2 mb-2">
                      <span className="font-semibold text-gray-900">{address.recipientName}</span>
                      {address.isDefault && (
                        <span className="inline-flex items-center px-2 py-0.5 rounded text-xs font-medium bg-blue-100 text-blue-800">
                          <Star className="w-3 h-3 mr-1" />
                          기본 배송지
                        </span>
                      )}
                    </div>
                    <p className="text-sm text-gray-600 mb-1">{address.phone}</p>
                    <p className="text-sm text-gray-900">
                      [{address.postalCode}] {address.address1}
                      {address.address2 && `, ${address.address2}`}
                    </p>
                    <p className="text-sm text-gray-500 mt-1">
                      통관부호: {address.customsCode}
                    </p>
                  </div>
                  <div className="flex items-center gap-2">
                    {!address.isDefault && (
                      <Button
                        variant="ghost"
                        size="sm"
                        onClick={() => setDefaultAddress(address.id)}
                      >
                        기본 설정
                      </Button>
                    )}
                    <Button
                      variant="ghost"
                      size="sm"
                      onClick={() => openEditModal(address)}
                    >
                      <Edit2 className="w-4 h-4" />
                    </Button>
                    <Button
                      variant="ghost"
                      size="sm"
                      onClick={() => setConfirmDeleteId(address.id)}
                      className="text-red-600 hover:text-red-700"
                      isLoading={deletingId === address.id}
                    >
                      <Trash2 className="w-4 h-4" />
                    </Button>
                  </div>
                </div>
              </CardBody>
            </Card>
          ))
        )}
      </div>

      {/* 배송지 추가/수정 모달 */}
      <AddressFormModal
        isOpen={isModalOpen}
        onClose={() => setIsModalOpen(false)}
        onSuccess={() => {
          mutate();
          setIsModalOpen(false);
        }}
        editData={editingAddress}
      />

      <ConfirmDialog
        isOpen={confirmDeleteId !== null}
        onClose={() => setConfirmDeleteId(null)}
        onConfirm={() => {
          if (confirmDeleteId) deleteAddress(confirmDeleteId);
          setConfirmDeleteId(null);
        }}
        title="배송지 삭제"
        message="이 배송지를 삭제하시겠습니까?"
        confirmText="삭제"
        variant="danger"
      />
    </div>
  );
}
