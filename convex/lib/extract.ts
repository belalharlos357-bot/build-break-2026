export interface ExtractedAction {
  title: string;
  priority: "high" | "medium" | "low";
}

export interface ParsedSentryAlert {
  title: string;
  service: string;
  severity: "P0" | "P1" | "P2";
  sentryEventId: string;
  culpritFile: string;
  culpritLine: number;
  errorMessage: string;
}

const ACTION_VERBS = [
  "rollback",
  "revert",
  "scale",
  "disable",
  "enable",
  "check",
  "verify",
  "notify",
  "deploy",
  "patch",
  "restart",
  "drain",
  "investigate",
  "rotate",
  "flush",
  "throttle",
  "page",
];

const HIGH_PRIORITY_HINTS = [
  "rollback",
  "revert",
  "p0",
  "outage",
  "immediately",
  "urgent",
  "disable",
  "drain",
  "hotfix",
  "500",
];

/**
 * Deterministically extracts actionable incident follow-ups from a transcript.
 */
export function extractActionItemsFromText(transcript: string): ExtractedAction[] {
  const sentences = transcript
    .split(/(?<=[.!?])\s+|\n+/)
    .map((s) => s.trim())
    .filter((s) => s.length >= 12 && s.length <= 180);

  const seen = new Set<string>();
  const results: ExtractedAction[] = [];

  for (const sentence of sentences) {
    const lower = sentence.toLowerCase();
    const matched = ACTION_VERBS.some((verb) =>
      new RegExp(`\\b${verb}(?:ing|ed|s)?\\b`, "i").test(lower)
    );
    if (!matched) continue;

    const cleaned = sentence.replace(/^[-*•\d.)\s]+/, "").trim();
    const key = cleaned.toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);

    const isHigh = HIGH_PRIORITY_HINTS.some((hint) => lower.includes(hint));
    results.push({
      title: cleaned,
      priority: isHigh ? "high" : "medium",
    });

    if (results.length >= 5) break;
  }

  return results;
}

/**
 * Normalizes Sentry issue/event webhook payloads or simulated alert bodies.
 */
export function parseSentryWebhookPayload(payload: Record<string, unknown>): ParsedSentryAlert {
  const data =
    typeof payload.data === "object" && payload.data !== null
      ? (payload.data as Record<string, unknown>)
      : payload;
  const event =
    typeof data.event === "object" && data.event !== null
      ? (data.event as Record<string, unknown>)
      : data;
  const issue =
    typeof data.issue === "object" && data.issue !== null
      ? (data.issue as Record<string, unknown>)
      : {};

  const rawTitle =
    (typeof event.title === "string" && event.title) ||
    (typeof issue.title === "string" && issue.title) ||
    (typeof payload.title === "string" && payload.title) ||
    "Unhandled exception in production API";

  const rawService =
    (typeof payload.service === "string" && payload.service) ||
    (typeof event.project === "string" && event.project) ||
    (typeof payload.project_slug === "string" && payload.project_slug) ||
    "checkout-api";

  const rawLevel = String(event.level ?? issue.level ?? payload.severity ?? "error").toLowerCase();
  const severity: "P0" | "P1" | "P2" =
    rawLevel === "fatal" || rawLevel === "p0"
      ? "P0"
      : rawLevel === "warning" || rawLevel === "p2"
        ? "P2"
        : "P1";

  const culpritFile =
    (typeof payload.culpritFile === "string" && payload.culpritFile) ||
    (typeof event.culprit === "string" && event.culprit.split(":")[0]) ||
    "src/checkout/chargeRouter.ts";

  const culpritLine =
    typeof payload.culpritLine === "number" && Number.isFinite(payload.culpritLine)
      ? payload.culpritLine
      : 142;

  const sentryEventId =
    (typeof event.event_id === "string" && event.event_id) ||
    (typeof payload.sentryEventId === "string" && payload.sentryEventId) ||
    `evt_${Date.now().toString(36)}`;

  const errorMessage =
    (typeof payload.errorMessage === "string" && payload.errorMessage) ||
    (typeof event.message === "string" && event.message) ||
    rawTitle;

  return {
    title: rawTitle,
    service: rawService,
    severity,
    sentryEventId,
    culpritFile,
    culpritLine,
    errorMessage,
  };
}
