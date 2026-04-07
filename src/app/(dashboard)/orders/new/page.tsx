"use client";

import { useState, useEffect } from "react";
import { useRouter } from "next/navigation";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import {
  createOrderSchema,
  createPurchaseOrderSchema,
  unifiedOrderSchema,
  type CreateOrderInput,
  type CreatePurchaseOrderInput,
  type UnifiedOrderInput,
} from "@/lib/validations";
import { Alert, Card, CardHeader, CardTitle, CardBody } from "@/components/ui";
import { AddressFormModal } from "@/components/ui/AddressFormModal";
import { useToast } from "@/components/ui/Toast";
import type { Address, Warehouse, ServiceMode } from "./_components/constants";
import { ServiceSelector } from "./_components/ServiceSelector";
import { ShippingOrderForm } from "./_components/ShippingOrderForm";
import { PurchaseOrderForm } from "./_components/PurchaseOrderForm";
import { UnifiedOrderForm } from "./_components/UnifiedOrderForm";

export default function NewOrderPage() {
  const router = useRouter();
  const toast = useToast();
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [purchaseChecked, setPurchaseChecked] = useState(false);
  const [shippingChecked, setShippingChecked] = useState(false);

  const [addresses, setAddresses] = useState<Address[]>([]);
  const [warehouses, setWarehouses] = useState<Warehouse[]>([]);
  const [selectedAddress, setSelectedAddress] = useState<Address | null>(null);
  const [isAddressModalOpen, setIsAddressModalOpen] = useState(false);

  const [trackingStatus, setTrackingStatus] = useState<
    "idle" | "checking" | "available" | "duplicate" | "error"
  >("idle");
  const [trackingError, setTrackingError] = useState<string | null>(null);

  const shippingForm = useForm<CreateOrderInput>({
    resolver: zodResolver(createOrderSchema),
    defaultValues: {
      shippingMethod: "AIR",
      items: [
        {
          productNameKo: "",
          productNameEn: "",
          category: "",
          hsCode: "",
          quantity: 1,
          unitPrice: 0,
        },
      ],
      extraInspection: false,
      repackaging: false,
      extraPhotos: false,
    },
  });

  const purchaseForm = useForm<CreatePurchaseOrderInput>({
    resolver: zodResolver(createPurchaseOrderSchema),
    defaultValues: {
      items: [
        {
          productUrl: "",
          productName: "",
          productOptions: "",
          category: "",
          quantity: 1,
          note: "",
        },
      ],
      destinationWarehouseId: "",
      customerNote: "",
    },
  });

  const unifiedForm = useForm<UnifiedOrderInput>({
    resolver: zodResolver(unifiedOrderSchema),
    defaultValues: {
      productUrl: "",
      productName: "",
      category: "",
      productOptions: "",
      quantity: 1,
      customerNote: "",
      shippingMethod: "AIR",
      shippingAddressId: "",
      destinationWarehouseId: "",
    },
  });

  const serviceMode: ServiceMode | null =
    purchaseChecked && shippingChecked
      ? "both"
      : shippingChecked
        ? "shipping"
        : purchaseChecked
          ? "purchase"
          : null;

  useEffect(() => {
    const loadData = async () => {
      try {
        const [addressRes, warehouseRes] = await Promise.all([
          fetch("/api/addresses"),
          fetch("/api/warehouses"),
        ]);
        const addressData = await addressRes.json();
        const warehouseData = await warehouseRes.json();

        if (addressData.success) setAddresses(addressData.data);
        if (warehouseData.success) setWarehouses(warehouseData.data);
      } catch {
        console.error("Failed to load data");
      }
    };
    loadData();
  }, []);

  useEffect(() => {
    const defaultAddress = addresses.find((a) => a.isDefault);
    if (defaultAddress) {
      setSelectedAddress(defaultAddress);
      shippingForm.setValue("addressId", defaultAddress.id);
      unifiedForm.setValue("shippingAddressId", defaultAddress.id);
    }
  }, [addresses, shippingForm, unifiedForm]);

  useEffect(() => {
    if (warehouses.length > 0) {
      shippingForm.setValue("warehouseId", warehouses[0].id);
      const weihai = warehouses.find((w) => w.location === "WEIHAI");
      purchaseForm.setValue(
        "destinationWarehouseId",
        weihai?.id || warehouses[0].id
      );
      unifiedForm.setValue(
        "destinationWarehouseId",
        weihai?.id || warehouses[0].id
      );
    }
  }, [warehouses, shippingForm, purchaseForm, unifiedForm]);

  const checkTrackingNumber = async () => {
    const trackingNumber = shippingForm.watch("trackingNumber");
    if (!trackingNumber || trackingNumber.length < 5) {
      toast.warning("트래킹번호를 입력해주세요.");
      return;
    }

    setTrackingStatus("checking");
    setTrackingError(null);

    try {
      const response = await fetch(
        `/api/orders/check-tracking?trackingNumber=${trackingNumber}`
      );
      const result = await response.json();

      if (response.status === 401) {
        setTrackingStatus("error");
        setTrackingError("인증이 만료되었습니다. 다시 로그인해주세요.");
        return;
      }
      if (!response.ok) {
        setTrackingStatus("error");
        setTrackingError("중복확인 중 오류가 발생했습니다.");
        return;
      }
      if (result.data?.available) {
        setTrackingStatus("available");
      } else {
        setTrackingStatus("duplicate");
      }
    } catch {
      setTrackingStatus("error");
      setTrackingError("중복확인 중 오류가 발생했습니다.");
    }
  };

  const handleFormSubmit = async () => {
    if (!serviceMode) return;
    setIsLoading(true);
    setError(null);

    try {
      if (serviceMode === "shipping") {
        if (trackingStatus !== "available") {
          setError("트래킹번호 중복확인을 해주세요.");
          setIsLoading(false);
          return;
        }
        const valid = await shippingForm.trigger();
        if (!valid) {
          setIsLoading(false);
          return;
        }
        const data = shippingForm.getValues();
        const response = await fetch("/api/orders", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(data),
        });
        const result = await response.json();
        if (!result.success) {
          setError(result.error.message);
          return;
        }
        router.push("/progress");
      } else if (serviceMode === "purchase") {
        const valid = await purchaseForm.trigger();
        if (!valid) {
          setIsLoading(false);
          return;
        }
        const data = purchaseForm.getValues();
        const response = await fetch("/api/purchase-orders", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(data),
        });
        const result = await response.json();
        if (!result.success) {
          setError(result.error.message);
          return;
        }
        router.push("/progress");
      } else if (serviceMode === "both") {
        const valid = await unifiedForm.trigger();
        if (!valid) {
          setIsLoading(false);
          return;
        }
        const data = unifiedForm.getValues();
        const response = await fetch("/api/orders/unified", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(data),
        });
        const result = await response.json();
        if (!result.success) {
          setError(result.error.message);
          return;
        }
        router.push("/progress");
      }
    } catch {
      setError("주문 생성 중 오류가 발생했습니다.");
    } finally {
      setIsLoading(false);
    }
  };

  const handleAddressSelect = (addressId: string) => {
    const addr = addresses.find((a) => a.id === addressId);
    setSelectedAddress(addr || null);
    if (serviceMode === "shipping") shippingForm.setValue("addressId", addressId);
    else unifiedForm.setValue("shippingAddressId", addressId);
  };

  const onAddressCreated = async () => {
    const res = await fetch("/api/addresses");
    const data = await res.json();
    if (data.success) {
      setAddresses(data.data);
      const newest = data.data[data.data.length - 1];
      if (newest) {
        setSelectedAddress(newest);
        if (serviceMode === "shipping") shippingForm.setValue("addressId", newest.id);
        else unifiedForm.setValue("shippingAddressId", newest.id);
      }
    }
    setIsAddressModalOpen(false);
  };

  return (
    <div className="max-w-4xl mx-auto pb-24">
      <h1 className="text-2xl font-bold text-gray-900 mb-6">새 주문 등록</h1>

      {error && (
        <Alert variant="error" className="mb-6">
          {error}
        </Alert>
      )}

      <Card className="mb-4">
        <CardHeader>
          <CardTitle>서비스 선택</CardTitle>
        </CardHeader>
        <CardBody>
          <ServiceSelector
            purchaseChecked={purchaseChecked}
            shippingChecked={shippingChecked}
            onPurchaseToggle={() => setPurchaseChecked(!purchaseChecked)}
            onShippingToggle={() => setShippingChecked(!shippingChecked)}
            serviceMode={serviceMode}
          />
        </CardBody>
      </Card>

      {serviceMode === "shipping" && (
        <ShippingOrderForm
          form={shippingForm}
          addresses={addresses}
          warehouses={warehouses}
          selectedAddress={selectedAddress}
          onAddressSelect={handleAddressSelect}
          onNewAddress={() => setIsAddressModalOpen(true)}
          trackingStatus={trackingStatus}
          trackingError={trackingError}
          checkTrackingNumber={checkTrackingNumber}
          isLoading={isLoading}
          onSubmit={handleFormSubmit}
          onCancel={() => router.back()}
        />
      )}

      {serviceMode === "purchase" && (
        <PurchaseOrderForm
          form={purchaseForm}
          warehouses={warehouses}
          isLoading={isLoading}
          onSubmit={handleFormSubmit}
          onCancel={() => router.back()}
        />
      )}

      {serviceMode === "both" && (
        <UnifiedOrderForm
          form={unifiedForm}
          addresses={addresses}
          warehouses={warehouses}
          selectedAddress={selectedAddress}
          onAddressSelect={handleAddressSelect}
          onNewAddress={() => setIsAddressModalOpen(true)}
          isLoading={isLoading}
          onSubmit={handleFormSubmit}
          onCancel={() => router.back()}
        />
      )}

      <AddressFormModal
        isOpen={isAddressModalOpen}
        onClose={() => setIsAddressModalOpen(false)}
        onSuccess={onAddressCreated}
      />
    </div>
  );
}
