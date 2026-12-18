import { useMutation } from "convex/react";
import { CheckSquare, ListTodo, Plus, Square } from "lucide-react";
import { useState } from "react";
import { api } from "../../convex/_generated/api";
import type { Id } from "../../convex/_generated/dataModel";

export interface ActionItemRow {
  _id: Id<"actionItems">;
  title: string;
  owner: string;
  priority: "high" | "medium" | "low";
  done: boolean;
}

interface ActionItemsPanelProps {
  incidentId: Id<"incidents">;
  speaker: string;
  items: ActionItemRow[];
}

const PRIORITY_BADGE: Record<string, string> = {
  high: "bg-rose-500/15 text-rose-300 border-rose-500/30",
  medium: "bg-amber-500/15 text-amber-300 border-amber-500/30",
  low: "bg-slate-500/15 text-slate-300 border-slate-500/30",
};

export function ActionItemsPanel({
  incidentId,
  speaker,
  items,
}: ActionItemsPanelProps) {
  const toggleAction = useMutation(api.incidents.toggleActionItem);
  const addAction = useMutation(api.incidents.addActionItem);
  const [title, setTitle] = useState("");
  const [priority, setPriority] = useState<"high" | "medium" | "low">("high");

  async function handleAdd(e: React.FormEvent) {
    e.preventDefault();
    if (!title.trim()) return;
    await addAction({
      incidentId,
      title,
      owner: speaker,
      priority,
    });
    setTitle("");
  }

  const completed = items.filter((i) => i.done).length;

  return (
    <div className="bg-[#111520] border border-[#1e2638] rounded-xl p-4 space-y-3">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2">
          <ListTodo className="w-4 h-4 text-amber-400" />
          <h3 className="text-xs font-mono uppercase tracking-wider text-slate-200">
            Action Items
          </h3>
        </div>
        <span className="text-[11px] font-mono text-slate-400">
          {completed}/{items.length} done
        </span>
      </div>

      <div className="space-y-2 max-h-64 overflow-y-auto">
        {items.length === 0 ? (
          <p className="text-xs text-slate-500">
            No action items yet. Record a voice update or add one below.
          </p>
        ) : (
          items.map((item) => (
            <button
              key={item._id}
              type="button"
              onClick={() =>
                void toggleAction({
                  actionItemId: item._id,
                  done: !item.done,
                })
              }
              className="w-full text-left flex items-start gap-2.5 p-2.5 rounded-lg bg-[#0c0f16] hover:bg-[#151b29] border border-[#1e2638] transition cursor-pointer"
            >
              {item.done ? (
                <CheckSquare className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" />
              ) : (
                <Square className="w-4 h-4 text-slate-500 shrink-0 mt-0.5" />
              )}
              <div className="min-w-0 flex-1 space-y-1">
                <p
                  className={`text-xs leading-snug ${
                    item.done
                      ? "line-through text-slate-500"
                      : "text-slate-200"
                  }`}
                >
                  {item.title}
                </p>
                <div className="flex items-center gap-2 text-[10px] font-mono">
                  <span
                    className={`px-1.5 py-0.5 rounded border uppercase ${
                      PRIORITY_BADGE[item.priority]
                    }`}
                  >
                    {item.priority}
                  </span>
                  <span className="text-slate-400">{item.owner}</span>
                </div>
              </div>
            </button>
          ))
        )}
      </div>

      <form onSubmit={handleAdd} className="flex gap-1.5 pt-1">
        <input
          type="text"
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          placeholder="Add follow-up..."
          className="flex-1 min-w-0 bg-[#090b10] border border-[#1e2638] rounded-lg px-2.5 py-1.5 text-xs text-slate-200 focus:outline-none focus:border-amber-500/60"
        />
        <select
          value={priority}
          onChange={(e) =>
            setPriority(e.target.value as "high" | "medium" | "low")
          }
          className="bg-[#090b10] border border-[#1e2638] rounded-lg px-2 py-1.5 text-[11px] font-mono text-slate-300"
        >
          <option value="high">HIGH</option>
          <option value="medium">MED</option>
          <option value="low">LOW</option>
        </select>
        <button
          type="submit"
          disabled={!title.trim()}
          className="px-2.5 py-1.5 rounded-lg bg-amber-500/20 hover:bg-amber-500/30 disabled:opacity-50 border border-amber-500/40 text-amber-200 text-xs cursor-pointer"
          aria-label="Add action item"
        >
          <Plus className="w-3.5 h-3.5" />
        </button>
      </form>
    </div>
  );
}
