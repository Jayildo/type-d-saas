"use client";

import { useState, useEffect, useCallback } from "react";
import {
  DollarSign,
  Plus,
  TrendingUp,
  Calendar,
} from "lucide-react";
import { Button, Input, Card, CardBody, Alert } from "@/components/ui";
import { formatDate } from "@/lib/utils";

interface ExchangeRateItem {
  id: string;
  fromCurrency: string;
  toCurrency: string;
  rate: number;
  effectiveDate: string;
  createdBy: string | null;
  createdAt: string;
}

export default function ExchangeRatesPage() {
  const [rates, setRates] = useState<ExchangeRateItem[]>([]);
  const [currentRate, setCurrentRate] = useState<ExchangeRateItem | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [showForm, setShowForm] = useState(false);
  const [form, setForm] = useState({
    fromCurrency: "CNY",
    toCurrency: "KRW",
    rate: "",
    effectiveDate: new Date().toISOString().split("T")[0],
  });
  const [submitting, setSubmitting] = useState(false);

  const fetchRates = useCallback(async () => {
    setLoading(true);
    try {
      const [listRes, currentRes] = await Promise.all([
        fetch("/api/exchange-rates?limit=50"),
        fetch("/api/exchange-rates?current=true&fromCurrency=CNY&toCurrency=KRW"),
      ]);
      const listData = await listRes.json();
      const currentData = await currentRes.json();

      if (listData.success) setRates(listData.data);
      if (currentData.success) setCurrentRate(currentData.data);
    } catch {
      setError("환율 정보를 불러오는데 실패했습니다.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchRates();
  }, [fetchRates]);

  const handleSubmit = async () => {
    if (!form.rate || Number(form.rate) <= 0) {
      setError("유효한 환율을 입력해주세요.");
      return;
    }
    setSubmitting(true);
    setError("");
    try {
      const res = await fetch("/api/exchange-rates", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          ...form,
          rate: Number(form.rate),
        }),
      });
      const data = await res.json();
      if (data.success) {
        setShowForm(false);
        setForm((p) => ({ ...p, rate: "" }));
        fetchRates();
      } else {
        setError(data.error?.message || "등록 실패");
      }
    } catch {
      setError("환율 등록 중 오류가 발생했습니다.");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">환율 관리</h1>
          <p className="text-gray-500 mt-1">CNY → KRW 환율 설정</p>
        </div>
        <Button onClick={() => setShowForm(!showForm)}>
          <Plus className="w-4 h-4 mr-1" />
          환율 등록
        </Button>
      </div>

      {error && (
        <Alert variant="error">
          {error}
        </Alert>
      )}

      {/* 현재 적용 환율 */}
      {currentRate && (
        <Card className="bg-blue-50 border-blue-200">
          <CardBody className="flex items-center gap-4">
            <div className="p-3 bg-blue-100 rounded-lg">
              <TrendingUp className="w-6 h-6 text-blue-700" />
            </div>
            <div>
              <div className="text-sm text-blue-600">현재 적용 환율</div>
              <div className="text-2xl font-bold text-blue-900">
                1 {currentRate.fromCurrency} = {currentRate.rate.toLocaleString()} {currentRate.toCurrency}
              </div>
              <div className="text-xs text-blue-500 mt-1">
                적용일: {formatDate(currentRate.effectiveDate)}
              </div>
            </div>
          </CardBody>
        </Card>
      )}

      {/* 등록 폼 */}
      {showForm && (
        <Card>
          <CardBody className="space-y-4">
            <h3 className="font-semibold text-lg text-gray-900">새 환율 등록</h3>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  통화 (FROM → TO)
                </label>
                <div className="flex gap-2 items-center">
                  <Input value={form.fromCurrency} disabled className="w-20" />
                  <span className="text-gray-400">→</span>
                  <Input value={form.toCurrency} disabled className="w-20" />
                </div>
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  환율 *
                </label>
                <Input
                  type="number"
                  step="0.01"
                  placeholder="예: 185.50"
                  value={form.rate}
                  onChange={(e) => setForm((p) => ({ ...p, rate: e.target.value }))}
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  적용일 *
                </label>
                <Input
                  type="date"
                  value={form.effectiveDate}
                  onChange={(e) =>
                    setForm((p) => ({ ...p, effectiveDate: e.target.value }))
                  }
                />
              </div>
            </div>
            <div className="flex gap-2">
              <Button onClick={handleSubmit} disabled={submitting}>
                {submitting ? "등록 중..." : "등록"}
              </Button>
              <Button variant="outline" onClick={() => setShowForm(false)}>
                취소
              </Button>
            </div>
          </CardBody>
        </Card>
      )}

      {/* 환율 이력 */}
      <Card>
        <CardBody>
          <h3 className="font-semibold text-lg text-gray-900 mb-4">환율 이력</h3>
          {loading ? (
            <div className="text-center py-8 text-gray-500">로딩 중...</div>
          ) : rates.length === 0 ? (
            <div className="text-center py-8">
              <DollarSign className="w-12 h-12 text-gray-300 mx-auto mb-3" />
              <p className="text-gray-500">등록된 환율이 없습니다.</p>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead className="bg-gray-50">
                  <tr>
                    <th className="text-left px-4 py-3">통화</th>
                    <th className="text-right px-4 py-3">환율</th>
                    <th className="text-left px-4 py-3">적용일</th>
                    <th className="text-left px-4 py-3">등록일</th>
                  </tr>
                </thead>
                <tbody>
                  {rates.map((rate) => (
                    <tr key={rate.id} className="border-t hover:bg-gray-50">
                      <td className="px-4 py-3">
                        <div className="flex items-center gap-2">
                          <Calendar className="w-4 h-4 text-gray-400" />
                          {rate.fromCurrency} → {rate.toCurrency}
                        </div>
                      </td>
                      <td className="text-right px-4 py-3 font-semibold">
                        {rate.rate.toLocaleString()}
                      </td>
                      <td className="px-4 py-3 text-gray-600">
                        {formatDate(rate.effectiveDate)}
                      </td>
                      <td className="px-4 py-3 text-gray-500">
                        {formatDate(rate.createdAt)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </CardBody>
      </Card>
    </div>
  );
}
