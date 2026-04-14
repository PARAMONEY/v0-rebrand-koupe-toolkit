"use client";
import Image from "next/image";

interface HeaderProps {
  stats: {
    speed: number
    resources: number
    files: number
  }
}

export function Header({ stats }: HeaderProps) {
  return (
    <header className="flex items-center px-[18px] h-14 shrink-0 bg-[rgba(4,8,12,0.55)] border-b border-[rgba(0,136,204,0.18)] backdrop-blur-[8px] relative overflow-hidden">
      {/* Animated top bar */}
      <div 
        className="absolute top-0 left-0 right-0 h-[2px] animate-bar-slide"
        style={{
          background: 'linear-gradient(90deg, transparent 0%, #005f8c 10%, #0088cc 30%, #4dc9f6 50%, #0088cc 70%, #005f8c 90%, transparent 100%)',
          backgroundSize: '300% 100%'
        }}
      />
      
      {/* Brand */}
      <div className="flex items-center gap-[10px]">
        <div className="w-[34px] h-[34px] rounded-[9px] overflow-hidden shadow-[0_0_14px_rgba(0,153,221,0.25)]">
          <Image src="/logo.jpg" alt="ThePlug Toolkit" width={34} height={34} className="w-full h-full object-cover" />
        </div>
        <div>
          <div className="text-[15px] font-bold tracking-[0.5px]">
            <span className="text-[#44ccff]">ThePlug</span> Toolkit
          </div>
          <div className="text-[10px] text-[#4a4f68] font-mono tracking-[0.1em] uppercase">
            v1.0 · All-in-One Engine
          </div>
        </div>
      </div>
      
      {/* Stats */}
      <div className="ml-auto flex gap-[18px]">
        <div className="text-center">
          <div className="text-[12px] font-bold font-mono text-[#44ccff]">{stats.speed.toFixed(1)}</div>
          <div className="text-[8px] text-[#4a4f68] uppercase tracking-[1px]">MB/s</div>
        </div>
        <div className="text-center">
          <div className="text-[12px] font-bold font-mono text-[#f0f0f5]">{stats.resources}</div>
          <div className="text-[8px] text-[#4a4f68] uppercase tracking-[1px]">Resources</div>
        </div>
        <div className="text-center">
          <div className="text-[12px] font-bold font-mono text-[#44ccff]">{stats.files}</div>
          <div className="text-[8px] text-[#4a4f68] uppercase tracking-[1px]">Files</div>
        </div>
      </div>
      
      {/* Discord */}
      <div className="ml-auto flex items-center gap-2">
        <a 
          href="https://discord.gg/invite" 
          target="_blank"
          rel="noopener noreferrer"
          className="flex items-center justify-center w-[34px] h-[34px] rounded-lg bg-[rgba(88,101,242,0.12)] border border-[rgba(88,101,242,0.25)] hover:bg-[rgba(88,101,242,0.25)] hover:border-[rgba(88,101,242,0.5)] transition-all duration-200"
        >
          <svg width="16" height="12" viewBox="0 0 71 55" fill="#5865F2">
            <path d="M60.1 4.9A58.5 58.5 0 0045.4.2a.2.2 0 00-.2.1 40.8 40.8 0 00-1.8 3.7 54 54 0 00-16.2 0A37 37 0 0025.4.3a.2.2 0 00-.2-.1A58.4 58.4 0 0010.5 5a.2.2 0 00-.1 0A59.7 59.7 0 00.3 45.4a.2.2 0 000 .2 58.9 58.9 0 0017.7 9 .2.2 0 00.3-.1 42 42 0 003.6-5.9.2.2 0 00-.1-.3 38.8 38.8 0 01-5.5-2.7.2.2 0 01 0-.4l1.1-.9a.2.2 0 01.2 0 42 42 0 0035.8 0 .2.2 0 01.2 0l1.1.9a.2.2 0 010 .4 36.4 36.4 0 01-5.5 2.7.2.2 0 00-.1.3 47.2 47.2 0 003.6 5.9.2.2 0 00.3.1A58.7 58.7 0 0070.3 45.6a.2.2 0 000-.2A59.2 59.2 0 0060.2 5a.2.2 0 00-.1 0zM23.7 37.3c-3.5 0-6.4-3.2-6.4-7.2s2.8-7.2 6.4-7.2 6.5 3.3 6.4 7.2c0 4-2.8 7.2-6.4 7.2zm23.6 0c-3.5 0-6.4-3.2-6.4-7.2s2.8-7.2 6.4-7.2 6.5 3.3 6.4 7.2c0 4-2.9 7.2-6.4 7.2z"/>
          </svg>
        </a>
      </div>
    </header>
  )
}
