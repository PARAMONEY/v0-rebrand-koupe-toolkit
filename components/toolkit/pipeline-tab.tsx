"use client";
import { useState, useEffect, useCallback } from "react";
import { Panel, SectionHeader } from "./panel";
import { StatCard } from "./stat-card";
import { LogPanel } from "./log-panel";
import { ProgressBar } from "./progress-bar";
import { LogEntryData } from "./log-entry";
import { Play, Square, Link2, FolderOpen, Download, Lock, Wrench } from "lucide-react";
import { cn } from "@/lib/utils";

interface PipelineTabProps {
  onStatsChange: (stats: { speed: number; resources: number; files: number }) => void
}

interface Resource {
  name: string
  fileCount: number
  selected: boolean
}

export function PipelineTab({ onStatsChange }: PipelineTabProps) {
  const [cfxLink, setCfxLink] = useState("")
  const [isRunning, setIsRunning] = useState(false)
  const [isConnecting, setIsConnecting] = useState(false)
  const [showResources, setShowResources] = useState(false)
  const [resources, setResources] = useState<Resource[]>([])
  const [searchFilter, setSearchFilter] = useState("")
  const [logs, setLogs] = useState<LogEntryData[]>([])
  const [progress, setProgress] = useState(0)
  const [steps, setSteps] = useState({ dump: true, decrypt: true, fix: true })
  const [stats, setStats] = useState({
    dumped: 0,
    decrypted: 0,
    fixed: 0,
    errors: 0,
    elapsed: "--"
  })
  const [elapsedTimer, setElapsedTimer] = useState<NodeJS.Timeout | null>(null)
  const [startTime, setStartTime] = useState<number | null>(null)

  const addLog = useCallback((type: LogEntryData["type"], message: string) => {
    const entry: LogEntryData = {
      id: crypto.randomUUID(),
      type,
      message,
      timestamp: new Date().toLocaleTimeString()
    }
    setLogs(prev => [...prev, entry])
  }, [])

  // Timer effect
  useEffect(() => {
    if (isRunning && startTime) {
      const timer = setInterval(() => {
        const elapsed = Math.floor((Date.now() - startTime) / 1000)
        const mins = String(Math.floor(elapsed / 60)).padStart(2, '0')
        const secs = String(elapsed % 60).padStart(2, '0')
        setStats(prev => ({ ...prev, elapsed: `${mins}:${secs}` }))
      }, 1000)
      setElapsedTimer(timer)
      return () => clearInterval(timer)
    }
    return () => {
      if (elapsedTimer) clearInterval(elapsedTimer)
    }
  }, [isRunning, startTime])

  const handleConnect = async () => {
    if (!cfxLink.trim()) {
      addLog("error", "Enter a CFX server link first")
      return
    }
    
    setIsConnecting(true)
    addLog("info", `Connecting to ${cfxLink} to fetch resource list...`)
    
    // Simulate connection
    await new Promise(resolve => setTimeout(resolve, 1500))
    
    // Mock resources
    const mockResources: Resource[] = [
      { name: "es_extended", fileCount: 145, selected: true },
      { name: "esx_identity", fileCount: 32, selected: true },
      { name: "esx_skin", fileCount: 28, selected: true },
      { name: "esx_vehicleshop", fileCount: 45, selected: true },
      { name: "esx_banking", fileCount: 18, selected: true },
      { name: "mythic_garage", fileCount: 67, selected: true },
      { name: "qb-core", fileCount: 234, selected: true },
      { name: "qb-inventory", fileCount: 89, selected: true },
      { name: "custom_mlo_1", fileCount: 156, selected: true },
      { name: "custom_mlo_2", fileCount: 203, selected: true },
    ]
    
    setResources(mockResources)
    setShowResources(true)
    setIsConnecting(false)
    addLog("success", `Connected — ${mockResources.length} resources (all selected by default)`)
    onStatsChange({ speed: 0, resources: mockResources.length, files: 0 })
  }

  const handleRun = async () => {
    if (!cfxLink.trim()) {
      addLog("error", "Enter a CFX server link")
      return
    }
    
    if (!steps.dump && !steps.decrypt && !steps.fix) {
      addLog("error", "Enable at least one step")
      return
    }

    setIsRunning(true)
    setStartTime(Date.now())
    setProgress(0)
    setStats({ dumped: 0, decrypted: 0, fixed: 0, errors: 0, elapsed: "00:00" })

    const enabledSteps = []
    if (steps.dump) enabledSteps.push("Dump:ON")
    if (steps.decrypt) enabledSteps.push("Decrypt:ON")
    if (steps.fix) enabledSteps.push("Fix:ON")
    
    const selectedCount = resources.filter(r => r.selected).length
    addLog("info", `Pipeline starting — ${enabledSteps.join(" ")} (${selectedCount || "all"} resources)`)

    // Simulate pipeline stages
    if (steps.dump) {
      addLog("info", "Starting dump stage...")
      for (let i = 0; i < 5; i++) {
        await new Promise(resolve => setTimeout(resolve, 400))
        setStats(prev => ({ ...prev, dumped: prev.dumped + 10 }))
        setProgress(prev => Math.min(prev + 6, 30))
        addLog("success", `Dumped resource ${i + 1}/5`)
      }
      addLog("success", "Dump stage complete — 50 files dumped")
    }

    if (steps.decrypt) {
      addLog("info", "Starting decrypt stage...")
      for (let i = 0; i < 4; i++) {
        await new Promise(resolve => setTimeout(resolve, 500))
        setStats(prev => ({ ...prev, decrypted: prev.decrypted + 8 }))
        setProgress(prev => Math.min(prev + 10, 70))
        addLog("success", `Decrypted batch ${i + 1}/4`)
      }
      addLog("success", "Decrypt stage complete — 32 files decrypted")
    }

    if (steps.fix) {
      addLog("info", "Starting vertex fix stage...")
      for (let i = 0; i < 3; i++) {
        await new Promise(resolve => setTimeout(resolve, 600))
        setStats(prev => ({ ...prev, fixed: prev.fixed + 5 }))
        setProgress(prev => Math.min(prev + 10, 100))
        addLog("success", `Fixed model batch ${i + 1}/3`)
      }
      addLog("success", "Fix stage complete — 15 models fixed")
    }

    setProgress(100)
    addLog("success", "Pipeline complete!")
    setIsRunning(false)
  }

  const handleStop = () => {
    addLog("warn", "Stop requested...")
    setIsRunning(false)
    if (elapsedTimer) clearInterval(elapsedTimer)
  }

  const handleClear = () => {
    setLogs([])
    setStats({ dumped: 0, decrypted: 0, fixed: 0, errors: 0, elapsed: "--" })
    setProgress(0)
  }

  const toggleStep = (step: keyof typeof steps) => {
    setSteps(prev => ({ ...prev, [step]: !prev[step] }))
  }

  const toggleResource = (name: string) => {
    setResources(prev => prev.map(r => 
      r.name === name ? { ...r, selected: !r.selected } : r
    ))
  }

  const selectAll = () => setResources(prev => prev.map(r => ({ ...r, selected: true })))
  const selectNone = () => setResources(prev => prev.map(r => ({ ...r, selected: false })))

  const filteredResources = resources.filter(r => 
    r.name.toLowerCase().includes(searchFilter.toLowerCase())
  )
  const selectedCount = resources.filter(r => r.selected).length

  return (
    <div className="flex flex-col gap-2 p-2 h-full overflow-hidden">
      {/* Control Panel */}
      <Panel className="shrink-0">
        <div className="flex gap-[10px] items-end flex-wrap">
          {/* CFX Input */}
          <div className="flex-1 min-w-[220px]">
            <label className="text-[9px] text-[#4a4f68] mb-1 block uppercase tracking-[1px]">
              CFX Server Link
            </label>
            <div className="flex gap-1">
              <input
                type="text"
                value={cfxLink}
                onChange={(e) => setCfxLink(e.target.value)}
                placeholder="cfx.re/join/xxxxxx or IP:PORT"
                onKeyDown={(e) => e.key === 'Enter' && handleConnect()}
                className="flex-1 px-3 py-[9px] bg-[rgba(255,255,255,0.04)] border border-[rgba(255,255,255,0.1)] rounded-[10px] text-[#f0f0f5] font-mono text-xs outline-none focus:border-[rgba(0,136,204,0.45)] focus:shadow-[0_0_0_3px_rgba(0,136,204,0.08)] transition-all duration-150 placeholder:text-[#2a2f44]"
              />
              <button
                onClick={handleConnect}
                disabled={isConnecting || isRunning}
                className="px-3 py-[10px] bg-[rgba(255,255,255,0.04)] text-[#8a8fa8] border border-[rgba(255,255,255,0.08)] rounded-[10px] text-xs font-bold hover:bg-[rgba(255,255,255,0.08)] hover:text-[#f0f0f5] disabled:opacity-35 disabled:cursor-not-allowed transition-all duration-200 flex items-center gap-[6px] whitespace-nowrap"
              >
                <Link2 className="w-4 h-4" />
                {isConnecting ? "Connecting..." : "Browse"}
              </button>
            </div>
          </div>

          {/* Step Toggles */}
          <div className="flex gap-2">
            <button
              onClick={() => toggleStep('dump')}
              className={cn(
                "flex items-center gap-[5px] px-3 py-[6px] rounded-[10px] border text-[11px] font-semibold transition-all duration-200",
                steps.dump
                  ? "border-[rgba(0,136,204,0.35)] bg-[rgba(0,136,204,0.1)] text-[#44ccff]"
                  : "border-[rgba(255,255,255,0.08)] text-[#4a4f68]"
              )}
            >
              <span className={cn(
                "w-[7px] h-[7px] rounded-full transition-all duration-200",
                steps.dump 
                  ? "bg-[#22c55e] shadow-[0_0_6px_#22c55e]"
                  : "bg-[#ef4444] shadow-[0_0_4px_#ef4444]"
              )} />
              <Download className="w-3 h-3" /> Dump
            </button>
            <button
              onClick={() => toggleStep('decrypt')}
              className={cn(
                "flex items-center gap-[5px] px-3 py-[6px] rounded-[10px] border text-[11px] font-semibold transition-all duration-200",
                steps.decrypt
                  ? "border-[rgba(0,136,204,0.35)] bg-[rgba(0,136,204,0.1)] text-[#44ccff]"
                  : "border-[rgba(255,255,255,0.08)] text-[#4a4f68]"
              )}
            >
              <span className={cn(
                "w-[7px] h-[7px] rounded-full transition-all duration-200",
                steps.decrypt 
                  ? "bg-[#22c55e] shadow-[0_0_6px_#22c55e]"
                  : "bg-[#ef4444] shadow-[0_0_4px_#ef4444]"
              )} />
              <Lock className="w-3 h-3" /> Decrypt
            </button>
            <button
              onClick={() => toggleStep('fix')}
              className={cn(
                "flex items-center gap-[5px] px-3 py-[6px] rounded-[10px] border text-[11px] font-semibold transition-all duration-200",
                steps.fix
                  ? "border-[rgba(0,136,204,0.35)] bg-[rgba(0,136,204,0.1)] text-[#44ccff]"
                  : "border-[rgba(255,255,255,0.08)] text-[#4a4f68]"
              )}
            >
              <span className={cn(
                "w-[7px] h-[7px] rounded-full transition-all duration-200",
                steps.fix 
                  ? "bg-[#22c55e] shadow-[0_0_6px_#22c55e]"
                  : "bg-[#ef4444] shadow-[0_0_4px_#ef4444]"
              )} />
              <Wrench className="w-3 h-3" /> Fix
            </button>
          </div>

          {/* Action Buttons */}
          <button
            onClick={handleRun}
            disabled={isRunning}
            className="px-4 py-[10px] bg-gradient-to-br from-[#006699] to-[#0099dd] text-white border border-[rgba(0,136,204,0.45)] rounded-[10px] text-xs font-bold shadow-[0_4px_16px_rgba(0,153,221,0.25)] hover:brightness-115 hover:-translate-y-[1px] disabled:opacity-35 disabled:cursor-not-allowed disabled:transform-none transition-all duration-200 flex items-center gap-[6px]"
          >
            <Play className="w-3 h-3" /> Run Pipeline
          </button>
          <button
            onClick={handleStop}
            disabled={!isRunning}
            className="px-4 py-[10px] bg-[rgba(239,68,68,0.1)] text-[#ef4444] border border-[rgba(239,68,68,0.25)] rounded-[10px] text-xs font-bold hover:bg-[rgba(239,68,68,0.2)] disabled:opacity-35 disabled:cursor-not-allowed transition-all duration-200 flex items-center gap-[6px]"
          >
            <Square className="w-3 h-3" /> Stop
          </button>
          <button
            className="px-4 py-[10px] bg-[rgba(255,255,255,0.04)] text-[#8a8fa8] border border-[rgba(255,255,255,0.08)] rounded-[10px] text-xs font-bold hover:bg-[rgba(255,255,255,0.08)] hover:text-[#f0f0f5] transition-all duration-200 flex items-center gap-[6px]"
          >
            <FolderOpen className="w-3 h-3" /> Open Output
          </button>
        </div>
        
        <ProgressBar progress={progress} className="mt-2" />
      </Panel>

      {/* Resource Selection Panel */}
      {showResources && (
        <Panel className="shrink-0 max-h-[200px] overflow-hidden">
          <SectionHeader label="Resource Selection">
            <span className="ml-auto flex items-center gap-2 text-[10px] text-[#4a4f68] font-mono">
              <span>
                <span className="text-[#44ccff]">{selectedCount}</span> / {resources.length}
              </span>
              <button onClick={selectAll} className="px-[6px] py-[2px] bg-[rgba(255,255,255,0.04)] border border-[rgba(255,255,255,0.08)] rounded text-[9px] font-semibold hover:bg-[rgba(255,255,255,0.08)] transition-all">
                All
              </button>
              <button onClick={selectNone} className="px-[6px] py-[2px] bg-[rgba(255,255,255,0.04)] border border-[rgba(255,255,255,0.08)] rounded text-[9px] font-semibold hover:bg-[rgba(255,255,255,0.08)] transition-all">
                None
              </button>
            </span>
          </SectionHeader>
          <input
            type="text"
            value={searchFilter}
            onChange={(e) => setSearchFilter(e.target.value)}
            placeholder="Filter resources..."
            className="mb-1 px-2 py-[5px] bg-[rgba(255,255,255,0.04)] border border-[rgba(255,255,255,0.1)] rounded-[10px] text-[#f0f0f5] font-mono text-[10px] outline-none focus:border-[rgba(0,136,204,0.45)] transition-all duration-150 placeholder:text-[#2a2f44]"
          />
          <div className="flex-1 overflow-y-auto border border-[rgba(255,255,255,0.04)] rounded-lg bg-[rgba(0,0,0,0.2)] max-h-[100px]">
            {filteredResources.map((resource) => (
              <label
                key={resource.name}
                className="flex items-center gap-2 px-[10px] py-[6px] cursor-pointer border-b border-[rgba(255,255,255,0.04)] hover:bg-[rgba(255,255,255,0.04)] transition-all text-xs"
              >
                <input
                  type="checkbox"
                  checked={resource.selected}
                  onChange={() => toggleResource(resource.name)}
                  className="accent-[#0099dd] w-[14px] h-[14px]"
                />
                <span className="flex-1 font-mono text-[11px] truncate">{resource.name}</span>
                <span className="text-[10px] text-[#4a4f68] font-mono">{resource.fileCount}f</span>
              </label>
            ))}
          </div>
        </Panel>
      )}

      {/* Stats Grid */}
      <div className="grid grid-cols-5 gap-[5px]">
        <StatCard value={stats.dumped} label="Dumped" color="cyan" />
        <StatCard value={stats.decrypted} label="Decrypted" color="green" />
        <StatCard value={stats.fixed} label="Fixed" color="warn" />
        <StatCard value={stats.errors} label="Errors" color="red" />
        <StatCard value={stats.elapsed} label="Elapsed" />
      </div>

      {/* Log Panel */}
      <LogPanel
        title="Pipeline Activity"
        logs={logs}
        onClear={handleClear}
        emptyMessage="Configure pipeline and click Run"
        emptyHint="Tip: Click Browse to pick specific resources, or just Run Pipeline to dump everything"
        className="flex-1"
      />
    </div>
  )
}
