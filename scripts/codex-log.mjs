// Codex hook for PreToolUse, PostToolUse, SubagentStart and SubagentStop, wired in .codex/hooks.json: the recorder that
// does for Codex what .claude/hooks/log-action.mjs does for Claude Code. One JSON line per event goes to the same buffer
// (.agent-log/pending.jsonl), marked `source: "codex"`; a `git commit` then folds the buffer into the committed log with
// the same script Claude Code uses (.claude/hooks/agent-log-fold.mjs).
//   PreToolUse     -> { ts, event, source, id, session, mode, tool, cmd | path | paths, agent?, agent_id?, subagent_type?, fresh? }
//   PostToolUse    -> { ..., exit: 0 | "error" | "unreported" }
//   SubagentStart  -> { ts, event, source, session, mode, agent, agent_id }
//   SubagentStop   -> { ..., verdict, blocking, findings, tree? } when the `reviewer` agent's last message is its report
// `unreported`: Codex sends PostToolUse for a command that failed too, and gives a hook its output but not its exit code.
// The evidence gates do not need it: dod.mjs and test-run.mjs record their own exit codes.
// Prompts, tool output and transcript paths are never recorded. Any error -> exit 0, nothing recorded, and the gates
// (scripts/check-review.mjs, scripts/pr-evidence.mjs) then fail for want of a record.
// Field names are those of Codex's published source, release rust-v0.177.4 (openspec change accept-codex-evidence).
import { execFileSync, spawnSync } from "node:child_process";
import { appendFileSync, existsSync, mkdirSync } from "node:fs";
import { dirname, isAbsolute, join, relative, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { commitCommand, logRoot, pendingLog } from "../.claude/hooks/agent-log-lib.mjs";
import { treeFingerprint } from "./dod-fingerprint.mjs";

const FOLD = fileURLToPath(new URL("../.claude/hooks/agent-log-fold.mjs", import.meta.url));

export async function readStdin() {
  let raw = "";
  process.stdin.setEncoding("utf8");
  for await (const chunk of process.stdin) raw += chunk;
  return raw;
}

// A hook gets the name of a grouped tool with its group in front and nothing between, and the Codex app has its agent
// tools in the group "collaboration", which a setting can rename: collaborationspawn_agent. An MCP tool is another one.
export const isSpawn = (tool) => /spawn_agent$/.test(tool) && !tool.startsWith("mcp__");
// The agent it starts. Codex trims the name, so "reviewer " starts the reviewer too.
export const agentType = (input) => String(input?.agent_type ?? "").trim();

// Does this spawn_agent call start the subagent without the author's conversation? Only when it says so: the current
// tool inherits it unless fork_turns is "none", an older one only when fork_context is true. A call that names
// neither does not tell which tool it came from, and one where they disagree is not trusted.
export const startsFresh = (input) =>
  (input?.fork_turns === "none" && (input.fork_context ?? false) === false) || (input?.fork_turns === undefined && input?.fork_context === false);

// The files an apply_patch call touches, as the patch names them. Codex accepts spaces before a header line.
export const patchPaths = (patch) =>
  [...String(patch ?? "").matchAll(/^[ \t]*\*\*\* (?:(?:Add|Update|Delete) File|Move to):[ \t]*(.+?)[ \t]*\r?$/gm)].map((m) => m[1]);

// The reviewer's verdict from its own report: a copy of reviewOf in .claude/hooks/log-action.mjs, which cannot be imported
// (it runs as soon as it is loaded) and is not to be edited. scripts/codex-log.test.mjs runs both on the same reports.
const clip = (text) => text.trim().slice(0, 200);
export function reviewOf(text) {
  const report = String(text ?? "").replace(/\r\n?/g, "\n");
  const last = [...report.matchAll(/^##[ \t]+Review:[ \t]*(APPROVE|CHANGES REQUESTED)[ \t]*$/gm)].at(-1);
  if (!last) return null;
  const lines = report.slice(last.index).split("\n");
  const bullets = (title) => {
    const start = lines.findIndex((line) => new RegExp(`^###[ \\t]+${title}[ \\t]*$`, "i").test(line));
    const found = [];
    for (const line of start < 0 ? [] : lines.slice(start + 1)) {
      if (/^#{1,3}[ \t]/.test(line)) break;
      const bullet = /^\s*[-*][ \t]+(.*\S)\s*$/.exec(line)?.[1];
      if (bullet && !/^none\b/i.test(bullet)) found.push(bullet);
    }
    return found;
  };
  const blocking = bullets("Blocking");
  const findings = [...blocking.map((b) => `B: ${b}`), ...bullets("Non-blocking").map((n) => `N: ${n}`)].slice(0, 3).map(clip);
  return { verdict: last[1], blocking: blocking.length, findings };
}

// Codex sends PostToolUse for a patch or a subagent start only when it worked, and an MCP result is a list of content
// with an error flag. For a command, for any tool not known here and for a result that looks different, the outcome is
// unknown, so it is never called a success.
function exitOf(tool, response) {
  if (tool.startsWith("mcp__")) return response?.isError ? "error" : Array.isArray(response?.content) ? 0 : "unreported";
  return tool === "apply_patch" || tool === "spawn_agent" ? 0 : "unreported";
}

// A patch's path as seen from the repository. The log is public, so a path outside it, which would name a folder of the
// person's computer, is left out. So is one with a colon (file:///C:/...), which no path inside it has.
function inRepository(root, cwd, path) {
  const seen = relative(root, resolve(cwd ?? root, path)).replaceAll("\\", "/");
  return /^\.\.(\/|$)|:/.test(seen) || isAbsolute(seen) ? "(outside the repository)" : seen;
}

function toolFields(ev, root) {
  const name = String(ev.tool_name ?? "unknown");
  const tool = isSpawn(name) ? "spawn_agent" : name;
  const input = ev.tool_input && typeof ev.tool_input === "object" ? ev.tool_input : {};
  const paths = tool === "apply_patch" ? patchPaths(input.command).map((path) => inRepository(root, ev.cwd, path)) : [];
  return {
    id: ev.tool_use_id,
    tool,
    ...(tool === "Bash" ? { cmd: String(input.command ?? "").slice(0, 200) } : {}),
    ...(paths.length === 1 ? { path: paths[0] } : paths.length ? { paths: paths.slice(0, 20) } : {}),
    ...(tool === "spawn_agent" && agentType(input) ? { subagent_type: agentType(input) } : {}),
    ...(tool === "spawn_agent" ? { fresh: startsFresh(input) } : {}),
    ...(ev.hook_event_name === "PostToolUse" ? { exit: exitOf(tool, ev.tool_response) } : {}),
  };
}

// Codex's reviewer reads through git, which shows an untracked file's name but not its text. A fingerprint would say the
// review covered such a file, so there is none while one exists, and check-review.mjs then asks for a new review. The same
// when git fails: the verdict is kept, because a lost CHANGES REQUESTED would let an older APPROVE decide.
function reviewedTree(root) {
  try {
    const untracked = execFileSync("git", ["-C", root, "ls-files", "--others", "--exclude-standard"], { encoding: "utf8", stdio: ["ignore", "pipe", "ignore"] });
    return untracked.trim() ? {} : { tree: treeFingerprint(root) };
  } catch {
    return {};
  }
}

// The log line for an event, or null for one that is not recorded.
export function entryOf(ev, root) {
  const event = ev?.hook_event_name;
  const toolEvent = event === "PreToolUse" || event === "PostToolUse";
  if (!toolEvent && event !== "SubagentStart" && event !== "SubagentStop") return null;
  const review = event === "SubagentStop" && ev.agent_type === "reviewer" ? reviewOf(ev.last_assistant_message) : null;
  return {
    ts: new Date().toISOString(),
    event,
    source: "codex",
    // The end of the id, not its start: a Codex id begins with a clock, so sessions close in time begin alike.
    session: String(ev.session_id ?? "").slice(-8),
    mode: ev.permission_mode,
    ...(toolEvent ? toolFields(ev, root) : {}),
    ...(ev.agent_type ? { agent: String(ev.agent_type) } : {}),
    ...(ev.agent_id ? { agent_id: String(ev.agent_id) } : {}),
    ...(review ? { ...review, ...reviewedTree(root) } : {}),
  };
}

export async function main() {
  try {
    const ev = JSON.parse(await readStdin());
    const root = logRoot(ev.cwd);
    // Only in this repository: logRoot falls back to the folder Codex runs in when it finds no checkout of it.
    const entry = existsSync(join(root, ".claude", "hooks", "log-action.mjs")) ? entryOf(ev, root) : null;
    if (entry) {
      const pending = pendingLog(root);
      mkdirSync(dirname(pending), { recursive: true });
      appendFileSync(pending, JSON.stringify(entry) + "\n");
      if (entry.event === "PreToolUse" && entry.tool === "Bash" && commitCommand.test(String(ev.tool_input?.command ?? ""))) {
        // After its own line, so the commit carries the proposal that made it.
        const { CLAUDE_PROJECT_DIR: _claude, ...env } = process.env;
        const input = JSON.stringify({ tool_name: "Bash", tool_input: { command: ev.tool_input.command }, cwd: root });
        spawnSync(process.execPath, [FOLD], { input, env, cwd: root, stdio: ["pipe", "ignore", "ignore"], timeout: 8000 });
      }
    }
  } catch {
    /* logging must never fail the session */
  }
  process.exitCode = 0;
}
