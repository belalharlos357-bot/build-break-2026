import { Plus, Search, X } from "lucide-react";
import { useState } from "react";
import type { Id } from "../../convex/_generated/dataModel";

export interface IncidentSummary {
  _id: Id<"incidents">;
  title: string;
  service: string;
  severity: "P0" | "P1" | "P2";
  status: "investigating" | "mitigated" | "resolved";
  createdAt: number;
}

interface IncidentSidebarProps {
  incidents: IncidentSummary[];
  selectedId: Id<"incidents"> | null;
  onSelect: (id: Id<"incidents">) => void;
  statusFilter: "all" | "investigating" | "mitigated" | "resolved";
  onStatusFilterChange: (
    s: "all" | "investigating" | "mitigated" | "resolved"
  ) => void;
  search: string;
  onSearchChange: (q: string) => void;
  onCreateIncident: (data: {
    title: string;
    service: string;
    severity: "P0" | "P1" | "P2";
    culpritFile?: string;
    errorMessage?: string;
  }) => Promise<void>;
}

const SEV_STYLES: Record<string, string> = {
  P0: "bg-rose-500/15 text-rose-300 border-rose-500/40",
  P1: "bg-amber-500/15 text-amber-300 border-amber-500/40",
  P2: "bg-sky-500/15 text-sky-300 border-sky-500/40",
};

const STATUS_DOT: Record<string, string> = {
  investigating: "bg-rose-400 animate-pulse",
  mitigated: "bg-amber-400",
  resolved: "bg-emerald-400",
};

function formatAge(ts: number): string {
  const mins = Math.max(0, Math.floor((Date.now() - ts) / 60000));
  if (mins < 60) return `${mins}m ago`;
  const hrs = Math.floor(mins / 60);
  if (hrs < 24) return `${hrs}h ago`;
  return `${Math.floor(hrs / 24)}d ago`;
}

export function IncidentSidebar({
  incidents,
  selectedId,
  onSelect,
  statusFilter,
  onStatusFilterChange,
  search,
  onSearchChange,
  onCreateIncident,
}: IncidentSidebarProps) {
  const [openModal, setOpenModal] = useState(false);
  const [title, setTitle] = useState("");
  const [service, setService] = useState("api-gateway");
  const [severity, setSeverity] = useState<"P0" | "P1" | "P2">("P1");
  const [culpritFile, setCulpritFile] = useState("src/routes/checkout.ts");
  const [errorMessage, setErrorMessage] = useState("");
  const [submitting, setSubmitting] = useState(false);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!title.trim()) return;
    setSubmitting(true);
    try {
      await onCreateIncident({
        title,
        service,
        severity,
        culpritFile: culpritFile || undefined,
        errorMessage: errorMessage || undefined,
      });
      setTitle("");
      setErrorMessage("");
      setOpenModal(false);
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <aside className="w-full lg:w-72 xl:w-80 border-b lg:border-b-0 lg:border-r border-[#1e2638] bg-[#0c0f16] flex flex-col shrink-0">
      <div className="p-3 border-b border-[#1e2638] space-y-2.5">
        <div className="flex items-center justify-between">
          <span className="text-xs font-mono uppercase tracking-wider text-slate-400">
            War Rooms ({incidents.length})
          </span>
          <button
            type="button"
            onClick={() => setOpenModal(true)}
            className="inline-flex items-center gap-1 px-2 py-1 rounded bg-[#161c2c] hover:bg-[#1e2638] border border-[#2a354d] text-xs text-slate-200 cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5" />
            New
          </button>
        </div>

        <div className="relative">
          <Search className="w-3.5 h-3.5 text-slate-500 absolute left-2.5 top-2.5" />
          <input
            type="text"
            value={search}
            onChange={(e) => onSearchChange(e.target.value)}
            placeholder="Search incidents..."
            className="w-full bg-[#111520] border border-[#1e2638] rounded-lg pl-8 pr-3 py-1.5 text-xs text-slate-200 placeholder:text-slate-500 focus:outline-none focus:border-emerald-500/60"
          />
        </div>

        <div className="grid grid-cols-4 gap-1 bg-[#111520] p-1 rounded-lg border border-[#1e2638] text-[11px]">
          {(["all", "investigating", "mitigated", "resolved"] as const).map(
            (tab) => (
              <button
                key={tab}
                type="button"
                onClick={() => onStatusFilterChange(tab)}
                className={`py-1 rounded capitalize transition cursor-pointer ${
                  statusFilter === tab
                    ? "bg-[#1e2638] text-slate-100 font-medium"
                    : "text-slate-400 hover:text-slate-200"
                }`}
              >
                {tab === "investigating" ? "active" : tab}
              </button>
            )
          )}
        </div>
      </div>

      <div className="flex-1 overflow-y-auto divide-y divide-[#1e2638]/70 max-h-60 lg:max-h-none">
        {incidents.length === 0 ? (
          <div className="p-6 text-center text-xs text-slate-500">
            No matching incidents. Click &ldquo;Simulate Live Outage&rdquo; above.
          </div>
        ) : (
          incidents.map((inc) => {
            const active = inc._id === selectedId;
            return (
              <button
                key={inc._id}
                type="button"
                onClick={() => onSelect(inc._id)}
                className={`w-full text-left p-3 transition cursor-pointer ${
                  active
                    ? "bg-[#151b29] border-l-2 border-l-emerald-400"
                    : "hover:bg-[#111520]"
                }`}
              >
                <div className="flex items-center justify-between gap-2 mb-1">
                  <div className="flex items-center gap-1.5">
                    <span
                      className={`px-1.5 py-0.5 rounded text-[10px] font-mono border ${
                        SEV_STYLES[inc.severity]
                      }`}
                    >
                      {inc.severity}
                    </span>
                    <span className="text-[11px] font-mono text-slate-400 truncate max-w-[110px]">
                      {inc.service}
                    </span>
                  </div>
                  <span className="flex items-center gap-1.5 text-[10px] font-mono text-slate-500">
                    <span
                      className={`w-1.5 h-1.5 rounded-full ${
                        STATUS_DOT[inc.status]
                      }`}
                    />
                    {formatAge(inc.createdAt)}
                  </span>
                </div>
                <p className="text-xs font-medium text-slate-100 line-clamp-2 leading-snug">
                  {inc.title}
                </p>
              </button>
            );
          })
        )}
      </div>

      {openModal && (
        <div className="fixed inset-0 z-50 bg-black/70 flex items-center justify-center p-4">
          <form
            onSubmit={handleSubmit}
            className="w-full max-w-md bg-[#111520] border border-[#2a354d] rounded-xl p-5 space-y-3"
          >
            <div className="flex items-center justify-between">
              <h2 className="text-sm font-semibold text-slate-100">
                Open Incident War Room
              </h2>
              <button
                type="button"
                onClick={() => setOpenModal(false)}
                className="text-slate-400 hover:text-slate-200 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="space-y-2">
              <input
                required
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="Incident title (e.g., Auth token refresh 500s)"
                className="w-full bg-[#090b10] border border-[#1e2638] rounded-lg px-3 py-2 text-xs text-slate-100 focus:outline-none focus:border-emerald-500"
              />
              <div className="grid grid-cols-2 gap-2">
                <input
                  required
                  value={service}
                  onChange={(e) => setService(e.target.value)}
                  placeholder="Service"
                  className="bg-[#090b10] border border-[#1e2638] rounded-lg px-3 py-2 text-xs font-mono text-slate-100 focus:outline-none focus:border-emerald-500"
                />
                <select
                  value={severity}
                  onChange={(e) =>
                    setSeverity(e.target.value as "P0" | "P1" | "P2")
                  }
                  className="bg-[#090b10] border border-[#1e2638] rounded-lg px-3 py-2 text-xs font-mono text-slate-100 focus:outline-none focus:border-emerald-500"
                >
                  <option value="P0">P0 - Critical</option>
                  <option value="P1">P1 - Major</option>
                  <option value="P2">P2 - Minor</option>
                </select>
              </div>
              <input
                value={culpritFile}
                onChange={(e) => setCulpritFile(e.target.value)}
                placeholder="Culprit file (optional)"
                className="w-full bg-[#090b10] border border-[#1e2638] rounded-lg px-3 py-2 text-xs font-mono text-slate-100 focus:outline-none focus:border-emerald-500"
              />
              <textarea
                rows={2}
                value={errorMessage}
                onChange={(e) => setErrorMessage(e.target.value)}
                placeholder="Error stack / summary (optional)"
                className="w-full bg-[#090b10] border border-[#1e2638] rounded-lg px-3 py-2 text-xs font-mono text-slate-100 focus:outline-none focus:border-emerald-500"
              />
            </div>
            <div className="flex justify-end gap-2 pt-1">
              <button
                type="button"
                onClick={() => setOpenModal(false)}
                className="px-3 py-1.5 rounded-lg border border-[#1e2638] text-xs text-slate-300 cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={submitting}
                className="px-3 py-1.5 rounded-lg bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-semibold text-xs cursor-pointer"
              >
                {submitting ? "Creating..." : "Create War Room"}
              </button>
            </div>
          </form>
        </div>
      )}
    </aside>
  );
}
