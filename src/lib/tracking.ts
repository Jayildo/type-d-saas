// 배송 추적 URL 매핑
const CARRIER_TRACKING_URLS: Record<string, { name: string; url: (trackingNo: string) => string }> = {
  // 한국 국내
  CJ대한통운: {
    name: "CJ대한통운",
    url: (no) => `https://www.cjlogistics.com/ko/tool/parcel/tracking?gnbInvcNo=${no}`,
  },
  한진택배: {
    name: "한진택배",
    url: (no) => `https://www.hanjin.com/kor/CMS/DeliveryMgr/WaybillResult.do?mession=&hawbNo=${no}`,
  },
  롯데택배: {
    name: "롯데택배",
    url: (no) => `https://www.lotteglogis.com/open/tracking?invId=${no}`,
  },
  우체국택배: {
    name: "우체국택배",
    url: (no) => `https://service.epost.go.kr/trace.RetrieveDomRi498.postal?sid1=${no}`,
  },
  로젠택배: {
    name: "로젠택배",
    url: (no) => `https://www.ilogen.com/web/personal/trace/${no}`,
  },
  // 국제
  SF: {
    name: "SF Express",
    url: (no) => `https://www.sf-express.com/cn/en/dynamic_function/waybill/#search/bill-number/${no}`,
  },
  EMS: {
    name: "EMS",
    url: (no) => `https://service.epost.go.kr/trace.RetrieveEmsRi498.postal?POST_CODE=${no}`,
  },
  DHL: {
    name: "DHL",
    url: (no) => `https://www.dhl.com/kr-ko/home/tracking/tracking-express.html?submit=1&tracking-id=${no}`,
  },
  FedEx: {
    name: "FedEx",
    url: (no) => `https://www.fedex.com/fedextrack/?trknbr=${no}`,
  },
  UPS: {
    name: "UPS",
    url: (no) => `https://www.ups.com/track?tracknum=${no}`,
  },
};

// 택배사 이름으로 추적 URL 생성
export function getTrackingUrl(carrier: string, trackingNumber: string): string | null {
  const config = CARRIER_TRACKING_URLS[carrier];
  if (!config) return null;
  return config.url(trackingNumber);
}

// 지원되는 택배사 목록
export function getSupportedCarriers(): string[] {
  return Object.keys(CARRIER_TRACKING_URLS);
}

// 택배사 표시명 가져오기
export function getCarrierName(carrier: string): string {
  return CARRIER_TRACKING_URLS[carrier]?.name || carrier;
}
