// 포트원 v2 서버 검증

const PORTONE_API_SECRET = process.env.PORTONE_API_SECRET || "";

interface PortonePayment {
  id: string;
  status: string;
  amount: {
    total: number;
    currency: string;
  };
  method?: {
    type: string;
  };
  channel?: {
    name: string;
  };
  customData?: string;
}

// 포트원 결제 조회 (서버 검증)
export async function verifyPortonePayment(paymentId: string): Promise<PortonePayment | null> {
  try {
    const response = await fetch(
      `https://api.portone.io/payments/${encodeURIComponent(paymentId)}`,
      {
        headers: {
          Authorization: `PortOne ${PORTONE_API_SECRET}`,
          "Content-Type": "application/json",
        },
      }
    );

    if (!response.ok) {
      console.error("Portone verify failed:", response.status, await response.text());
      return null;
    }

    return await response.json();
  } catch (error) {
    console.error("Portone verify error:", error);
    return null;
  }
}

// 결제 금액 검증
export function validatePaymentAmount(
  portonePayment: PortonePayment,
  expectedAmount: number
): boolean {
  return (
    portonePayment.status === "PAID" &&
    portonePayment.amount.total === expectedAmount
  );
}

// 웹훅 서명 검증 (Standard Webhooks spec)
export async function verifyWebhookSignature(
  body: string,
  signatureHeader: string | null,
  webhookId: string | null,
  webhookTimestamp: string | null,
): Promise<boolean> {
  const secret = process.env.PORTONE_WEBHOOK_SECRET;
  if (!secret || !signatureHeader || !webhookId || !webhookTimestamp) {
    return false;
  }

  // 타임스탬프 검증 (5분 이내)
  const timestamp = parseInt(webhookTimestamp, 10);
  const now = Math.floor(Date.now() / 1000);
  if (Math.abs(now - timestamp) > 300) {
    console.error("Webhook timestamp too old or in future");
    return false;
  }

  try {
    // Standard Webhooks: base64 decode the secret (remove "whsec_" prefix if present)
    const secretKey = secret.startsWith("whsec_") ? secret.slice(6) : secret;
    const secretBytes = Uint8Array.from(atob(secretKey), c => c.charCodeAt(0));

    // Sign: "{webhookId}.{timestamp}.{body}"
    const signedContent = `${webhookId}.${webhookTimestamp}.${body}`;
    const encoder = new TextEncoder();

    const key = await crypto.subtle.importKey(
      "raw",
      secretBytes,
      { name: "HMAC", hash: "SHA-256" },
      false,
      ["sign"]
    );

    const signature = await crypto.subtle.sign(
      "HMAC",
      key,
      encoder.encode(signedContent)
    );

    const expectedSig = btoa(String.fromCharCode(...new Uint8Array(signature)));

    // signatureHeader: "v1,<base64sig>" 또는 여러 개 "v1,<sig1> v1,<sig2>"
    const signatures = signatureHeader.split(" ");
    return signatures.some(sig => {
      const parts = sig.split(",");
      return parts.length === 2 && parts[1] === expectedSig;
    });
  } catch (error) {
    console.error("Webhook signature verification error:", error);
    return false;
  }
}
