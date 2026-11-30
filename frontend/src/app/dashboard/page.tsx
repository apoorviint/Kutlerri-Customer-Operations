"use client";

import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import ClientView from "@/components/ClientView";
import Header from "@/components/Header";
import OverviewView from "@/components/OverviewView";
import RepView from "@/components/RepView";
import { FiltersProvider } from "@/lib/filters";
import { useMe } from "@/lib/hooks";

type Tab = "overview" | "ops" | "client";
const TABS: [Tab, string][] = [["overview", "Overview"], ["ops", "By Rep"], ["client", "By Client"]];

export default function Dashboard() {
  // the Overview is the page you land on, every time
  const [tab, setTab] = useState<Tab>("overview");
  const me = useMe();
  const router = useRouter();
  const scorecardOnly = me?.role === "SCORECARD"; // that login sees the scorecard and nothing else
  useEffect(() => { if (scorecardOnly) router.replace("/scorecard"); }, [scorecardOnly, router]);
  if (scorecardOnly) return null;
  return (
    <FiltersProvider>
      <Header />
      <main className="wrap">
        <div className="choices compact" role="group" aria-label="Choose a dashboard">
          {TABS.map(([k, label]) => <button key={k} className="big" aria-pressed={tab === k} onClick={() => setTab(k)}>{label}</button>)}
        </div>
        {tab === "overview" && <OverviewView />}
        {tab === "ops" && <RepView />}
        {tab === "client" && <ClientView />}
      </main>
    </FiltersProvider>
  );
}
