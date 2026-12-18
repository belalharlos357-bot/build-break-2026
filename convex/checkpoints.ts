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

interface CommitInfo {
  sha: string;
  message: string;
}

async function fetchCommitsWithFallback(cleaned: string): Promise<CommitInfo[]> {
  const apiRes = await fetch(
    `https://api.github.com/repos/${cleaned}/commits?per_page=8`,
    {
      headers: {
        Accept: "application/vnd.github+json",
        "User-Agent": "WarRoom-Voice-BuildBreak",
      },
    }
  );

  if (apiRes.ok) {
    const raw = (await apiRes.json()) as Array<{
      sha: string;
      commit: { message: string };
    }>;
    return raw.map((c) => ({ sha: c.sha, message: c.commit.message }));
  }

  // Fallback to GitHub Atom feed when shared cloud IP hits api.github.com 403/429
  for (const branch of ["main", "master"]) {
    const atomRes = await fetch(
      `https://github.com/${cleaned}/commits/${branch}.atom`,
      { headers: { "User-Agent": "WarRoom-Voice-BuildBreak" } }
    );
    if (!atomRes.ok) continue;
    const xml = await atomRes.text();
    const entries = [...xml.matchAll(/<entry>([\s\S]*?)<\/entry>/g)].slice(0, 8);
    const parsed: CommitInfo[] = [];
    for (const m of entries) {
      const entry = m[1];
      const shaMatch = entry.match(/\/commit\/([0-9a-f]{7,40})/);
      const titleMatch = entry.match(/<title>\s*([\s\S]*?)\s*<\/title>/);
      if (shaMatch && titleMatch) {
        parsed.push({
          sha: shaMatch[1],
          message: titleMatch[1].replace(/&amp;/g, "&").replace(/&lt;/g, "<").replace(/&gt;/g, ">"),
        });
      }
    }
    if (parsed.length > 0) return parsed;
  }

  throw new Error(`GitHub returned ${apiRes.status} for ${cleaned}`);
}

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

    const commits = await fetchCommitsWithFallback(cleaned);

    // Check .entire/settings.json via raw.githubusercontent.com (no API rate limit)
    let hasEntireConfig = false;
    for (const branch of ["main", "master"]) {
      const entireRes = await fetch(
        `https://raw.githubusercontent.com/${cleaned}/${branch}/.entire/settings.json`,
        { headers: { "User-Agent": "WarRoom-Voice-BuildBreak" } }
      );
      if (entireRes.ok) {
        hasEntireConfig = true;
        break;
      }
    }

    const latest = commits[0];
    if (!latest) {
      throw new Error(`No commits found in ${cleaned}`);
    }

    const matched =
      commits.find((c) => /Entire-Checkpoint:/i.test(c.message)) ?? latest;

    const trailerMatch = matched.message.match(
      /Entire-Checkpoint:\s*([A-Za-z0-9_-]+)/i
    );
    const checkpointId = trailerMatch?.[1] ?? `git_${matched.sha.slice(0, 7)}`;
    const firstLine = matched.message.split("\n")[0];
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
