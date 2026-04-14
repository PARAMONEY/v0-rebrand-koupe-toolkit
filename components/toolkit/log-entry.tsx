"use client";
import { cn } from "@/lib/utils";
import { ArrowRight, Check, X, AlertTriangle } from "lucide-react";

export interface LogEntryData {
  id: string
  type: "info" | "success" | "error" | "warn"
  message: string
  timestamp: string
}

interface LogEntryProps {
  entry: LogEntryData
}

const icons = {
  info: ArrowRight,
  success: Check,
  error: X,
  warn: AlertTriangle,
}

const colors = {
  info: "text-[#44ccff]",
  success: "text-[#22c55e]",
  error: "text-[#ef4444]",
  warn: "text-[#f59e0b]",
}

const msgColors = {
  info: "text-[#8a8fa8]",
  success: "text-[#22c55e]",
  error: "text-[#ef4444]",
  warn: "text-[#f59e0b]",
}

export function LogEntry({ entry }: LogEntryProps) {
  const Icon = icons[entry.type]
  
  return (
    <div className={cn(
      "flex items-start gap-[7px] px-2 py-[3px] rounded-[6px] font-mono text-[11px] shrink-0 border border-transparent animate-fade-in",
      entry.type
    )}>
      <span className="text-[#2a2f44] text-[10px] shrink-0 min-w-[58px]">
        {entry.timestamp}
      </span>
      <span className={cn("shrink-0 w-3 flex items-center justify-center", colors[entry.type])}>
        <Icon className="w-3 h-3" />
      </span>
      <span className={cn("flex-1 break-words", msgColors[entry.type])}>
        {entry.message}
      </span>
    </div>
  )
}
