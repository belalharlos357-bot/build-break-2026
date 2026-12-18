import { api } from "./_generated/api";
import { action, mutation } from "./_generated/server";
import { v } from "convex/values";

export const attachCheckpoint = mutation({
  args: {
    incidentId: v.id("incidents"),
    checkpointId: v.string(),
    commitSha: v.string(),
    repo: v.string(),
    filePath: v.string(),
    agentName: v.string(),
    promptSummary: v.string(),
    reasoning: v.string(),
    rewindCommand: v.string(),
  },
  handler: async (ctx, args) => {
    const now = Date.now();
    const id = await ctx.db.insert("entireCheckpoints", {
      ...args,
      createdAt: now,
    });

    await ctx.db.insert("timelineEvents", {
      incidentId: args.incidentId,
      kind: "checkpoint",
      speaker: "Entire Blame",
      summary: `Linked checkpoint ${args.checkpointId} (${args.commitSha} in ${args.repo}) to ${args.filePath}`,
      createdAt: now,
    });

    return id;
  },
});

export const fetchGitHubEntireCheckpoints = action({
  args: {
    incidentId: v.id("incidents"),
    repo: v.string(),
    culpritFile: v.optional(v.string()),
  },
  handler: async (ctx, args) => {
    const cleaned = args.repo
      .trim()
      .replace(/^https?:\/\/github\.com\//, "")
      .replace(/\.git$/, "")
      .replace(/\/$/, "");

    if (!cleaned.includes("/")) {
      throw new Error("Repo must be in owner/name format");
    }

    const res = await fetch(
      `https://api.github.com/repos/${cleaned}/commits?per_page=8`,
      {
        headers: {
          Accept: "application/vnd.github+json",
          "User-Agent": "WarRoom-Voice-BuildBreak",
        },
      }
    );

    if (!res.ok) {
      throw new Error(`GitHub API returned ${res.status} for ${cleaned}`);
    }

    const commits = (await res.json()) as Array<{
      sha: string;
      commit: { message: string; author?: { name?: string } };
    }>;

    // Also check if .entire/settings.json exists in the repo
    const entireRes = await fetch(
      `https://api.github.com/repos/${cleaned}/contents/.entire/settings.json`,
      {
        headers: {
          Accept: "application/vnd.github+json",
          "User-Agent": "WarRoom-Voice-BuildBreak",
        },
      }
    );
    const hasEntireConfig = entireRes.ok;

    const latest = commits[0];
    if (!latest) {
      throw new Error(`No commits found in ${cleaned}`);
    }

    // Look for Entire-Checkpoint trailer in commit messages
    const matched =
      commits.find((c) => /Entire-Checkpoint:/i.test(c.commit.message)) ??
      latest;

    const trailerMatch = matched.commit.message.match(
      /Entire-Checkpoint:\s*([A-Za-z0-9_-]+)/i
    );
    const checkpointId = trailerMatch?.[1] ?? `git_${matched.sha.slice(0, 7)}`;
    const firstLine = matched.commit.message.split("\n")[0];
    const sha7 = matched.sha.slice(0, 7);

    await ctx.runMutation(api.checkpoints.attachCheckpoint, {
      incidentId: args.incidentId,
      checkpointId,
      commitSha: sha7,
      repo: cleaned,
      filePath: args.culpritFile || "src/main.tsx",
      agentName: trailerMatch
        ? "Entire Checkpoint Trailer"
        : hasEntireConfig
          ? "Entire-enabled Repo (Latest Commit)"
          : "GitHub Commit Sync",
      promptSummary: firstLine,
      reasoning: trailerMatch
        ? `Matched Entire-Checkpoint trailer ${checkpointId} in ${cleaned}@${sha7}.`
        : hasEntireConfig
          ? `Synced ${cleaned}@${sha7} (.entire/settings.json detected in repository).`
          : `Synced latest commit ${sha7} from ${cleaned}.`,
      rewindCommand: trailerMatch
        ? `entire rewind --checkpoint ${checkpointId}`
        : `git revert ${sha7}`,
    });

    return {
      repo: cleaned,
      commitSha: sha7,
      checkpointId,
      hasEntireConfig,
    };
  },
});
