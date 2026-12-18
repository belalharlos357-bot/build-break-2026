import { useMutation, useQuery } from "convex/react";
import { Bug, FileText, Users } from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import { api } from "../convex/_generated/api";
import type { Id } from "../convex/_generated/dataModel";
import { ActionItemsPanel } from "./components/ActionItemsPanel";
import { IncidentSidebar } from "./components/IncidentSidebar";
import { PostmortemModal } from "./components/PostmortemModal";
import { PromptBlamePanel } from "./components/PromptBlamePanel";
import { TimelineFeed } from "./components/TimelineFeed";
import { TopBar } from "./components/TopBar";
import { VoiceRecorderCard } from "./components/VoiceRecorderCard";
import { captureWarRoomError, isSentryConfigured } from "./lib/sentry";

const CONVEX_SITE_URL =
  import.meta.env.VITE_CONVEX_SITE_URL || "https://vivid-crow-624.convex.site";

function getOrCreateSessionId(): string {
  const key = "warroom_session_id";
  const existing = localStorage.getItem(key);
  if (existing) return existing;
  const created = `sess_${Math.random().toString(36).slice(2, 10)}`;
  localStorage.setItem(key, created);
  return created;
}

export default function App() {
  const [statusFilter, setStatusFilter] = useState<
    "all" | "investigating" | "mitigated" | "resolved"
  >("all");
  const [search, setSearch] = useState("");
  const [selectedId, setSelectedId] = useState<Id<"incidents"> | null>(null);
  const [responderName, setResponderName] = useState(
    () => localStorage.getItem("warroom_responder_name") || "On-Call IC"
  );
  const [simulating, setSimulating] = useState(false);
  const [postmortemMd, setPostmortemMd] = useState<string | null>(null);
  const [assemblyAiConfigured, setAssemblyAiConfigured] = useState<boolean>();
  const [sentryMsg, setSentryMsg] = useState<string | null>(null);

  const sessionId = useMemo(() => getOrCreateSessionId(), []);
  const incidents = useQuery(api.incidents.list, {
    status: statusFilter,
    search: search || undefined,
  });
  const stats = useQuery(api.incidents.getStats, {});

  const activeId =
    selectedId && incidents?.some((i) => i._id === selectedId)
      ? selectedId
      : incidents?.[0]?._id ?? null;

  const detail = useQuery(
    api.incidents.getDetail,
    activeId ? { incidentId: activeId } : "skip"
  );

  const createIncident = useMutation(api.incidents.create);
  const simulateOutage = useMutation(api.incidents.simulateOutage);
  const updateStatus = useMutation(api.incidents.updateStatus);
  const heartbeat = useMutation(api.incidents.heartbeatPresence);
  const generatePostmortem = useMutation(api.incidents.generatePostmortem);

  useEffect(() => {
    localStorage.setItem("warroom_responder_name", responderName);
  }, [responderName]);

  useEffect(() => {
    fetch(`${CONVEX_SITE_URL}/health`)
      .then((r) => r.json())
      .then((d: { partners?: { assemblyaiConfigured?: boolean } }) => {
        setAssemblyAiConfigured(Boolean(d.partners?.assemblyaiConfigured));
      })
      .catch(() => {});
  }, []);

  useEffect(() => {
    if (!activeId) return;
    const send = () => {
      void heartbeat({
        incidentId: activeId,
        sessionId,
        responderName: responderName || "Responder",
        role: "Incident Commander",
        color: "#10b981",
      });
    };
    send();
    const timer = setInterval(send, 20_000);
    return () => clearInterval(timer);
  }, [activeId, heartbeat, responderName, sessionId]);

  async function handleSimulateOutage() {
    setSimulating(true);
    try {
      const id = await simulateOutage({});
      setSelectedId(id);
    } finally {
      setSimulating(false);
    }
  }

  async function handleTriggerSentryWebhook() {
    const err = new Error(
      "PaymentIntent 502 Bad Gateway: Upstream Stripe timeout in chargeRouter.ts:142"
    );
    const eventId = captureWarRoomError(err, {
      surface: "warroom-ui",
      service: "checkout-api",
    });

    const res = await fetch(`${CONVEX_SITE_URL}/sentry-webhook`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        service: "checkout-api",
        severity: "P0",
        sentryEventId: eventId,
        title: "Sentry Alert: PaymentIntent 502 Bad Gateway",
        culpritFile: "src/checkout/chargeRouter.ts",
        culpritLine: 142,
        errorMessage: err.message,
      }),
    });
    const data = (await res.json()) as {
      ok?: boolean;
      incidentId?: Id<"incidents">;
    };
    if (data.incidentId) {
      setSelectedId(data.incidentId);
      setSentryMsg(`Sentry event ${eventId} routed to Convex /sentry-webhook.`);
      setTimeout(() => setSentryMsg(null), 4000);
    }
  }

  async function handlePostmortem() {
    if (!activeId) return;
    const md = await generatePostmortem({ incidentId: activeId });
    setPostmortemMd(md);
  }

  return (
    <div className="min-h-screen bg-[#090b10] text-slate-100 flex flex-col">
      <TopBar
        stats={stats}
        responderName={responderName}
        onResponderNameChange={setResponderName}
        onSimulateOutage={handleSimulateOutage}
        simulating={simulating}
        assemblyAiConfigured={assemblyAiConfigured}
        sentryConfigured={isSentryConfigured()}
      />

      <div className="flex-1 flex flex-col lg:flex-row min-h-0">
        <IncidentSidebar
          incidents={incidents ?? []}
          selectedId={activeId}
          onSelect={setSelectedId}
          statusFilter={statusFilter}
          onStatusFilterChange={setStatusFilter}
          search={search}
          onSearchChange={setSearch}
          onCreateIncident={async (data) => {
            const id = await createIncident({ ...data, speaker: responderName });
            setSelectedId(id);
          }}
        />

        <main className="flex-1 p-4 lg:p-5 overflow-y-auto">
          {!detail ? (
            <div className="h-full min-h-[360px] flex flex-col items-center justify-center text-center border border-dashed border-[#1e2638] rounded-xl p-8">
              <p className="text-sm font-medium text-slate-300">
                No active war room selected
              </p>
              <p className="text-xs text-slate-500 mt-1 mb-4">
                Trigger a realistic Sentry + Entire outage scenario to test live
                voice triage.
              </p>
              <button
                type="button"
                onClick={handleSimulateOutage}
                className="px-4 py-2 rounded-lg bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-semibold text-xs cursor-pointer"
              >
                Simulate Live Outage
              </button>
            </div>
          ) : (
            <div className="max-w-7xl mx-auto space-y-4">
              {/* Incident Header */}
              <div className="bg-[#111520] border border-[#1e2638] rounded-xl p-4 flex flex-col xl:flex-row xl:items-center justify-between gap-4">
                <div className="space-y-1.5 min-w-0">
                  <div className="flex flex-wrap items-center gap-2 text-xs font-mono">
                    <span className="px-2 py-0.5 rounded bg-rose-500/15 text-rose-300 border border-rose-500/40">
                      {detail.incident.severity}
                    </span>
                    <span className="text-slate-300">
                      {detail.incident.service}
                    </span>
                    {detail.incident.culpritFile && (
                      <span className="text-amber-300/90">
                        {detail.incident.culpritFile}:
                        {detail.incident.culpritLine ?? 1}
                      </span>
                    )}
                    {detail.incident.sentryEventId && (
                      <span className="text-slate-500">
                        #{detail.incident.sentryEventId}
                      </span>
                    )}
                  </div>
                  <h1 className="text-lg font-semibold text-slate-100 leading-snug">
                    {detail.incident.title}
                  </h1>
                  {detail.incident.errorMessage && (
                    <p className="text-xs font-mono text-rose-300/90 bg-rose-500/10 border border-rose-500/20 rounded px-2.5 py-1.5 overflow-x-auto">
                      {detail.incident.errorMessage}
                    </p>
                  )}
                </div>

                <div className="flex flex-wrap items-center gap-2 shrink-0">
                  <div className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-[#0c0f16] border border-[#1e2638] text-xs font-mono text-slate-300">
                    <Users className="w-3.5 h-3.5 text-emerald-400" />
                    <span>{detail.presence.length} online</span>
                  </div>

                  <select
                    value={detail.incident.status}
                    onChange={(e) =>
                      void updateStatus({
                        incidentId: detail.incident._id,
                        status: e.target.value as
                          | "investigating"
                          | "mitigated"
                          | "resolved",
                        speaker: responderName || "On-Call IC",
                      })
                    }
                    className="bg-[#0c0f16] border border-[#2a354d] rounded-lg px-2.5 py-1.5 text-xs font-mono text-slate-100 cursor-pointer"
                  >
                    <option value="investigating">Investigating</option>
                    <option value="mitigated">Mitigated</option>
                    <option value="resolved">Resolved</option>
                  </select>

                  <button
                    type="button"
                    onClick={handleTriggerSentryWebhook}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#182032] hover:bg-[#1f2940] border border-[#2a354d] text-xs text-slate-200 cursor-pointer"
                  >
                    <Bug className="w-3.5 h-3.5 text-rose-400" />
                    Test Sentry Webhook
                  </button>

                  <button
                    type="button"
                    onClick={handlePostmortem}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-semibold text-xs cursor-pointer"
                  >
                    <FileText className="w-3.5 h-3.5" />
                    Export Postmortem
                  </button>
                </div>
              </div>

              {sentryMsg && (
                <div className="text-xs font-mono text-sky-300 bg-sky-500/10 border border-sky-500/30 rounded-lg px-3 py-2">
                  {sentryMsg}
                </div>
              )}

              <div className="grid grid-cols-1 xl:grid-cols-12 gap-4">
                <div className="xl:col-span-7 space-y-4">
                  <VoiceRecorderCard
                    incidentId={detail.incident._id}
                    speaker={responderName || "On-Call IC"}
                    assemblyAiConfigured={assemblyAiConfigured}
                  />
                  <TimelineFeed
                    incidentId={detail.incident._id}
                    speaker={responderName || "On-Call IC"}
                    events={detail.timeline}
                  />
                </div>
                <div className="xl:col-span-5 space-y-4">
                  <PromptBlamePanel
                    incidentId={detail.incident._id}
                    culpritFile={detail.incident.culpritFile}
                    checkpoints={detail.checkpoints}
                  />
                  <ActionItemsPanel
                    incidentId={detail.incident._id}
                    speaker={responderName || "On-Call IC"}
                    items={detail.actionItems}
                  />
                </div>
              </div>
            </div>
          )}
        </main>
      </div>

      {postmortemMd && (
        <PostmortemModal
          markdown={postmortemMd}
          onClose={() => setPostmortemMd(null)}
        />
      )}
    </div>
  );
}
