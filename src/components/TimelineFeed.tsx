import { useMutation } from "convex/react";
import {
  AlertTriangle,
  Bot,
  CheckCircle2,
  GitBranch,
  MessageSquare,
  Mic,
  Send,
} from "lucide-react";
import { useState } from "react";
import { api } from "../../convex/_generated/api";
import type { Id } from "../../convex/_generated/dataModel";

export interface TimelineItem {
  _id: string;
  kind: "alert" | "voice" | "action_item" | "checkpoint" | "status" | "note";
  speaker: string;
  summary: string;
  transcript?: string;
  utterances?: Array<{ speaker: string; text: string; startMs: number }>;
  highlights?: string[];
  audioUrl?: string | null;
  transcriptionMode?: "assemblyai" | "demo_fallback";
  createdAt: number;
}

interface TimelineFeedProps {
  incidentId: Id<"incidents">;
  speaker: string;
  events: TimelineItem[];
}

const KIND_META: Record<
  TimelineItem["kind"],
  { label: string; badge: string; icon: typeof AlertTriangle }
> = {
  alert: {
    label: "SENTRY ALERT",
    badge: "bg-rose-500/15 text-rose-300 border-rose-500/30",
    icon: AlertTriangle,
  },
  voice: {
    label: "VOICE BRIEF",
    badge: "bg-emerald-500/15 text-emerald-300 border-emerald-500/30",
    icon: Mic,
  },
  checkpoint: {
    label: "ENTIRE BLAME",
    badge: "bg-violet-500/15 text-violet-300 border-violet-500/30",
    icon: GitBranch,
  },
  action_item: {
    label: "ACTION",
    badge: "bg-amber-500/15 text-amber-300 border-amber-500/30",
    icon: CheckCircle2,
  },
  status: {
    label: "STATUS",
    badge: "bg-sky-500/15 text-sky-300 border-sky-500/30",
    icon: Bot,
  },
  note: {
    label: "NOTE",
    badge: "bg-slate-500/15 text-slate-300 border-slate-500/30",
    icon: MessageSquare,
  },
};

export function TimelineFeed({
  incidentId,
  speaker,
  events,
}: TimelineFeedProps) {
  const addNote = useMutation(api.incidents.addNote);
  const [note, setNote] = useState("");
  const [sending, setSending] = useState(false);

  async function handleNote(e: React.FormEvent) {
    e.preventDefault();
    if (!note.trim()) return;
    setSending(true);
    try {
      await addNote({ incidentId, speaker, note });
      setNote("");
    } finally {
      setSending(false);
    }
  }

  return (
    <div className="bg-[#111520] border border-[#1e2638] rounded-xl flex flex-col">
      <div className="px-4 py-3 border-b border-[#1e2638] flex items-center justify-between">
        <h3 className="text-xs font-mono uppercase tracking-wider text-slate-300">
          Realtime Incident Timeline ({events.length})
        </h3>
        <span className="text-[11px] font-mono text-slate-500">
          Synced via Convex Subscriptions
        </span>
      </div>

      <div className="p-4 space-y-3 max-h-[520px] overflow-y-auto">
        {events.map((ev) => {
          const meta = KIND_META[ev.kind];
          const Icon = meta.icon;
          return (
            <div
              key={ev._id}
              className="rounded-lg bg-[#0c0f16] border border-[#1e2638] p-3 space-y-2"
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <span
                    className={`inline-flex items-center gap-1 px-1.5 py-0.5 rounded text-[10px] font-mono border ${meta.badge}`}
                  >
                    <Icon className="w-3 h-3" />
                    {meta.label}
                  </span>
                  <span className="text-xs font-semibold text-slate-200">
                    {ev.speaker}
                  </span>
                  {ev.transcriptionMode && (
                    <span className="text-[10px] font-mono px-1.5 py-0.5 rounded bg-[#161c2c] text-slate-400 border border-[#2a354d]">
                      {ev.transcriptionMode === "assemblyai"
                        ? "AssemblyAI Live"
                        : "Demo Fallback"}
                    </span>
                  )}
                </div>
                <span className="text-[11px] font-mono text-slate-500">
                  {new Date(ev.createdAt).toLocaleTimeString()}
                </span>
              </div>

              <p className="text-xs text-slate-200 leading-relaxed">
                {ev.summary}
              </p>

              {ev.audioUrl && (
                <audio
                  controls
                  src={ev.audioUrl}
                  className="w-full h-8 opacity-90"
                />
              )}

              {ev.utterances && ev.utterances.length > 0 && (
                <div className="space-y-1.5 pt-1 border-t border-[#1e2638]/70">
                  {ev.utterances.map((u, idx) => (
                    <div key={idx} className="text-xs flex gap-2">
                      <span className="font-mono text-emerald-400 shrink-0">
                        {u.speaker}:
                      </span>
                      <span className="text-slate-300">{u.text}</span>
                    </div>
                  ))}
                </div>
              )}

              {ev.highlights && ev.highlights.length > 0 && (
                <div className="flex flex-wrap gap-1 pt-1">
                  {ev.highlights.map((h) => (
                    <span
                      key={h}
                      className="px-1.5 py-0.5 rounded bg-emerald-500/10 border border-emerald-500/20 text-[10px] font-mono text-emerald-300"
                    >
                      #{h}
                    </span>
                  ))}
                </div>
              )}
            </div>
          );
        })}
      </div>

      <form
        onSubmit={handleNote}
        className="p-3 border-t border-[#1e2638] flex gap-2"
      >
        <input
          type="text"
          value={note}
          onChange={(e) => setNote(e.target.value)}
          placeholder="Post a live war-room note..."
          className="flex-1 bg-[#090b10] border border-[#1e2638] rounded-lg px-3 py-1.5 text-xs text-slate-100 placeholder:text-slate-500 focus:outline-none focus:border-emerald-500/60"
        />
        <button
          type="submit"
          disabled={sending || !note.trim()}
          className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-[#182032] hover:bg-[#1f2940] disabled:opacity-50 border border-[#2a354d] text-xs text-slate-100 cursor-pointer"
        >
          <Send className="w-3.5 h-3.5" />
          Send
        </button>
      </form>
    </div>
  );
}
