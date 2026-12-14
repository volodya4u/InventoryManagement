// Codex hook for PreToolUse, wired in .codex/hooks.json. It decides before a tool call runs:
//   - a `reviewer` subagent may start only without the author's conversation, so the review is independent;
//   - inside that reviewer, only one plain read-only git command runs. Codex gives a subagent its parent's permissions,
//     so this hook is all that makes the reviewer read-only;
//   - no command, patch or file argument may name a secrets file (.env*; .env.example stays open).
// It reuses Claude Code's checks (scripts/reviewer-bash-guard.mjs and .claude/hooks/protect-env.mjs) unchanged, and adds
// what they leave to Claude Code: a plainly named .env is refused there by the deny rules in .claude/settings.json, and
// commands there run in Git Bash, while Codex on Windows uses PowerShell or cmd.
// Codex stops a call only on exit code 2 with a reason on stderr, and runs it after any other failure. So everything
// this hook cannot read or check blocks. Text checks are not a sandbox: see "Limits" in docs/codex.md.
import { spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";
import { agentType, isSpawn, patchPaths, readStdin, startsFresh } from "./codex-log.mjs";

const ENV_GUARD = fileURLToPath(new URL("../.claude/hooks/protect-env.mjs", import.meta.url));
const REVIEWER_GUARD = fileURLToPath(new URL("./reviewer-bash-guard.mjs", import.meta.url));

class Blocked extends Error {}
const block = (reason) => {
  throw new Blocked(reason);
};

// Runs one of Claude Code's guards on an event in Claude's shape. They answer 0 or 2; anything else is a guard that
// broke, and that blocks too.
function ask(guard, event) {
  const r = spawnSync(process.execPath, [guard], { input: JSON.stringify(event), encoding: "utf8", timeout: 8000 });
  if (r.status !== 0) block(r.status === 2 && r.stderr.trim() ? r.stderr.trim() : "a guard this hook relies on did not finish.");
}

// `.env` or `.env.<name>` as a whole name, in the text as written and again without the quotes and escapes a shell drops.
// A letter before the dot makes it another word (process.env), unless it is a short option (curl -sT.env).
const named = (text) =>
  [text, text.replace(/["'`^\\]/g, "")].some((t) =>
    [...t.matchAll(/(?:(?<![\w)\]])|(?<=(?:^|\s)-\w{1,3}))\.env((?:\.[\w-]+)*)(?![\w-])/gi)].some((m) => m[1].toLowerCase() !== ".example"),
  );

// Outside Git Bash: ( ) runs a command in PowerShell, ^ and %NAME:...% rewrite a word in cmd, --% stops PowerShell's
// parsing, and PowerShell takes curly quotes for quotes. A word that starts with %NAME% can be a folder outside the
// repository in cmd (%USERPROFILE%/...).
const OTHER_SHELLS = /[^\x20-\x7e]|[()^]|--%|%[^%\s]+:|(?:^|\s)["']*%\w+%/;
// git grep searches tracked files only. These options keep it so; -O and --open-files-in-pager run a program, and
// --untracked, --no-index and -f read other files.
const GREP_OPTION = /^(-[niwlcFEh]+|-[ABC]\d*|-e|--cached)$/;

function reviewerCommand(command, cwd) {
  const only = "The reviewer can only read, through one plain git diff, log, show, status or grep command.";
  if (OTHER_SHELLS.test(command)) block(`${only} Parentheses, ^, %NAME:...%, a word that starts with %NAME% and characters outside ASCII are not allowed.`);
  const grep = /^git grep(?=\s)/.test(command);
  if (grep) {
    // Every word, not only those before "--": git takes the word after -e as the pattern, even "--", and then goes on
    // reading options, so `git grep -e -- -O<program>` would run the program.
    const words = command.replace(/["']/g, "").trim().split(/\s+/).slice(2);
    const option = words.find((word) => word.startsWith("-") && word !== "--" && !GREP_OPTION.test(word));
    if (option) block(`${only} git grep ${option} is not on the list.`);
  }
  // The same limits on operators, globs and paths for every command: git grep is checked as if it were git log.
  ask(REVIEWER_GUARD, { agent_type: "reviewer", cwd, tool_name: "Bash", tool_input: { command: grep ? command.replace(/^git grep/, "git log") : command } });
}

export function check(ev) {
  const unreadable = () => block("the hook could not read this call.");
  if (!ev || typeof ev !== "object" || typeof ev.tool_name !== "string" || !ev.tool_name) unreadable();
  const tool = ev.tool_name;
  const input = ev.tool_input ?? {};
  const isShell = tool === "Bash";
  if (typeof input !== "object") unreadable();
  if ((isShell || tool === "apply_patch") && (typeof input.command !== "string" || !input.command.trim())) unreadable();

  if (isSpawn(tool) && agentType(input) === "reviewer" && !startsFresh(input)) {
    block('a reviewer must not see the author\'s conversation. Start it with fork_turns: "none" and without fork_context: true (docs/codex.md).');
  }
  if (ev.agent_type === "reviewer") {
    if (!isShell) block(`the reviewer can only read, through plain git commands. It cannot use ${tool}.`);
    reviewerCommand(input.command, ev.cwd);
  }

  if (isShell) {
    if (named(input.command)) {
      block("this command names a .env file, which holds secrets. Use .env.example, and pass a commit message that mentions it with git commit -F.");
    }
    ask(ENV_GUARD, { tool_name: "Bash", cwd: ev.cwd, tool_input: { command: input.command } });
  }
  // Text typed into a shell that is already open. Codex 0.177.4 does not show it to hooks; a later release may.
  if (typeof input.chars === "string" && named(input.chars)) block("this text names a .env file, which holds secrets.");
  const files = tool === "apply_patch" ? patchPaths(input.command) : [input.path, input.file_path].filter((p) => typeof p === "string");
  // protect-env.mjs refuses only names that hold ".env", so other files need no process of their own.
  for (const file of files.filter((name) => /\.env/i.test(name))) ask(ENV_GUARD, { tool_name: "Write", cwd: ev.cwd, tool_input: { file_path: file } });
}

export async function main() {
  try {
    check(JSON.parse(await readStdin()));
  } catch (error) {
    const reason = error instanceof Blocked ? error.message : "the hook could not read this call.";
    process.stderr.write(`Blocked by the repository's Codex guard: ${reason}\n`);
    process.exitCode = 2;
  }
}
