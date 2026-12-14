#!/usr/bin/env node
// Proof of review, not a claim. log-action.mjs records the `reviewer` subagent's own verdict from the report it hands
// back (its "## Review: APPROVE | CHANGES REQUESTED" line, the blocking count, the first findings, and `tree`, the
// fingerprint of the files it saw). This checks the agent-log lines this branch added over its base: the last recorded
// verdict must be APPROVE, and it must cover the files as they are now, so a review of an earlier diff or a hand-written
// line naming the reviewer (the PR #52 bypass) does not pass.
// A review made in Codex is recorded by scripts/codex-log.mjs in a form of its own and counts by the rule in
// codexProblem below; the verdict, the blocking count and the files are then checked the same way for both.
// Usage (from the repo root): node scripts/check-review.mjs [base-ref]   (base-ref default: origin/main)
// scripts/pr-evidence.mjs runs the same check in CI against the head commit of the pull request.
import { execFileSync } from "node:child_process";
import { pathToFileURL } from "node:url";
import { treeFingerprint } from "./dod-fingerprint.mjs";

const parse = (line) => {
  if (line && typeof line === "object") return [line]; // already-parsed entries are accepted too
  try {
    return [JSON.parse(line)];
  } catch {
    return [];
  }
};

// Any line from or about the reviewer: it was at least started on this branch.
export function reviewerRan(lines) {
  return lines.flatMap(parse).some((e) => e.agent === "reviewer" || e.subagent_type === "reviewer");
}

// A verdict line the log hook wrote for the reviewer: a toolu_ id, its PreToolUse line (same id and tool) among the
// lines, and the reviewer's own hand-back or the Agent call that spawned it. A hand-written line, such as the one
// d37db08 planted in #52, lacks one of these; it can still be forged with care, which only a record outside the
// branch can prevent (ADR-0005).
const TOOL_USE_ID = /^toolu_[A-Za-z0-9]+$/;
const fromReviewer = (e) =>
  (e.tool === "SubagentHandback" && e.agent === "reviewer") || ((e.tool === "Agent" || e.tool === "Task") && e.subagent_type === "reviewer");
const fromCodex = (e) => e.source === "codex" && e.event === "SubagentStop";
const hasVerdict = (e) => (e.event === "PostToolUse" || fromCodex(e)) && (e.verdict === "APPROVE" || e.verdict === "CHANGES REQUESTED");

// Why a verdict line from Codex's recorder does not count, or null when it does. Codex gives the reviewer's report to a
// hook when the subagent stops, with the subagent's id and no tool call id. So the line needs that reviewer's own
// SubagentStart line before it; and because a Codex subagent inherits the whole conversation unless told otherwise, the
// last reviewer start the session proposed before that must be a fresh one (scripts/codex-guard.mjs blocks any other,
// but this does not rely on the guard having run). Like Claude's lines, these can be forged with care (ADR-0005).
function codexProblem(entries, e) {
  const before = entries.slice(0, entries.indexOf(e)).filter((x) => x.source === "codex" && x.session === e.session);
  const start = before.findLastIndex((x) => x.event === "SubagentStart" && x.agent === "reviewer" && e.agent_id && x.agent_id === e.agent_id);
  if (e.agent !== "reviewer" || start < 0) return "it has no SubagentStart line of the same reviewer before it";
  const asked = before.slice(0, start).findLast((x) => x.event === "PreToolUse" && x.tool === "spawn_agent" && x.subagent_type === "reviewer");
  return asked?.fresh === true ? null : "the log does not show that its reviewer started without the author's conversation (fork_turns: \"none\")";
}

function hookRecorded(entries) {
  const proposed = new Set(entries.filter((e) => e.event === "PreToolUse" && e.id).map((e) => `${e.id}\0${e.tool}`));
  return (e) =>
    fromCodex(e) ? codexProblem(entries, e) === null : TOOL_USE_ID.test(String(e.id ?? "")) && proposed.has(`${e.id}\0${e.tool}`) && fromReviewer(e);
}

// Verdict lines that do not count because no hook recorded them for the reviewer.
export function ignoredVerdicts(lines) {
  const entries = lines.flatMap(parse);
  const recorded = hookRecorded(entries);
  return entries.filter((e) => hasVerdict(e) && !recorded(e));
}

// The reviewer's recorded verdicts, oldest first, one per review. Only executed lines count (a PreToolUse line is a
// proposal), and only those the hook recorded for the reviewer (hookRecorded). One review's hand-back is recorded twice — on the reviewer's own `SubagentHandback` line and on the
// parent `Agent` call's completion — with the same verdict, tree, blocking count and findings; a resumed reviewer
// records once. Those duplicates are collapsed by content so each review counts once, while genuinely separate rounds
// (a later review sees a different tree, or returns a different verdict) are kept.
export function reviewVerdicts(lines) {
  const entries = lines.flatMap(parse);
  const recorded = hookRecorded(entries);
  const sorted = entries.filter((e) => hasVerdict(e) && recorded(e)).sort((a, b) => String(a.ts).localeCompare(String(b.ts)));
  // Collapse duplicates by content, keeping the LAST occurrence so a repeated verdict never shadows a later distinct
  // one: reviewProblems decides on the final verdict, and keeping the last is the safe choice if a tuple ever recurs.
  const seen = new Set();
  const kept = [];
  for (let i = sorted.length - 1; i >= 0; i--) {
    const e = sorted[i];
    const key = `${e.verdict}|${e.tree ?? ""}|${e.blocking ?? ""}|${JSON.stringify(e.findings ?? [])}`;
    if (seen.has(key)) continue;
    seen.add(key);
    kept.push(e);
  }
  return kept.reverse();
}

// What is missing for the review to count, given the fingerprint of the files under review now; [] when nothing is.
export function reviewProblems(lines, tree) {
  const verdicts = reviewVerdicts(lines);
  if (!verdicts.length) {
    const entries = lines.flatMap(parse);
    const ignored = ignoredVerdicts(entries).length;
    const codex = ignoredVerdicts(entries).filter(fromCodex);
    if (codex.length) {
      return [
        `The agent log has no reviewer verdict that counts: ignored ${codex.length} verdict(s) recorded in Codex, because ${codexProblem(entries, codex.at(-1))}. ` +
          "Run the `reviewer` agent again on the final diff as docs/codex.md describes, then commit so the log folds in.",
      ];
    }
    if (ignored) {
      return [
        `The agent log has no reviewer verdict that counts: ignored ${ignored} verdict line(s) that no hook recorded for the ` +
          "reviewer (each needs a toolu_ id, its PreToolUse line, and the reviewer's hand-back or its Agent call). Run the " +
          "`reviewer` subagent on the final diff, then commit so the log folds in.",
      ];
    }
    return [
      reviewerRan(lines)
        ? "The reviewer ran on this branch, but no verdict was recorded: its report must end in a `## Review: APPROVE` " +
          "or `## Review: CHANGES REQUESTED` line (.claude/agents/reviewer.md; in Codex, docs/codex.md). Run it again on the final diff."
        : "No reviewer verdict in the agent log added on this branch. Run the `reviewer` subagent on the final diff " +
          "(AGENTS.md; in Codex, docs/codex.md), then commit so the log folds in.",
    ];
  }
  const last = verdicts.at(-1);
  if (last.verdict !== "APPROVE") {
    return [
      `The reviewer's last verdict is CHANGES REQUESTED (${last.blocking ?? "?"} blocking): fix or answer the ` +
        "blocking findings, then run the reviewer again.",
    ];
  }
  if (!Number.isInteger(last.blocking)) {
    return ["The reviewer's last APPROVE has no blocking count (the hook records one from its `### Blocking` list): run the reviewer again on the final diff."];
  }
  if (last.blocking !== 0) {
    return [`The reviewer's last verdict is APPROVE but lists ${last.blocking} blocking finding(s): fix or answer them, then run the reviewer again.`];
  }
  if (!last.tree && fromCodex(last)) {
    return ["The reviewer's last APPROVE in Codex covers no files: the checkout held untracked files, which that reviewer cannot read. Stage them, run the reviewer again, then commit."];
  }
  if (!last.tree || last.tree !== tree) {
    return ["Files changed after the reviewer's last APPROVE (its recorded tree differs): run the reviewer again on the final diff, then commit."];
  }
  return [];
}

// The agent-log lines this branch added over its base: the `+` side of the diff, minus the `+++` file header.
export function addedLogLines(base, head = "HEAD") {
  const diff = execFileSync("git", ["diff", `${base}...${head}`, "--", ".agent-log/actions.jsonl"], { encoding: "utf8", maxBuffer: 64 * 1024 * 1024 });
  return diff.split("\n").filter((l) => l.startsWith("+") && !l.startsWith("+++")).map((l) => l.slice(1));
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const base = process.argv[2] || "origin/main";
  let lines;
  try {
    lines = addedLogLines(base);
  } catch (error) {
    console.error(`Could not diff .agent-log/actions.jsonl against ${base}: ${error.message}`);
    process.exit(2);
  }
  const problems = reviewProblems(lines, treeFingerprint(process.cwd()));
  if (!problems.length) {
    const rounds = reviewVerdicts(lines).length;
    console.log(`Reviewer evidence: the \`reviewer\` subagent's last verdict is APPROVE on these files (${rounds} round(s) recorded on this branch vs ${base}).`);
    process.exit(0);
  }
  for (const problem of problems) console.error(problem);
  process.exit(1);
}
