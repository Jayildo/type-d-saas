export interface ShippingRate {
  id: string;
  minWeight: number;
  maxWeight: number;
  airRate: number;
  seaRate: number;
}

export interface ShippingSettings {
  baseFee: number;
  inspectionFee: number;
  packingFee: number;
  insuranceRate: number;
  fuelSurchargeRate: number;
}

export interface CustomerShippingConfig {
  id: string;
  customerId: string;
  customerName: string;
  customerEmail: string;
  useCustomRates: boolean;
  discountType: "percentage" | "fixed";
  discountValue: number;
  customSettings: ShippingSettings | null;
  customRates: ShippingRate[] | null;
  createdAt: string;
  note: string;
}

export type TabType = "default" | "customer";

export const DEMO_RATES: ShippingRate[] = [
  { id: "1", minWeight: 0, maxWeight: 0.5, airRate: 15000, seaRate: 8000 },
  { id: "2", minWeight: 0.5, maxWeight: 1, airRate: 20000, seaRate: 12000 },
  { id: "3", minWeight: 1, maxWeight: 2, airRate: 28000, seaRate: 18000 },
  { id: "4", minWeight: 2, maxWeight: 5, airRate: 45000, seaRate: 28000 },
  { id: "5", minWeight: 5, maxWeight: 10, airRate: 75000, seaRate: 45000 },
  { id: "6", minWeight: 10, maxWeight: 20, airRate: 120000, seaRate: 70000 },
  { id: "7", minWeight: 20, maxWeight: 30, airRate: 180000, seaRate: 100000 },
];

export const DEMO_SETTINGS: ShippingSettings = {
  baseFee: 3000,
  inspectionFee: 2000,
  packingFee: 1500,
  insuranceRate: 3,
  fuelSurchargeRate: 5,
};

export const DEMO_CUSTOMER_CONFIGS: CustomerShippingConfig[] = [
  {
    id: "cc1",
    customerId: "c1",
    customerName: "홍길동",
    customerEmail: "hong@example.com",
    useCustomRates: false,
    discountType: "percentage",
    discountValue: 10,
    customSettings: null,
    customRates: null,
    createdAt: new Date(Date.now() - 30 * 86400000).toISOString(),
    note: "VIP 고객 - 10% 할인 적용",
  },
  {
    id: "cc2",
    customerId: "c2",
    customerName: "김철수",
    customerEmail: "kim@example.com",
    useCustomRates: true,
    discountType: "fixed",
    discountValue: 0,
    customSettings: {
      baseFee: 2000,
      inspectionFee: 1500,
      packingFee: 1000,
      insuranceRate: 2,
      fuelSurchargeRate: 3,
    },
    customRates: null,
    createdAt: new Date(Date.now() - 15 * 86400000).toISOString(),
    note: "기업 고객 - 맞춤 수수료 적용",
  },
];
