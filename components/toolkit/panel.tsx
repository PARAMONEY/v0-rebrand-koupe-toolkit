"use client";
import { cn } from "@/lib/utils";
import { ReactNode } from "react";

interface PanelProps {
  children: ReactNode
  className?: string
}

export function Panel({ children, className }: PanelProps) {
  return (
    <div className={cn(
      "bg-[rgba(4,8,12,0.45)] border border-[rgba(255,255,255,0.08)] rounded-2xl p-[14px] flex flex-col overflow-hidden backdrop-blur-[8px] transition-colors duration-200 hover:border-[rgba(0,136,204,0.18)]",
      className
    )}>
      {children}
    </div>
  )
}

interface SectionHeaderProps {
  label: string
  children?: ReactNode
}

export function SectionHeader({ label, children }: SectionHeaderProps) {
  return (
    <div className="flex items-center gap-2 mb-3 pb-[10px] border-b border-[rgba(255,255,255,0.04)] shrink-0">
      <span className="w-[5px] h-[5px] rounded-full bg-[#0099dd] shadow-[0_0_8px_rgba(0,153,221,0.25)]" />
      <span className="text-[10px] font-bold tracking-[1.5px] uppercase text-[#4a4f68]">
        {label}
      </span>
      {children}
    </div>
  )
}
