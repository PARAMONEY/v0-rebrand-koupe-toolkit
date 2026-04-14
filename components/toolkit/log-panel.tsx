"use client";
import { cn } from "@/lib/utils";
import { LogEntry, LogEntryData } from "./log-entry";
import { useRef, useEffect, useState } from "react";
import { Rocket } from "lucide-react";

interface LogPanelProps {
  title: string
  logs: LogEntryData[]
  onClear?: () => void
  emptyMessage?: string
  emptyHint?: string
  className?: string
  filters?: string[]
}

export function LogPanel({ 
  title, 
  logs, 
  onClear, 
  emptyMessage = "No activity yet",
  emptyHint,
  className,
  filters = ["all", "success", "error"]
}: LogPanelProps) {
  const logBodyRef = useRef<HTMLDivElement>(null)
  const [activeFilter, setActiveFilter] = useState("all")
  
  useEffect(() => {
    if (logBodyRef.current) {
      logBodyRef.current.scrollTop = logBodyRef.current.scrollHeight
    }
  }, [logs])

  const filteredLogs = activeFilter === "all" 
    ? logs 
    : logs.filter(log => log.type === activeFilter)

  return (
    <div className={cn(
      "flex-1 flex flex-col bg-[rgba(255,255,255,0.01)] border border-[rgba(255,255,255,0.07)] rounded-[14px] overflow-hidden min-h-0 backdrop-blur-[8px]",
      className
    )}>
      {/* Header */}
      <div className="flex items-center px-3 py-[7px] border-b border-[rgba(255,255,255,0.06)] shrink-0 bg-[rgba(0,0,0,0.08)] gap-[6px]">
        <span className="font-mono text-[10px] tracking-[1.5px] uppercase text-[#4a4f68] flex items-center gap-[6px]">
          <span className="w-[5px] h-[5px] rounded-full bg-[#0099dd] shadow-[0_0_6px_#0099dd] animate-pulse-slow" />
          {title}
        </span>
        
        {/* Filter tabs */}
        <div className="flex gap-[2px] ml-auto">
          {filters.map((filter) => (
            <button
              key={filter}
              onClick={() => setActiveFilter(filter)}
              className={cn(
                "px-2 py-[3px] rounded-[5px] text-[9px] font-semibold transition-all duration-150",
                activeFilter === filter
                  ? "text-[#44ccff] bg-[rgba(0,153,221,0.25)]"
                  : "text-[#4a4f68] hover:text-[#8a8fa8] hover:bg-[rgba(255,255,255,0.04)]"
              )}
            >
              {filter === "all" ? "All" : filter === "success" ? "OK" : filter.charAt(0).toUpperCase() + filter.slice(1)}
            </button>
          ))}
        </div>
        
        {onClear && (
          <button 
            onClick={onClear}
            className="px-2 py-[3px] rounded text-[9px] font-semibold text-[#4a4f68] bg-[#12121a] border border-[rgba(255,255,255,0.04)] hover:text-[#8a8fa8] hover:border-[rgba(255,255,255,0.08)] transition-all duration-150 ml-1"
          >
            Clear
          </button>
        )}
      </div>
      
      {/* Body */}
      <div 
        ref={logBodyRef}
        className="flex-1 overflow-y-auto p-[5px_7px] flex flex-col gap-[1px] font-mono text-[11px] leading-relaxed"
      >
        {filteredLogs.length === 0 ? (
          <div className="flex flex-col items-center justify-center h-full text-[#2a2f44] gap-2 text-xs text-center px-5">
            <Rocket className="w-9 h-9 opacity-20" />
            <span>{emptyMessage}</span>
            {emptyHint && (
              <span className="text-[10px] text-[#2a2f44]">{emptyHint}</span>
            )}
          </div>
        ) : (
          filteredLogs.map((entry) => (
            <LogEntry key={entry.id} entry={entry} />
          ))
        )}
      </div>
    </div>
  )
}
