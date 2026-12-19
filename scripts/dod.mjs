#!/usr/bin/env node
// The Definition of done from AGENTS.md as one command, in CI order (.github/workflows/ci.yml). Stops at the first
// failing check and prints a Markdown evidence table (check, command, exit code, time, result) to paste into a
// report or a pull request. Each check's full output goes to target/dod/<n>.log; a failing check also prints its tail.
// A test check also fails when its runner exits 0 but did not run every test class or spec file on disk (backend,
// frontend) or ran no test at all (self-test, harness unit tests, backend); see scripts/dod-checks.mjs.
// It first regenerates the reports the pre-commit hook rewrites (traceability, trajectory), so the run verifies the files
// the commit will store; see docs/adr/0003-generated-files-and-dod.md.
// The frontend checks run with the Node that Maven pins (target/frontend-tooling) when it is installed.
// Every run, green or red, appends a DodRun record (each check's exit code and result, and the fingerprint of the code it
// verified) to the agent log buffer (scripts/loop-record.mjs), so the loop's iterations are the tool's record.
// Usage: node scripts/dod.mjs   (run from the repo root; exit code 0 = done, otherwise the failing check's code)
import { spawnSync } from "node:child_process";
import { existsSync, mkdirSync, readdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import {
  backendVerdict,
  checkExitCode,
  COVERAGE_SIDES,
  coverageVerdict,
  evalRatchetVerdict,
  exitColumn,
  expectedTestClasses,
  findFiles,
  frontendNode,
  frontendVerdict,
  generatedReportsVerdict,
  lintVerdict,
  mcpSmokeVerdict,
  nodeTestVerdict,
  pinnedNodePath,
  selfTestVerdict,
  specFilePattern,
} from "./dod-checks.mjs";
import { codeFingerprint, markerPath } from "./dod-fingerprint.mjs";
import { GENERATED } from "./hooks-pre-commit.mjs";
import { appendRecord } from "./loop-record.mjs";

const root = process.cwd();
const frontend = join(root, "frontend");
const pinned = pinnedNodePath(root);
const ansi = /\x1b\[[0-9;]*m/g;
const sh = (cmd, args) => spawnSync(cmd, args, { cwd: root, encoding: "utf8", shell: process.platform === "win32" });
// The coverage ratchet's arguments per side, as in CI's "Coverage ratchet" step.
const coverageArgs = {
  backend: ["--summary=target/site/jacoco/coverage-summary.json", "--baseline=quality/coverage-backend-baseline.json", "--label=backend", "--require"],
  frontend: ["--summary=frontend/coverage/frontend/coverage-summary.json", "--baseline=quality/coverage-frontend-baseline.json", "--label=frontend", "--require"],
};
// The top level of scripts/ only, like the shell glob in the CI step.
const harnessTests = readdirSync(join(root, "scripts"))
  .filter((name) => name.endsWith(".test.mjs"))
  .map((name) => join("scripts", name));

// Each check's verdict says whether the run is complete beyond its exit code, and what goes in the Result column.
const checks = [
  {
    name: "Agent harness self-test",
    label: "node scripts/hooks-selftest.mjs",
    run: () => spawnSync(process.execPath, [join(root, "scripts", "hooks-selftest.mjs")], { cwd: root, encoding: "utf8" }),
    verdict: selfTestVerdict,
  },
  {
    name: "Harness unit tests",
    label: "node --test scripts/*.test.mjs",
    // Without file arguments node --test would search the whole repository, so an empty list runs nothing and fails,
    // like the unmatched glob in CI.
    run: () =>
      harnessTests.length
        ? spawnSync(process.execPath, ["--test", ...harnessTests], { cwd: root, encoding: "utf8" })
        : { status: 0, stdout: "" },
    verdict: (out) => (harnessTests.length ? nodeTestVerdict(out) : { ok: false, result: "no scripts/*.test.mjs files" }),
  },
  {
    name: "Backend build and tests",
    label: "mvn -B -ntp verify",
    run: () => sh("mvn", ["-B", "-ntp", "verify"]),
    // Error Prone and javac's lint warnings run inside this compile (ADR-0014), so a finding fails here, by name.
    verdict: (out, since) =>
      backendVerdict(join(root, "target", "surefire-reports"), since, expectedTestClasses(join(root, "src", "test", "java")), out),
  },
  {
    name: "Frontend formatting",
    label: "prettier --check . (in frontend/)",
    run: () =>
      spawnSync(frontendNode(root), [join(frontend, "node_modules", "prettier", "bin", "prettier.cjs"), "--check", "."], {
        cwd: frontend,
        encoding: "utf8",
      }),
    // Like CI, only the exit code decides; the message just fills the Result column.
    verdict: (out) => ({
      ok: true,
      result: /All matched files use Prettier code style/.test(out) ? "all files formatted" : "unformatted files",
    }),
  },
  {
    // ADR-0014: ESLint through the angular-eslint builder, over the TypeScript and the templates, with no warning allowed.
    name: "Frontend lint",
    label: "ng lint (in frontend/)",
    run: () =>
      spawnSync(frontendNode(root), [join(frontend, "node_modules", "@angular", "cli", "bin", "ng.js"), "lint"], {
        cwd: frontend,
        encoding: "utf8",
        env: { ...process.env, NG_CLI_ANALYTICS: "false" },
      }),
    verdict: lintVerdict,
  },
  {
    name: "Frontend unit tests",
    label: "ng test --watch=false --coverage (in frontend/)",
    run: () =>
      spawnSync(frontendNode(root), [join(frontend, "node_modules", "@angular", "cli", "bin", "ng.js"), "test", "--watch=false", "--coverage"], {
        cwd: frontend,
        encoding: "utf8",
        env: { ...process.env, NG_CLI_ANALYTICS: "false" },
      }),
    verdict: (out) => frontendVerdict(out, findFiles(join(frontend, "src"), specFilePattern).length),
  },
  {
    // ADR-0006: the backend's JaCoCo report as a summary, then each side against its committed baseline, as in CI.
    name: "Coverage ratchet",
    label: "node scripts/jacoco-summary.mjs; node scripts/check-coverage-ratchet.mjs --label=backend|frontend --require",
    run: () => {
      const runs = [["jacoco-summary.mjs"], ...COVERAGE_SIDES.map((side) => ["check-coverage-ratchet.mjs", ...coverageArgs[side]])];
      let stdout = "";
      for (const [script, ...args] of runs) {
        const r = spawnSync(process.execPath, [join(root, "scripts", script), ...args], { cwd: root, encoding: "utf8" });
        stdout += `${r.stderr ?? ""}${r.stdout ?? ""}${r.error ? String(r.error) : ""}`;
        if (r.status !== 0) return { status: r.status, stdout };
      }
      return { status: 0, stdout };
    },
    verdict: coverageVerdict,
  },
  {
    // ADR-0007: the committed eval summary must match the record, then each suite's score against its baseline, as in CI.
    name: "Eval ratchet",
    label: "node scripts/eval-summary.mjs --check; node scripts/check-eval-ratchet.mjs",
    run: () => {
      let stdout = "";
      for (const script of ["eval-summary.mjs", "check-eval-ratchet.mjs"]) {
        const r = spawnSync(process.execPath, [join(root, "scripts", script), ...(script === "eval-summary.mjs" ? ["--check"] : [])], { cwd: root, encoding: "utf8" });
        stdout += `${r.stderr ?? ""}${r.stdout ?? ""}${r.error ? String(r.error) : ""}`;
        if (r.status !== 0) return { status: r.status, stdout };
      }
      return { status: 0, stdout };
    },
    verdict: evalRatchetVerdict,
  },
  {
    // Dynamic context: the angular-cli MCP server agents use answers list_projects (scripts/mcp-smoke.mjs).
    name: "Dynamic context (angular-cli MCP)",
    label: "node scripts/mcp-smoke.mjs",
    run: () => spawnSync(process.execPath, [join(root, "scripts", "mcp-smoke.mjs")], { cwd: root, encoding: "utf8" }),
    verdict: mcpSmokeVerdict,
  },
];

const logDir = join(root, "target", "dod");
mkdirSync(logDir, { recursive: true });
// Every log starts as "not run", so a check skipped after a failure never shows an earlier run's output.
for (const [i, check] of checks.entries()) writeFileSync(join(logDir, `${i + 1}.log`), `${check.name}: not run\n`);
const rows = [];
const ran = [];
let exitCode = 0;

// The pre-commit hook rewrites the traceability and trajectory reports at commit time, and trace/*.json counts as code.
// Regenerate them first, with the hook's own list, so this run verifies (and the reviewer then reads) the files the
// commit will store. A generator that fails would make the hook refuse the commit, so it fails the run here too.
const generatedSince = Date.now();
const generatedRuns = GENERATED.map(([script]) => {
  const r = spawnSync(process.execPath, [join(root, script)], { cwd: root, encoding: "utf8" });
  return { script, status: r.status, output: `${r.stdout ?? ""}${r.stderr ?? ""}${r.error ? String(r.error) : ""}` };
});
writeFileSync(
  join(logDir, "0.log"),
  generatedRuns.map((g) => `$ node ${g.script}\n${g.output}`).join("\n").replace(ansi, ""),
);
const generated = generatedReportsVerdict(generatedRuns);
// The first generator that failed decides the exit column; a null status (it could not start) must stay null.
const failedRun = generatedRuns.find(({ status }) => status !== 0);
const generatedStatus = failedRun ? failedRun.status : 0;
const generatedCode = checkExitCode(generatedStatus, generated.ok);
rows.push(
  `| Generated reports | \`${GENERATED.map(([script]) => `node ${script}`).join("; ")}\` | ${exitColumn(generatedStatus, generatedCode)} | ${((Date.now() - generatedSince) / 1000).toFixed(1)} s | ${generated.result} |`,
);
ran.push({ name: "Generated reports", exit: generatedCode, result: generated.result });
if (generatedCode !== 0) {
  exitCode = generatedCode;
  console.error(`\nGenerated reports failed (${generated.result}). Last lines of target/dod/0.log:\n`);
  console.error(generatedRuns.map((g) => g.output).join("\n").replace(ansi, "").trimEnd().split("\n").slice(-60).join("\n"));
  for (const skipped of checks) rows.push(`| ${skipped.name} | \`${skipped.label}\` | – | – | not run |`);
}
const head = sh("git", ["rev-parse", "--short", "HEAD"]).stdout?.trim() || "unknown";
const dirty = (sh("git", ["status", "--porcelain"]).stdout ?? "").split("\n").filter(Boolean).length;
// Fingerprint the code at the start of the run: an edit made while the checks run is then an unverified change the
// dod-fresh hook still flags, rather than one the marker silently blesses.
let startFingerprint = null;
try {
  startFingerprint = codeFingerprint(root);
} catch {
  /* not a git work tree, or git missing: skip the freshness marker */
}
for (const [i, check] of checks.entries()) {
  if (exitCode !== 0) break; // the generators failed above and every check is already listed as not run
  const since = Date.now();
  const r = check.run();
  const seconds = ((Date.now() - since) / 1000).toFixed(1);
  const out = `${r.stdout ?? ""}${r.stderr ?? ""}${r.error ? String(r.error) : ""}`.replace(ansi, "");
  writeFileSync(join(logDir, `${i + 1}.log`), out);
  const { ok, result } = check.verdict(out, since);
  // A runner that exits 0 but ran only part of the suite still fails the check.
  const code = checkExitCode(r.status, ok);
  rows.push(`| ${check.name} | \`${check.label}\` | ${exitColumn(r.status, code)} | ${seconds} s | ${result} |`);
  ran.push({ name: check.name, exit: code, result });
  if (code !== 0) {
    exitCode = code;
    const why = r.status === 0 ? `the runner exited 0, but ${result}` : `exit ${code}`;
    console.error(`\n${check.name} failed (${why}). Last lines of target/dod/${i + 1}.log:\n`);
    console.error(out.trimEnd().split("\n").slice(-60).join("\n"));
    for (const skipped of checks.slice(i + 1)) rows.push(`| ${skipped.name} | \`${skipped.label}\` | – | – | not run |`);
    break;
  }
}

console.log(`\n## Definition of done: ${exitCode === 0 ? "green" : "RED"}\n`);
console.log(`HEAD ${head}${dirty ? ` with ${dirty} uncommitted file(s)` : ""}, ${new Date().toISOString()}, Node ${process.version}` +
  (existsSync(pinned) ? " (frontend checks on the pinned Node from target/frontend-tooling)" : "") + "\n");
console.log("| Check | Command | Exit | Time | Result |");
console.log("| ----- | ------- | ---- | ---- | ------ |");
for (const row of rows) console.log(row);

// Record a green run so the dod-fresh Stop hook (.claude/hooks/dod-fresh.mjs) can tell when code changed since.
if (exitCode === 0 && startFingerprint) {
  try {
    writeFileSync(markerPath(root), JSON.stringify({ head, fingerprint: startFingerprint, at: new Date().toISOString() }) + "\n");
  } catch {
    /* the marker is a convenience, never fail the run over it */
  }
}
// The loop's iteration, as the tool saw it: the next commit folds it into the agent log, where pr-evidence.mjs reads it.
if (appendRecord(root, { event: "DodRun", exit: exitCode, head, dirty, code: startFingerprint, checks: ran })) {
  console.log("\nRecorded in .agent-log/pending.jsonl (DodRun); the next commit folds it into the agent log.");
}
process.exit(exitCode);
