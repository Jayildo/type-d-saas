"use client";

import { Shield } from "lucide-react";
import { Card, CardBody } from "@/components/ui";

export interface SecuritySettings {
  twoFactorRequired: boolean;
  sessionTimeout: number;
  ipWhitelist: string;
  passwordMinLength: number;
  passwordRequireSpecial: boolean;
}

interface SecurityTabProps {
  security: SecuritySettings;
  setSecurity: (value: SecuritySettings) => void;
}

export function SecurityTab({ security, setSecurity }: SecurityTabProps) {
  return (
    <Card>
      <CardBody>
        <h2 className="text-lg font-semibold text-gray-900 mb-6">
          <Shield className="w-5 h-5 inline mr-2" />
          보안 설정
        </h2>

        <div className="space-y-6">
          <div className="space-y-4">
            <label className="flex items-center justify-between">
              <div>
                <p className="text-sm font-medium text-gray-700">
                  관리자 2단계 인증 필수
                </p>
                <p className="text-xs text-gray-500">
                  모든 관리자에게 2FA를 필수로 요구합니다
                </p>
              </div>
              <input
                type="checkbox"
                checked={security.twoFactorRequired}
                onChange={(e) =>
                  setSecurity({
                    ...security,
                    twoFactorRequired: e.target.checked,
                  })
                }
                className="h-4 w-4 text-blue-600 focus:ring-blue-500 border-gray-300 rounded"
              />
            </label>
          </div>

          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">
              세션 타임아웃 (분)
            </label>
            <input
              type="number"
              value={security.sessionTimeout}
              onChange={(e) =>
                setSecurity({
                  ...security,
                  sessionTimeout: parseInt(e.target.value) || 60,
                })
              }
              min="5"
              max="480"
              className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
            />
            <p className="text-xs text-gray-500 mt-1">
              비활성 상태에서 자동 로그아웃까지의 시간
            </p>
          </div>

          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">
              IP 화이트리스트
            </label>
            <textarea
              value={security.ipWhitelist}
              onChange={(e) =>
                setSecurity({
                  ...security,
                  ipWhitelist: e.target.value,
                })
              }
              placeholder="192.168.1.1&#10;10.0.0.0/24"
              rows={3}
              className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
            />
            <p className="text-xs text-gray-500 mt-1">
              관리자 접근을 허용할 IP 주소 (한 줄에 하나씩, 비워두면 모든 IP 허용)
            </p>
          </div>

          <div className="border-t pt-6">
            <h3 className="text-sm font-medium text-gray-900 mb-4">비밀번호 정책</h3>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  최소 비밀번호 길이
                </label>
                <input
                  type="number"
                  value={security.passwordMinLength}
                  onChange={(e) =>
                    setSecurity({
                      ...security,
                      passwordMinLength: parseInt(e.target.value) || 8,
                    })
                  }
                  min="6"
                  max="32"
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
                />
              </div>
              <div className="flex items-center">
                <label className="flex items-center gap-2">
                  <input
                    type="checkbox"
                    checked={security.passwordRequireSpecial}
                    onChange={(e) =>
                      setSecurity({
                        ...security,
                        passwordRequireSpecial: e.target.checked,
                      })
                    }
                    className="h-4 w-4 text-blue-600 focus:ring-blue-500 border-gray-300 rounded"
                  />
                  <span className="text-sm text-gray-700">특수문자 필수</span>
                </label>
              </div>
            </div>
          </div>
        </div>
      </CardBody>
    </Card>
  );
}
