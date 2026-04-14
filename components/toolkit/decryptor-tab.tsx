"use client";
import { useState, useCallback } from "react";
import { Panel, SectionHeader } from "./panel";
import { StatCard } from "./stat-card";
import { LogPanel } from "./log-panel";
import { ProgressBar } from "./progress-bar";
import { LogEntryData } from "./log-entry";
import { Play, X, Folder, RefreshCw, File } from "lucide-react";
import { cn } from "@/lib/utils";

interface QueueItem {
  name: string
  status: "ready" | "processing" | "success" | "failed"
}

export function DecryptorTab() {
  const [inputDir, setInputDir] = useState("")
  const [outputDir, setOutputDir] = useState("")
  const [keySource, setKeySource] = useState("")
  const [keyType, setKeyType] = useState<"file" | "cfx">("file")
  const [isProcessing, setIsProcessing] = useState(false)
  const [logs, setLogs] = useState<LogEntryData[]>([])
  const [sessionLogs, setSessionLogs] = useState<LogEntryData[]>([])
  const [progress, setProgress] = useState(0)
  const [queue, setQueue] = useState<QueueItem[]>([
    { name: "resource_1", status: "ready" },
    { name: "resource_2", status: "ready" },
    { name: "resource_3", status: "ready" },
  ])
  const [stats, setStats] = useState({
    total: 0,
    done: 0,
    ok: 0,
    failed: 0,
    copied: 0
  })
  const [currentResource, setCurrentResource] = useState({
    name: "Waiting to start...",
    status: "Configure settings and click Start"
  })

  const addLog = useCallback((type: LogEntryData["type"], message: string) => {
    const entry: LogEntryData = {
      id: crypto.randomUUID(),
      type,
      message,
      timestamp: new Date().toLocaleTimeString()
    }
    setLogs(prev => [...prev, entry])
  }, [])

  const addSessionLog = useCallback((type: LogEntryData["type"], message: string) => {
    const entry: LogEntryData = {
      id: crypto.randomUUID(),
      type,
      message,
      timestamp: new Date().toLocaleTimeString()
    }
    setSessionLogs(prev => [...prev, entry])
  }, [])

  const handleStart = async () => {
    if (!inputDir || !outputDir || !keySource) {
      addSessionLog("warn", "Please configure all settings first")
      return
    }

    setIsProcessing(true)
    setProgress(0)
    setStats({ total: 0, done: 0, ok: 0, failed: 0, copied: 0 })
    addSessionLog("info", "Starting decryption...")

    // Simulate decryption process
    const totalFiles = 45
    setStats(prev => ({ ...prev, total: totalFiles }))
    setCurrentResource({ name: "Initializing...", status: "Starting decryption process..." })

    for (let i = 0; i < queue.length; i++) {
      const resource = queue[i]
      
      setQueue(prev => prev.map((q, idx) => 
        idx === i ? { ...q, status: "processing" } : q
      ))
      setCurrentResource({ name: resource.name, status: "Processing..." })
      addLog("info", `Processing ${resource.name}...`)

      // Simulate file processing
      const filesInResource = Math.floor(totalFiles / queue.length)
      for (let j = 0; j < filesInResource; j++) {
        await new Promise(resolve => setTimeout(resolve, 150))
        
        const random = Math.random()
        if (random > 0.8) {
          setStats(prev => ({ ...prev, failed: prev.failed + 1, done: prev.done + 1 }))
          addLog("error", `Failed: ${resource.name}/file_${j}.lua`)
        } else if (random > 0.6) {
          setStats(prev => ({ ...prev, copied: prev.copied + 1, done: prev.done + 1 }))
          addLog("warn", `Copied: ${resource.name}/file_${j}.lua (plain)`)
        } else {
          setStats(prev => ({ ...prev, ok: prev.ok + 1, done: prev.done + 1 }))
          addLog("success", `Decrypted: ${resource.name}/file_${j}.lua`)
        }

        setProgress(((i * filesInResource + j + 1) / totalFiles) * 100)
      }

      setQueue(prev => prev.map((q, idx) => 
        idx === i ? { ...q, status: Math.random() > 0.2 ? "success" : "failed" } : q
      ))
      addLog("success", `Completed ${resource.name}`)
    }

    setProgress(100)
    setIsProcessing(false)
    setCurrentResource({ name: "Complete!", status: "Decryption finished" })
    addSessionLog("success", `Decryption complete — ${stats.ok} decrypted, ${stats.copied} copied, ${stats.failed} failed`)
  }

  const handleClear = () => {
    setLogs([])
    setStats({ total: 0, done: 0, ok: 0, failed: 0, copied: 0 })
    setProgress(0)
    setQueue(prev => prev.map(q => ({ ...q, status: "ready" })))
    setCurrentResource({ name: "Waiting to start...", status: "Configure settings and click Start" })
  }

  const ringCircumference = 2 * Math.PI * 46
  const ringProgress = ((stats.total > 0 ? stats.done / stats.total : 0) * ringCircumference)

  return (
    <div className="flex flex-col gap-2 p-2 h-full overflow-hidden">
      <div className="grid grid-cols-[270px_1fr_240px] gap-2 flex-1 overflow-hidden">
        {/* Left: Control Panel */}
        <Panel className="overflow-y-auto">
          <SectionHeader label="Control Center" />
          
          {/* Input Folder */}
          <div className="mb-[10px]">
            <label className="text-[9px] font-semibold tracking-[0.1em] uppercase text-[#4a4f68] block mb-1">
              Input Folder
            </label>
            <div className="flex gap-1">
              <input
                type="text"
                value={inputDir}
                onChange={(e) => setInputDir(e.target.value)}
                placeholder="Select input folder..."
                readOnly
                className="flex-1 px-3 py-[9px] bg-[rgba(255,255,255,0.04)] border border-[rgba(255,255,255,0.1)] rounded-[10px] text-[#f0f0f5] font-mono text-xs outline-none transition-all duration-150 placeholder:text-[#2a2f44]"
              />
              <button 
                onClick={() => setInputDir("/Data/Decrypt_Input")}
                className="w-9 h-9 shrink-0 bg-[rgba(255,255,255,0.04)] border border-[rgba(255,255,255,0.1)] rounded-[10px] text-[#4a4f68] flex items-center justify-center hover:bg-[rgba(0,136,204,0.12)] hover:border-[rgba(0,136,204,0.3)] hover:text-[#f0f0f5] transition-all duration-150"
              >
                <Folder className="w-4 h-4" />
              </button>
            </div>
          </div>

          {/* Output Folder */}
          <div className="mb-[10px]">
            <label className="text-[9px] font-semibold tracking-[0.1em] uppercase text-[#4a4f68] block mb-1">
              Output Folder
            </label>
            <div className="flex gap-1">
              <input
                type="text"
                value={outputDir}
                onChange={(e) => setOutputDir(e.target.value)}
                placeholder="Select output folder..."
                readOnly
                className="flex-1 px-3 py-[9px] bg-[rgba(255,255,255,0.04)] border border-[rgba(255,255,255,0.1)] rounded-[10px] text-[#f0f0f5] font-mono text-xs outline-none transition-all duration-150 placeholder:text-[#2a2f44]"
              />
              <button 
                onClick={() => setOutputDir("/Data/Decrypt_Output")}
                className="w-9 h-9 shrink-0 bg-[rgba(255,255,255,0.04)] border border-[rgba(255,255,255,0.1)] rounded-[10px] text-[#4a4f68] flex items-center justify-center hover:bg-[rgba(0,136,204,0.12)] hover:border-[rgba(0,136,204,0.3)] hover:text-[#f0f0f5] transition-all duration-150"
              >
                <Folder className="w-4 h-4" />
              </button>
            </div>
          </div>

          {/* Key Source */}
          <div className="mb-[10px]">
            <label className="text-[9px] font-semibold tracking-[0.1em] uppercase text-[#4a4f68] block mb-1">
              Key Source
            </label>
            
            {/* Key Type Toggle */}
            <div className="flex bg-[rgba(255,255,255,0.02)] border border-[rgba(255,255,255,0.08)] rounded-xl p-[3px] gap-[2px] mb-[6px]">
              <label className={cn(
                "flex-1 flex items-center justify-center gap-1 cursor-pointer px-2 py-[5px] rounded-[9px] text-[10px] font-semibold tracking-[0.07em] uppercase transition-all duration-150",
                keyType === "file"
                  ? "bg-[rgba(0,136,204,0.15)] text-[#44ccff] border border-[rgba(0,136,204,0.35)]"
                  : "text-[#4a4f68] hover:text-[#8a8fa8] hover:bg-[rgba(255,255,255,0.04)]"
              )}>
                <input
                  type="radio"
                  name="keyType"
                  value="file"
                  checked={keyType === "file"}
                  onChange={() => setKeyType("file")}
                  className="hidden"
                />
                <File className="w-3 h-3" /> grants.txt
              </label>
              <label className={cn(
                "flex-1 flex items-center justify-center gap-1 cursor-pointer px-2 py-[5px] rounded-[9px] text-[10px] font-semibold tracking-[0.07em] uppercase transition-all duration-150",
                keyType === "cfx"
                  ? "bg-[rgba(0,136,204,0.15)] text-[#44ccff] border border-[rgba(0,136,204,0.35)]"
                  : "text-[#4a4f68] hover:text-[#8a8fa8] hover:bg-[rgba(255,255,255,0.04)]"
              )}>
                <input
                  type="radio"
                  name="keyType"
                  value="cfx"
                  checked={keyType === "cfx"}
                  onChange={() => setKeyType("cfx")}
                  className="hidden"
                />
                🔑 CFX Key
              </label>
            </div>

            <div className="flex gap-1">
              <textarea
                value={keySource}
                onChange={(e) => setKeySource(e.target.value)}
                placeholder={keyType === "file" ? "Browse for grants.txt or paste here..." : "Enter CFX key (starts with cfxk_)..."}
                className="flex-1 min-h-[44px] resize-none px-3 py-[9px] bg-[rgba(255,255,255,0.04)] border border-[rgba(255,255,255,0.1)] rounded-[10px] text-[#f0f0f5] font-mono text-xs outline-none focus:border-[rgba(0,136,204,0.45)] transition-all duration-150 placeholder:text-[#2a2f44]"
              />
              {keyType === "file" && (
                <button 
                  onClick={() => setKeySource("/Data/Grants/grants.txt")}
                  className="w-9 self-stretch shrink-0 bg-[rgba(255,255,255,0.04)] border border-[rgba(255,255,255,0.1)] rounded-[10px] text-[#4a4f68] flex items-center justify-center hover:bg-[rgba(0,136,204,0.12)] hover:border-[rgba(0,136,204,0.3)] hover:text-[#f0f0f5] transition-all duration-150"
                >
                  <Folder className="w-4 h-4" />
                </button>
              )}
            </div>
          </div>

          {/* Action Buttons */}
          <div className="grid grid-cols-[1fr_auto] gap-[5px] mt-2">
            <button
              onClick={handleStart}
              disabled={isProcessing}
              className="px-4 py-[10px] bg-gradient-to-br from-[#006699] to-[#0099dd] text-white border border-[rgba(0,136,204,0.45)] rounded-[10px] text-xs font-bold shadow-[0_4px_16px_rgba(0,153,221,0.25)] hover:brightness-115 disabled:opacity-35 disabled:cursor-not-allowed transition-all duration-200 flex items-center justify-center gap-[6px]"
            >
              {isProcessing ? (
                <>
                  <span className="w-[11px] h-[11px] border-2 border-[rgba(255,255,255,0.2)] border-t-white rounded-full animate-spin-fast" />
                  Processing...
                </>
              ) : (
                <>
                  <Play className="w-3 h-3" /> Start Decryption
                </>
              )}
            </button>
            <button
              onClick={handleClear}
              className="px-3 py-[10px] bg-[rgba(239,68,68,0.1)] text-[#ef4444] border border-[rgba(239,68,68,0.25)] rounded-[10px] text-xs font-bold hover:bg-[rgba(239,68,68,0.2)] transition-all duration-200 flex items-center justify-center"
            >
              <X className="w-3 h-3" />
            </button>
          </div>

          {/* Session Log */}
          <LogPanel
            title="Session Log"
            logs={sessionLogs}
            onClear={() => setSessionLogs([])}
            className="flex-1 mt-[10px] min-h-[100px]"
            filters={["all"]}
          />
        </Panel>

        {/* Center: Live Decryption */}
        <Panel>
          <SectionHeader label="Live Decryption" />
          
          <div className="flex-1 flex flex-col gap-[6px] min-h-0">
            {/* Hero Card */}
            <div className="bg-[rgba(0,136,204,0.03)] border border-[rgba(0,136,204,0.15)] rounded-[14px] px-4 py-3 text-center shrink-0 relative overflow-hidden backdrop-blur-[8px]">
              <div className="absolute top-0 left-0 right-0 h-[1px] bg-gradient-to-r from-transparent via-[rgba(0,136,204,0.5)] to-transparent animate-bar-slide" style={{ backgroundSize: '300% 100%' }} />
              <div className="text-sm font-semibold text-[#f0f0f5] mb-[3px] break-all">
                {currentResource.name}
              </div>
              <div className="font-mono text-[11px] text-[#4a4f68]">
                {currentResource.status}
              </div>
            </div>

            {/* Info Chips */}
            <div className="grid grid-cols-4 gap-1 shrink-0">
              <div className="bg-[rgba(255,255,255,0.015)] border border-[rgba(255,255,255,0.06)] rounded-[10px] px-[10px] py-[7px] backdrop-blur-[6px]">
                <div className="font-mono text-[8px] tracking-[0.14em] uppercase text-[#4a4f68]">File Size</div>
                <div className="font-mono text-[11px] font-medium text-[#8a8fa8]">—</div>
              </div>
              <div className="bg-[rgba(255,255,255,0.015)] border border-[rgba(255,255,255,0.06)] rounded-[10px] px-[10px] py-[7px] backdrop-blur-[6px]">
                <div className="font-mono text-[8px] tracking-[0.14em] uppercase text-[#4a4f68]">Encryption</div>
                <div className="font-mono text-[11px] font-medium text-[#8a8fa8]">FXAP</div>
              </div>
              <div className="bg-[rgba(255,255,255,0.015)] border border-[rgba(255,255,255,0.06)] rounded-[10px] px-[10px] py-[7px] backdrop-blur-[6px]">
                <div className="font-mono text-[8px] tracking-[0.14em] uppercase text-[#4a4f68]">Resource</div>
                <div className="font-mono text-[11px] font-medium text-[#8a8fa8]">{queue.find(q => q.status === "processing")?.name || "—"}</div>
              </div>
              <div className="bg-[rgba(255,255,255,0.015)] border border-[rgba(255,255,255,0.06)] rounded-[10px] px-[10px] py-[7px] backdrop-blur-[6px]">
                <div className="font-mono text-[8px] tracking-[0.14em] uppercase text-[#4a4f68]">Speed</div>
                <div className="font-mono text-[11px] font-medium text-[#8a8fa8]">{isProcessing ? "~5 f/s" : "0 f/s"}</div>
              </div>
            </div>

            {/* Progress Area */}
            <div className="flex gap-[6px] flex-1 min-h-0">
              {/* Ring & Stats */}
              <div className="flex flex-col items-center gap-2 w-[140px] shrink-0">
                {/* Progress Ring */}
                <div className="w-20 h-20 relative shrink-0">
                  <svg viewBox="0 0 110 110" className="-rotate-90 w-full h-full">
                    <defs>
                      <linearGradient id="ringGradient" x1="0%" y1="0%" x2="100%" y2="100%">
                        <stop offset="0%" stopColor="#005f8c" />
                        <stop offset="50%" stopColor="#0088cc" />
                        <stop offset="100%" stopColor="#4dc9f6" />
                      </linearGradient>
                    </defs>
                    <circle cx="55" cy="55" r="46" fill="none" stroke="rgba(255,255,255,0.06)" strokeWidth="8" />
                    <circle 
                      cx="55" 
                      cy="55" 
                      r="46" 
                      fill="none" 
                      stroke="url(#ringGradient)" 
                      strokeWidth="8" 
                      strokeLinecap="round"
                      strokeDasharray={ringCircumference}
                      strokeDashoffset={ringCircumference - ringProgress}
                      className="transition-[stroke-dashoffset] duration-500 ease-out"
                      style={{ filter: 'drop-shadow(0 0 7px rgba(0,136,204,0.65))' }}
                    />
                  </svg>
                  <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 font-mono text-base font-bold text-[#f0f0f5]">
                    {stats.total > 0 ? Math.round((stats.done / stats.total) * 100) : 0}%
                  </div>
                </div>
                
                <ProgressBar progress={progress} className="w-full" />
                
                {/* Mini Stats */}
                <div className="grid grid-cols-2 gap-[5px] w-full">
                  <StatCard value={stats.total} label="Total" />
                  <StatCard value={stats.done} label="Done" />
                  <StatCard value={stats.ok} label="OK" color="green" />
                  <StatCard value={stats.failed} label="Failed" color="red" />
                  <div className="col-span-2">
                    <StatCard value={stats.copied} label="Copied" color="warn" />
                  </div>
                </div>
              </div>

              {/* File Activity Log */}
              <LogPanel
                title="File Activity"
                logs={logs}
                emptyMessage="Waiting for decryption to start..."
                className="flex-1"
                filters={["all", "success", "error"]}
              />
            </div>
          </div>
        </Panel>

        {/* Right: Queue */}
        <Panel>
          <SectionHeader label="Resource Queue">
            <button className="w-6 h-6 ml-auto shrink-0 bg-[rgba(255,255,255,0.04)] border border-[rgba(255,255,255,0.1)] rounded-[10px] text-[#4a4f68] flex items-center justify-center hover:bg-[rgba(0,136,204,0.12)] hover:border-[rgba(0,136,204,0.3)] hover:text-[#f0f0f5] transition-all duration-150">
              <RefreshCw className="w-3 h-3" />
            </button>
          </SectionHeader>
          
          <div className="flex-1 overflow-y-auto">
            {queue.length === 0 ? (
              <div className="flex items-center gap-[7px] px-[10px] py-[7px] rounded-[10px] bg-[rgba(255,255,255,0.015)] border border-[rgba(255,255,255,0.06)] font-mono text-[11px] text-[#4a4f68]">
                <Folder className="w-4 h-4" />
                <span className="flex-1 truncate">No resource folders found</span>
              </div>
            ) : (
              <div className="flex flex-col gap-[3px]">
                {queue.map((item) => (
                  <div
                    key={item.name}
                    className={cn(
                      "flex items-center gap-[7px] px-[10px] py-[7px] rounded-[10px] font-mono text-[11px] transition-all duration-150 mb-[3px]",
                      item.status === "ready" && "bg-[rgba(255,255,255,0.015)] border border-[rgba(255,255,255,0.06)] text-[#4a4f68] hover:border-[rgba(255,255,255,0.12)] hover:text-[#8a8fa8]",
                      item.status === "processing" && "border border-[rgba(0,136,204,0.3)] text-[#44ccff] bg-[rgba(0,136,204,0.03)]",
                      item.status === "success" && "border border-[rgba(34,197,94,0.22)] text-[#22c55e] bg-[rgba(34,197,94,0.03)]",
                      item.status === "failed" && "border border-[rgba(239,68,68,0.22)] text-[#ef4444] bg-[rgba(239,68,68,0.03)]"
                    )}
                  >
                    <span className={cn(
                      "w-[5px] h-[5px] rounded-full shrink-0",
                      item.status === "ready" && "bg-[#2a2f44]",
                      item.status === "processing" && "bg-[#0099dd] animate-pulse-slow",
                      item.status === "success" && "bg-[#22c55e]",
                      item.status === "failed" && "bg-[#ef4444]"
                    )} />
                    <span className="flex-1 truncate">{item.name}</span>
                  </div>
                ))}
              </div>
            )}
          </div>
        </Panel>
      </div>
    </div>
  )
}
