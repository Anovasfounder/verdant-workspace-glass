"use client";

import { useEffect, useMemo, useState, type ReactNode } from "react";
import { WorkspaceDataContext } from "@/data/workspace";
import { deviceSession, toClientWorkspace, withDocs, type ClientView } from "@/lib/client-view";
import { emptyPipeline } from "@/data/pipeline";
import { methodsStore, storeKeys } from "@/lib/session";
import { pipelineStore, usePipeline } from "@/lib/pipeline-store";
import { currentGeneration } from "@/lib/store";
import { portalProject } from "@/lib/portal-project";
import { portalDocs } from "@/app/actions/documents";
import { messageReceived, soundOn } from "@/lib/chime";
import { portalDeliveryAction, portalMeetingsAction } from "@/app/actions/device";
import type { ClientMeeting } from "@/data/meetings";
import { PortalLive } from "./useMessages";
import { Gate } from "./Gate";
import { syncChatKeys } from "@/lib/e2e/chat-keys";

/** The client portal for a device allowed in through a shared link (no Supabase account). */
export function DevicePortal({ view, children }: { view: ClientView; children: ReactNode }) {
  const session = useMemo(() => deviceSession(view), [view]);
  const [meetings, setMeetings] = useState<ClientMeeting[]>(view.meetings ?? []);
  const picked = portalProject.use();
  const base = useMemo(() => toClientWorkspace({ ...view, meetings }, new Date(), picked), [view, meetings, picked]);
  const { docs } = usePipeline();
  const data = useMemo(() => withDocs(base, docs), [base, docs]);
  const live = useMemo(() => ({ permissions: view.permissions }), [view.permissions]);
  const seeds = useMemo(() => ({
    [storeKeys.pipeline]: { ...emptyPipeline, docs: view.documents ?? [] },
    [storeKeys.methods]: view.methods ?? [],
  }), [view]);
  return (
    <Gate key={session.accountId} session={session} seeds={seeds} device>
      <PortalLive.Provider value={live}>
        <WorkspaceDataContext.Provider value={data}>
          <DocsRefresh />
          <MeetingsRefresh initial={view.meetings ?? []} onChange={setMeetings} />
          {session.clientId && view.permissions.includes("messages") && <ChatKeys clientId={session.clientId} />}
          {children}
        </WorkspaceDataContext.Provider>
      </PortalLive.Provider>
    </Gate>
  );
}

/**
 * Keeps this device in the conversation's end-to-end encryption while the portal is open: it gets
 * keys the studio wrapped for it, and hands its keys to studio browsers that are waiting for one.
 */
function ChatKeys({ clientId }: { clientId: string }) {
  useEffect(() => {
    const sync = () => { if (!document.hidden) void syncChatKeys(clientId, true); };
    sync();
    const timer = setInterval(sync, 60_000);
    return () => clearInterval(timer);
  }, [clientId]);
  useEffect(() => {
    let stopped = false;
    let checking = false;
    let latest: string | undefined;
    const check = async () => {
      if (document.hidden || checking || !soundOn()) return;
      checking = true;
      const result = await portalDeliveryAction().catch(() => null);
      checking = false;
      if (stopped || !result?.ok) return;
      const delivery = result.data;
      if (delivery && latest !== undefined && delivery.at > latest) {
        messageReceived(`portal-${clientId}-${delivery.id}`);
      }
      // A deletion can expose an older message. Keep the latest timestamp seen.
      if (latest === undefined || (delivery && delivery.at > latest)) latest = delivery?.at ?? "";
    };
    void check();
    const timer = setInterval(check, 10000);
    document.addEventListener("visibilitychange", check);
    return () => {
      stopped = true;
      clearInterval(timer);
      document.removeEventListener("visibilitychange", check);
    };
  }, [clientId]);
  return null;
}

/** Picks up what the studio sent or confirmed (a new invoice, a payment confirmed) while the portal is open. */
function DocsRefresh() {
  useEffect(() => {
    let request = 0;
    const pull = async () => {
      if (document.hidden) return;
      const scope = currentGeneration();
      const sequence = ++request;
      const before = pipelineStore.get().docs;
      const result = await portalDocs().catch(() => null);
      if (!result || scope !== currentGeneration() || request !== sequence) return;
      const { docs, methods } = result;
      if (JSON.stringify(methods) !== JSON.stringify(methodsStore.get())) methodsStore.set(methods);
      // A response to a signature or payment report may have arrived during this poll.
      if (pipelineStore.get().docs !== before || JSON.stringify(docs) === JSON.stringify(before)) return;
      pipelineStore.set((p) => ({ ...p, docs }));
    };
    const timer = setInterval(() => void pull(), 20_000);
    const onVisible = () => { if (!document.hidden) void pull(); };
    document.addEventListener("visibilitychange", onVisible);
    window.addEventListener("focus", onVisible);
    return () => { request++; clearInterval(timer); document.removeEventListener("visibilitychange", onVisible); window.removeEventListener("focus", onVisible); };
  }, []);
  return null;
}

/** Picks up meetings the studio books, moves or cancels while the portal is open. */
function MeetingsRefresh({ initial, onChange }: { initial: ClientMeeting[]; onChange: (m: ClientMeeting[]) => void }) {
  useEffect(() => {
    let last = JSON.stringify(initial);
    const pull = async () => {
      if (document.hidden) return;
      const list = await portalMeetingsAction().catch(() => null);
      if (!list) return;
      const next = JSON.stringify(list);
      if (next === last) return;
      last = next;
      onChange(list);
    };
    const timer = setInterval(() => void pull(), 30_000);
    const onVisible = () => { if (!document.hidden) void pull(); };
    document.addEventListener("visibilitychange", onVisible);
    window.addEventListener("focus", onVisible);
    return () => { clearInterval(timer); document.removeEventListener("visibilitychange", onVisible); window.removeEventListener("focus", onVisible); };
    // The first list comes with the page; later ones replace it.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  return null;
}
