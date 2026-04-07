"use client";

import Link from "next/link";
import { User } from "lucide-react";
import { OrderDetailData } from "./types";

interface CustomerInfoCardProps {
  user: OrderDetailData["user"];
}

export default function CustomerInfoCard({ user }: CustomerInfoCardProps) {
  return (
    <div className="bg-white dark:bg-gray-800 rounded-xl shadow-sm border dark:border-gray-700">
      <div className="px-6 py-4 border-b dark:border-gray-700 flex items-center gap-2">
        <User className="w-5 h-5 text-gray-600 dark:text-gray-400" />
        <h2 className="font-semibold text-gray-900 dark:text-white">고객 정보</h2>
      </div>
      <div className="p-6 space-y-3">
        <div>
          <p className="text-xs text-gray-500 dark:text-gray-400">이름</p>
          <p className="text-sm font-medium text-gray-900 dark:text-white">{user.name}</p>
        </div>
        <div>
          <p className="text-xs text-gray-500 dark:text-gray-400">이메일</p>
          <p className="text-sm text-gray-900 dark:text-white">{user.email}</p>
        </div>
        {user.phone && (
          <div>
            <p className="text-xs text-gray-500 dark:text-gray-400">연락처</p>
            <p className="text-sm text-gray-900 dark:text-white">{user.phone}</p>
          </div>
        )}
        <Link
          href={`/admin/users`}
          className="text-xs text-blue-600 dark:text-blue-400 hover:underline"
        >
          사용자 관리에서 보기
        </Link>
      </div>
    </div>
  );
}
