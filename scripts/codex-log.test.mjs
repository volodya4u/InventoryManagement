// Tests for scripts/codex-log.mjs, the recorder Codex's hooks run. Run: node --test scripts/codex-log.test.mjs
// Each test pipes an event the way Codex sends it (the fields of codex-rs/hooks/src/schema.rs, release rust-v0.177.4) into
// the script, in a temporary repository, and reads the agent log it leaves.
import assert from "node:assert/strict";
import { execFileSync, spawnSync } from "node:child_process";
import { copyFileSync, existsSync, mkdirSync, mkdtempSync, readFileSync, realpathSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { after, test } from "node:test";
import { pathToFileURL } from "node:url";

const here = process.cwd();
const tmp = realpathSync(mkdtempSync(join(tmpdir(), "codex-log-")));
after(() => rmSync(tmp, { recursive: true, force: true }));

const git = (cwd, ...args) => execFileSync("git", ["-C", cwd, "-c", "user.name=t", "-c", "user.email=t@example.invalid", ...args], { encoding: "utf8", stdio: ["ignore", "pipe", "ignore"] });
let n = 0;
// A repository with this one's .gitignore and the two files the hooks look for: the marker agent-log-lib.mjs resolves the
// log's root by, and the fingerprint module Claude's recorder imports from the project.
const repo = () => {
  const root = join(tmp, `repo-${++n}`);
  for (const file of [".claude/hooks/log-action.mjs", "scripts/dod-fingerprint.mjs", ".gitignore"]) {
    mkdirSync(join(root, file, ".."), { recursive: true });
    copyFileSync(join(here, file), join(root, file));
  }
  git(root, "init", "-q");
  git(root, "add", "-A");
  git(root, "commit", "-q", "-m", "start");
  return root;
};

const env = { ...process.env };
delete env.CLAUDE_PROJECT_DIR;
const codex = (event) =>
  spawnSync(process.execPath, ["-e", `import(${JSON.stringify(pathToFileURL(join(here, "scripts", "codex-log.mjs")).href)}).then((m) => m.main())`], {
    input: typeof event === "string" ? event : JSON.stringify(event),
    cwd: tmp,
    env,
    encoding: "utf8",
  });
const read = (root, file) => {
  const path = join(root, ".agent-log", file);
  return existsSync(path) ? readFileSync(path, "utf8").split("\n").filter(Boolean).map((l) => JSON.parse(l)) : [];
};

const SESSION = "019b1c2d-3e4f-7a5b-8c6d-0123456789ab";
const common = (root) => ({
  session_id: SESSION,
  turn_id: "019b1c2d-9999-7a5b-8c6d-aaaaaaaaaaaa",
  transcript_path: join(tmp, "private-home", "rollout.jsonl"),
  cwd: root,
  model: "gpt-test",
  permission_mode: "default",
});
const tool = (root, hook_event_name, tool_name, tool_input, more = {}) => ({ ...common(root), hook_event_name, tool_name, tool_input, tool_use_id: "call_1", ...more });
const REPORT = [
  "Some words before the report.",
  "## Review: CHANGES REQUESTED",
  "",
  "### Blocking",
  "- `a.mjs:1`: the first problem",
  "- `b.mjs:2`: the second problem",
  "",
  "### Non-blocking",
  "- `c.mjs:3`: a small one",
  "- `d.mjs:4`: never reaches the log",
  "",
  "### Checked",
  "- everything else",
].join("\n");
const stop = (root, message, more = {}) => ({
  ...common(root),
  hook_event_name: "SubagentStop",
  agent_id: "019b1c2e-0000-7a5b-8c6d-bbbbbbbbbbbb",
  agent_type: "reviewer",
  agent_transcript_path: join(tmp, "private-home", "agent.jsonl"),
  stop_hook_active: false,
  last_assistant_message: message,
  ...more,
});

test("a Codex command is recorded with an unreported exit status, never as a success", () => {
  const root = repo();
  mkdirSync(join(root, "frontend"));
  const cwd = join(root, "frontend"); // Codex may start in a subfolder: the log still belongs to the repository
  codex(tool(cwd, "PreToolUse", "Bash", { command: "mvn verify" }));
  codex(tool(cwd, "PostToolUse", "Bash", { command: "mvn verify" }, { tool_response: "BUILD FAILURE" }));
  const [pre, post, ...rest] = read(root, "pending.jsonl");
  assert.equal(rest.length, 0);
  assert.ok(pre && post, "both lines are in the log");
  assert.deepEqual([pre.event, pre.source, pre.id, pre.tool, pre.cmd, "exit" in pre], ["PreToolUse", "codex", "call_1", "Bash", "mvn verify", false]);
  assert.deepEqual([post.event, post.source, post.id, post.exit], ["PostToolUse", "codex", "call_1", "unreported"]);
  // The session is the random end of the id: the start of a Codex id is a clock, so sessions close in time share it.
  assert.equal(post.session, "456789ab");
  // A tool this recorder does not know gets no success either.
  codex(tool(root, "PostToolUse", "some_new_tool", {}, { tool_response: "done" }));
  assert.equal(read(root, "pending.jsonl").at(-1).exit, "unreported");
  // Codex reports these only when they worked, or with an error flag.
  codex(tool(root, "PostToolUse", "mcp__context7__query_docs", {}, { tool_response: { content: [] } }));
  codex(tool(root, "PostToolUse", "mcp__context7__query_docs", {}, { tool_response: { content: [], isError: true } }));
  assert.deepEqual(read(root, "pending.jsonl").slice(-2).map((e) => e.exit), [0, "error"]);
  // A result that does not look like one is not called a success.
  for (const tool_response of [undefined, null, "text", {}, { content: "text" }]) {
    codex(tool(root, "PostToolUse", "mcp__context7__query_docs", {}, { tool_response }));
    assert.equal(read(root, "pending.jsonl").at(-1).exit, "unreported", JSON.stringify(tool_response));
  }
  const patch = "*** Begin Patch\n*** Update File: frontend/a.ts\n@@\n-x\n+y\n*** Add File: docs/b.md\n+hi\n*** End Patch";
  codex(tool(root, "PostToolUse", "apply_patch", { command: patch }, { tool_response: "Done" }));
  const edit = read(root, "pending.jsonl").at(-1);
  assert.deepEqual([edit.exit, edit.paths], [0, ["frontend/a.ts", "docs/b.md"]]);
  // The log is public: a path is written as seen from the repository, and one outside it is not written at all.
  const header = (path) => ({ command: `*** Begin Patch\n*** Update File: ${path}\n@@\n-x\n+y\n*** End Patch` });
  for (const [from, path, want] of [[root, join(root, "docs", "b.md"), "docs/b.md"], [cwd, "a.ts", "frontend/a.ts"], [root, join(tmp, "private-home", "x.md"), "(outside the repository)"], [root, "file:///C:/private-home/x.md", "(outside the repository)"]]) {
    codex(tool(from, "PreToolUse", "apply_patch", header(path)));
    assert.equal(read(root, "pending.jsonl").at(-1).path, want);
  }
});

test("a Codex record holds no prompt, output or transcript path", () => {
  const root = repo();
  codex(tool(root, "PreToolUse", "spawn_agent", { agent_type: "reviewer", fork_turns: "none", task_name: "review", message: "SECRET-PROMPT" }));
  codex(tool(root, "PostToolUse", "spawn_agent", { agent_type: "reviewer", fork_turns: "none", message: "SECRET-PROMPT" }, { tool_response: "SECRET-OUTPUT" }));
  codex(tool(root, "PreToolUse", "mcp__context7__query_docs", { query: "SECRET-PROMPT" }));
  codex(tool(root, "PostToolUse", "Bash", { command: "git status" }, { tool_response: "SECRET-OUTPUT" }));
  codex({ ...common(root), hook_event_name: "SubagentStart", agent_id: "a-1", agent_type: "reviewer" });
  codex(stop(root, REPORT.replace("Some words before", "SECRET-PROMPT")));
  const lines = read(root, "pending.jsonl");
  assert.equal(lines.length, 6);
  const text = JSON.stringify(lines);
  assert.doesNotMatch(text, /SECRET|private-home|rollout|never reaches the log|everything else/);
  const allowed = new Set(["ts", "event", "source", "id", "session", "mode", "tool", "cmd", "path", "paths", "agent", "agent_id", "subagent_type", "fresh", "exit", "verdict", "blocking", "findings", "tree"]);
  for (const line of lines) for (const key of Object.keys(line)) assert.ok(allowed.has(key), `unexpected field ${key}`);
  assert.deepEqual([lines[0].subagent_type, lines[0].fresh], ["reviewer", true]);
  // A call that says both is not called fresh.
  const unclear = repo();
  codex(tool(unclear, "PreToolUse", "spawn_agent", { agent_type: "reviewer", fork_turns: "none", fork_context: true }));
  assert.equal(read(unclear, "pending.jsonl")[0].fresh, false);
  // The Codex app puts the tool's group before its name. The gate looks for one name, so the log has one.
  const app = { task_name: "reviewer", agent_type: "reviewer", fork_turns: "none", message: "SECRET-PROMPT" };
  codex(tool(unclear, "PreToolUse", "collaborationspawn_agent", app));
  codex(tool(unclear, "PostToolUse", "collaborationspawn_agent", app, { tool_response: "SECRET-OUTPUT" }));
  codex(tool(unclear, "PreToolUse", "mcp__other__spawn_agent", app)); // another server's tool starts no Codex agent
  codex(tool(unclear, "PreToolUse", "collaborationspawn_agent", { ...app, agent_type: " reviewer ", fork_turns: "all" })); // Codex trims the name
  assert.deepEqual(read(unclear, "pending.jsonl").slice(1).map((e) => [e.tool, e.subagent_type, e.fresh, e.exit]), [
    ["spawn_agent", "reviewer", true, undefined],
    ["spawn_agent", "reviewer", true, 0],
    ["mcp__other__spawn_agent", undefined, undefined, undefined],
    ["spawn_agent", "reviewer", false, undefined],
  ]);
  // What it cannot read it does not record, and it never stops the session.
  for (const bad of ["not json", "null", "{}", JSON.stringify({ ...common(root), hook_event_name: "Stop" })]) assert.equal(codex(bad).status, 0);
  assert.equal(read(root, "pending.jsonl").length, 6);
});

test("both recorders read the same report the same way", () => {
  const reports = [
    REPORT,
    REPORT.replace(/\n/g, "\r\n"),
    "## Review: APPROVE\n\n### Blocking\n- None.\n\n### Non-blocking\n- `x:1`: y\n\n### Checked\n- z",
    `## Review: APPROVE\n\nan earlier draft\n\n${REPORT}`,
    `## Review: APPROVE\n### Blocking\n* none\n### Non-blocking\n- ${"long ".repeat(80)}`,
    "## Review: MAYBE\n### Blocking\n- x",
    "no report at all",
  ];
  for (const report of reports) {
    const root = repo();
    const claude = { session_id: "s", cwd: root, permission_mode: "default", hook_event_name: "PostToolUse", tool_name: "SubagentHandback", tool_use_id: "toolu_1", agent_type: "reviewer", tool_input: { message: report } };
    spawnSync(process.execPath, [join(here, ".claude", "hooks", "log-action.mjs")], { input: JSON.stringify(claude), env, cwd: root, encoding: "utf8" });
    codex(stop(root, report));
    const [a, b] = read(root, "pending.jsonl");
    assert.ok(a && b, "both recorders left a line");
    const review = ({ verdict, blocking, findings, tree }) => ({ verdict, blocking, findings, tree });
    assert.deepEqual(review(b), review(a), report.slice(0, 60));
  }
  // Codex's reviewer reads through git, so it cannot have read an untracked file: such a review covers no files.
  const partial = repo();
  writeFileSync(join(partial, "new.mjs"), "// not staged\n");
  codex(stop(partial, REPORT));
  assert.deepEqual([read(partial, "pending.jsonl")[0].verdict, "tree" in read(partial, "pending.jsonl")[0]], ["CHANGES REQUESTED", false]);
  git(partial, "add", "new.mjs");
  codex(stop(partial, REPORT));
  assert.match(read(partial, "pending.jsonl")[1].tree ?? "", /^[0-9a-f]{64}$/, "staged, so it was there to read");
  // The personal Codex settings docs/codex.md asks for, and worktrees Claude Code makes, are ignored, so they do not
  // spoil the review.
  for (const file of [".codex/config.toml", ".claude/worktrees/x/a.txt"]) {
    mkdirSync(dirname(join(partial, file)), { recursive: true });
    writeFileSync(join(partial, file), "# mine\n");
  }
  codex(stop(partial, REPORT));
  assert.equal(read(partial, "pending.jsonl")[2].tree, read(partial, "pending.jsonl")[1].tree, "the same files as before");
  // The verdict is kept when the files cannot be read: a lost CHANGES REQUESTED would let an older APPROVE decide.
  writeFileSync(join(partial, ".git", "index"), "broken");
  codex(stop(partial, REPORT));
  assert.deepEqual([read(partial, "pending.jsonl")[3]?.verdict, read(partial, "pending.jsonl")[3]?.tree], ["CHANGES REQUESTED", undefined]);
  // Only the reviewer's report is a review.
  const root = repo();
  codex(stop(root, REPORT, { agent_type: "worker" }));
  codex(stop(root, null));
  assert.deepEqual(read(root, "pending.jsonl").map((e) => [e.event, e.verdict]), [["SubagentStop", undefined], ["SubagentStop", undefined]]);
});

test("a Codex commit folds the records of the worktree it runs in", () => {
  const root = repo();
  const linked = join(tmp, `linked-${n}`);
  git(root, "worktree", "add", "-q", linked, "-b", "work");
  codex(tool(root, "PreToolUse", "Bash", { command: "git status" })); // the main checkout's own buffer stays where it is
  mkdirSync(join(linked, ".agent-log"), { recursive: true });
  writeFileSync(join(linked, ".agent-log", "pending.jsonl"), `${JSON.stringify({ event: "DodRun", exit: 0 })}\n`); // written by dod.mjs
  codex(tool(linked, "PreToolUse", "Bash", { command: 'git commit -m "x"' }));
  assert.deepEqual(read(linked, "actions.jsonl").map((e) => e.event), ["DodRun", "PreToolUse"]);
  assert.equal(read(linked, "pending.jsonl").length, 0);
  assert.equal(git(linked, "diff", "--cached", "--name-only").trim(), ".agent-log/actions.jsonl");
  assert.equal(read(root, "actions.jsonl").length, 0);
  assert.equal(read(root, "pending.jsonl").length, 1);
  // A command that only mentions a commit folds nothing.
  codex(tool(linked, "PreToolUse", "Bash", { command: "git log --grep=commit" }));
  assert.equal(read(linked, "pending.jsonl").length, 1);
});
