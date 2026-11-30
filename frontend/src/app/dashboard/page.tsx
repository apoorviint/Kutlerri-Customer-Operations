"use client";

import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import ClientView from "@/components/ClientView";
import Header from "@/components/Header";
import OverviewView from "@/components/OverviewView";
import RepView from "@/components/RepView";
import ScorecardView from "@/components/ScorecardView";
import { FiltersProvider } from "@/lib/filters";
import { useMe } from "@/lib/hooks";

type Tab = "overview" | "ops" | "client" | "scorecard";
const TABS: [Tab, string][] = [["overview", "Overview"], ["ops", "By Rep"], ["client", "By Client"]];

export default function Dashboard() {
  // the Overview is the page you land on, every time
  const [tab, setTab] = useState<Tab>("overview");
  const me = useMe();
  const router = useRouter();
  const leaderboardOnly = me?.role === "LEADERBOARD"; // that login sees the leaderboard and nothing else
  useEffect(() => {
    if (leaderboardOnly) router.replace("/scorecard/board");
  }, [leaderboardOnly, router]);
  if (leaderboardOnly) return null;
  const tabs: [Tab, string][] = me?.role === "LIMITED" ? TABS : [...TABS, ["scorecard", "Scorecard"]]; // not for the limited login
  return (
    <FiltersProvider>
      <Header />
      <main className="wrap">
        <div className="choices compact" role="group" aria-label="Choose a dashboard">
          {tabs.map(([k, label]) => <button key={k} className="big" aria-pressed={tab === k} onClick={() => setTab(k)}>{label}</button>)}
        </div>
        {tab === "overview" && <OverviewView />}
        {tab === "ops" && <RepView />}
        {tab === "client" && <ClientView />}
        {tab === "scorecard" && me?.role !== "LIMITED" && <ScorecardView />}
      </main>
    </FiltersProvider>
  );
}
