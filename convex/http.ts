import { httpRouter } from "convex/server";
import { api } from "./_generated/api";
import { httpAction } from "./_generated/server";
import { parseSentryWebhookPayload } from "./lib/extract";

const http = httpRouter();

const CORS_HEADERS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "GET, POST, OPTIONS",
  "Access-Control-Allow-Headers": "Content-Type, Authorization",
};

function jsonResponse(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: {
      "Content-Type": "application/json",
      ...CORS_HEADERS,
    },
  });
}

http.route({
  path: "/health",
  method: "GET",
  handler: httpAction(async () => {
    return jsonResponse({
      ok: true,
      service: "warroom-voice",
      partners: {
        convex: true,
        assemblyaiConfigured: Boolean(process.env.ASSEMBLYAI_API_KEY),
        sentryWebhook: true,
        entireSync: true,
      },
    });
  }),
});

http.route({
  path: "/sentry-webhook",
  method: "OPTIONS",
  handler: httpAction(async () => new Response(null, { status: 204, headers: CORS_HEADERS })),
});

http.route({
  path: "/sentry-webhook",
  method: "POST",
  handler: httpAction(async (ctx, req) => {
    try {
      const body = (await req.json()) as Record<string, unknown>;
      const parsed = parseSentryWebhookPayload(body);

      const incidentId = await ctx.runMutation(api.incidents.create, {
        title: parsed.title,
        service: parsed.service,
        severity: parsed.severity,
        errorMessage: parsed.errorMessage,
        culpritFile: parsed.culpritFile,
        culpritLine: parsed.culpritLine,
        speaker: "Sentry Webhook",
      });

      return jsonResponse({
        ok: true,
        incidentId,
        sentryEventId: parsed.sentryEventId,
      });
    } catch (err) {
      return jsonResponse(
        { ok: false, error: err instanceof Error ? err.message : "Invalid payload" },
        400
      );
    }
  }),
});

http.route({
  path: "/entire-checkpoint",
  method: "OPTIONS",
  handler: httpAction(async () => new Response(null, { status: 204, headers: CORS_HEADERS })),
});

http.route({
  path: "/entire-checkpoint",
  method: "POST",
  handler: httpAction(async (ctx, req) => {
    try {
      const body = (await req.json()) as {
        incidentId: string;
        checkpointId: string;
        commitSha: string;
        repo: string;
        filePath: string;
        agentName: string;
        promptSummary: string;
        reasoning: string;
        rewindCommand: string;
      };

      const id = await ctx.runMutation(api.checkpoints.attachCheckpoint, {
        incidentId: body.incidentId as never,
        checkpointId: body.checkpointId,
        commitSha: body.commitSha,
        repo: body.repo,
        filePath: body.filePath,
        agentName: body.agentName,
        promptSummary: body.promptSummary,
        reasoning: body.reasoning,
        rewindCommand: body.rewindCommand,
      });

      return jsonResponse({ ok: true, id });
    } catch (err) {
      return jsonResponse(
        { ok: false, error: err instanceof Error ? err.message : "Invalid checkpoint payload" },
        400
      );
    }
  }),
});

export default http;
