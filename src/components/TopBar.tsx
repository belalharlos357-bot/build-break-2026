import { Activity, Flame, Radio, ShieldAlert, User } from "lucide-react";

interface TopBarProps {
  stats?: {
    total: number;
    investigating: number;
    p0Active: number;
    activeResponders: number;
  };
  responderName: string;
  onResponderNameChange: (name: string) => void;
  onSimulateOutage: () => void;
  simulating: boolean;
  assemblyAiConfigured?: boolean;
  sentryConfigured: boolean;
}

export function TopBar({
  stats,
  responderName,
  onResponderNameChange,
  onSimulateOutage,
  simulating,
  assemblyAiConfigured,
  sentryConfigured,
}: TopBarProps) {
  return (
    <header className="h-14 border-b border-[#1e2638] bg-[#0c0f16]/95 backdrop-blur px-4 flex items-center justify-between gap-3 shrink-0">
      <div className="flex items-center gap-3 min-w-0">
        <div className="flex items-center gap-2">
          <div className="w-8 h-8 rounded-lg bg-emerald-500/15 border border-emerald-500/40 flex items-center justify-center text-emerald-400">
            <Radio className="w-4 h-4" />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <span className="font-semibold text-sm tracking-tight text-slate-100">
                WarRoom Voice
              </span>
              <span className="hidden sm:inline-flex items-center gap-1 px-1.5 py-0.5 rounded text-[10px] font-mono bg-emerald-500/10 text-emerald-400 border border-emerald-500/30">
                <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-pulse" />
                CONVEX LIVE
              </span>
            </div>
            <p className="text-[11px] text-slate-400 hidden md:block">
              Realtime Voice Incident Command &amp; Entire Prompt Blame
            </p>
          </div>
        </div>

        <div className="hidden xl:flex items-center gap-1.5 ml-3 pl-3 border-l border-[#1e2638] text-[11px] font-mono">
          <span
            className={`px-2 py-0.5 rounded border ${
              assemblyAiConfigured
                ? "bg-emerald-500/10 border-emerald-500/30 text-emerald-300"
                : "bg-amber-500/10 border-amber-500/30 text-amber-300"
            }`}
            title={
              assemblyAiConfigured
                ? "AssemblyAI live API key active"
                : "Running in transparent demo fallback until ASSEMBLYAI_API_KEY is set"
            }
          >
            AssemblyAI: {assemblyAiConfigured ? "LIVE" : "DEMO"}
          </span>
          <span
            className={`px-2 py-0.5 rounded border ${
              sentryConfigured
                ? "bg-emerald-500/10 border-emerald-500/30 text-emerald-300"
                : "bg-sky-500/10 border-sky-500/30 text-sky-300"
            }`}
          >
            Sentry: {sentryConfigured ? "SDK+HOOK" : "WEBHOOK"}
          </span>
          <span className="px-2 py-0.5 rounded border bg-violet-500/10 border-violet-500/30 text-violet-300">
            Entire: CHECKPOINTS
          </span>
        </div>
      </div>

      <div className="flex items-center gap-2.5">
        {stats && (
          <div className="hidden lg:flex items-center gap-3 text-xs font-mono text-slate-400 mr-2">
            <span className="flex items-center gap-1">
              <ShieldAlert className="w-3.5 h-3.5 text-rose-400" />
              <strong className="text-slate-200">{stats.p0Active}</strong> P0
            </span>
            <span className="flex items-center gap-1">
              <Activity className="w-3.5 h-3.5 text-amber-400" />
              <strong className="text-slate-200">{stats.investigating}</strong>{" "}
              active
            </span>
          </div>
        )}

        <label className="hidden sm:flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-[#111520] border border-[#1e2638] text-xs text-slate-300">
          <User className="w-3.5 h-3.5 text-slate-400" />
          <input
            type="text"
            value={responderName}
            onChange={(e) => onResponderNameChange(e.target.value)}
            aria-label="Responder display name"
            className="bg-transparent w-24 focus:outline-none text-slate-100 placeholder:text-slate-500"
            placeholder="Your name"
          />
        </label>

        <button
          type="button"
          onClick={onSimulateOutage}
          disabled={simulating}
          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-rose-500 hover:bg-rose-400 disabled:opacity-60 text-slate-950 font-semibold text-xs transition cursor-pointer"
        >
          <Flame className="w-3.5 h-3.5" />
          {simulating ? "Simulating..." : "Simulate Live Outage"}
        </button>
      </div>
    </header>
  );
}
