"use client";
import { cn } from "@/lib/utils";

interface StatCardProps {
  value: string | number
  label: string
  color?: "cyan" | "green" | "red" | "warn" | "default"
}

const colorClasses = {
  cyan: "text-[#44ccff]",
  green: "text-[#22c55e]",
  red: "text-[#ef4444]",
  warn: "text-[#f59e0b]",
  default: "text-[#f0f0f5]",
}

export function StatCard({ value, label, color = "default" }: StatCardProps) {
  return (
    <div className="bg-[rgba(255,255,255,0.015)] border border-[rgba(255,255,255,0.07)] rounded-xl p-[10px] text-center backdrop-blur-[8px] transition-all duration-150 hover:border-[rgba(0,136,204,0.2)] hover:-translate-y-[1px]">
      <div className={cn("font-mono text-lg font-bold leading-tight", colorClasses[color])}>
        {value}
      </div>
      <div className="text-[9px] font-semibold tracking-[1px] uppercase text-[#4a4f68] mt-[2px]">
        {label}
      </div>
    </div>
  )
}
