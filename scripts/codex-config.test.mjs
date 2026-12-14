// Tests for the files Codex reads from this repository: .codex/hooks.json and .codex/agents/reviewer.toml.
// Run: node --test scripts/codex-config.test.mjs
import assert from "node:assert/strict";
import { execFileSync, spawnSync } from "node:child_process";
import { existsSync, mkdirSync, mkdtempSync, readFileSync, realpathSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { after, test } from "node:test";

const tmp = realpathSync(mkdtempSync(join(tmpdir(), "codex-config-")));
after(() => rmSync(tmp, { recursive: true, force: true }));

const text = (path) => {
  assert.ok(existsSync(path), `${path} exists`);
  return readFileSync(path, "utf8").replace(/\r\n/g, "\n");
};

// The way Codex starts a hook when no shell is configured: cmd on Windows, with the whole command in one more pair of
// quotes, and sh elsewhere (codex-rs/hooks/src/engine/command_runner.rs).
const runHook = (command, cwd, input) =>
  process.platform === "win32"
    ? spawnSync(process.env.COMSPEC ?? "cmd.exe", ["/C", `"${command}"`], { cwd, input, encoding: "utf8", windowsVerbatimArguments: true })
    : spawnSync("/bin/sh", ["-c", command], { cwd, input, encoding: "utf8" });

test("every hook command finds its script from a subfolder", () => {
  const { hooks } = JSON.parse(text(".codex/hooks.json"));
  const wired = Object.entries(hooks).flatMap(([event, groups]) =>
    groups.flatMap((group) => group.hooks.map((hook) => ({ event, matcher: group.matcher, ...hook, script: /scripts\/(codex-\w+\.mjs)/.exec(hook.command)?.[1] }))),
  );
  assert.deepEqual(
    wired.map((h) => `${h.event} ${h.script}`).sort(),
    ["PostToolUse codex-log.mjs", "PreToolUse codex-guard.mjs", "PreToolUse codex-log.mjs", "SubagentStart codex-log.mjs", "SubagentStop codex-log.mjs"],
  );
  for (const hook of wired) {
    assert.ok(existsSync(join("scripts", hook.script)), `${hook.script} is in the repository`);
    assert.deepEqual([hook.type, hook.matcher, hook.async], ["command", undefined, undefined], "a synchronous command, for every tool and agent");
    // A guard that breaks or runs out of time blocks the call; a recorder that does leaves the gates without a record.
    assert.equal(hook.onFailure, hook.script === "codex-guard.mjs" ? "block" : undefined);
  }

  // Letters that no single Windows code page holds, and spaces: whatever the folder is called, it must work.
  const root = join(tmp, "Документи і café 日本");
  const deep = join(root, "frontend", "src");
  mkdirSync(join(root, "scripts"), { recursive: true });
  mkdirSync(deep, { recursive: true });
  execFileSync("git", ["init", "-q"], { cwd: root });
  const input = JSON.stringify({ say: "Слава" });
  for (const { command, script } of wired) {
    const path = join(root, "scripts", script);
    const missing = runHook(command, deep, input);
    assert.deepEqual([missing.status, missing.stdout], [0, ""], `a branch from before ${script} existed still works: ${missing.stderr}`);
    writeFileSync(
      path,
      `export async function main() { let raw = ""; for await (const c of process.stdin.setEncoding("utf8")) raw += c; process.stdout.write("${script} " + JSON.parse(raw).say); process.stderr.write("why"); process.exitCode = 2; }\n`,
    );
    const ran = runHook(command, deep, input);
    assert.deepEqual([ran.status, ran.stdout, ran.stderr], [2, `${script} Слава`, "why"]);
    rmSync(path);
  }
});

test("the Codex reviewer has the same instructions", () => {
  const body = text(".claude/agents/reviewer.md").replace(/^---\n[\s\S]*?\n---\n/, "").trim();
  const toml = text(".codex/agents/reviewer.toml");
  assert.match(toml, /^name = "reviewer"$/m);
  assert.match(toml, /^description = "[^"]+"$/m);
  // One literal block string ('''): nothing in it is escaped, so the Markdown stands as it is.
  const blocks = toml.split("'''");
  assert.equal(blocks.length, 3, "one literal block string");
  assert.match(blocks[0], /^developer_instructions = $/m);
  assert.ok(blocks[1].trim().endsWith(body), "copy the body of .claude/agents/reviewer.md to the end of .codex/agents/reviewer.toml, word for word");
  assert.equal(blocks[2].trim(), "", "nothing follows the instructions");
  assert.match(toml, /git diff --cached/, "docs/codex.md says to stage first, and the shared text names no command that shows staged changes");
  // Before the copy, only what differs in Codex: no verdict and no heading a recorder would read.
  assert.doesNotMatch(blocks[1].slice(0, blocks[1].indexOf(body)), /^#/m);
});
