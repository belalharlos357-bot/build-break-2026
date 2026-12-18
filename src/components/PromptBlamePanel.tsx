import { useAction } from "convex/react";
import { Check, Copy, GitBranch, RefreshCw } from "lucide-react";
import { useState } from "react";
import { api } from "../../convex/_generated/api";
import type { Id } from "../../convex/_generated/dataModel";

export interface CheckpointItem {
  _id: string;
  checkpointId: string;
  commitSha: string;
  repo: string;
  filePath: string;
  agentName: string;
  promptSummary: string;
  reasoning: string;
  rewindCommand: string;
}

interface PromptBlamePanelProps {
  incidentId: Id<"incidents">;
  culpritFile?: string;
  checkpoints: CheckpointItem[];
}

export function PromptBlamePanel({
  incidentId,
  culpritFile,
  checkpoints,
}: PromptBlamePanelProps) {
  const syncGitHub = useAction(api.checkpoints.fetchGitHubEntireCheckpoints);
  const [repo, setRepo] = useState("belalharlos357-bot/build-break-2026");
  const [syncing, setSyncing] = useState(false);
  const [syncMsg, setSyncMsg] = useState<string | null>(null);
  const [copiedId, setCopiedId] = useState<string | null>(null);

  async function handleSync(e: React.FormEvent) {
    e.preventDefault();
    if (!repo.trim()) return;
    setSyncing(true);
    setSyncMsg(null);
    try {
      const res = await syncGitHub({
        incidentId,
        repo,
        culpritFile,
      });
      setSyncMsg(
        `Synced ${res.repo}@${res.commitSha} (${
          res.hasEntireConfig
            ? ".entire/settings.json verified"
            : "commit linked"
        })`
      );
    } catch (err) {
      setSyncMsg(err instanceof Error ? err.message : "Sync failed");
    } finally {
      setSyncing(false);
    }
  }

  function copyCmd(id: string, cmd: string) {
    void navigator.clipboard?.writeText(cmd);
    setCopiedId(id);
    setTimeout(() => setCopiedId(null), 1500);
  }

  return (
    <div className="bg-[#111520] border border-[#1e2638] rounded-xl p-4 space-y-3">
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <GitBranch className="w-4 h-4 text-violet-400" />
          <h3 className="text-xs font-mono uppercase tracking-wider text-slate-200">
            Entire AI Prompt Blame
          </h3>
        </div>
        <span className="text-[11px] font-mono text-violet-300">
          {checkpoints.length} linked
        </span>
      </div>

      <form onSubmit={handleSync} className="flex gap-1.5">
        <input
          type="text"
          value={repo}
          onChange={(e) => setRepo(e.target.value)}
          placeholder="owner/repo"
          className="flex-1 min-w-0 bg-[#090b10] border border-[#1e2638] rounded-lg px-2.5 py-1.5 text-xs font-mono text-slate-200 focus:outline-none focus:border-violet-500/60"
        />
        <button
          type="submit"
          disabled={syncing}
          className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-violet-500/20 hover:bg-violet-500/30 border border-violet-500/40 text-violet-200 text-xs font-medium cursor-pointer shrink-0"
        >
          <RefreshCw className={`w-3.5 h-3.5 ${syncing ? "animate-spin" : ""}`} />
          Sync Repo
        </button>
      </form>

      {syncMsg && (
        <p className="text-[11px] font-mono text-violet-300 bg-violet-500/10 border border-violet-500/25 rounded px-2.5 py-1">
          {syncMsg}
        </p>
      )}

      {checkpoints.length === 0 ? (
        <p className="text-xs text-slate-500">
          No Entire checkpoint linked yet. Sync a GitHub repo above to inspect
          agent trailers.
        </p>
      ) : (
        <div className="space-y-2.5">
          {checkpoints.map((cp) => (
            <div
              key={cp._id}
              className="rounded-lg bg-[#0c0f16] border border-[#1e2638] p-3 space-y-2"
            >
              <div className="flex items-center justify-between gap-2 text-[11px] font-mono">
                <span className="text-violet-300 font-semibold truncate">
                  {cp.checkpointId}
                </span>
                <span className="text-slate-400 shrink-0">
                  {cp.commitSha} · {cp.agentName}
                </span>
              </div>
              <div className="text-[11px] font-mono text-amber-300/90 truncate">
                {cp.filePath}
              </div>
              <p className="text-xs text-slate-200 leading-snug">
                <span className="text-slate-400">Prompt: </span>
                {cp.promptSummary}
              </p>
              <p className="text-[11px] text-slate-400 leading-snug">
                {cp.reasoning}
              </p>
              <div className="flex items-center justify-between gap-2 bg-[#090b10] border border-[#1e2638] rounded px-2.5 py-1.5">
                <code className="text-[11px] text-emerald-300 truncate">
                  {cp.rewindCommand}
                </code>
                <button
                  type="button"
                  onClick={() => copyCmd(cp._id, cp.rewindCommand)}
                  className="text-slate-400 hover:text-slate-200 shrink-0 cursor-pointer"
                  title="Copy rewind command"
                >
                  {copiedId === cp._id ? (
                    <Check className="w-3.5 h-3.5 text-emerald-400" />
                  ) : (
                    <Copy className="w-3.5 h-3.5" />
                  )}
                </button>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
