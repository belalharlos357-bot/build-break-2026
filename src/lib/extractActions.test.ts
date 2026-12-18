import { describe, expect, it } from "vitest";
import {
  extractActionItemsFromText,
  parseSentryWebhookPayload,
} from "../../convex/lib/extract";

describe("extractActionItemsFromText", () => {
  it("extracts high-priority rollback and verification actions", () => {
    const transcript =
      "Sentry alerted on 502s. Let's rollback chargeRouter.ts immediately. Also check the dead-letter queue and verify zero duplicate charges.";
    const items = extractActionItemsFromText(transcript);
    expect(items.length).toBeGreaterThanOrEqual(2);
    expect(items[0].priority).toBe("high");
    expect(items[0].title.toLowerCase()).toContain("rollback");
  });

  it("ignores short filler sentences without action verbs", () => {
    const items = extractActionItemsFromText("Hello? Testing one two.");
    expect(items).toEqual([]);
  });
});

describe("parseSentryWebhookPayload", () => {
  it("normalizes Sentry issue webhook payloads", () => {
    const parsed = parseSentryWebhookPayload({
      service: "payments-gateway",
      data: {
        event: {
          event_id: "evt_991",
          title: "TypeError: idempotencyKey missing",
          level: "fatal",
          culprit: "src/payments/retry.ts:88",
        },
      },
    });
    expect(parsed.severity).toBe("P0");
    expect(parsed.service).toBe("payments-gateway");
    expect(parsed.sentryEventId).toBe("evt_991");
    expect(parsed.culpritFile).toBe("src/payments/retry.ts");
  });
});
