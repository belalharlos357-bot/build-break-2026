import { internalMutation, mutation } from "./_generated/server";
import { v } from "convex/values";

export const generateUploadUrl = mutation({
  args: {},
  handler: async (ctx) => {
    return await ctx.storage.generateUploadUrl();
  },
});

export const recordVoiceResult = internalMutation({
  args: {
    incidentId: v.id("incidents"),
    speaker: v.string(),
    summary: v.string(),
    transcript: v.string(),
    utterances: v.array(
      v.object({
        speaker: v.string(),
        text: v.string(),
        startMs: v.number(),
      })
    ),
    highlights: v.array(v.string()),
    audioStorageId: v.optional(v.id("_storage")),
    transcriptionMode: v.union(
      v.literal("assemblyai"),
      v.literal("demo_fallback")
    ),
    extractedActions: v.array(
      v.object({
        title: v.string(),
        priority: v.union(
          v.literal("high"),
          v.literal("medium"),
          v.literal("low")
        ),
      })
    ),
  },
  handler: async (ctx, args) => {
    const now = Date.now();
    await ctx.db.insert("timelineEvents", {
      incidentId: args.incidentId,
      kind: "voice",
      speaker: args.speaker,
      summary: args.summary,
      transcript: args.transcript,
      utterances: args.utterances,
      highlights: args.highlights,
      audioStorageId: args.audioStorageId,
      transcriptionMode: args.transcriptionMode,
      createdAt: now,
    });

    for (let i = 0; i < args.extractedActions.length; i++) {
      await ctx.db.insert("actionItems", {
        incidentId: args.incidentId,
        title: args.extractedActions[i].title,
        owner: args.speaker,
        priority: args.extractedActions[i].priority,
        done: false,
        createdAt: now + 10 + i,
      });
    }
  },
});
