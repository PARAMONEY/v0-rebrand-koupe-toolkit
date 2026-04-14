"use client";
interface ProgressBarProps {
  progress: number
  className?: string
}

export function ProgressBar({ progress, className = "" }: ProgressBarProps) {
  return (
    <div className={`w-full h-1 bg-[rgba(0,0,0,0.3)] rounded-[9px] overflow-hidden ${className}`}>
      <div 
        className="h-full rounded-[9px] transition-[width] duration-400 ease-out shadow-[0_0_8px_rgba(0,153,221,0.25)]"
        style={{
          width: `${Math.min(100, Math.max(0, progress))}%`,
          background: 'linear-gradient(90deg, #006699, #44ccff)'
        }}
      />
    </div>
  )
}
