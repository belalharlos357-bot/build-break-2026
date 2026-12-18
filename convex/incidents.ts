import { internal } from "./_generated/api";
import { internalMutation, mutation, query } from "./_generated/server";
import { v } from "convex/values";

const PRESENCE_TTL_MS = 45_000;

function slugify(title: string): string {
  return (
    title
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-|-$/g, "")
      .slice(0, 40) +
    "-" +
    Date.now().toString(36).slice(-4)
  );
}

export const list = query({
  args: {
    status: v.optional(
      v.union(
        v.literal("all"),
        v.literal("investigating"),
        v.literal("mitigated"),
        v.literal("resolved")
      )
    ),
    search: v.optional(v.string()),
  },
  handler: async (ctx, args) => {
    const search = args.search?.trim();
    if (search) {
      return await ctx.db
        .query("incidents")
        .withSearchIndex("search_title", (q) => {
          const base = q.search("title", search);
          if (args.status && args.status !== "all") {
            return base.eq("status", args.status);
          }
          return base;
        })
        .take(30);
    }

    if (args.status && args.status !== "all") {
      const targetStatus = args.status;
      return await ctx.db
        .query("incidents")
        .withIndex("by_status", (q) => q.eq("status", targetStatus))
        .order("desc")
        .take(40);
    }

    return await ctx.db
      .query("incidents")
      .withIndex("by_createdAt")
      .order("desc")
      .take(40);
  },
});

export const getStats = query({
  args: {},
  handler: async (ctx) => {
    const all = await ctx.db.query("incidents").collect();
    const cutoff = Date.now() - PRESENCE_TTL_MS;
    const activePresence = await ctx.db.query("presence").collect();
    const activeResponders = new Set(
      activePresence.filter((p) => p.lastSeenAt >= cutoff).map((p) => p.sessionId)
    ).size;

    return {
      total: all.length,
      investigating: all.filter((i) => i.status === "investigating").length,
      mitigated: all.filter((i) => i.status === "mitigated").length,
      resolved: all.filter((i) => i.status === "resolved").length,
      p0Active: all.filter(
        (i) => i.severity === "P0" && i.status !== "resolved"
      ).length,
      activeResponders,
    };
  },
});

export const getDetail = query({
  args: { incidentId: v.id("incidents") },
  handler: async (ctx, args) => {
    const incident = await ctx.db.get(args.incidentId);
    if (!incident) return null;

    const rawEvents = await ctx.db
      .query("timelineEvents")
      .withIndex("by_incident", (q) => q.eq("incidentId", args.incidentId))
      .order("asc")
      .collect();

    const timeline = await Promise.all(
      rawEvents.map(async (ev) => ({
        ...ev,
        audioUrl: ev.audioStorageId
          ? await ctx.storage.getUrl(ev.audioStorageId)
          : null,
      }))
    );

    const actionItems = await ctx.db
      .query("actionItems")
      .withIndex("by_incident", (q) => q.eq("incidentId", args.incidentId))
      .order("asc")
      .collect();

    const cutoff = Date.now() - PRESENCE_TTL_MS;
    const presenceRows = await ctx.db
      .query("presence")
      .withIndex("by_incident", (q) =>
        q.eq("incidentId", args.incidentId).gte("lastSeenAt", cutoff)
      )
      .collect();

    const checkpoints = await ctx.db
      .query("entireCheckpoints")
      .withIndex("by_incident", (q) => q.eq("incidentId", args.incidentId))
      .order("desc")
      .collect();

    return {
      incident,
      timeline,
      actionItems,
      presence: presenceRows,
      checkpoints,
    };
  },
});

export const create = mutation({
  args: {
    title: v.string(),
    service: v.string(),
    severity: v.union(v.literal("P0"), v.literal("P1"), v.literal("P2")),
    errorMessage: v.optional(v.string()),
    culpritFile: v.optional(v.string()),
    culpritLine: v.optional(v.number()),
    speaker: v.optional(v.string()),
  },
  handler: async (ctx, args) => {
    const now = Date.now();
    const incidentId = await ctx.db.insert("incidents", {
      slug: slugify(args.title),
      title: args.title.trim(),
      service: args.service.trim(),
      severity: args.severity,
      status: "investigating",
      culpritFile: args.culpritFile?.trim() || undefined,
      culpritLine: args.culpritLine,
      errorMessage: args.errorMessage?.trim() || undefined,
      createdAt: now,
    });

    await ctx.db.insert("timelineEvents", {
      incidentId,
      kind: "status",
      speaker: args.speaker?.trim() || "On-Call Commander",
      summary: `Opened ${args.severity} war room for ${args.service}: ${args.title}`,
      createdAt: now,
    });

    return incidentId;
  },
});

export const updateStatus = mutation({
  args: {
    incidentId: v.id("incidents"),
    status: v.union(
      v.literal("investigating"),
      v.literal("mitigated"),
      v.literal("resolved")
    ),
    speaker: v.string(),
  },
  handler: async (ctx, args) => {
    const existing = await ctx.db.get(args.incidentId);
    if (!existing) throw new Error("Incident not found");

    const now = Date.now();
    await ctx.db.patch(args.incidentId, {
      status: args.status,
      resolvedAt: args.status === "resolved" ? now : undefined,
    });

    await ctx.db.insert("timelineEvents", {
      incidentId: args.incidentId,
      kind: "status",
      speaker: args.speaker,
      summary: `Status changed from ${existing.status.toUpperCase()} to ${args.status.toUpperCase()}`,
      createdAt: now,
    });
  },
});

export const addNote = mutation({
  args: {
    incidentId: v.id("incidents"),
    speaker: v.string(),
    note: v.string(),
  },
  handler: async (ctx, args) => {
    const text = args.note.trim();
    if (!text) return;

    await ctx.db.insert("timelineEvents", {
      incidentId: args.incidentId,
      kind: "note",
      speaker: args.speaker,
      summary: text,
      createdAt: Date.now(),
    });
  },
});

export const addActionItem = mutation({
  args: {
    incidentId: v.id("incidents"),
    title: v.string(),
    owner: v.string(),
    priority: v.union(v.literal("high"), v.literal("medium"), v.literal("low")),
  },
  handler: async (ctx, args) => {
    const now = Date.now();
    const id = await ctx.db.insert("actionItems", {
      incidentId: args.incidentId,
      title: args.title.trim(),
      owner: args.owner.trim() || "Unassigned",
      priority: args.priority,
      done: false,
      createdAt: now,
    });

    await ctx.db.insert("timelineEvents", {
      incidentId: args.incidentId,
      kind: "action_item",
      speaker: args.owner.trim() || "WarRoom",
      summary: `Action item added [${args.priority.toUpperCase()}]: ${args.title.trim()}`,
      createdAt: now,
    });

    return id;
  },
});

export const toggleActionItem = mutation({
  args: {
    actionItemId: v.id("actionItems"),
    done: v.boolean(),
  },
  handler: async (ctx, args) => {
    await ctx.db.patch(args.actionItemId, { done: args.done });
  },
});

export const heartbeatPresence = mutation({
  args: {
    incidentId: v.id("incidents"),
    sessionId: v.string(),
    responderName: v.string(),
    role: v.string(),
    color: v.string(),
  },
  handler: async (ctx, args) => {
    const now = Date.now();
    const existing = await ctx.db
      .query("presence")
      .withIndex("by_session", (q) =>
        q.eq("incidentId", args.incidentId).eq("sessionId", args.sessionId)
      )
      .first();

    if (existing) {
      await ctx.db.patch(existing._id, {
        responderName: args.responderName,
        role: args.role,
        color: args.color,
        lastSeenAt: now,
      });
    } else {
      await ctx.db.insert("presence", {
        incidentId: args.incidentId,
        sessionId: args.sessionId,
        responderName: args.responderName,
        role: args.role,
        color: args.color,
        lastSeenAt: now,
      });
    }

    await ctx.scheduler.runAfter(
      PRESENCE_TTL_MS + 10_000,
      internal.incidents.pruneStalePresence,
      { incidentId: args.incidentId }
    );
  },
});

export const pruneStalePresence = internalMutation({
  args: { incidentId: v.id("incidents") },
  handler: async (ctx, args) => {
    const cutoff = Date.now() - PRESENCE_TTL_MS;
    const rows = await ctx.db
      .query("presence")
      .withIndex("by_incident", (q) =>
        q.eq("incidentId", args.incidentId).lt("lastSeenAt", cutoff)
      )
      .collect();

    for (const row of rows) {
      await ctx.db.delete(row._id);
    }
  },
});

export const generatePostmortem = mutation({
  args: { incidentId: v.id("incidents") },
  handler: async (ctx, args) => {
    const incident = await ctx.db.get(args.incidentId);
    if (!incident) throw new Error("Incident not found");

    const timeline = await ctx.db
      .query("timelineEvents")
      .withIndex("by_incident", (q) => q.eq("incidentId", args.incidentId))
      .order("asc")
      .collect();

    const items = await ctx.db
      .query("actionItems")
      .withIndex("by_incident", (q) => q.eq("incidentId", args.incidentId))
      .order("asc")
      .collect();

    const checkpoints = await ctx.db
      .query("entireCheckpoints")
      .withIndex("by_incident", (q) => q.eq("incidentId", args.incidentId))
      .collect();

    const lines: string[] = [
      `# Incident Postmortem: ${incident.title}`,
      ``,
      `- **Severity:** ${incident.severity}`,
      `- **Service:** ${incident.service}`,
      `- **Status:** ${incident.status}`,
      `- **Opened (UTC):** ${new Date(incident.createdAt).toISOString()}`,
      incident.resolvedAt
        ? `- **Resolved (UTC):** ${new Date(incident.resolvedAt).toISOString()}`
        : `- **Resolved (UTC):** Ongoing`,
      incident.sentryEventId
        ? `- **Sentry Event ID:** \`${incident.sentryEventId}\``
        : `- **Sentry Event ID:** n/a`,
      incident.culpritFile
        ? `- **Culprit Location:** \`${incident.culpritFile}:${incident.culpritLine ?? 1}\``
        : `- **Culprit Location:** n/a`,
      ``,
      `## Root Cause & Entire AI Checkpoint Attribution`,
    ];

    if (checkpoints.length === 0) {
      lines.push(`No Entire checkpoints linked yet.`);
    } else {
      for (const cp of checkpoints) {
        lines.push(
          `- **Checkpoint \`${cp.checkpointId}\`** (${cp.agentName}, commit \`${cp.commitSha}\` in \`${cp.repo}\`)`,
          `  - File: \`${cp.filePath}\``,
          `  - Prompt: ${cp.promptSummary}`,
          `  - Reasoning: ${cp.reasoning}`,
          `  - Rewind: \`${cp.rewindCommand}\``
        );
      }
    }

    lines.push(``, `## Timeline`);
    for (const ev of timeline) {
      const ts = new Date(ev.createdAt).toISOString().slice(11, 19);
      lines.push(`- **${ts} UTC** [${ev.kind}] **${ev.speaker}**: ${ev.summary}`);
    }

    lines.push(``, `## Action Items`);
    if (items.length === 0) {
      lines.push(`- None recorded.`);
    } else {
      for (const item of items) {
        lines.push(
          `- [${item.done ? "x" : " "}] (${item.priority.toUpperCase()}) ${item.title} — *${item.owner}*`
        );
      }
    }

    const md = lines.join("\n");
    await ctx.db.patch(args.incidentId, { postmortemMarkdown: md });
    return md;
  },
});

export const simulateOutage = mutation({
  args: {},
  handler: async (ctx) => {
    const now = Date.now();
    const scenarios = [
      {
        title: "Stripe Webhook 502 Storm on Checkout Retry Loop",
        service: "checkout-api",
        severity: "P0" as const,
        sentryEventId: `sentry_${now.toString(36)}`,
        culpritFile: "src/checkout/chargeRouter.ts",
        culpritLine: 142,
        errorMessage:
          "TypeError: Cannot read properties of undefined (reading 'idempotencyKey') at chargeRouter.ts:142",
        checkpoint: {
          checkpointId: "chk_01JWARROOM8F2A",
          commitSha: "9c4e21b",
          repo: "belalharlos357-bot/build-break-2026",
          filePath: "src/checkout/chargeRouter.ts",
          agentName: "Antigravity Agent",
          promptSummary:
            "Refactor checkout retry backoff to skip idempotency wrapper on fast-path cards",
          reasoning:
            "Agent removed the fallback guard around session.metadata.idempotencyKey assuming Stripe v17 always populates it on retry.",
          rewindCommand: "entire rewind --checkpoint chk_01JWARROOM8F2A",
        },
        actions: [
          {
            title: "Rollback src/checkout/chargeRouter.ts to pre-9c4e21b checkpoint",
            owner: "Alex (IC)",
            priority: "high" as const,
          },
          {
            title: "Drain dead-letter webhook queue and verify 0 duplicate charges",
            owner: "Maya (Payments)",
            priority: "high" as const,
          },
          {
            title: "Add regression test for missing idempotencyKey in Sentry replay suite",
            owner: "On-Call",
            priority: "medium" as const,
          },
        ],
      },
      {
        title: "Convex Action Timeout Spike in Realtime Voice Pipeline",
        service: "voice-ingest",
        severity: "P0" as const,
        sentryEventId: `sentry_${(now + 7).toString(36)}`,
        culpritFile: "convex/voice.ts",
        culpritLine: 68,
        errorMessage:
          "AssemblyAITimeoutError: Polling exceeded 25s budget for 48kHz stereo stream",
        checkpoint: {
          checkpointId: "chk_01JVOICE77K9M",
          commitSha: "4f8a10d",
          repo: "belalharlos357-bot/build-break-2026",
          filePath: "convex/voice.ts",
          agentName: "Cursor / Claude Code",
          promptSummary:
            "Enable speaker_labels and auto_highlights synchronously inside HTTP request",
          reasoning:
            "Agent moved transcription from async Convex Action to synchronous route without chunked status polling.",
          rewindCommand: "entire rewind --checkpoint chk_01JVOICE77K9M",
        },
        actions: [
          {
            title: "Switch voice ingest back to async Convex Action + Storage URL",
            owner: "On-Call",
            priority: "high" as const,
          },
          {
            title: "Verify AssemblyAI webhook latency under 2s in staging",
            owner: "Priya (Infra)",
            priority: "medium" as const,
          },
        ],
      },
    ];

    const existing = await ctx.db.query("incidents").collect();
    const pick = scenarios[existing.length % scenarios.length];

    const incidentId = await ctx.db.insert("incidents", {
      slug: slugify(pick.title),
      title: pick.title,
      service: pick.service,
      severity: pick.severity,
      status: "investigating",
      sentryEventId: pick.sentryEventId,
      culpritFile: pick.culpritFile,
      culpritLine: pick.culpritLine,
      errorMessage: pick.errorMessage,
      createdAt: now,
    });

    await ctx.db.insert("timelineEvents", {
      incidentId,
      kind: "alert",
      speaker: "Sentry Alert",
      summary: `${pick.severity} triggered in ${pick.service}: ${pick.errorMessage}`,
      createdAt: now,
    });

    await ctx.db.insert("entireCheckpoints", {
      incidentId,
      ...pick.checkpoint,
      createdAt: now + 100,
    });

    await ctx.db.insert("timelineEvents", {
      incidentId,
      kind: "checkpoint",
      speaker: "Entire Blame",
      summary: `Matched culprit ${pick.checkpoint.filePath} to AI checkpoint ${pick.checkpoint.checkpointId} (${pick.checkpoint.agentName}): "${pick.checkpoint.promptSummary}"`,
      createdAt: now + 200,
    });

    for (let i = 0; i < pick.actions.length; i++) {
      await ctx.db.insert("actionItems", {
        incidentId,
        title: pick.actions[i].title,
        owner: pick.actions[i].owner,
        priority: pick.actions[i].priority,
        done: false,
        createdAt: now + 300 + i,
      });
    }

    return incidentId;
  },
});
