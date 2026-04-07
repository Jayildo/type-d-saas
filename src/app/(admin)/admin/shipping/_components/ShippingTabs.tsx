"use client";

import { Settings, Users } from "lucide-react";
import { TabType } from "./types";

interface ShippingTabsProps {
  activeTab: TabType;
  onTabChange: (tab: TabType) => void;
  customerConfigCount: number;
}

export const ShippingTabs = ({ activeTab, onTabChange, customerConfigCount }: ShippingTabsProps) => {
  return (
    <div className="border-b border-gray-200">
      <nav className="flex gap-4">
        <button
          onClick={() => onTabChange("default")}
          className={`py-3 px-1 border-b-2 font-medium text-sm transition-colors ${
            activeTab === "default"
              ? "border-blue-500 text-blue-600"
              : "border-transparent text-gray-500 hover:text-gray-700"
          }`}
        >
          <Settings className="w-4 h-4 inline mr-2" />
          기본 설정
        </button>
        <button
          onClick={() => onTabChange("customer")}
          className={`py-3 px-1 border-b-2 font-medium text-sm transition-colors ${
            activeTab === "customer"
              ? "border-blue-500 text-blue-600"
              : "border-transparent text-gray-500 hover:text-gray-700"
          }`}
        >
          <Users className="w-4 h-4 inline mr-2" />
          고객별 설정
          {customerConfigCount > 0 && (
            <span className="ml-2 px-2 py-0.5 bg-blue-100 text-blue-600 rounded-full text-xs">
              {customerConfigCount}
            </span>
          )}
        </button>
      </nav>
    </div>
  );
};
