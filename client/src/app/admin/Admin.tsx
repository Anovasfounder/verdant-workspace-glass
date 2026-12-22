"use client";

import { useSearchParams } from "next/navigation";
import { AdminMobileBar, AdminSidebar, AdminTopPill } from "@/components/admin/AdminShell";
import { FounderData } from "@/components/admin/data";
import { PulseBody } from "@/components/admin/Pulse";
import { adminSheets } from "@/components/admin/sheets";
import { AppFrame } from "@/components/portal/AppFrame";
import { SheetProvider, SheetScene } from "@/components/portal/Sheet";
import type { Billing, Overview, SystemInfo, Ticket } from "@/data/admin";
import { navigateSheet } from "@/lib/navigate-sheet";
import "@/components/admin/admin.css";

export default function Admin({ overview, tickets, billing, system }: { overview: Overview; tickets: Ticket[]; billing: Billing | null; system: SystemInfo }) {
  const sheet = useSearchParams().get("sheet");
  return (
    <FounderData.Provider value={{ overview, tickets, billing, system }}>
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
