import { useCallback, useRef, useState } from "react";
import {
  ArrowUpRight,
  Check,
  ChevronDown,
  Mail,
  Paperclip,
  RefreshCw,
  Send,
  X,
} from "lucide-react";
import {
  finishSupport,
  mySupport,
  replySupport,
  type SupportThreads,
} from "@/app/actions/support";
import { StateArt } from "@/components/brand/StateArt";
import {
  attachmentTypes,
  choices,
  fileError,
  supportEmail,
  supportTopics,
  type SupportTopic,
} from "@/data/support";
import type { Ticket } from "@/data/settings";
import { useSupportRefresh } from "@/lib/use-support-refresh";
import { ticketsStore, useSession } from "@/lib/session";
import { usesServerData } from "@/lib/store";
import { Chips, GhostBtn, InkBtn, Label, areaCls, fieldCls } from "./Forms";
import { Widget } from "./Widgets";
import { ask } from "./ConfirmDialog";
import { SupportFile } from "./SupportFile";

const steps = ["Issue", "Details", "Review"];
const date = (at: string) =>
  new Date(at).toLocaleDateString("en-IN", {
    day: "numeric",
    month: "short",
    year: "numeric",
  });

function NewRequest({
  cloud,
  onSent,
}: {
  cloud: boolean;
  onSent: (ticket: Ticket) => void;
}) {
  const [step, setStep] = useState(0);
  const [topic, setTopic] = useState<SupportTopic | "">("");
  const [issue, setIssue] = useState("");
  const [text, setText] = useState("");
  const [file, setFile] = useState<File | null>(null);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [receipt, setReceipt] = useState("");
  const chooser = useRef<HTMLInputElement>(null);
  const [draftId, setDraftId] = useState("");
  const saved = ticketsStore.use();
  const drafts = cloud
    ? saved.filter(
        (t) =>
          t.status === "open" &&
          supportTopics.includes(t.topic) &&
          typeof t.text === "string",
      )
    : [];
  function restore(draft: Ticket) {
    setDraftId(draft.id);
    setTopic(draft.topic);
    const issue =
      draft.issue && choices(draft.topic).includes(draft.issue)
        ? draft.issue
        : "";
    setIssue(issue);
    setText(draft.text.slice(0, 600));
    setError("");
    if (issue) setStep(1);
  }

  async function submit() {
    if (!topic || !issue || busy) return;
    if (step < 2) {
      setError("");
      setStep(step + 1);
      return;
    }
    if (!text.trim()) return;
    setBusy(true);
    setError("");
    try {
      let ticket: Ticket;
      if (cloud) {
        const form = new FormData();
        form.set("topic", topic);
        form.set("issue", issue);
        form.set("text", text.trim());
        if (file) form.set("file", file);
        const response = await fetch("/api/support", {
          method: "POST",
          headers: { "X-Quicklee-Support": "1" },
          body: form,
        });
        const result = await response.json();
        if (!response.ok || !result.ticket) {
          setError(result.error || "Request not saved. Please retry.");
          return;
        }
        ticket = result.ticket;
        if (draftId) {
          ticketsStore.set((rows) => rows.filter((row) => row.id !== draftId));
          setDraftId("");
        }
      } else {
        ticket = {
          id: "T-" + crypto.randomUUID().slice(0, 8),
          topic,
          issue,
          text: text.trim(),
          status: "open",
          at: new Date().toISOString(),
        };
        ticketsStore.set((rows) => [ticket, ...rows]);
      }
      setReceipt(ticket.id);
      onSent(ticket);
      setTopic("");
      setIssue("");
      setText("");
      setFile(null);
      setStep(0);
    } catch {
      setError(
        "We couldn't confirm delivery. Refresh your requests before trying again.",
      );
    } finally {
      setBusy(false);
    }
  }

  return (
    <Widget innerClassName="p-5 sm:p-6">
      {receipt ? (
        <div role="status" className="flex flex-col items-start gap-3">
          <span className="grid size-11 place-items-center rounded-full bg-accent">
            <Check className="size-5" />
          </span>
          <h3 className="type-title-2">
            {cloud ? "Request sent" : "Saved on this device"}
          </h3>
          <p className="type-subhead text-muted-foreground">
            {receipt} ·{" "}
            {cloud
              ? "Quicklee will review your note. Follow the conversation under Your requests."
              : "This preview stays in this browser. Sign in to send a request to Quicklee."}
          </p>
          <GhostBtn onClick={() => setReceipt("")}>New request</GhostBtn>
        </div>
      ) : (
        <form
          onSubmit={(e) => {
            e.preventDefault();
            void submit();
          }}
          className="space-y-5"
        >
          <header>
            <div className="flex items-center justify-between gap-2">
              <h3 className="type-headline">Raise a query</h3>
              <span
                className="type-footnote text-muted-foreground"
                aria-live="polite"
              >
                Step {step + 1} of 3
              </span>
            </div>
            <ol className="mt-4 grid grid-cols-3 gap-2">
              {steps.map((label, i) => (
                <li
                  key={label}
                  aria-current={i === step ? "step" : undefined}
                  className={`type-footnote border-t-[3px] pt-2 ${i <= step ? "border-primary font-medium" : "border-border text-muted-foreground"}`}
                >
                  {label}
                </li>
              ))}
            </ol>
          </header>
          {!cloud && (
            <p className="type-footnote rounded-xl bg-pane p-3 text-muted-foreground">
              Preview only. Requests stay on this device. Sign in to send a
              query or upload a file.
            </p>
          )}
          {step === 0 ? (
            <>
              {drafts.length > 0 && !draftId && !text && (
                <div className="space-y-2 rounded-2xl bg-pane p-3">
                  <p className="type-callout font-medium">
                    Unsent on this device
                  </p>
                  <p className="type-footnote text-muted-foreground">
                    These requests haven’t reached Quicklee. Open one to review
                    and send it.
                  </p>
                  {drafts.map((t) => (
                    <button
                      type="button"
                      key={t.id}
                      onClick={() => restore(t)}
                      className="type-subhead block w-full truncate rounded-xl bg-surface p-3 text-left"
                    >
                      {t.topic} · {t.text}
                    </button>
                  ))}
                </div>
              )}
              {draftId && (
                <GhostBtn
                  onClick={() => {
                    setDraftId("");
                    setIssue("");
                    setText("");
                    setTopic("");
                    setFile(null);
                  }}
                >
                  Keep draft and start over
                </GhostBtn>
              )}
              <Label label="What do you need help with?">
                <select
                  className={fieldCls}
                  value={topic}
                  onChange={(e) => {
                    setTopic(e.target.value as SupportTopic);
                    setIssue("");
                  }}
                  required
                >
                  <option value="" disabled>
                    Choose a topic
                  </option>
                  {supportTopics.map((t) => (
                    <option key={t}>{t}</option>
                  ))}
                </select>
              </Label>
              {topic && (
                <Label group label="Which best describes it?">
                  <Chips
                    items={choices(topic)}
                    value={issue}
                    onChange={setIssue}
                  />
                </Label>
              )}
            </>
          ) : (
            <>
              <p className="type-callout font-medium">
                {topic} · {issue}
              </p>
              {step === 1 ? (
                <>
                  <Label label="Brief note" hint={text.length + "/600"}>
                    <textarea
                      required
                      rows={4}
                      maxLength={600}
                      className={areaCls}
                      placeholder={
                        topic === "Feature idea"
                          ? "What would you like to do, and how would it help?"
                          : "What happened? What did you expect instead?"
                      }
                      value={text}
                      onChange={(e) => setText(e.target.value)}
                    />
                  </Label>
                  <div className="space-y-2">
                    <input
                      hidden
                      type="file"
                      ref={chooser}
                      accept={attachmentTypes.join(",")}
                      aria-label="Attach a file"
                      onChange={(e) => {
                        const next = e.target.files?.[0];
                        e.target.value = "";
                        if (!next) return;
                        const problem = fileError(next);
                        setError(problem);
                        setFile(problem ? null : next);
                      }}
                    />
                    {file ? (
                      <div className="type-subhead flex items-center gap-2 rounded-xl bg-pane p-3">
                        <Paperclip className="size-4 shrink-0" />
                        <span className="truncate">{file.name}</span>
                        <button
                          type="button"
                          className="ml-auto p-2"
                          aria-label="Remove attachment"
                          onClick={() => setFile(null)}
                        >
                          <X className="size-4" />
                        </button>
                      </div>
                    ) : (
                      <GhostBtn
                        disabled={!cloud}
                        onClick={() => chooser.current?.click()}
                      >
                        <Paperclip className="size-4" />
                        Attach file
                      </GhostBtn>
                    )}
                    <p className="type-footnote text-muted-foreground">
                      Optional · One PNG, JPG, WebP or PDF up to 3 MB. Hide
                      passwords, codes and payment details.
                    </p>
                  </div>
                </>
              ) : (
                <div className="space-y-3">
                  <p className="type-subhead whitespace-pre-wrap rounded-2xl bg-pane p-4 [overflow-wrap:anywhere]">
                    {text.trim()}
                  </p>
                  {file && (
                    <p className="type-footnote flex items-center gap-2">
                      <Paperclip className="size-4 shrink-0" />
                      <span className="truncate">{file.name}</span> ·{" "}
                      {Math.ceil(file.size / 1024)} KB
                    </p>
                  )}
                  {cloud && (
                    <p className="type-subhead text-muted-foreground">
                      Quicklee support will receive your note
                      {file ? " and attachment" : ""}. Replies appear in Your
                      requests.
                    </p>
                  )}
                </div>
              )}
            </>
          )}
          {error && (
            <p role="alert" className="type-subhead text-destructive">
              {error}
            </p>
          )}
          <div className="flex flex-wrap justify-end gap-2">
            {step > 0 && (
              <GhostBtn
                disabled={busy}
                onClick={() => {
                  setError("");
                  setStep(step - 1);
                }}
              >
                Back
              </GhostBtn>
            )}
            <InkBtn
              type="submit"
              disabled={busy || !issue || (step > 0 && !text.trim())}
            >
              {step === 0 ? (
                "Continue"
              ) : step === 1 ? (
                "Review"
              ) : busy ? (
                "Sending…"
              ) : cloud ? (
                <>
                  <Send className="size-4" />
                  Send request
                </>
              ) : (
                "Save preview"
              )}
            </InkBtn>
          </div>
        </form>
      )}
    </Widget>
  );
}

type Thread = SupportThreads[string];
function Conversation({
  thread,
  cloud,
  refresh,
  onToast,
}: {
  thread: Thread;
  cloud: boolean;
  refresh: () => Promise<void>;
  onToast: (s: string) => void;
}) {
  const { ticket: t, status, messages } = thread;
  const [text, setText] = useState("");
  const [busy, setBusy] = useState(false);
  const resolved = status === "resolved";
  async function change(action: "delete" | "close" | "reply") {
    if (
      busy ||
      (action === "delete" &&
        !(await ask({
          title: "Delete request?",
          body: "This permanently removes the conversation and its attachment.",
          confirm: "Delete",
          danger: true,
        })))
    )
      return;
    setBusy(true);
    try {
      if (cloud) {
        const ok =
          action === "reply"
            ? await replySupport(t.id, text)
            : await finishSupport(t.id, action === "delete");
        if (!ok) throw Error();
        setText("");
        await refresh();
      } else {
        ticketsStore.set((rows) =>
          action === "delete"
            ? rows.filter((r) => r.id !== t.id)
            : rows.map((r) => (r.id === t.id ? { ...r, status: "closed" } : r)),
        );
      }
    } catch {
      onToast("That change wasn't saved. Please try again.");
    } finally {
      setBusy(false);
    }
  }
  return (
    <details className="group py-4">
      <summary className="cursor-pointer list-none">
        <span className="flex items-center gap-2">
          <span className="type-callout min-w-0 flex-1 font-medium">
            {t.issue || t.topic}
          </span>
          <span
            className={`tag type-footnote shrink-0 px-2 py-0.5 ${resolved ? "tag-lilac" : status === "waiting" ? "tag-lime" : "tag-sky"}`}
          >
            {resolved
              ? "Resolved"
              : status === "waiting"
                ? "Your turn"
                : "Open"}
          </span>
          <ChevronDown className="size-4 shrink-0 group-open:rotate-180" />
        </span>
        <span className="type-footnote mt-1 block text-muted-foreground">
          {t.id} · {date(t.at)}
        </span>
        <span className="type-subhead mt-1 line-clamp-2 [overflow-wrap:anywhere] group-open:hidden">
          {t.text}
        </span>
      </summary>
      <div className="mt-3 space-y-3 [overflow-wrap:anywhere]">
        <p className="type-subhead whitespace-pre-wrap">{t.text}</p>
        {t.attachment && <SupportFile file={t.attachment} />}
        {messages.map((m, i) => (
          <p
            key={i}
            className="type-subhead whitespace-pre-wrap rounded-2xl bg-pane p-3"
          >
            <span className="type-footnote mb-1 block text-muted-foreground">
              {m.founder ? "Quicklee" : "You"} · {date(m.at)}
            </span>
            {m.body}
          </p>
        ))}
        {cloud && t.status !== "closed" && (
          <form
            className="space-y-2"
            onSubmit={(e) => {
              e.preventDefault();
              if (text.trim()) void change("reply");
            }}
          >
            <textarea
              rows={2}
              className={areaCls}
              aria-label="Reply to Quicklee"
              placeholder={
                resolved ? "Still need help? Reply to reopen." : "Add a reply…"
              }
              maxLength={600}
              disabled={busy}
              value={text}
              onChange={(e) => setText(e.target.value)}
            />
            <InkBtn type="submit" disabled={!text.trim() || busy}>
              {resolved ? "Reply and reopen" : "Reply"}
            </InkBtn>
          </form>
        )}
        <button
          type="button"
          disabled={busy}
          className={`type-footnote py-2 ${resolved ? "text-destructive" : "text-muted-foreground"}`}
          onClick={() => void change(resolved ? "delete" : "close")}
        >
          {resolved ? "Delete request" : "Mark resolved"}
        </button>
      </div>
    </details>
  );
}

export function Support({ onToast }: { onToast: (s: string) => void }) {
  const demo = useSession()?.accountId === "demo";
  const cloud = !demo && usesServerData();
  const local = ticketsStore.use();
  const [threads, setThreads] = useState<SupportThreads | null>(null);
  const [failed, setFailed] = useState(false);
  const sequence = useRef(0);
  const refresh = useCallback(async () => {
    if (!cloud) return;
    const n = ++sequence.current;
    const data = await mySupport().catch(() => null);
    if (n !== sequence.current) return;
    setFailed(!data);
    if (data) setThreads(data);
  }, [cloud]);
  useSupportRefresh(refresh, cloud, 15000);
  if (!demo && !cloud) {
    return (
      <Widget innerClassName="space-y-3 p-6">
        <h3 className="type-headline">Support inbox unavailable</h3>
        <p className="type-subhead text-muted-foreground">
          This workspace isn’t connected to the support database. Email us for
          help. Any unsent requests remain on this device.
        </p>
        <a
          className="type-callout inline-flex items-center gap-2 text-primary"
          href={`mailto:${supportEmail}`}
        >
          <Mail className="size-4" />
          {supportEmail}
        </a>
      </Widget>
    );
  }
  const rows: Thread[] = cloud
    ? Object.values(threads ?? {})
        .filter((t) => t.ticket)
        .sort((a, b) => b.ticket.at.localeCompare(a.ticket.at))
    : local.map((ticket) => ({
        ticket,
        messages: [],
        status:
          ticket.status === "closed"
            ? "resolved"
            : ticket.status === "answered"
              ? "waiting"
              : "open",
      }));
  return (
    <div className="gap-s grid grid-cols-[minmax(0,1fr)] lg:grid-cols-12">
      <div className="gap-s flex min-w-0 flex-col lg:col-span-7">
        <NewRequest
          cloud={cloud}
          onSent={(ticket) => {
            if (!cloud) return;
            sequence.current++;
            setThreads((prev) => ({
              ...prev,
              [ticket.id]: { ticket, status: "open", messages: [] },
            }));
            void refresh();
          }}
        />
      </div>
      <div className="gap-s flex min-w-0 flex-col lg:col-span-5">
        <a className="widget p-1.5" href={`mailto:${supportEmail}`}>
          <span className="widget-inner flex items-center gap-3 p-4">
            <span className="gloss-btn grid size-10 shrink-0 place-items-center rounded-full">
              <Mail className="size-4" />
            </span>
            <span className="min-w-0">
              <span className="type-callout block font-semibold">
                Email support
              </span>
              <span className="type-subhead block break-all text-muted-foreground">
                {supportEmail}
              </span>
            </span>
            <ArrowUpRight className="ml-auto size-4 shrink-0" />
          </span>
        </a>
        <Widget innerClassName="p-5">
          <header className="flex items-center justify-between">
            <h3 className="type-headline">Your requests</h3>
            {cloud && (
              <button
                type="button"
                aria-label="Refresh requests"
                className="p-2"
                onClick={() => void refresh()}
              >
                <RefreshCw className="size-4" />
              </button>
            )}
          </header>
          {failed && (
            <p role="alert" className="type-footnote my-3 text-destructive">
              Couldn’t refresh requests. Try again or email support.
            </p>
          )}
          {cloud && !threads && !failed ? (
            <p className="type-subhead py-4">Loading requests…</p>
          ) : !rows.length && !failed ? (
            <div className="type-subhead py-6 text-center text-muted-foreground">
              <StateArt scene="documents" />
              Your requests and replies will appear here.
            </div>
          ) : (
            <div className="divide-y divide-border">
              {rows.map((row) => (
                <Conversation
                  key={row.ticket.id}
                  thread={row}
                  cloud={cloud}
                  refresh={refresh}
                  onToast={onToast}
                />
              ))}
            </div>
          )}
        </Widget>
      </div>
    </div>
  );
}
