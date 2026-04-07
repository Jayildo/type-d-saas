"use client";

import { useState, useEffect, useCallback } from "react";
import Link from "next/link";
import Image from "next/image";
import {
  Search,
  ChevronLeft,
  ChevronRight,
  Loader2,
  Package,
} from "lucide-react";
import { Button, Card, CardBody, useToast } from "@/components/ui";
import { formatDate } from "@/lib/utils";

const CATEGORIES = [
  "의류",
  "신발",
  "가방",
  "악세서리",
  "화장품",
  "식품",
  "전자제품",
  "생활용품",
  "기타",
];

interface AdminProduct {
  id: string;
  sku: string;
  barcode: string | null;
  name: string;
  nameEn: string | null;
  category: string;
  images: string[];
  isCompanyOwned: boolean;
  isNoData: boolean;
  isActive: boolean;
  stockCount: number;
  user: {
    id: string;
    name: string;
    email: string;
  } | null;
  createdAt: string;
}

export default function AdminProductsPage() {
  const toast = useToast();
  const [products, setProducts] = useState<AdminProduct[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [categoryFilter, setCategoryFilter] = useState("");
  const [statusFilter, setStatusFilter] = useState("");
  const [ownershipFilter, setOwnershipFilter] = useState("");
  const [currentPage, setCurrentPage] = useState(1);
  const [totalProducts, setTotalProducts] = useState(0);
  const [totalPages, setTotalPages] = useState(1);
  const [togglingId, setTogglingId] = useState<string | null>(null);
  const itemsPerPage = 10;

  const fetchProducts = useCallback(async () => {
    setLoading(true);
    try {
      const params = new URLSearchParams({
        page: currentPage.toString(),
        limit: itemsPerPage.toString(),
      });
      if (search) params.set("search", search);
      if (categoryFilter) params.set("category", categoryFilter);
      if (statusFilter !== "") params.set("isActive", statusFilter);
      if (ownershipFilter !== "") params.set("isCompanyOwned", ownershipFilter);

      const res = await fetch(`/api/products?${params.toString()}`);
      const json = await res.json();

      if (json.success) {
        setProducts(json.data);
        setTotalProducts(json.pagination.total);
        setTotalPages(json.pagination.totalPages);
      }
    } catch (error) {
      console.error("Failed to fetch products:", error);
    } finally {
      setLoading(false);
    }
  }, [currentPage, search, categoryFilter, statusFilter, ownershipFilter]);

  useEffect(() => {
    fetchProducts();
  }, [fetchProducts]);

  // Reset page when filters change
  useEffect(() => {
    setCurrentPage(1);
  }, [search, categoryFilter, statusFilter, ownershipFilter]);

  const handleToggleActive = async (product: AdminProduct) => {
    setTogglingId(product.id);
    try {
      const res = await fetch(`/api/products/${product.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ isActive: !product.isActive }),
      });
      const json = await res.json();

      if (json.success) {
        toast.success(
          product.isActive
            ? "상품이 비활성화되었습니다."
            : "상품이 활성화되었습니다."
        );
        fetchProducts();
      } else {
        toast.error(json.error?.message || "처리 중 오류가 발생했습니다.");
      }
    } catch {
      toast.error("서버 오류가 발생했습니다.");
    } finally {
      setTogglingId(null);
    }
  };

  return (
    <div className="space-y-6">
      {/* 헤더 */}
      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-gray-900 dark:text-white">
            상품 관리
          </h1>
          <p className="text-gray-600 dark:text-gray-400 mt-1">
            전체 {totalProducts}개 상품
          </p>
        </div>
      </div>

      {/* 필터 */}
      <Card>
        <CardBody>
          <div className="flex flex-col md:flex-row gap-4">
            {/* 검색 */}
            <div className="flex-1 relative">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" />
              <input
                type="text"
                placeholder="상품명, SKU, 바코드 검색"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                className="w-full pl-10 pr-4 py-2 border border-gray-300 dark:border-gray-600 dark:bg-gray-700 dark:text-white rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
              />
            </div>

            {/* 카테고리 필터 */}
            <select
              value={categoryFilter}
              onChange={(e) => setCategoryFilter(e.target.value)}
              className="px-3 py-2 border border-gray-300 dark:border-gray-600 dark:bg-gray-700 dark:text-white rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
            >
              <option value="">전체 카테고리</option>
              {CATEGORIES.map((cat) => (
                <option key={cat} value={cat}>
                  {cat}
                </option>
              ))}
            </select>

            {/* 상태 필터 */}
            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
              className="px-3 py-2 border border-gray-300 dark:border-gray-600 dark:bg-gray-700 dark:text-white rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
            >
              <option value="">전체 상태</option>
              <option value="true">활성</option>
              <option value="false">비활성</option>
            </select>

            {/* 소유자 필터 */}
            <select
              value={ownershipFilter}
              onChange={(e) => setOwnershipFilter(e.target.value)}
              className="px-3 py-2 border border-gray-300 dark:border-gray-600 dark:bg-gray-700 dark:text-white rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
            >
              <option value="">전체 소유</option>
              <option value="false">고객 상품</option>
              <option value="true">자사 상품</option>
            </select>
          </div>
        </CardBody>
      </Card>

      {/* 상품 테이블 */}
      <Card>
        <div className="overflow-x-auto">
          <table className="w-full min-w-[600px]">
            <thead>
              <tr className="border-b border-gray-200 dark:border-gray-700 bg-gray-50 dark:bg-gray-700">
                <th className="text-left py-2 sm:py-3 px-2 sm:px-4 text-sm font-medium text-gray-500 dark:text-gray-400">
                  상품
                </th>
                <th className="hidden sm:table-cell text-left py-2 sm:py-3 px-2 sm:px-4 text-sm font-medium text-gray-500 dark:text-gray-400">
                  SKU
                </th>
                <th className="hidden md:table-cell text-left py-2 sm:py-3 px-2 sm:px-4 text-sm font-medium text-gray-500 dark:text-gray-400">
                  카테고리
                </th>
                <th className="hidden md:table-cell text-left py-2 sm:py-3 px-2 sm:px-4 text-sm font-medium text-gray-500 dark:text-gray-400">
                  소유자
                </th>
                <th className="text-right py-2 sm:py-3 px-2 sm:px-4 text-sm font-medium text-gray-500 dark:text-gray-400">
                  재고
                </th>
                <th className="text-left py-2 sm:py-3 px-2 sm:px-4 text-sm font-medium text-gray-500 dark:text-gray-400">
                  상태
                </th>
                <th className="hidden sm:table-cell text-left py-2 sm:py-3 px-2 sm:px-4 text-sm font-medium text-gray-500 dark:text-gray-400">
                  등록일
                </th>
                <th className="text-center py-2 sm:py-3 px-2 sm:px-4 text-sm font-medium text-gray-500 dark:text-gray-400">
                  관리
                </th>
              </tr>
            </thead>
            <tbody>
              {loading ? (
                <tr>
                  <td colSpan={8} className="py-12 text-center">
                    <Loader2 className="w-6 h-6 animate-spin mx-auto text-gray-400" />
                    <p className="text-sm text-gray-500 dark:text-gray-400 mt-2">
                      로딩 중...
                    </p>
                  </td>
                </tr>
              ) : products.length === 0 ? (
                <tr>
                  <td
                    colSpan={8}
                    className="py-12 text-center text-gray-500 dark:text-gray-400"
                  >
                    상품이 없습니다.
                  </td>
                </tr>
              ) : (
                products.map((product) => (
                  <tr
                    key={product.id}
                    className="border-b border-gray-100 dark:border-gray-800 hover:bg-gray-50 dark:hover:bg-gray-700"
                  >
                    {/* 상품 (썸네일 + 이름 + 바코드) */}
                    <td className="py-2 sm:py-3 px-2 sm:px-4">
                      <div className="flex items-center gap-3">
                        <div className="w-10 h-10 rounded-md bg-gray-100 dark:bg-gray-700 flex-shrink-0 overflow-hidden">
                          {product.images && product.images.length > 0 ? (
                            <Image
                              src={product.images[0]}
                              alt={product.name}
                              width={40}
                              height={40}
                              className="w-full h-full object-cover"
                            />
                          ) : (
                            <div className="w-full h-full flex items-center justify-center">
                              <Package className="w-5 h-5 text-gray-400" />
                            </div>
                          )}
                        </div>
                        <div className="min-w-0">
                          <p className="text-sm font-medium text-gray-900 dark:text-white truncate max-w-[160px]">
                            {product.name}
                          </p>
                          {product.barcode && (
                            <p className="text-xs text-gray-500 dark:text-gray-400 mt-0.5">
                              {product.barcode}
                            </p>
                          )}
                        </div>
                      </div>
                    </td>

                    {/* SKU */}
                    <td className="hidden sm:table-cell py-2 sm:py-3 px-2 sm:px-4">
                      <span className="text-xs font-mono text-gray-600 dark:text-gray-300 bg-gray-100 dark:bg-gray-700 px-1.5 py-0.5 rounded">
                        {product.sku}
                      </span>
                    </td>

                    {/* 카테고리 */}
                    <td className="hidden md:table-cell py-2 sm:py-3 px-2 sm:px-4 text-sm text-gray-600 dark:text-gray-300">
                      {product.category}
                    </td>

                    {/* 소유자 */}
                    <td className="hidden md:table-cell py-2 sm:py-3 px-2 sm:px-4">
                      {product.isCompanyOwned ? (
                        <span className="inline-flex items-center px-2 py-0.5 rounded text-xs font-medium bg-purple-100 text-purple-700 dark:bg-purple-900/30 dark:text-purple-400">
                          자사
                        </span>
                      ) : product.user ? (
                        <div>
                          <p className="text-sm text-gray-900 dark:text-white">
                            {product.user.name}
                          </p>
                          <p className="text-xs text-gray-500 dark:text-gray-400">
                            {product.user.email}
                          </p>
                        </div>
                      ) : (
                        <span className="text-xs text-gray-400">-</span>
                      )}
                    </td>

                    {/* 재고 */}
                    <td className="py-2 sm:py-3 px-2 sm:px-4 text-sm text-gray-900 dark:text-white text-right">
                      {product.stockCount}
                    </td>

                    {/* 상태 */}
                    <td className="py-2 sm:py-3 px-2 sm:px-4">
                      <span
                        className={`inline-flex items-center px-2 py-0.5 rounded-full text-xs font-medium ${
                          product.isActive
                            ? "bg-green-100 text-green-700 dark:bg-green-900/30 dark:text-green-400"
                            : "bg-red-100 text-red-700 dark:bg-red-900/30 dark:text-red-400"
                        }`}
                      >
                        {product.isActive ? "활성" : "비활성"}
                      </span>
                    </td>

                    {/* 등록일 */}
                    <td className="hidden sm:table-cell py-2 sm:py-3 px-2 sm:px-4 text-sm text-gray-500 dark:text-gray-400">
                      {formatDate(product.createdAt)}
                    </td>

                    {/* 관리 */}
                    <td className="py-2 sm:py-3 px-2 sm:px-4">
                      <div className="flex items-center justify-center gap-1">
                        <Link href={`/products/${product.id}`}>
                          <Button variant="ghost" size="sm">
                            상세
                          </Button>
                        </Link>
                        <Button
                          variant="ghost"
                          size="sm"
                          disabled={togglingId === product.id}
                          onClick={() => handleToggleActive(product)}
                          className={
                            product.isActive
                              ? "text-red-600 hover:text-red-700 hover:bg-red-50 dark:hover:bg-red-900/20"
                              : "text-green-600 hover:text-green-700 hover:bg-green-50 dark:hover:bg-green-900/20"
                          }
                        >
                          {togglingId === product.id ? (
                            <Loader2 className="w-3 h-3 animate-spin" />
                          ) : product.isActive ? (
                            "비활성화"
                          ) : (
                            "활성화"
                          )}
                        </Button>
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>

        {/* 페이지네이션 */}
        {totalPages > 1 && (
          <div className="flex items-center justify-between px-4 py-3 border-t border-gray-200 dark:border-gray-700">
            <p className="text-sm text-gray-500 dark:text-gray-400">
              {(currentPage - 1) * itemsPerPage + 1}-
              {Math.min(currentPage * itemsPerPage, totalProducts)} /{" "}
              {totalProducts}개
            </p>
            <div className="flex items-center gap-2">
              <Button
                variant="secondary"
                size="sm"
                disabled={currentPage === 1}
                onClick={() => setCurrentPage((p) => p - 1)}
              >
                <ChevronLeft className="w-4 h-4" />
              </Button>
              <span className="text-sm text-gray-600 dark:text-gray-400">
                {currentPage} / {totalPages}
              </span>
              <Button
                variant="secondary"
                size="sm"
                disabled={currentPage === totalPages}
                onClick={() => setCurrentPage((p) => p + 1)}
              >
                <ChevronRight className="w-4 h-4" />
              </Button>
            </div>
          </div>
        )}
      </Card>
    </div>
  );
}
