"use client";

import Image from "next/image";
import { Building, Upload } from "lucide-react";
import { Button, Card, CardBody } from "@/components/ui";

export interface CompanySettings {
  name: string;
  businessNumber: string;
  email: string;
  phone: string;
  address: string;
  website: string;
  logo: string | null;
}

interface GeneralTabProps {
  company: CompanySettings;
  setCompany: (value: CompanySettings) => void;
}

export function GeneralTab({ company, setCompany }: GeneralTabProps) {
  return (
    <Card>
      <CardBody>
        <h2 className="text-lg font-semibold text-gray-900 mb-6">
          <Building className="w-5 h-5 inline mr-2" />
          회사 정보
        </h2>

        <div className="space-y-4">
          {/* 로고 업로드 */}
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-2">
              회사 로고
            </label>
            <div className="flex items-center gap-4">
              <div className="w-20 h-20 rounded-lg bg-gray-100 flex items-center justify-center border-2 border-dashed border-gray-300">
                {company.logo ? (
                  <Image
                    src={company.logo}
                    alt="Logo"
                    width={80}
                    height={80}
                    className="w-full h-full object-contain rounded-lg"
                  />
                ) : (
                  <Upload className="w-6 h-6 text-gray-400" />
                )}
              </div>
              <Button variant="secondary" size="sm">
                이미지 업로드
              </Button>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">
                회사명
              </label>
              <input
                type="text"
                value={company.name}
                onChange={(e) => setCompany({ ...company, name: e.target.value })}
                className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">
                사업자번호
              </label>
              <input
                type="text"
                value={company.businessNumber}
                onChange={(e) =>
                  setCompany({ ...company, businessNumber: e.target.value })
                }
                className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">
                이메일
              </label>
              <input
                type="email"
                value={company.email}
                onChange={(e) => setCompany({ ...company, email: e.target.value })}
                className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">
                전화번호
              </label>
              <input
                type="tel"
                value={company.phone}
                onChange={(e) => setCompany({ ...company, phone: e.target.value })}
                className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
              />
            </div>
            <div className="md:col-span-2">
              <label className="block text-sm font-medium text-gray-700 mb-1">
                주소
              </label>
              <input
                type="text"
                value={company.address}
                onChange={(e) => setCompany({ ...company, address: e.target.value })}
                className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
              />
            </div>
            <div className="md:col-span-2">
              <label className="block text-sm font-medium text-gray-700 mb-1">
                웹사이트
              </label>
              <input
                type="url"
                value={company.website}
                onChange={(e) => setCompany({ ...company, website: e.target.value })}
                className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
              />
            </div>
          </div>
        </div>
      </CardBody>
    </Card>
  );
}
