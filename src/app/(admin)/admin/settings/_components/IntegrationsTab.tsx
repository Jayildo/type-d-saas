"use client";

import { Globe } from "lucide-react";
import { Button, Card, CardBody } from "@/components/ui";

export function IntegrationsTab() {
  return (
    <div className="space-y-6">
      <Card>
        <CardBody>
          <h2 className="text-lg font-semibold text-gray-900 mb-6">
            <Globe className="w-5 h-5 inline mr-2" />
            외부 서비스 연동
          </h2>

          <div className="space-y-4">
            {/* 물류 API */}
            <div className="p-4 border border-gray-200 rounded-lg">
              <div className="flex items-center justify-between mb-3">
                <div>
                  <h3 className="font-medium text-gray-900">물류 추적 API</h3>
                  <p className="text-sm text-gray-500">배송 추적 정보를 연동합니다</p>
                </div>
                <span className="px-2 py-1 text-xs font-medium bg-green-100 text-green-700 rounded">
                  연결됨
                </span>
              </div>
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs text-gray-500 mb-1">API 키</label>
                  <input
                    type="password"
                    value="••••••••••••••••"
                    readOnly
                    className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm bg-gray-50"
                  />
                </div>
                <div>
                  <label className="block text-xs text-gray-500 mb-1">마지막 동기화</label>
                  <p className="px-3 py-2 text-sm text-gray-600">2분 전</p>
                </div>
              </div>
            </div>

            {/* SMS API */}
            <div className="p-4 border border-gray-200 rounded-lg">
              <div className="flex items-center justify-between mb-3">
                <div>
                  <h3 className="font-medium text-gray-900">SMS 발송 서비스</h3>
                  <p className="text-sm text-gray-500">고객에게 SMS 알림을 발송합니다</p>
                </div>
                <span className="px-2 py-1 text-xs font-medium bg-green-100 text-green-700 rounded">
                  연결됨
                </span>
              </div>
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs text-gray-500 mb-1">서비스</label>
                  <p className="px-3 py-2 text-sm text-gray-600">알리고</p>
                </div>
                <div>
                  <label className="block text-xs text-gray-500 mb-1">잔여 건수</label>
                  <p className="px-3 py-2 text-sm text-gray-600">1,234건</p>
                </div>
              </div>
            </div>

            {/* 결제 API */}
            <div className="p-4 border border-gray-200 rounded-lg">
              <div className="flex items-center justify-between mb-3">
                <div>
                  <h3 className="font-medium text-gray-900">결제 서비스</h3>
                  <p className="text-sm text-gray-500">
                    온라인 결제를 처리합니다 (선택사항)
                  </p>
                </div>
                <span className="px-2 py-1 text-xs font-medium bg-gray-100 text-gray-600 rounded">
                  미연결
                </span>
              </div>
              <Button variant="secondary" size="sm">
                연동 설정
              </Button>
            </div>

            {/* 창고 시스템 */}
            <div className="p-4 border border-gray-200 rounded-lg">
              <div className="flex items-center justify-between mb-3">
                <div>
                  <h3 className="font-medium text-gray-900">창고 관리 시스템 (WMS)</h3>
                  <p className="text-sm text-gray-500">
                    외부 WMS와 재고를 연동합니다 (선택사항)
                  </p>
                </div>
                <span className="px-2 py-1 text-xs font-medium bg-gray-100 text-gray-600 rounded">
                  미연결
                </span>
              </div>
              <Button variant="secondary" size="sm">
                연동 설정
              </Button>
            </div>
          </div>
        </CardBody>
      </Card>
    </div>
  );
}
