"use client";
import { cn } from "@/lib/utils";

interface TabNavigationProps {
  activeTab: "pipe" | "dump" | "dec" | "fix"
  onTabChange: (tab: "pipe" | "dump" | "dec" | "fix") => void
}

const tabs = [
  { id: "pipe" as const, label: "Smart Auto" },
  { id: "dump" as const, label: "Dumper" },
  { id: "dec" as const, label: "Decryptor" },
  { id: "fix" as const, label: "Fixer" },
]

export function TabNavigation({ activeTab, onTabChange }: TabNavigationProps) {
  return (
    <div className="flex gap-0 shrink-0 bg-[rgba(4,8,12,0.5)] border-b border-[rgba(0,136,204,0.12)] backdrop-blur-[6px] px-[18px]">
      {tabs.map((tab) => (
        <button
          key={tab.id}
          onClick={() => onTabChange(tab.id)}
          className={cn(
            "px-[22px] py-[10px] text-[11px] font-bold tracking-[1px] uppercase cursor-pointer border-b-2 border-transparent transition-all duration-200 relative",
            activeTab === tab.id
              ? "text-[#44ccff] border-b-[#44ccff]"
              : "text-[#4a4f68] hover:text-[#8a8fa8]"
          )}
        >
          {tab.label}
          {activeTab === tab.id && (
            <span className="absolute bottom-0 left-[20%] right-[20%] h-[2px] bg-[#44ccff] blur-[4px]" />
          )}
        </button>
      ))}
    </div>
  )
}
