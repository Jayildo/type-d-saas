"use client";

import { useState, useEffect } from "react";
import { useToast } from "@/components/ui/Toast";
import { ConfirmDialog } from "@/components/ui/ConfirmDialog";
import {
  ShippingRate,
  ShippingSettings,
  CustomerShippingConfig,
  TabType,
  DEMO_RATES,
  DEMO_SETTINGS,
  DEMO_CUSTOMER_CONFIGS,
} from "./_components/types";
import { ShippingPageHeader } from "./_components/ShippingPageHeader";
import { ShippingTabs } from "./_components/ShippingTabs";
import { BaseFeesCard } from "./_components/BaseFeesCard";
import { WeightRatesTable } from "./_components/WeightRatesTable";
import { CostCalculationExample } from "./_components/CostCalculationExample";
import { CustomerConfigsTable } from "./_components/CustomerConfigsTable";
import { CustomerConfigModal } from "./_components/CustomerConfigModal";

export default function AdminShippingPage() {
  const { addToast } = useToast();
  const [confirmDeleteConfigId, setConfirmDeleteConfigId] = useState<string | null>(null);
  const [activeTab, setActiveTab] = useState<TabType>("default");
  const [rates, setRates] = useState<ShippingRate[]>(DEMO_RATES);
  const [settings, setSettings] = useState<ShippingSettings>(DEMO_SETTINGS);
  const [customerConfigs, setCustomerConfigs] = useState<CustomerShippingConfig[]>(DEMO_CUSTOMER_CONFIGS);
  const [isSaving, setIsSaving] = useState(false);

  const [isCustomerModalOpen, setIsCustomerModalOpen] = useState(false);
  const [editingConfig, setEditingConfig] = useState<CustomerShippingConfig | null>(null);
  const [customerSearch, setCustomerSearch] = useState("");
  const [selectedCustomer, setSelectedCustomer] = useState<{ id: string; name: string; email: string } | null>(null);

  const [customers, setCustomers] = useState<{ id: string; name: string; email: string }[]>([]);
  const [customersLoading, setCustomersLoading] = useState(false);

  useEffect(() => {
    const fetchCustomers = async () => {
      setCustomersLoading(true);
      try {
        const res = await fetch("/api/admin/users?role=CUSTOMER");
        const json = await res.json();
        if (json.success) {
          setCustomers(json.data.map((u: { id: string; name: string; email: string }) => ({
            id: u.id,
            name: u.name,
            email: u.email,
          })));
        }
      } catch (error) {
        console.error("Failed to fetch customers:", error);
      } finally {
        setCustomersLoading(false);
      }
    };
    fetchCustomers();
  }, []);

  const [configForm, setConfigForm] = useState({
    useCustomRates: false,
    discountType: "percentage" as "percentage" | "fixed",
    discountValue: 0,
    note: "",
    customSettings: { ...DEMO_SETTINGS },
  });

  const updateRate = (id: string, field: keyof ShippingRate, value: number) => {
    setRates((prev) => prev.map((rate) => (rate.id === id ? { ...rate, [field]: value } : rate)));
  };

  const addRate = () => {
    const lastRate = rates[rates.length - 1];
    const newRate: ShippingRate = {
      id: String(Date.now()),
      minWeight: lastRate ? lastRate.maxWeight : 0,
      maxWeight: lastRate ? lastRate.maxWeight + 5 : 5,
      airRate: 0,
      seaRate: 0,
    };
    setRates([...rates, newRate]);
  };

  const deleteRate = (id: string) => {
    if (rates.length > 1) {
      setRates((prev) => prev.filter((rate) => rate.id !== id));
    }
  };

  const handleSave = () => {
    setIsSaving(true);
    setTimeout(() => {
      setIsSaving(false);
      addToast("배송 요금이 저장되었습니다.", "success");
    }, 500);
  };

  const openCustomerModal = (config?: CustomerShippingConfig) => {
    if (config) {
      setEditingConfig(config);
      setSelectedCustomer({ id: config.customerId, name: config.customerName, email: config.customerEmail });
      setConfigForm({
        useCustomRates: config.useCustomRates,
        discountType: config.discountType,
        discountValue: config.discountValue,
        note: config.note,
        customSettings: config.customSettings || { ...DEMO_SETTINGS },
      });
    } else {
      setEditingConfig(null);
      setSelectedCustomer(null);
      setConfigForm({
        useCustomRates: false,
        discountType: "percentage",
        discountValue: 0,
        note: "",
        customSettings: { ...settings },
      });
    }
    setCustomerSearch("");
    setIsCustomerModalOpen(true);
  };

  const saveCustomerConfig = () => {
    if (!selectedCustomer) return;

    const newConfig: CustomerShippingConfig = {
      id: editingConfig?.id || String(Date.now()),
      customerId: selectedCustomer.id,
      customerName: selectedCustomer.name,
      customerEmail: selectedCustomer.email,
      useCustomRates: configForm.useCustomRates,
      discountType: configForm.discountType,
      discountValue: configForm.discountValue,
      customSettings: configForm.useCustomRates ? configForm.customSettings : null,
      customRates: null,
      createdAt: editingConfig?.createdAt || new Date().toISOString(),
      note: configForm.note,
    };

    if (editingConfig) {
      setCustomerConfigs((prev) => prev.map((c) => (c.id === editingConfig.id ? newConfig : c)));
    } else {
      setCustomerConfigs((prev) => [...prev, newConfig]);
    }

    setIsCustomerModalOpen(false);
  };

  const deleteCustomerConfig = (id: string) => {
    setCustomerConfigs((prev) => prev.filter((c) => c.id !== id));
  };

  const copyFromDefault = () => {
    setConfigForm((prev) => ({ ...prev, customSettings: { ...settings } }));
  };

  const filteredCustomers = customers.filter(
    (c) =>
      !customerConfigs.some((cc) => cc.customerId === c.id) &&
      (c.name.includes(customerSearch) || c.email.toLowerCase().includes(customerSearch.toLowerCase()))
  );

  return (
    <div className="space-y-6">
      <ShippingPageHeader onSave={handleSave} isSaving={isSaving} />

      <ShippingTabs
        activeTab={activeTab}
        onTabChange={setActiveTab}
        customerConfigCount={customerConfigs.length}
      />

      {activeTab === "default" && (
        <>
          <BaseFeesCard settings={settings} onSettingsChange={setSettings} />
          <WeightRatesTable
            rates={rates}
            onUpdateRate={updateRate}
            onAddRate={addRate}
            onDeleteRate={deleteRate}
          />
          <CostCalculationExample settings={settings} />
        </>
      )}

      {activeTab === "customer" && (
        <CustomerConfigsTable
          configs={customerConfigs}
          onEdit={openCustomerModal}
          onDelete={(id) => setConfirmDeleteConfigId(id)}
          onAdd={() => openCustomerModal()}
        />
      )}

      <CustomerConfigModal
        isOpen={isCustomerModalOpen}
        onClose={() => setIsCustomerModalOpen(false)}
        editingConfig={editingConfig}
        selectedCustomer={selectedCustomer}
        onSelectCustomer={setSelectedCustomer}
        configForm={configForm}
        onConfigFormChange={setConfigForm}
        onSave={saveCustomerConfig}
        onCopyFromDefault={copyFromDefault}
        customers={customers}
        customersLoading={customersLoading}
        filteredCustomers={filteredCustomers}
        customerSearch={customerSearch}
        onCustomerSearchChange={setCustomerSearch}
      />

      <ConfirmDialog
        isOpen={confirmDeleteConfigId !== null}
        onClose={() => setConfirmDeleteConfigId(null)}
        onConfirm={() => {
          if (confirmDeleteConfigId) deleteCustomerConfig(confirmDeleteConfigId);
          setConfirmDeleteConfigId(null);
        }}
        title="고객 설정 삭제"
        message="이 고객의 맞춤 배송비 설정을 삭제하시겠습니까?"
        confirmText="삭제"
        variant="danger"
      />
    </div>
  );
}
