"use client";

import { useSearchParams } from "next/navigation";
import { AdminDock, AdminMobileBar } from "@/components/admin/AdminShell";
import { PulseBody } from "@/components/admin/Pulse";
import { adminSheets } from "@/components/admin/sheets";
import { SheetProvider, SheetScene } from "@/components/portal/Sheet";
import { navigateSheet } from "@/lib/navigate-sheet";
import "@/components/admin/admin.css";

export default function Admin() {
  const sheet = useSearchParams().get("sheet");
  return (
    <SheetProvider current={sheet ?? null} onNavigate={navigateSheet} sheets={adminSheets}>
      <div className="admin-viz min-h-screen overflow-x-clip">
        <AdminDock />
        <AdminMobileBar />
        <SheetScene className="home-frame px-4 pb-32 pt-[80px] sm:px-6 md:pb-[var(--section)] md:pl-[128px] md:pr-[100px] min-[1800px]:pl-[152px] min-[1800px]:pr-[124px]">
          <div className="mx-auto w-full max-w-[1960px]">
            <PulseBody />
          </div>
        </SheetScene>
      </div>
    </SheetProvider>
  );
}
