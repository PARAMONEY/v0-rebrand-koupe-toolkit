"use client";
import { useState } from "react";
import { Header } from "@/components/toolkit/header";
import { TabNavigation } from "@/components/toolkit/tab-navigation";
import { PipelineTab } from "@/components/toolkit/pipeline-tab";
import { DumperTab } from "@/components/toolkit/dumper-tab";
import { DecryptorTab } from "@/components/toolkit/decryptor-tab";
import { FixerTab } from "@/components/toolkit/fixer-tab";
import { BackgroundEffects } from "@/components/toolkit/background-effects";

export default function ToolkitPage() {
  const [activeTab, setActiveTab] = useState<"pipe" | "dump" | "dec" | "fix">("pipe")
  const [stats, setStats] = useState({
    speed: 0,
    resources: 0,
    files: 0,
  })

  return (
    <div className="relative min-h-screen overflow-hidden">
      <BackgroundEffects />
      
      <div className="relative z-10 flex flex-col h-screen max-w-[1520px] mx-auto">
        <Header stats={stats} />
        <TabNavigation activeTab={activeTab} onTabChange={setActiveTab} />
        
        <div className="flex-1 overflow-hidden">
          {activeTab === "pipe" && <PipelineTab onStatsChange={setStats} />}
          {activeTab === "dump" && <DumperTab onStatsChange={setStats} />}
          {activeTab === "dec" && <DecryptorTab />}
          {activeTab === "fix" && <FixerTab />}
        </div>
      </div>
    </div>
  )
}
