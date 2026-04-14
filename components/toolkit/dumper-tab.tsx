"use client";
import { useState, useCallback, useEffect } from "react";
import { Panel, SectionHeader } from "./panel";
import { StatCard } from "./stat-card";
import { LogPanel } from "./log-panel";
import { ProgressBar } from "./progress-bar";
import { LogEntryData } from "./log-entry";
import { FolderOpen } from "lucide-react";
import { cn } from "@/lib/utils";

interface DumperTabProps {
  onStatsChange: (stats: { speed: number; resources: number; files: number }) => void
}

interface Resource {
  name: string
  fileCount: number
  streamFileCount: number
  selected: boolean
}

export function DumperTab({ onStatsChange }: DumperTabProps) {
  const [cfxLink, setCfxLink] = useState("")
  const [isConnected, setIsConnected] = useState(false)
  const [isConnecting, setIsConnecting] = useState(false)
  const [isDumping, setIsDumping] = useState(false)
  const [resources, setResources] = useState<Resource[]>([])
  const [searchFilter, setSearchFilter] = useState("")
  const [logs, setLogs] = useState<LogEntryData[]>([])
  const [progress, setProgress] = useState(0)
  const [stats, setStats] = useState({
    speed: 0,
    files: "0/0",
    resources: "0/0",
    errors: 0,
    data: "0 MB",
    time: "00:00"
  })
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
    if (isDumping && startTime) {
      const timer = setInterval(() => {
        const elapsed = Math.floor((Date.now() - startTime) / 1000)
        const mins = String(Math.floor(elapsed / 60)).padStart(2, '0')
        const secs = String(elapsed % 60).padStart(2, '0')
        setStats(prev => ({ ...prev, time: `${mins}:${secs}` }))
      }, 1000)
      return () => clearInterval(timer)
    }
  }, [isDumping, startTime])

  const handleConnect = async () => {
    if (!cfxLink.trim()) {
      addLog("error", "Enter a CFX server link first")
      return
    }
    
    setIsConnecting(true)
    addLog("info", `Connecting to ${cfxLink}...`)
    
    // Simulate connection
    await new Promise(resolve => setTimeout(resolve, 1500))
    
    // Mock resources
    const mockResources: Resource[] = [
      { name: "es_extended", fileCount: 145, streamFileCount: 12, selected: false },
      { name: "esx_identity", fileCount: 32, streamFileCount: 0, selected: false },
      { name: "esx_skin", fileCount: 28, streamFileCount: 5, selected: false },
      { name: "esx_vehicleshop", fileCount: 45, streamFileCount: 23, selected: false },
      { name: "esx_banking", fileCount: 18, streamFileCount: 0, selected: false },
      { name: "mythic_garage", fileCount: 67, streamFileCount: 34, selected: false },
      { name: "qb-core", fileCount: 234, streamFileCount: 0, selected: false },
      { name: "qb-inventory", fileCount: 89, streamFileCount: 45, selected: false },
      { name: "custom_mlo_1", fileCount: 156, streamFileCount: 120, selected: false },
      { name: "custom_mlo_2", fileCount: 203, streamFileCount: 180, selected: false },
      { name: "esx_jobs", fileCount: 78, streamFileCount: 0, selected: false },
      { name: "esx_property", fileCount: 92, streamFileCount: 15, selected: false },
    ]
    
    setResources(mockResources)
    setIsConnected(true)
    setIsConnecting(false)
    addLog("success", `Connected! Found ${mockResources.length} resources`)
    onStatsChange({ speed: 0, resources: mockResources.length, files: 0 })
  }

  const handleDumpSelected = async () => {
    const selected = resources.filter(r => r.selected)
    if (selected.length === 0) {
      addLog("error", "Select at least one resource to dump")
      return
    }

    setIsDumping(true)
    setStartTime(Date.now())
    setProgress(0)
    
    addLog("info", `Starting dump of ${selected.length} resources...`)

    let totalFiles = 0
    let downloadedMB = 0

    for (let i = 0; i < selected.length; i++) {
      const resource = selected[i]
      addLog("info", `Dumping ${resource.name}...`)
      
      // Simulate dump progress
      const files = resource.fileCount + resource.streamFileCount
      for (let j = 0; j < 3; j++) {
        await new Promise(resolve => setTimeout(resolve, 300))
        totalFiles += Math.floor(files / 3)
        downloadedMB += Math.random() * 2
        
        setStats(prev => ({
          ...prev,
          speed: (Math.random() * 3 + 1).toFixed(1) as unknown as number,
          files: `${totalFiles}/${selected.reduce((a, r) => a + r.fileCount + r.streamFileCount, 0)}`,
          resources: `${i + 1}/${selected.length}`,
          data: `${downloadedMB.toFixed(1)} MB`
        }))
        setProgress(((i + (j + 1) / 3) / selected.length) * 100)
      }
      
      addLog("success", `Dumped ${resource.name} (${files} files)`)
    }

    setProgress(100)
    setIsDumping(false)
    addLog("success", `Dump complete! ${totalFiles} files downloaded`)
  }

  const handleDumpAll = async () => {
    setResources(prev => prev.map(r => ({ ...r, selected: true })))
    // Wait for state update then dump
    setTimeout(() => handleDumpSelected(), 100)
  }

  const handleStop = () => {
    addLog("warn", "Stop requested...")
    setIsDumping(false)
  }

  const toggleResource = (name: string) => {
    setResources(prev => prev.map(r => 
      r.name === name ? { ...r, selected: !r.selected } : r
    ))
  }

  const selectAll = () => setResources(prev => prev.map(r => ({ ...r, selected: true })))
  const selectNone = () => setResources(prev => prev.map(r => ({ ...r, selected: false })))
  const invertSelection = () => setResources(prev => prev.map(r => ({ ...r, selected: !r.selected })))

  const filteredResources = resources.filter(r => 
    r.name.toLowerCase().includes(searchFilter.toLowerCase())
  )
  const selectedCount = resources.filter(r => r.selected).length

  return (
    <div className="flex flex-col gap-2 p-2 h-full overflow-hidden">
      <div className="flex gap-2 flex-1 overflow-hidden">
        {/* Left Column */}
        <div className="w-[320px] min-w-[280px] flex flex-col gap-2 overflow-hidden">
          {/* Server Connection */}
          <Panel className="shrink-0">
            <SectionHeader label="Server Connection" />
            <input
              type="text"
              value={cfxLink}
              onChange={(e) => setCfxLink(e.target.value)}
              placeholder="cfx.re/join/abc123"
              onKeyDown={(e) => e.key === 'Enter' && handleConnect()}
              className="w-full px-3 py-[9px] bg-[rgba(255,255,255,0.04)] border border-[rgba(255,255,255,0.1)] rounded-[10px] text-[#f0f0f5] font-mono text-xs outline-none focus:border-[rgba(0,136,204,0.45)] focus:shadow-[0_0_0_3px_rgba(0,136,204,0.08)] transition-all duration-150 placeholder:text-[#2a2f44]"
            />
            <button
              onClick={handleConnect}
              disabled={isConnecting || isDumping}
              className="mt-2 w-full px-4 py-[10px] bg-gradient-to-br from-[#006699] to-[#0099dd] text-white border border-[rgba(0,136,204,0.45)] rounded-[10px] text-xs font-bold shadow-[0_4px_16px_rgba(0,153,221,0.25)] hover:brightness-115 hover:-translate-y-[1px] disabled:opacity-35 disabled:cursor-not-allowed disabled:transform-none transition-all duration-200"
            >
              {isConnecting ? "Connecting..." : "Connect to Server"}
            </button>
          </Panel>

          {/* Resources Panel */}
          <Panel className="flex-1 overflow-hidden">
            <SectionHeader label="Resources" />
            <input
              type="text"
              value={searchFilter}
              onChange={(e) => setSearchFilter(e.target.value)}
              placeholder="Filter resources..."
              className="mb-[6px] w-full px-3 py-[9px] bg-[rgba(255,255,255,0.04)] border border-[rgba(255,255,255,0.1)] rounded-[10px] text-[#f0f0f5] font-mono text-xs outline-none focus:border-[rgba(0,136,204,0.45)] transition-all duration-150 placeholder:text-[#2a2f44]"
            />
            
            {/* Selection buttons */}
            <div className="flex gap-1 mb-[6px]">
              <button onClick={selectAll} className="flex-1 px-1 py-1 bg-[rgba(255,255,255,0.04)] border border-[rgba(255,255,255,0.08)] rounded-lg text-[10px] font-semibold text-[#8a8fa8] hover:bg-[rgba(255,255,255,0.08)] transition-all">
                Select All
              </button>
              <button onClick={selectNone} className="flex-1 px-1 py-1 bg-[rgba(255,255,255,0.04)] border border-[rgba(255,255,255,0.08)] rounded-lg text-[10px] font-semibold text-[#8a8fa8] hover:bg-[rgba(255,255,255,0.08)] transition-all">
                Clear
              </button>
              <button onClick={invertSelection} className="flex-1 px-1 py-1 bg-[rgba(255,255,255,0.04)] border border-[rgba(255,255,255,0.08)] rounded-lg text-[10px] font-semibold text-[#8a8fa8] hover:bg-[rgba(255,255,255,0.08)] transition-all">
                Invert
              </button>
            </div>

            <div className="text-[10px] text-[#4a4f68] font-mono mb-1">
              <span className="text-[#44ccff]">{selectedCount}</span> / {resources.length} selected
            </div>

            {/* Resource List */}
            <div className="flex-1 overflow-y-auto border border-[rgba(255,255,255,0.04)] rounded-lg bg-[rgba(0,0,0,0.2)]">
              {!isConnected ? (
                <div className="flex flex-col items-center justify-center h-full text-[#2a2f44] gap-2 py-8">
                  <span className="text-4xl opacity-20">📡</span>
                  <span className="text-xs">Connect to a server</span>
                  <span className="text-[10px]">to load resources</span>
                </div>
              ) : filteredResources.length === 0 ? (
                <div className="flex items-center justify-center h-full text-[#2a2f44] text-xs py-8">
                  No resources match
                </div>
              ) : (
                filteredResources.map((resource) => (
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
                    <span className="text-[10px] text-[#4a4f68] font-mono">
                      {resource.fileCount + resource.streamFileCount}f
                    </span>
                  </label>
                ))
              )}
            </div>

            {/* Action Buttons */}
            <div className="flex flex-col gap-[5px] pt-2">
              <button
                onClick={handleDumpSelected}
                disabled={!isConnected || isDumping || selectedCount === 0}
                className="w-full px-4 py-[10px] bg-gradient-to-br from-[#006699] to-[#0099dd] text-white border border-[rgba(0,136,204,0.45)] rounded-[10px] text-xs font-bold shadow-[0_4px_16px_rgba(0,153,221,0.25)] hover:brightness-115 disabled:opacity-35 disabled:cursor-not-allowed transition-all duration-200"
              >
                Dump Selected
              </button>
              <div className="flex gap-[5px]">
                <button
                  onClick={handleDumpAll}
                  disabled={!isConnected || isDumping}
                  className="flex-1 px-4 py-[10px] bg-[rgba(255,255,255,0.04)] text-[#8a8fa8] border border-[rgba(255,255,255,0.08)] rounded-[10px] text-xs font-bold hover:bg-[rgba(255,255,255,0.08)] disabled:opacity-35 disabled:cursor-not-allowed transition-all duration-200"
                >
                  Dump All
                </button>
                <button
                  onClick={handleStop}
                  disabled={!isDumping}
                  className="flex-1 px-4 py-[10px] bg-[rgba(239,68,68,0.1)] text-[#ef4444] border border-[rgba(239,68,68,0.25)] rounded-[10px] text-xs font-bold hover:bg-[rgba(239,68,68,0.2)] disabled:opacity-35 disabled:cursor-not-allowed transition-all duration-200"
                >
                  Stop
                </button>
              </div>
              <button className="w-full px-4 py-[10px] bg-[rgba(255,255,255,0.04)] text-[#8a8fa8] border border-[rgba(255,255,255,0.08)] rounded-[10px] text-xs font-bold hover:bg-[rgba(255,255,255,0.08)] transition-all duration-200 flex items-center justify-center gap-[6px]">
                <FolderOpen className="w-3 h-3" /> Open Output
              </button>
            </div>
          </Panel>
        </div>

        {/* Right Column */}
        <div className="flex-1 flex flex-col gap-2 overflow-hidden">
          {/* Stats Grid */}
          <div className="grid grid-cols-6 gap-[5px]">
            <StatCard value={stats.speed} label="MB/s" color="cyan" />
            <StatCard value={stats.files} label="Files" />
            <StatCard value={stats.resources} label="Resources" />
            <StatCard value={stats.errors} label="Errors" color="red" />
            <StatCard value={stats.data} label="Downloaded" />
            <StatCard value={stats.time} label="Elapsed" />
          </div>

          {/* Log Panel */}
          <LogPanel
            title="Activity Log"
            logs={logs}
            onClear={() => setLogs([])}
            emptyMessage="Activity log will appear here"
            emptyHint="when you connect"
            className="flex-1"
            filters={["all", "info", "success", "error"]}
          />
          
          <ProgressBar progress={progress} />
        </div>
      </div>

      {/* Footer */}
      <div className="flex items-center px-[14px] py-1 bg-[rgba(5,5,16,0.4)] rounded-lg text-[11px] font-mono text-[#4a4f68] gap-3 shrink-0">
        <span className="flex items-center gap-1">
          <span className={cn(
            "w-[5px] h-[5px] rounded-full",
            isDumping ? "bg-[#0099dd] animate-pulse-slow" : isConnected ? "bg-[#22c55e]" : "bg-[#4a4f68]"
          )} />
        </span>
        <span>{isDumping ? "Dumping..." : isConnected ? "Connected" : "Disconnected"}</span>
        <span className="ml-auto">ThePlug Dumper v1.0</span>
      </div>
    </div>
  )
}
