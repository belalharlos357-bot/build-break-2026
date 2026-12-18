"use node";

import { AssemblyAI } from "assemblyai";
import { internal } from "./_generated/api";
import { action } from "./_generated/server";
import { v } from "convex/values";
import { extractActionItemsFromText } from "./lib/extract";

const SAMPLE_TRANSCRIPT =
  "Speaker A: Sentry just paged us on checkout-api 502s right after the fast-path retry deploy. " +
  "Speaker B: Entire checkpoint chk_01JWARROOM8F2A shows the agent dropped the idempotencyKey guard in chargeRouter.ts. " +
  "Speaker A: Let's rollback chargeRouter.ts immediately and drain the dead-letter webhook queue to verify zero duplicate charges.";

export const transcribeVoiceUpdate = action({
  args: {
    incidentId: v.id("incidents"),
    speaker: v.string(),
    audioStorageId: v.optional(v.id("_storage")),
    audioUrl: v.optional(v.string()),
    sampleScenario: v.optional(v.boolean()),
  },
  handler: async (ctx, args) => {
    const resolvedUrl = args.audioStorageId
      ? await ctx.storage.getUrl(args.audioStorageId)
      : args.audioUrl ?? null;

    const apiKey = process.env.ASSEMBLYAI_API_KEY;

    if (apiKey && resolvedUrl) {
      const client = new AssemblyAI({ apiKey });
      const transcript = await client.transcripts.transcribe({
        audio: resolvedUrl,
        speaker_labels: true,
        auto_highlights: true,
      });

      if (transcript.status === "error") {
        throw new Error(transcript.error ?? "AssemblyAI transcription failed");
      }

      const text =
        transcript.text?.trim() ||
        (args.sampleScenario
          ? SAMPLE_TRANSCRIPT
          : "Voice clip uploaded (no speech detected in audio).");

      const utterances =
        transcript.utterances?.map((u) => ({
          speaker: `Speaker ${u.speaker}`,
          text: u.text,
          startMs: u.start,
        })) ?? [{ speaker: args.speaker, text, startMs: 0 }];

      const highlights =
        transcript.auto_highlights_result?.results
          ?.slice(0, 6)
          .map((h) => h.text) ?? [];

      const extractedActions = extractActionItemsFromText(text);

      await ctx.runMutation(internal.voiceStorage.recordVoiceResult, {
        incidentId: args.incidentId,
        speaker: args.speaker,
        summary: `AssemblyAI transcribed ${utterances.length} speaker turn(s) and extracted ${extractedActions.length} action item(s).`,
        transcript: text,
        utterances,
        highlights,
        audioStorageId: args.audioStorageId,
        transcriptionMode: "assemblyai",
        extractedActions,
      });

      return {
        mode: "assemblyai" as const,
        transcript: text,
        actionsCount: extractedActions.length,
      };
    }

    // Transparent demo fallback when ASSEMBLYAI_API_KEY is not yet configured in Convex env
    const fallbackText = args.sampleScenario
      ? SAMPLE_TRANSCRIPT
      : "Voice update recorded and stored in Convex File Storage. Configure ASSEMBLYAI_API_KEY in Convex env to run live AssemblyAI speaker diarization on this clip. Check Sentry culprit line and rollback the recent checkpoint if error rate stays above 1%.";

    const fallbackUtterances = args.sampleScenario
      ? [
          {
            speaker: "Speaker A (On-Call)",
            text: "Sentry just paged us on checkout-api 502s right after the fast-path retry deploy.",
            startMs: 0,
          },
          {
            speaker: "Speaker B (Payments)",
            text: "Entire checkpoint chk_01JWARROOM8F2A shows the agent dropped the idempotencyKey guard in chargeRouter.ts.",
            startMs: 4200,
          },
          {
            speaker: "Speaker A (On-Call)",
            text: "Let's rollback chargeRouter.ts immediately and drain the dead-letter webhook queue to verify zero duplicate charges.",
            startMs: 8900,
          },
        ]
      : [
          {
            speaker: args.speaker,
            text: fallbackText,
            startMs: 0,
          },
        ];

    const extractedActions = extractActionItemsFromText(fallbackText);

    await ctx.runMutation(internal.voiceStorage.recordVoiceResult, {
      incidentId: args.incidentId,
      speaker: args.speaker,
      summary: `Demo fallback transcript recorded (${extractedActions.length} action item(s) extracted; awaiting ASSEMBLYAI_API_KEY for live API).`,
      transcript: fallbackText,
      utterances: fallbackUtterances,
      highlights: ["idempotencyKey", "chargeRouter.ts", "rollback", "Sentry"],
      audioStorageId: args.audioStorageId,
      transcriptionMode: "demo_fallback",
      extractedActions,
    });

    return {
      mode: "demo_fallback" as const,
      transcript: fallbackText,
      actionsCount: extractedActions.length,
    };
  },
});
