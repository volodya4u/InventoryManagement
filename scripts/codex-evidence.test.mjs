// How the evidence gates read the records scripts/codex-log.mjs writes for Codex: the Reviewer gate (check-review.mjs), the
// Docs lookup gate (check-docs-lookup.mjs), the pull request report (pr-evidence.mjs) and the log summary. The rules for
// Claude Code's records are in check-review.test.mjs and check-docs-lookup.test.mjs, which this change leaves alone.
// Run: node --test scripts/codex-evidence.test.mjs
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { after, test } from "node:test";
import { docsLookupCount, docsLookupProblems } from "./check-docs-lookup.mjs";
import { ignoredVerdicts, reviewProblems, reviewVerdicts } from "./check-review.mjs";
import * as evidence from "./pr-evidence.mjs";

const tmp = mkdtempSync(join(tmpdir(), "codex-evidence-"));
after(() => rmSync(tmp, { recursive: true, force: true }));

const codex = { source: "codex", session: "456789ab", mode: "default" };
const spawn = (ts, fresh = true, more = {}) => ({ ts, ...codex, event: "PreToolUse", id: "call_s", tool: "spawn_agent", subagent_type: "reviewer", fresh, ...more });
const started = (ts, more = {}) => ({ ts, ...codex, event: "SubagentStart", agent: "reviewer", agent_id: "agent-1", ...more });
const stopped = (ts, verdict = "APPROVE", more = {}) => ({ ts, ...codex, event: "SubagentStop", agent: "reviewer", agent_id: "agent-1", verdict, blocking: 0, findings: [], tree: "now", ...more });
const problems = (lines) => reviewProblems(lines.map((l) => JSON.stringify(l)), "now").join(" ");
const claude = (ts, verdict, more = {}) => {
  const line = { ts, id: `toolu_${ts}`, tool: "SubagentHandback", agent: "reviewer" };
  return [{ ...line, event: "PreToolUse" }, { ...line, event: "PostToolUse", exit: 0, verdict, blocking: 0, findings: [], tree: "now", ...more }];
};

test("a fresh Codex reviewer's approval of the final files passes", () => {
  const review = [spawn("t1"), started("t2"), stopped("t3")];
  assert.equal(problems(review), "");
  assert.equal(reviewVerdicts(review).length, 1);
  assert.deepEqual(ignoredVerdicts(review), []);
  // It passes by the same rules as Claude's: the verdict, the blocking count and the files.
  assert.match(problems([spawn("t1"), started("t2"), stopped("t3", "CHANGES REQUESTED", { blocking: 2 })]), /CHANGES REQUESTED \(2 blocking\)/);
  assert.match(problems([spawn("t1"), started("t2"), stopped("t3", "APPROVE", { blocking: 1 })]), /lists 1 blocking/);
  assert.match(problems([spawn("t1"), started("t2"), stopped("t3", "APPROVE", { tree: "earlier" })]), /Files changed after/);
  // The recorder leaves the files out when some were untracked, so the reviewer could not read them.
  assert.match(problems([spawn("t1"), started("t2"), stopped("t3", "APPROVE", { tree: undefined })]), /untracked files.*Stage them/);
  // The same reviewer, asked again after a fix, reports again without a new start.
  assert.equal(problems([spawn("t1"), started("t2"), stopped("t3", "CHANGES REQUESTED", { blocking: 1, tree: "earlier" }), stopped("t4")]), "");
  // A start the guard blocked for inheriting does not spoil the fresh one that followed.
  assert.equal(problems([spawn("t0", false, { id: "call_r" }), ...review]), "");
});

test("a Codex verdict without a fresh reviewer start is ignored", () => {
  const cases = {
    "a verdict line alone": [[stopped("t3")], /no SubagentStart line/],
    "no start line": [[spawn("t1"), stopped("t3")], /no SubagentStart line/],
    "a start line after the verdict": [[spawn("t1"), stopped("t2"), started("t3")], /no SubagentStart line/],
    "another reviewer's start": [[spawn("t1"), started("t2", { agent_id: "agent-2" }), stopped("t3")], /no SubagentStart line/],
    "another session's start": [[spawn("t1"), started("t2", { session: "other" }), stopped("t3")], /no SubagentStart line/],
    "a start of another agent": [[spawn("t1"), started("t2", { agent: "worker" }), stopped("t3")], /no SubagentStart line/],
    "a verdict with no agent id": [[spawn("t1"), started("t2", { agent_id: undefined }), stopped("t3", "APPROVE", { agent_id: undefined })], /no SubagentStart line/],
    "a start nobody asked for": [[started("t2"), stopped("t3")], /author's conversation/],
    "an inherited conversation": [[spawn("t1", false), started("t2"), stopped("t3")], /author's conversation/],
    "an inherited conversation after a fresh start": [[spawn("t0"), spawn("t1", false), started("t2"), stopped("t3")], /author's conversation/],
    "a fresh start of another session": [[spawn("t1", true, { session: "other" }), started("t2"), stopped("t3")], /author's conversation/],
    "a fresh start of another agent": [[spawn("t1", true, { subagent_type: "worker" }), started("t2"), stopped("t3")], /author's conversation/],
  };
  for (const [name, [lines, reason]] of Object.entries(cases)) {
    assert.equal(reviewVerdicts(lines).length, 0, name);
    assert.match(problems(lines), reason, name);
    assert.match(problems(lines), /docs\/codex\.md/, name);
  }
  // Lines that name neither recorder count for nothing, as before.
  for (const line of [stopped("t3", "APPROVE", { source: undefined }), { ...stopped("t3"), event: "PostToolUse", tool: "Agent", id: "codex-reviewer-pr52", subagent_type: "reviewer" }]) {
    assert.equal(reviewVerdicts([spawn("t1"), started("t2"), line]).length, 0);
    assert.notEqual(problems([spawn("t1"), started("t2"), line]), "");
  }
});

test("the latest verdict decides across both tools", () => {
  const byCodex = (verdict, at) => [spawn(`${at}a`), started(`${at}b`), stopped(`${at}c`, verdict, { blocking: verdict === "APPROVE" ? 0 : 1 })];
  assert.equal(problems([...claude("1", "CHANGES REQUESTED", { blocking: 1 }), ...byCodex("APPROVE", "2")]), "");
  assert.match(problems([...claude("1", "APPROVE"), ...byCodex("CHANGES REQUESTED", "2")]), /CHANGES REQUESTED/);
  assert.equal(problems([...byCodex("CHANGES REQUESTED", "1"), ...claude("2", "APPROVE")]), "");
  // A Codex verdict that does not count cannot stand in for an earlier one, nor hide it.
  assert.equal(problems([...claude("1", "APPROVE"), stopped("2", "CHANGES REQUESTED")]), "");
});

test("a successful Codex docs lookup counts and a failed one does not", () => {
  const lookup = (tool, exit, more = {}) => ({ ...codex, event: "PostToolUse", id: "call_d", tool, exit, ...more });
  for (const tool of ["mcp__context7__query_docs", "mcp__angular_cli__search_documentation"]) {
    assert.equal(docsLookupCount([lookup(tool, 0)]), 1, tool);
    assert.deepEqual(docsLookupProblems(["java:org.example"], [lookup(tool, 0)]), []);
    for (const exit of ["error", "unreported", undefined]) assert.equal(docsLookupCount([lookup(tool, exit)]), 0, `${tool} ${exit}`);
    assert.equal(docsLookupCount([lookup(tool, 0, { event: "PreToolUse" })]), 0, "a proposal");
    // Codex's spelling of the name belongs to Codex's records.
    assert.equal(docsLookupCount([lookup(tool, 0, { source: undefined })]), 0, "no recorder named");
  }
  assert.equal(docsLookupCount([lookup("mcp__context7__resolve_library_id", 0)]), 0, "finding the library is not reading its documentation");
  assert.equal(docsLookupProblems(["java:org.example"], []).length, 1);
});

test("a change to the Codex setup is significant", () => {
  for (const path of [".codex/hooks.json", ".codex/agents/reviewer.toml"]) {
    assert.equal(evidence.significant(path), true, path);
    assert.match(evidence.autonomyProblems([path], []).join(" "), /autonomy-log/, path);
  }
  assert.equal(evidence.significant("docs/codex.md"), false);
});

test("unreported exit statuses are counted apart", () => {
  const call = (source, tool, exit, id) => [{ source, event: "PreToolUse", id, tool, cmd: id, mode: "default" }, { source, event: exit === "error" ? "PostToolUseFailure" : "PostToolUse", id, tool, cmd: id, exit, mode: "default" }];
  const lines = [...call("codex", "Bash", "unreported", "c1"), ...call("codex", "Bash", "unreported", "c2"), ...call("codex", "apply_patch", 0, "c3"), ...call(undefined, "Bash", 0, "toolu_1"), ...call(undefined, "Bash", 1, "toolu_2")];
  assert.equal(typeof evidence.activityCounts, "function", "pr-evidence.mjs counts the activity");
  assert.deepEqual(evidence.activityCounts(lines), { executed: 5, failed: 1, unreported: 2, recorders: { "Claude Code": 4, Codex: 6 } });
  const text = evidence.report({
    base: "b", head: "h", gates: [], dodRuns: [], testRuns: [], reviews: [], headCode: "c", headTree: "t",
    activity: { sessions: 1, modes: {}, blocked: [{ ts: "t", tool: "apply_patch", paths: ["docs/a.md", "docs/b.md"] }], ...evidence.activityCounts(lines) },
  });
  assert.match(text, /apply_patch: `docs\/a\.md, docs\/b\.md`/, "a patch that never ran is listed with its files");
  assert.match(text, /5 tool calls executed, 1 failed, 2 with an exit status Codex does not report/);
  assert.match(text, /recorded by Claude Code's hooks \(4 lines\) and Codex's hooks \(6 lines\)/);

  const log = join(tmp, "actions.jsonl");
  writeFileSync(log, lines.map((l) => `${JSON.stringify(l)}\n`).join(""));
  const summary = spawnSync(process.execPath, [join(process.cwd(), "scripts", "agent-log-summary.mjs"), log], { encoding: "utf8" });
  assert.equal(summary.status, 0, summary.stderr);
  assert.match(summary.stdout, /5 executed, 0 proposed but not executed, 1 failed, 2 with an unreported exit status/);
  assert.doesNotMatch(summary.stdout, /exit=unreported/);
  // A Codex review is not a tool call, but the summary counts it like any other review.
  writeFileSync(log, [spawn("t1"), started("t2"), stopped("t3")].map((l) => `${JSON.stringify(l)}\n`).join(""));
  const reviewed = spawnSync(process.execPath, [join(process.cwd(), "scripts", "agent-log-summary.mjs"), log], { encoding: "utf8" });
  assert.match(reviewed.stdout, /1 reviewer verdict\(s\)/);
  writeFileSync(log, `${JSON.stringify({ ts: "t", source: "codex", event: "PreToolUse", id: "c9", tool: "apply_patch", paths: ["docs/a.md", "docs/b.md"] })}\n`);
  const refused = spawnSync(process.execPath, [join(process.cwd(), "scripts", "agent-log-summary.mjs"), log], { encoding: "utf8" });
  assert.match(refused.stdout, /apply_patch {2}docs\/a\.md, docs\/b\.md/);
});
