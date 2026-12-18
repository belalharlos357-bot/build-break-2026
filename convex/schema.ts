import { defineSchema, defineTable } from "convex/server";
import { v } from "convex/values";

export default defineSchema({
  incidents: defineTable({
    slug: v.string(),
    title: v.string(),
    service: v.string(),
    severity: v.union(v.literal("P0"), v.literal("P1"), v.literal("P2")),
    status: v.union(
      v.literal("investigating"),
      v.literal("mitigated"),
      v.literal("resolved")
    ),
    sentryEventId: v.optional(v.string()),
    culpritFile: v.optional(v.string()),
    culpritLine: v.optional(v.number()),
    errorMessage: v.optional(v.string()),
    postmortemMarkdown: v.optional(v.string()),
    createdAt: v.number(),
    resolvedAt: v.optional(v.number()),
  })
    .index("by_status", ["status", "createdAt"])
    .index("by_createdAt", ["createdAt"])
    .searchIndex("search_title", {
      searchField: "title",
      filterFields: ["status"],
    }),

  timelineEvents: defineTable({
    incidentId: v.id("incidents"),
    kind: v.union(
      v.literal("alert"),
      v.literal("voice"),
      v.literal("action_item"),
      v.literal("checkpoint"),
      v.literal("status"),
      v.literal("note")
    ),
    speaker: v.string(),
    summary: v.string(),
    transcript: v.optional(v.string()),
    utterances: v.optional(
      v.array(
        v.object({
          speaker: v.string(),
          text: v.string(),
          startMs: v.number(),
        })
      )
    ),
    highlights: v.optional(v.array(v.string())),
    audioStorageId: v.optional(v.id("_storage")),
    transcriptionMode: v.optional(
      v.union(v.literal("assemblyai"), v.literal("demo_fallback"))
    ),
    createdAt: v.number(),
  }).index("by_incident", ["incidentId", "createdAt"]),

  actionItems: defineTable({
    incidentId: v.id("incidents"),
    title: v.string(),
    owner: v.string(),
    priority: v.union(v.literal("high"), v.literal("medium"), v.literal("low")),
    done: v.boolean(),
    createdAt: v.number(),
  }).index("by_incident", ["incidentId", "createdAt"]),

  presence: defineTable({
    incidentId: v.id("incidents"),
    sessionId: v.string(),
    responderName: v.string(),
    role: v.string(),
    color: v.string(),
    lastSeenAt: v.number(),
  })
    .index("by_incident", ["incidentId", "lastSeenAt"])
    .index("by_session", ["incidentId", "sessionId"]),

  entireCheckpoints: defineTable({
    incidentId: v.id("incidents"),
    checkpointId: v.string(),
    commitSha: v.string(),
    repo: v.string(),
    filePath: v.string(),
    agentName: v.string(),
    promptSummary: v.string(),
    reasoning: v.string(),
    rewindCommand: v.string(),
    createdAt: v.number(),
  }).index("by_incident", ["incidentId", "createdAt"]),
});
