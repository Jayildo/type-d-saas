export const CATEGORIES = [
  { value: "electronics", label: "전자제품" },
  { value: "clothing", label: "의류" },
  { value: "cosmetics", label: "화장품" },
  { value: "food", label: "식품" },
  { value: "toys", label: "완구" },
  { value: "accessories", label: "잡화" },
  { value: "furniture", label: "가구" },
  { value: "other", label: "기타" },
];

export const EXTRA_SERVICES = [
  {
    key: "extraInspection" as const,
    name: "정밀 검수",
    description: "상품 상태, 수량, 불량 여부 상세 확인",
    price: 3000,
  },
  {
    key: "repackaging" as const,
    name: "재포장",
    description: "안전한 배송을 위한 추가 포장",
    price: 2000,
  },
  {
    key: "extraPhotos" as const,
    name: "사진 추가 촬영",
    description: "입고 상품 사진 5장 추가 제공",
    price: 1000,
  },
];

export interface Address {
  id: string;
  recipientName: string;
  phone: string;
  postalCode: string;
  address1: string;
  address2?: string;
  customsCode: string;
  isDefault: boolean;
}

export interface Warehouse {
  id: string;
  code: string;
  name: string;
  city: string;
  location?: string;
}

export type ServiceMode = "shipping" | "purchase" | "both";
