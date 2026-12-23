"use client";

import { useCallback, useRef, useState } from "react";
import { loadQueries } from "@/app/actions/founder";
import { useSupportRefresh } from "@/lib/use-support-refresh";
import { useSearchParams } from "next/navigation";
import { AdminMobileBar, AdminSidebar, AdminTopPill } from "@/components/admin/AdminShell";
import { FounderData } from "@/components/admin/data";
import { PulseBody } from "@/components/admin/Pulse";
import { adminSheets } from "@/components/admin/sheets";
import { AppFrame } from "@/components/portal/AppFrame";
import { SheetProvider, SheetScene } from "@/components/portal/Sheet";
import type { Billing, Overview, SystemInfo, Ticket } from "@/data/admin";
import type { SeasonSetting } from "@/data/season";
import { navigateSheet } from "@/lib/navigate-sheet";
import "@/components/admin/admin.css";

export default function Admin({ overview, tickets, billing, system, season }: { overview: Overview; tickets: Ticket[]; billing: Billing | null; system: SystemInfo; season: SeasonSetting }) {
  const sheet = useSearchParams().get("sheet");
  const [inbox, setInbox] = useState(tickets);
  const [queriesFailed, setQueriesFailed] = useState(false);
  const sequence = useRef(0);
  const refreshQueries = useCallback(async () => {
    const read = ++sequence.current;
    const next = await loadQueries().catch(() => null);
    if (read !== sequence.current) return;
    setQueriesFailed(next === null);
    if (next) setInbox(next);
  }, []);
  const reading = sheet === "queries" || sheet === "requests";
  useSupportRefresh(refreshQueries, true, reading ? 15000 : 60000);
  return (
    <FounderData.Provider value={{ overview, tickets: inbox, billing, system, season, refreshQueries, queriesFailed }}>
    <SheetProvider current={sheet ?? null} onNavigate={navigateSheet} sheets={adminSheets} toolbar={<AdminTopPill />}>
      <div className="admin-viz min-h-screen overflow-x-clip">
        <AppFrame />
        <AdminSidebar />
        <AdminMobileBar />
        <SheetScene className="home-frame px-4 pb-32 pt-[80px] sm:px-6 md:pb-[var(--section)] md:pl-[128px] md:pr-[100px] min-[1800px]:pl-[152px] min-[1800px]:pr-[124px]">
          <div className="mx-auto w-full max-w-[1960px]">
            <PulseBody />
          </div>
        </SheetScene>
      </div>
    </SheetProvider>
    </FounderData.Provider>
  );
}
