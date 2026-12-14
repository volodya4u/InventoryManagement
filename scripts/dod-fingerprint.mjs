// Fingerprints of the project, so a tool can tell whether a check still covers the current files:
//   - the CODE fingerprint: what dod.mjs verifies. The dod-fresh Stop hook (.claude/hooks/dod-fresh.mjs) compares it
//     with target/dod/last-green.json, which dod.mjs writes on a green run, and pr-evidence.mjs compares a DodRun
//     record in the agent log with the head of a pull request;
//   - the TREE fingerprint: what the reviewer reads, every entry of the tree but the agent log, with the mode of one that
//     is not an ordinary file. pr-evidence.mjs compares the reviewer's verdict record with the head of a pull request.
// Each is a hash of (path, git blob id) pairs, not of raw bytes: git converts line endings when it makes a blob, so a
// CRLF checkout on Windows and the LF checkout in CI give the same fingerprint for the same content, and the working tree
// gives the same fingerprint as the commit that stores it.
// "Code" = files that affect dod's build/test/lint result; docs, Markdown and the agent log are excluded (a rules change
// is covered by the evals gate). Working-tree edits and untracked files that are not ignored count: an untracked test
// class still runs in `mvn verify`.
import { execFileSync } from "node:child_process";
import { createHash } from "node:crypto";
import { copyFileSync, existsSync, lstatSync, mkdirSync, mkdtempSync, rmSync, statSync, utimesSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

// Exclude the agent log and docs directories, and any Markdown file, from the code fingerprint. dod.mjs's own output
// (target/dod/, the green marker included) never counts, even where target/ is not ignored.
const NOT_CODE = /(^|\/)(\.agent-log|docs)\/|\.md$|^target\/dod\//;
// Every commit appends to the agent log, so the review fingerprint leaves it out: only it, and only as an ordinary file.
const ORDINARY = "100644";
const isLog = ({ mode, path }) => path === ".agent-log/actions.jsonl" && mode === ORDINARY;
// What the tools write while they work: the log hook's buffer and dod.mjs's output. Untracked, it is not part of the work;
// once the index or a commit holds it, it counts like any other file.
const TOOL_OUTPUT = /^\.agent-log\/pending\.jsonl|^target\/dod\//;

const git = (root, args, options) =>
  execFileSync("git", ["-C", root, ...args], { encoding: "utf8", maxBuffer: 64 * 1024 * 1024, ...options });

const isFile = (path) => {
  try {
    return lstatSync(path).isFile();
  } catch {
    return false; // tracked but deleted from the working tree: absent, as in the commit that deletes it
  }
};

function digest(pairs) {
  const hash = createHash("sha256");
  for (const [path, blob] of pairs.sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0))) hash.update(`${path}\0${blob}\n`);
  return hash.digest("hex");
}

// The working tree as `git add -A` would store it: tracked and untracked files that are not ignored.
function workingTree(root, excluded) {
  const listed = git(root, ["ls-files", "-z", "--cached", "--others", "--exclude-standard"]);
  const paths = [...new Set(listed.split("\0").filter(Boolean))].filter((p) => !excluded.test(p) && isFile(join(root, p)));
  if (!paths.length) return [];
  const blobs = git(root, ["hash-object", "--stdin-paths"], { input: paths.join("\n") + "\n" }).trim().split("\n");
  return paths.map((path, i) => [path, blobs[i]]);
}

// Every entry of a commit or a tree: files, symlinks (120000) and submodule pointers (160000).
function treeEntries(root, rev, options) {
  return git(root, ["ls-tree", "-r", "-z", rev], options)
    .split("\0")
    .filter(Boolean)
    .map((entry) => {
      const tab = entry.indexOf("\t");
      const [mode, , blob] = entry.slice(0, tab).split(" ");
      return { mode, blob, path: entry.slice(tab + 1) };
    });
}

// The regular files among them (mode 100644 / 100755), without their modes.
const regularFiles = (entries, excluded) =>
  entries.filter(({ mode, path }) => mode.startsWith("100") && !excluded.test(path)).map(({ path, blob }) => [path, blob]);
const committedTree = (root, rev, excluded) => regularFiles(treeEntries(root, rev), excluded);

// The entries a commit of the working tree would hold. Git makes that tree itself, with `git add -A` on a copy of the
// index, so the modes (from the index where the disk has none, as on Windows), line endings, symlinks and submodules are
// its own answer, not a copy of its rules. New objects go to the same temporary folder: the index and the object store of
// the repository do not change. It throws when git cannot add the files, and the caller then has no fingerprint.
function storedEntries(root) {
  const paths = ["rev-parse", "--path-format=absolute", "--git-path", "index", "--git-path", "objects"];
  const [index, objects] = git(root, paths).trimEnd().split(/\r?\n/);
  const tmp = mkdtempSync(join(tmpdir(), "review-fingerprint-"));
  try {
    const [copy, added] = [join(tmp, "index"), join(tmp, "objects")];
    mkdirSync(added);
    if (existsSync(index)) {
      copyFileSync(index, copy);
      // Git compares the index's time with a file's to notice an edit in the same second as the last `git add`. Copying
      // keeps that time on Windows but not on Linux, so it is set back here.
      const { atime, mtime } = statSync(index);
      utimesSync(copy, atime, mtime);
    }
    const env = { ...process.env, GIT_INDEX_FILE: copy, GIT_OBJECT_DIRECTORY: added, GIT_ALTERNATE_OBJECT_DIRECTORIES: objects };
    const options = { env, stdio: ["ignore", "pipe", "pipe"] }; // git add warns about line endings on stderr
    git(root, ["-c", "core.safecrlf=false", "add", "-A"], options);
    const entries = treeEntries(root, git(root, ["write-tree"], options).trim(), options);
    const tracked = new Set(git(root, ["ls-files", "-z"]).split("\0"));
    return entries.filter(({ path }) => tracked.has(path) || !TOOL_OUTPUT.test(path));
  } finally {
    // Windows can hold a new file for a moment (a virus scanner, say), and a failed clean-up costs the fingerprint: retry.
    rmSync(tmp, { recursive: true, force: true, maxRetries: 10, retryDelay: 100 });
  }
}

// Until December 2026 the review fingerprint left out every mode, symlink and submodule, and all of .agent-log/.
// check-trajectory.mjs still compares the approvals recorded then with the trees in history. A tree holds the script that
// fingerprinted it, so these earlier versions of this file (git blob ids) mark the trees that keep the earlier rule. The
// list is closed, and only history may use it: pr-evidence.mjs refuses an open pull request that still holds one.
const THIS_FILE = "scripts/dod-fingerprint.mjs";
const EARLIER_VERSIONS = new Set([
  "856d138e2e33c3653417e59f3d6afcacfa889a72",
  "8b8cb3c977e6d12d95963cf1d862847b307a828c",
  "673f479102230a29ad222dbb489b510c8da889a0",
]);
const EARLIER_NOT_REVIEWED = /^\.agent-log\/|^target\/dod\//;
const holdsEarlierVersion = (entries) => entries.some(({ path, blob }) => path === THIS_FILE && EARLIER_VERSIONS.has(blob));

// An ordinary file counts by its path and blob id alone; any other entry by its mode too.
function reviewed(entries) {
  if (holdsEarlierVersion(entries)) return digest(regularFiles(entries, EARLIER_NOT_REVIEWED));
  return digest(entries.filter((e) => !isLog(e)).map(({ mode, path, blob }) => [path, mode === ORDINARY ? blob : `${blob}\0${mode}`]));
}

// The blob id of every file under the given paths (files or folders), in the working tree or in a commit: the inputs
// an evals record covers (scripts/eval-record.mjs, scripts/pr-evidence.mjs).
const under = (paths) => new RegExp(`^(?!(${paths.map((p) => p.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")).join("|")})(\\/|$))`);
export const blobsOf = (root, paths) => Object.fromEntries(workingTree(root, under(paths)).sort(([a], [b]) => (a < b ? -1 : 1)));
export const blobsAt = (root, rev, paths) => Object.fromEntries(committedTree(root, rev, under(paths)).sort(([a], [b]) => (a < b ? -1 : 1)));

export const codeFingerprint = (root) => digest(workingTree(root, NOT_CODE));
export const codeFingerprintAt = (root, rev) => digest(committedTree(root, rev, NOT_CODE));
export const treeFingerprint = (root) => reviewed(storedEntries(root));
export const treeFingerprintAt = (root, rev) => reviewed(treeEntries(root, rev));
export const earlierRuleAt = (root, rev) => holdsEarlierVersion(treeEntries(root, rev));

export const markerPath = (root) => join(root, "target", "dod", "last-green.json");
