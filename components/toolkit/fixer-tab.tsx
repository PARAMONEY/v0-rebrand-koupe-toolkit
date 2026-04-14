"use client"

import { useState, useCallback } from "react"
import { LogPanel } from "./log-panel"
import { ProgressBar } from "./progress-bar"
import { LogEntryData } from "./log-entry"
import { Play, Download, Upload, RefreshCw, FolderOpen, Wrench } from "lucide-react"
import { cn } from "@/lib/utils"

interface ResourceItem {
  name: string
  modelCount: number
  extraCount: number
  progress: number
}

interface WorkerStatus {
  id: number
  active: boolean
  done: boolean
  progress: number
}

export function FixerTab() {
  const [isRunning, setIsRunning] = useState(false)
  const [isDone, setIsDone] = useState(false)
  const [logs, setLogs] = useState<LogEntryData[]>([])
  const [progress, setProgress] = useState(0)
  const [resources, setResources] = useState<ResourceItem[]>([])
  const [workers, setWorkers] = useState<WorkerStatus[]>([
    { id: 0, active: false, done: false, progress: 0 },
    { id: 1, active: false, done: false, progress: 0 },
    { id: 2, active: false, done: false, progress: 0 },
    { id: 3, active: false, done: false, progress: 0 },
  ])
  const [stats, setStats] = useState({
    buffersFixed: "—",
    filesDone: "—",
    copied: "—",
    time: "—"
  })
  const [inputPath] = useState("/Data/Fixer_Input")
  const [outputPath] = useState("/Data/Fixer_Output")

  const addLog = useCallback((type: LogEntryData["type"], message: string) => {
    const entry: LogEntryData = {
      id: crypto.randomUUID(),
      type,
      message,
      timestamp: new Date().toLocaleTimeString()
    }
    setLogs(prev => [...prev, entry])
  }, [])

  const handleScan = async () => {
    addLog("info", "Scanning input folder...")
    
    await new Promise(resolve => setTimeout(resolve, 500))
    
    const mockResources: ResourceItem[] = [
      { name: "custom_mlo_1", modelCount: 45, extraCount: 12, progress: 0 },
      { name: "custom_mlo_2", modelCount: 38, extraCount: 8, progress: 0 },
      { name: "vehicle_pack_1", modelCount: 67, extraCount: 23, progress: 0 },
      { name: "interior_mapping", modelCount: 28, extraCount: 5, progress: 0 },
    ]
    
    setResources(mockResources)
    const totalModels = mockResources.reduce((a, r) => a + r.modelCount, 0)
    const totalExtras = mockResources.reduce((a, r) => a + r.extraCount, 0)
    
    addLog("success", `Found ${mockResources.length} resources with ${totalModels} models and ${totalExtras} extra files`)
  }

  const handleRun = async () => {
    if (resources.length === 0) {
      addLog("error", "No resources to fix. Click refresh to scan input folder.")
      return
    }

    setIsRunning(true)
    setIsDone(false)
    setProgress(0)
    setStats({ buffersFixed: "0", filesDone: "0", copied: "0", time: "00:00" })
    
    const startTime = Date.now()
    const totalModels = resources.reduce((a, r) => a + r.modelCount, 0)
    let fixedCount = 0
    let copiedCount = 0
    let processedFiles = 0

    addLog("info", `Starting vertex fix — ${totalModels} models across ${resources.length} resources`)

    // Activate workers
    setWorkers(prev => prev.map(w => ({ ...w, active: true, done: false, progress: 0 })))

    for (let i = 0; i < resources.length; i++) {
      const resource = resources[i]
      addLog("info", `Processing ${resource.name}...`)

      // Simulate worker progress
      const modelsPerWorker = Math.ceil(resource.modelCount / 4)
      
      for (let j = 0; j < resource.modelCount; j++) {
        await new Promise(resolve => setTimeout(resolve, 50))
        
        processedFiles++
        const workerIdx = j % 4
        
        // Update worker progress
        setWorkers(prev => prev.map((w, idx) => 
          idx === workerIdx 
            ? { ...w, progress: Math.min(100, ((j / resource.modelCount) * 100)) }
            : w
        ))

        // Random fix success
        if (Math.random() > 0.1) {
          fixedCount++
          if (j % 5 === 0) {
            addLog("success", `✓ Fixed ${resource.name}/model_${j}.ydr (${Math.floor(Math.random() * 5) + 1} buffers)`)
          }
        } else {
          if (j % 10 === 0) {
            addLog("info", `✓ Skipped ${resource.name}/model_${j}.ydr (no fix needed)`)
          }
        }

        copiedCount += resource.extraCount > 0 && j === 0 ? resource.extraCount : 0

        // Update stats
        const elapsed = Math.floor((Date.now() - startTime) / 1000)
        setStats({
          buffersFixed: String(fixedCount * 3),
          filesDone: `${processedFiles}/${totalModels}`,
          copied: String(copiedCount),
          time: `${String(Math.floor(elapsed / 60)).padStart(2, '0')}:${String(elapsed % 60).padStart(2, '0')}`
        })

        setProgress((processedFiles / totalModels) * 100)

        // Update resource progress
        setResources(prev => prev.map((r, idx) =>
          idx === i ? { ...r, progress: ((j + 1) / resource.modelCount) * 100 } : r
        ))
      }

      addLog("success", `Completed ${resource.name} — ${resource.modelCount} models fixed`)
    }

    // Mark workers as done
    setWorkers(prev => prev.map(w => ({ ...w, active: false, done: true, progress: 100 })))
    
    setProgress(100)
    setIsRunning(false)
    setIsDone(true)
    
    const totalTime = ((Date.now() - startTime) / 1000).toFixed(1)
    addLog("success", `Fix complete — ${fixedCount} models fixed, ${copiedCount} extra files copied (${totalTime}s)`)
  }

  const totalModels = resources.reduce((a, r) => a + r.modelCount, 0)
  const totalExtras = resources.reduce((a, r) => a + r.extraCount, 0)

  return (
    <div className="flex flex-col h-full overflow-hidden">
      {/* Folder Cards */}
      <div className="flex gap-2 p-2 shrink-0">
        <div className="flex-1 flex items-center gap-3 px-[14px] py-3 bg-[rgba(12,22,40,0.5)] border border-[rgba(255,255,255,0.08)] rounded-[14px] cursor-pointer hover:border-[rgba(0,136,204,0.25)] hover:-translate-y-[2px] hover:shadow-[0_8px_24px_rgba(0,0,0,0.4)] transition-all duration-200 backdrop-blur-[10px]">
          <div className="w-10 h-10 rounded-[10px] flex items-center justify-center text-lg shrink-0 bg-gradient-to-br from-[#0369a1] to-[#0ea5e9] border border-[rgba(56,189,248,0.5)]">
            <Download className="w-5 h-5 text-white" />
          </div>
          <div className="flex-1 min-w-0">
            <div className="text-[9px] font-bold uppercase tracking-[2px] text-[#2a2f44]">Input Folder</div>
            <div className="text-xs font-bold text-[#8a8fa8]">Drop your MLO resource folders here</div>
            <div className="text-[10px] font-mono text-[#2a2f44] truncate">{inputPath}</div>
          </div>
          <div className="shrink-0 text-[10px] font-bold px-[10px] py-[3px] rounded-2xl bg-[rgba(56,189,248,0.14)] text-[#44ccff] border border-[rgba(56,189,248,0.28)]">
            {resources.length} resources
          </div>
        </div>

        <div className="flex-1 flex items-center gap-3 px-[14px] py-3 bg-[rgba(12,22,40,0.5)] border border-[rgba(255,255,255,0.08)] rounded-[14px] cursor-pointer hover:border-[rgba(0,136,204,0.25)] hover:-translate-y-[2px] hover:shadow-[0_8px_24px_rgba(0,0,0,0.4)] transition-all duration-200 backdrop-blur-[10px]">
          <div className="w-10 h-10 rounded-[10px] flex items-center justify-center text-lg shrink-0 bg-gradient-to-br from-[#065f46] to-[#10b981] border border-[rgba(52,211,153,0.4)]">
            <Upload className="w-5 h-5 text-white" />
          </div>
          <div className="flex-1 min-w-0">
            <div className="text-[9px] font-bold uppercase tracking-[2px] text-[#2a2f44]">Output Folder</div>
            <div className="text-xs font-bold text-[#8a8fa8]">Fixed resources appear here</div>
            <div className="text-[10px] font-mono text-[#2a2f44] truncate">{outputPath}</div>
          </div>
          <div className="shrink-0 text-[10px] font-bold px-[10px] py-[3px] rounded-2xl bg-[rgba(52,211,153,0.12)] text-[#22c55e] border border-[rgba(52,211,153,0.24)]">
            Ready
          </div>
        </div>
      </div>

      {/* Main Content */}
      <div className="flex flex-1 overflow-hidden min-h-0">
        {/* Left: Resource List */}
        <div className="w-[280px] min-w-[260px] flex flex-col overflow-hidden border-r border-[rgba(255,255,255,0.06)] bg-[rgba(5,5,16,0.35)] backdrop-blur-[8px]">
          <div className="flex items-center justify-between px-[14px] py-[10px] border-b border-[rgba(255,255,255,0.06)] shrink-0">
            <span className="text-[10px] font-bold uppercase tracking-[2px] text-[#2a2f44]">Resources</span>
            <div className="flex items-center gap-[6px]">
              <span className="text-xs font-extrabold px-2 py-[2px] rounded-xl bg-[rgba(56,189,248,0.12)] text-[#44ccff] border border-[rgba(56,189,248,0.25)]">
                {resources.length}
              </span>
              <button 
                onClick={handleScan}
                className="w-[26px] h-[26px] shrink-0 bg-[rgba(255,255,255,0.04)] border border-[rgba(255,255,255,0.1)] rounded-[10px] text-[#4a4f68] flex items-center justify-center hover:bg-[rgba(0,136,204,0.12)] hover:border-[rgba(0,136,204,0.3)] hover:text-[#f0f0f5] transition-all duration-150"
              >
                <RefreshCw className="w-3 h-3" />
              </button>
            </div>
          </div>

          <div className="flex-1 overflow-y-auto p-2">
            {resources.length === 0 ? (
              <div className="flex flex-col items-center justify-center h-full text-center px-5 gap-2">
                <span className="text-[32px] opacity-20">📁</span>
                <div className="text-xs font-bold text-[#4a4f68]">No resources yet</div>
                <div className="text-[10px] leading-[1.8] text-[#2a2f44]">
                  Click Input Folder to open<br/>then drop resource folders inside
                </div>
              </div>
            ) : (
              resources.map((resource) => (
                <div 
                  key={resource.name}
                  className="bg-[rgba(12,22,40,0.5)] border border-[rgba(255,255,255,0.06)] rounded-[10px] px-3 py-[10px] mb-[5px] hover:border-[rgba(255,255,255,0.12)] hover:translate-x-[3px] transition-all duration-150"
                >
                  <div className="flex items-center gap-2 mb-[6px]">
                    <div className="w-7 h-7 rounded-[7px] shrink-0 bg-gradient-to-br from-[rgba(14,165,233,0.2)] to-[rgba(2,132,199,0.1)] border border-[rgba(56,189,248,0.2)] flex items-center justify-center text-[13px]">
                      📦
                    </div>
                    <span className="flex-1 text-[11px] font-bold text-[#8a8fa8] truncate">{resource.name}</span>
                    <div className="flex gap-[3px]">
                      <span className="text-[9px] font-bold px-[6px] py-[2px] rounded-xl bg-[rgba(56,189,248,0.14)] text-[#44ccff] border border-[rgba(56,189,248,0.22)]">
                        {resource.modelCount}m
                      </span>
                      <span className="text-[9px] font-bold px-[6px] py-[2px] rounded-xl bg-[rgba(58,80,112,0.2)] text-[#4a4f68] border border-[rgba(255,255,255,0.08)]">
                        {resource.extraCount}e
                      </span>
                    </div>
                  </div>
                  <div className="h-[3px] bg-[rgba(0,0,0,0.3)] rounded-[3px] overflow-hidden">
                    <div 
                      className="h-full rounded-[3px] transition-[width] duration-900"
                      style={{ 
                        width: `${resource.progress}%`,
                        background: 'linear-gradient(90deg, #0099dd, #44ccff)'
                      }}
                    />
                  </div>
                </div>
              ))
            )}
          </div>
        </div>

        {/* Right: Log Area */}
        <div className="flex-1 flex flex-col overflow-hidden">
          {/* Log Header */}
          <div className="flex items-center justify-between px-4 py-[10px] border-b border-[rgba(255,255,255,0.06)] shrink-0 bg-[rgba(5,5,16,0.3)]">
            <div className="flex items-center gap-2">
              <span className="text-[10px] font-bold uppercase tracking-[2px] text-[#2a2f44]">Processing Log</span>
              <div className={cn(
                "flex items-center gap-[5px] px-[10px] py-[3px] rounded-[14px] text-[9px] font-bold tracking-[1px] transition-all duration-250",
                isRunning 
                  ? "bg-[rgba(52,211,153,0.1)] text-[#22c55e] border border-[rgba(52,211,153,0.3)]"
                  : isDone
                    ? "bg-[rgba(0,136,204,0.1)] text-[#44ccff] border border-[rgba(0,136,204,0.3)]"
                    : "bg-[rgba(30,48,80,0.5)] text-[#2a2f44] border border-[rgba(255,255,255,0.08)]"
              )}>
                <span className={cn(
                  "w-[5px] h-[5px] rounded-full shrink-0",
                  isRunning ? "bg-current animate-pulse-slow" : "bg-current"
                )} />
                {isRunning ? "RUNNING" : isDone ? "DONE" : "IDLE"}
              </div>
            </div>
            <button 
              onClick={() => setLogs([])}
              className="px-[10px] py-1 bg-[rgba(255,255,255,0.04)] border border-[rgba(255,255,255,0.08)] rounded text-[10px] font-semibold text-[#4a4f68] hover:text-[#8a8fa8] hover:border-[rgba(255,255,255,0.12)] transition-all"
            >
              Clear
            </button>
          </div>

          {/* Progress Area (shown when running) */}
          {isRunning && (
            <div className="flex flex-col px-4 py-[10px] border-b border-[rgba(255,255,255,0.06)] bg-[rgba(5,5,16,0.4)] shrink-0 gap-[6px]">
              <div className="flex items-center gap-[10px]">
                <span className="text-[11px] text-[#4a4f68] flex-1">Processing {totalModels} models...</span>
                <span className="text-xs font-extrabold text-[#8a8fa8] font-mono tabular-nums">{Math.round(progress)}%</span>
              </div>
              <ProgressBar progress={progress} />
              
              {/* Worker Chips */}
              <div className="flex gap-[6px]">
                {workers.map((worker) => (
                  <div 
                    key={worker.id}
                    className="flex-1 px-2 py-[6px] bg-[rgba(12,22,40,0.5)] border border-[rgba(255,255,255,0.06)] rounded-lg"
                  >
                    <div className="flex items-center gap-1 mb-1">
                      <span className={cn(
                        "w-[5px] h-[5px] rounded-full shrink-0 transition-all duration-300",
                        worker.active 
                          ? "bg-[#22c55e] shadow-[0_0_6px_#22c55e] animate-pulse-slow"
                          : worker.done
                            ? "bg-[#44ccff] shadow-[0_0_6px_#0099dd]"
                            : "bg-[#2a2f44]"
                      )} />
                      <span className="text-[9px] text-[#2a2f44] font-mono flex-1">W{worker.id}</span>
                      <span className="text-[9px] font-semibold text-[#4a4f68] font-mono">
                        {worker.active ? `${Math.round(worker.progress)}%` : worker.done ? "✓" : "—"}
                      </span>
                    </div>
                    <div className="h-[3px] bg-[rgba(0,0,0,0.3)] rounded-[3px] overflow-hidden">
                      <div 
                        className="h-full rounded-[3px] transition-[width] duration-350"
                        style={{ 
                          width: `${worker.progress}%`,
                          background: 'linear-gradient(90deg, #006699, #44ccff)'
                        }}
                      />
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Log Body */}
          <div className="flex-1 overflow-y-auto px-4 py-[10px] font-mono text-xs leading-8">
            {logs.length === 0 ? (
              <div className="flex flex-col items-center justify-center h-full text-center gap-2">
                <Wrench className="w-8 h-8 text-[#2a2f44] opacity-50" />
                <div className="text-sm font-bold text-[#4a4f68]">ThePlug Vertex Fixer</div>
                <div className="text-[11px] leading-[1.8] text-[#2a2f44]">
                  1. Click Input Folder → opens in Explorer<br/>
                  2. Drop your MLO resource folders inside<br/>
                  3. Click ↻ to refresh the list<br/>
                  4. Click ▶ Run Fixer<br/>
                  5. Click Output Folder to grab fixed files
                </div>
              </div>
            ) : (
              logs.map((entry) => (
                <div 
                  key={entry.id}
                  className={cn(
                    "animate-fade-in",
                    entry.type === "success" && "text-[#22c55e]",
                    entry.type === "error" && "text-[#ef4444]",
                    entry.type === "warn" && "text-[#f59e0b]",
                    entry.type === "info" && "text-[#8a8fa8]"
                  )}
                >
                  [{entry.timestamp}] {entry.message}
                </div>
              ))
            )}
          </div>
        </div>
      </div>

      {/* Bottom Bar */}
      <div className="flex items-stretch border-t border-[rgba(255,255,255,0.06)] bg-[rgba(5,5,16,0.5)] shrink-0 backdrop-blur-[8px]">
        {/* Run Button */}
        <div className="px-[14px] py-[10px] flex items-center gap-[10px] border-r border-[rgba(255,255,255,0.06)]">
          <button
            onClick={handleRun}
            disabled={isRunning || resources.length === 0}
            className="px-7 py-3 bg-gradient-to-br from-[#006699] to-[#0099dd] text-white border border-[rgba(0,136,204,0.45)] rounded-[10px] text-sm font-extrabold shadow-[0_4px_16px_rgba(0,153,221,0.25)] hover:brightness-115 disabled:opacity-35 disabled:cursor-not-allowed transition-all duration-200 flex items-center gap-2"
          >
            <Play className="w-4 h-4" /> Run Fixer
          </button>
          <div className="text-[10px] text-[#2a2f44] leading-[1.7] max-w-[140px]">
            Drop MLO folders into<br/><b className="text-[#4a4f68]">input</b>, then hit Run.
          </div>
        </div>

        {/* Stats */}
        <div className="flex flex-1 items-center">
          <div className="flex-1 text-center py-[10px] border-r border-[rgba(255,255,255,0.06)]">
            <div className={cn(
              "text-[22px] font-black tabular-nums transition-all duration-400",
              stats.buffersFixed !== "—" ? "text-[#22c55e] text-shadow-[0_0_16px_rgba(34,197,94,0.4)]" : "text-[#2a2f44]"
            )}>
              {stats.buffersFixed}
            </div>
            <div className={cn(
              "text-[9px] uppercase tracking-[1px] mt-[2px] transition-all duration-400",
              stats.buffersFixed !== "—" ? "text-[#4a4f68]" : "text-[#2a2f44]"
            )}>
              Buffers Fixed
            </div>
          </div>
          <div className="flex-1 text-center py-[10px] border-r border-[rgba(255,255,255,0.06)]">
            <div className={cn(
              "text-[22px] font-black tabular-nums transition-all duration-400",
              stats.filesDone !== "—" ? "text-[#44ccff] text-shadow-[0_0_16px_rgba(0,153,221,0.25)]" : "text-[#2a2f44]"
            )}>
              {stats.filesDone}
            </div>
            <div className={cn(
              "text-[9px] uppercase tracking-[1px] mt-[2px] transition-all duration-400",
              stats.filesDone !== "—" ? "text-[#4a4f68]" : "text-[#2a2f44]"
            )}>
              Files Done
            </div>
          </div>
          <div className="flex-1 text-center py-[10px] border-r border-[rgba(255,255,255,0.06)]">
            <div className={cn(
              "text-[22px] font-black tabular-nums transition-all duration-400",
              stats.copied !== "—" ? "text-[#f59e0b]" : "text-[#2a2f44]"
            )}>
              {stats.copied}
            </div>
            <div className={cn(
              "text-[9px] uppercase tracking-[1px] mt-[2px] transition-all duration-400",
              stats.copied !== "—" ? "text-[#4a4f68]" : "text-[#2a2f44]"
            )}>
              Copied
            </div>
          </div>
          <div className="flex-1 text-center py-[10px]">
            <div className={cn(
              "text-[22px] font-black tabular-nums transition-all duration-400",
              stats.time !== "—" ? "text-[#f0f0f5]" : "text-[#2a2f44]"
            )}>
              {stats.time}
            </div>
            <div className={cn(
              "text-[9px] uppercase tracking-[1px] mt-[2px] transition-all duration-400",
              stats.time !== "—" ? "text-[#4a4f68]" : "text-[#2a2f44]"
            )}>
              Time
            </div>
          </div>
        </div>

        {/* Open Output */}
        <div className="px-[14px] flex items-center">
          {isDone && (
            <button className="px-4 py-2 bg-[rgba(34,197,94,0.1)] text-[#22c55e] border border-[rgba(34,197,94,0.25)] rounded-[10px] text-xs font-bold hover:bg-[rgba(34,197,94,0.2)] transition-all duration-200 flex items-center gap-2">
              <FolderOpen className="w-4 h-4" /> Open Output
            </button>
          )}
        </div>
      </div>
    </div>
  )
}
