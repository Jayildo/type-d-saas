import { Resend } from "resend";
import { getSiteConfig } from "@/lib/site-config";

let _resend: Resend | null = null;
function getResend() {
  if (!_resend) {
    _resend = new Resend(process.env.RESEND_API_KEY);
  }
  return _resend;
}

export async function sendVerificationEmail(email: string, token: string) {
  const config = await getSiteConfig();
  const verifyUrl = `${process.env.NEXT_PUBLIC_APP_URL || "http://localhost:3000"}/api/auth/verify-email?token=${token}`;

  await getResend().emails.send({
    from: process.env.EMAIL_FROM || `${config.siteName} <onboarding@resend.dev>`,
    to: email,
    subject: `[${config.siteName}] 이메일 인증`,
    html: `
      <div style="max-width: 600px; margin: 0 auto; padding: 20px; font-family: sans-serif;">
        <h2 style="color: #2563eb;">${config.siteName} 이메일 인증</h2>
        <p>${config.siteName}에 가입해주셔서 감사합니다!</p>
        <p>아래 버튼을 클릭하여 이메일 인증을 완료해주세요. 이 링크는 24시간 동안만 유효합니다.</p>
        <a href="${verifyUrl}" style="display: inline-block; padding: 12px 24px; background-color: #2563eb; color: white; text-decoration: none; border-radius: 8px; margin: 16px 0;">이메일 인증하기</a>
        <p style="color: #6b7280; font-size: 14px;">이 요청을 하지 않으셨다면 이 이메일을 무시하셔도 됩니다.</p>
      </div>
    `,
  });
}

export async function sendPasswordResetEmail(email: string, token: string) {
  const config = await getSiteConfig();
  const resetUrl = `${process.env.NEXT_PUBLIC_APP_URL || "http://localhost:3000"}/reset-password?token=${token}&email=${encodeURIComponent(email)}`;

  await getResend().emails.send({
    from: process.env.EMAIL_FROM || `${config.siteName} <onboarding@resend.dev>`,
    to: email,
    subject: `[${config.siteName}] 비밀번호 재설정`,
    html: `
      <div style="max-width: 600px; margin: 0 auto; padding: 20px; font-family: sans-serif;">
        <h2 style="color: #2563eb;">${config.siteName} 비밀번호 재설정</h2>
        <p>비밀번호 재설정이 요청되었습니다.</p>
        <p>아래 버튼을 클릭하여 새 비밀번호를 설정해주세요. 이 링크는 1시간 동안만 유효합니다.</p>
        <a href="${resetUrl}" style="display: inline-block; padding: 12px 24px; background-color: #2563eb; color: white; text-decoration: none; border-radius: 8px; margin: 16px 0;">비밀번호 재설정</a>
        <p style="color: #6b7280; font-size: 14px;">이 요청을 하지 않으셨다면 이 이메일을 무시하셔도 됩니다.</p>
      </div>
    `,
  });
}
