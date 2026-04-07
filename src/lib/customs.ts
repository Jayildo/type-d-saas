// 관세 기준 (중국→한국 개인 수입)
// 미화 $150 이하 면세 (기본값 ¥1,050 CNY, CNY/USD ≈ 7.0 기준)
// 환경변수 DUTY_FREE_LIMIT_CNY로 재정의 가능
const DUTY_FREE_LIMIT_CNY = Number(process.env.DUTY_FREE_LIMIT_CNY) || 1050;

export interface CustomsInfo {
  isDutyFree: boolean;
  declaredValueCNY: number;
  limitCNY: number;
  message: string;
  alertType: "info" | "warning";
}

export function getCustomsInfo(declaredValueCNY: number): CustomsInfo {
  return buildCustomsInfo(declaredValueCNY, DUTY_FREE_LIMIT_CNY);
}

// 면세 기준액 반환 (정적)
export function getDutyFreeLimit(): number {
  return DUTY_FREE_LIMIT_CNY;
}

/**
 * DB에 저장된 최신 CNY/KRW 환율을 사용해 면세 기준액(CNY)을 동적으로 계산한다.
 * 한국 개인수입 면세기준 KRW 200,000(≈ US$150)을 CNY로 역산.
 * 환율 조회 실패 시 정적 기본값(DUTY_FREE_LIMIT_CNY)으로 폴백.
 */
export async function getDynamicDutyFreeLimit(): Promise<number> {
  try {
    const { prisma } = await import("@/lib/prisma");
    const rate = await prisma.exchangeRate.findFirst({
      where: {
        fromCurrency: "CNY",
        toCurrency: "KRW",
        effectiveDate: { lte: new Date() },
      },
      orderBy: { effectiveDate: "desc" },
    });
    // KRW 200,000 ≈ US$150 → CNY 역산
    if (rate) {
      const krwThreshold = 200000; // ~US$150 in KRW
      return Math.round(krwThreshold / Number(rate.rate));
    }
  } catch {
    // DB 조회 실패 시 정적 기본값 사용
  }
  return DUTY_FREE_LIMIT_CNY;
}

/**
 * 동적 면세 기준(DB 환율 기반)으로 관세 정보를 반환한다.
 * 정확한 환율 반영이 필요한 서버사이드 컨텍스트에서 사용.
 */
export async function getCustomsInfoDynamic(
  declaredValueCNY: number
): Promise<CustomsInfo> {
  const limit = await getDynamicDutyFreeLimit();
  return buildCustomsInfo(declaredValueCNY, limit);
}

function buildCustomsInfo(
  declaredValueCNY: number,
  limitCNY: number
): CustomsInfo {
  const isDutyFree = declaredValueCNY <= limitCNY;

  if (isDutyFree) {
    return {
      isDutyFree: true,
      declaredValueCNY,
      limitCNY,
      message: `신고금액 ¥${declaredValueCNY.toLocaleString()}은(는) 면세 기준(¥${limitCNY.toLocaleString()}) 이하로, 관세가 부과되지 않을 것으로 예상됩니다.`,
      alertType: "info",
    };
  }

  return {
    isDutyFree: false,
    declaredValueCNY,
    limitCNY,
    message: `신고금액 ¥${declaredValueCNY.toLocaleString()}은(는) 면세 기준(¥${limitCNY.toLocaleString()})을 초과합니다. 관세 및 부가세가 부과될 수 있습니다. (세율은 품목별 상이)`,
    alertType: "warning",
  };
}
