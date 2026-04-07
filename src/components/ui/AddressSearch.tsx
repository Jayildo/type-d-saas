"use client";

import { useState, useRef, useEffect, useCallback } from "react";
import { Search, Loader2 } from "lucide-react";
import { cn } from "@/lib/utils";

interface JusoResult {
  roadAddr: string;
  jibunAddr: string;
  zipNo: string;
  bdNm: string;
}

interface AddressSearchProps {
  onSelect: (addr: JusoResult) => void;
  className?: string;
}

export function AddressSearch({ onSelect, className }: AddressSearchProps) {
  const [keyword, setKeyword] = useState("");
  const [results, setResults] = useState<JusoResult[]>([]);
  const [isOpen, setIsOpen] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [totalCount, setTotalCount] = useState(0);
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const containerRef = useRef<HTMLDivElement>(null);

  const search = useCallback(async (query: string) => {
    if (query.length < 2) {
      setResults([]);
      setIsOpen(false);
      return;
    }

    setIsLoading(true);
    setError(null);

    try {
      const res = await fetch(`/api/juso/search?keyword=${encodeURIComponent(query)}`);
      const json = await res.json();

      if (!json.success) {
        setError(json.error?.message || "주소 검색 실패");
        setResults([]);
      } else {
        setResults(json.data);
        setTotalCount(json.meta?.totalCount || 0);
        setIsOpen(true);
      }
    } catch {
      setError("주소 검색 중 오류가 발생했습니다.");
      setResults([]);
    } finally {
      setIsLoading(false);
    }
  }, []);

  const handleChange = (value: string) => {
    setKeyword(value);

    if (timerRef.current) clearTimeout(timerRef.current);

    timerRef.current = setTimeout(() => {
      search(value);
    }, 500);
  };

  const handleSelect = (addr: JusoResult) => {
    onSelect(addr);
    setKeyword(addr.roadAddr);
    setIsOpen(false);
    setResults([]);
  };

  // Close dropdown on outside click
  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setIsOpen(false);
      }
    };
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  // Cleanup timer on unmount
  useEffect(() => {
    return () => {
      if (timerRef.current) clearTimeout(timerRef.current);
    };
  }, []);

  return (
    <div ref={containerRef} className={cn("relative", className)}>
      <div className="relative">
        <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" />
        <input
          type="text"
          value={keyword}
          onChange={(e) => handleChange(e.target.value)}
          placeholder="도로명, 건물명 또는 지번으로 검색"
          className={cn(
            "w-full pl-9 pr-3 py-2 border rounded-lg text-sm transition-colors",
            "bg-white text-gray-900",
            "focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent",
            "placeholder:text-gray-400",
            "border-gray-300 hover:border-gray-400"
          )}
        />
        {isLoading && (
          <Loader2 className="absolute right-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400 animate-spin" />
        )}
      </div>

      {isOpen && (
        <div className="absolute z-50 mt-1 w-full bg-white border border-gray-200 rounded-lg shadow-lg max-h-64 overflow-y-auto">
          {results.length === 0 ? (
            <div className="px-4 py-3 text-sm text-gray-500 text-center">
              검색 결과가 없습니다.
            </div>
          ) : (
            <>
              <div className="px-4 py-2 text-xs text-gray-500 border-b border-gray-100">
                총 {totalCount.toLocaleString()}건
              </div>
              {results.map((addr, i) => (
                <button
                  key={i}
                  type="button"
                  onClick={() => handleSelect(addr)}
                  className="w-full text-left px-4 py-3 hover:bg-blue-50 transition-colors border-b border-gray-50 last:border-b-0"
                >
                  <div className="text-sm font-medium text-gray-900">{addr.roadAddr}</div>
                  <div className="text-xs text-gray-500 mt-0.5">
                    [{addr.zipNo}] {addr.bdNm && `${addr.bdNm}`}
                  </div>
                </button>
              ))}
            </>
          )}
        </div>
      )}

      {error && (
        <p className="mt-1.5 text-xs text-red-500">{error}</p>
      )}
    </div>
  );
}
