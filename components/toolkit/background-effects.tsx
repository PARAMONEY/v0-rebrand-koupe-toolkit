"use client";
import Image from "next/image";

export function BackgroundEffects() {
  return (
    <>
      {/* Background Image */}
      <div className="fixed inset-0 z-[0]">
        <Image
          src="/background.jpg"
          alt=""
          fill
          className="object-cover"
          priority
        />
        {/* Dark overlay for readability */}
        <div className="absolute inset-0 bg-[rgba(5,5,8,0.75)]" />
      </div>

      {/* Gradient Orbs */}
      <div 
        className="fixed inset-0 z-[1] pointer-events-none animate-orb-pulse"
        style={{
          background: `
            radial-gradient(ellipse 70% 55% at -5% -5%, rgba(0,136,204,0.28) 0%, transparent 65%),
            radial-gradient(ellipse 50% 40% at 105% 105%, rgba(0,120,180,0.2) 0%, transparent 60%),
            radial-gradient(ellipse 35% 28% at 50% 110%, rgba(0,136,204,0.12) 0%, transparent 55%)
          `
        }}
      />
      
      {/* Noise Texture */}
      <div 
        className="fixed inset-0 z-[2] pointer-events-none opacity-40"
        style={{
          backgroundImage: `url("data:image/svg+xml,%3Csvg viewBox='0 0 256 256' xmlns='http://www.w3.org/2000/svg'%3E%3Cfilter id='f'%3E%3CfeTurbulence type='fractalNoise' baseFrequency='0.9' numOctaves='4' stitchTiles='stitch'/%3E%3C/filter%3E%3Crect width='100%25' height='100%25' filter='url(%23f)' opacity='0.04'/%3E%3C/svg%3E")`
        }}
      />
      
      {/* Vignette */}
      <div 
        className="fixed inset-0 z-[3] pointer-events-none"
        style={{
          background: 'radial-gradient(ellipse 90% 85% at 50% 50%, transparent 45%, rgba(0,0,0,0.45) 100%)'
        }}
      />
    </>
  )
}
