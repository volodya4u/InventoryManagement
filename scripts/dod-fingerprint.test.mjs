// Unit tests for scripts/dod-fingerprint.mjs. Run: node --test scripts/dod-fingerprint.test.mjs
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { createHash } from "node:crypto";
import { chmodSync, mkdirSync, mkdtempSync, readFileSync, rmSync, unlinkSync, utimesSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { after, test } from "node:test";
import { fileURLToPath } from "node:url";
import { codeFingerprint, codeFingerprintAt, treeFingerprint, treeFingerprintAt } from "./dod-fingerprint.mjs";

const tmp = mkdtempSync(join(tmpdir(), "dod-fingerprint-"));
after(() => rmSync(tmp, { recursive: true, force: true }));

const git = (root, ...args) => execFileSync("git", ["-C", root, "-c", "user.email=t@t", "-c", "user.name=t", ...args]);

function repo(name) {
  const root = join(tmp, name);
  mkdirSync(join(root, "src"), { recursive: true });
  mkdirSync(join(root, "docs"), { recursive: true });
  mkdirSync(join(root, ".agent-log"), { recursive: true });
  writeFileSync(join(root, "src", "App.java"), "class App {}\n");
  writeFileSync(join(root, "docs", "notes.md"), "# notes\n");
  writeFileSync(join(root, "AGENTS.md"), "# rules\n");
  writeFileSync(join(root, ".agent-log", "actions.jsonl"), '{"event":"x"}\n');
  writeFileSync(join(root, ".gitignore"), "target/\n");
  git(root, "init", "-q");
  git(root, "add", "-A");
  git(root, "commit", "-qm", "init");
  return root;
}

test("the fingerprint is stable for unchanged code", () => {
  const root = repo("stable");
  assert.equal(codeFingerprint(root), codeFingerprint(root));
});

test("a code change moves the fingerprint, uncommitted too", () => {
  const root = repo("code");
  const before = codeFingerprint(root);
  writeFileSync(join(root, "src", "App.java"), "class App { int x; }\n"); // not committed
  assert.notEqual(codeFingerprint(root), before);
});

test("a docs, .md or agent-log change does not move the fingerprint", () => {
  const root = repo("docs");
  const before = codeFingerprint(root);
  writeFileSync(join(root, "docs", "notes.md"), "# changed\n");
  writeFileSync(join(root, "AGENTS.md"), "# changed rules\n");
  writeFileSync(join(root, ".agent-log", "actions.jsonl"), '{"event":"y"}\n{"event":"z"}\n');
  assert.equal(codeFingerprint(root), before);
});

test("an untracked code file moves the fingerprint, an ignored one does not", () => {
  const root = repo("untracked");
  const before = codeFingerprint(root);
  mkdirSync(join(root, "target"), { recursive: true });
  writeFileSync(join(root, "target", "Built.class"), "bytes"); // ignored build output
  assert.equal(codeFingerprint(root), before);
  writeFileSync(join(root, "src", "NewTest.java"), "class NewTest {}\n"); // never git add-ed, but mvn verify runs it
  assert.notEqual(codeFingerprint(root), before);
});

test("dod's own output never moves the fingerprint, even where target/ is not ignored", () => {
  const root = repo("marker");
  writeFileSync(join(root, ".gitignore"), ""); // no ignore rules at all
  git(root, "commit", "-qam", "drop ignores");
  const before = codeFingerprint(root);
  const reviewed = treeFingerprint(root);
  mkdirSync(join(root, "target", "dod"), { recursive: true });
  writeFileSync(join(root, "target", "dod", "last-green.json"), '{"fingerprint":"x"}\n');
  writeFileSync(join(root, "target", "dod", "1.log"), "output\n");
  assert.equal(codeFingerprint(root), before);
  assert.equal(treeFingerprint(root), reviewed);
});

test("the working tree and the commit of the same content give the same fingerprint", () => {
  const root = repo("commit");
  writeFileSync(join(root, "src", "Feature.java"), "class Feature {}\n");
  const working = codeFingerprint(root);
  const reviewed = treeFingerprint(root);
  git(root, "add", "-A");
  git(root, "commit", "-qm", "feature");
  assert.equal(codeFingerprintAt(root, "HEAD"), working);
  assert.equal(treeFingerprintAt(root, "HEAD"), reviewed);
  assert.notEqual(codeFingerprintAt(root, "HEAD~1"), working);
});

test("a CRLF working copy matches its LF commit, as a Windows checkout matches CI", () => {
  const root = repo("crlf");
  git(root, "config", "core.autocrlf", "true");
  writeFileSync(join(root, "src", "App.java"), "class App {\r\n}\r\n"); // what autocrlf checks out on Windows
  git(root, "add", "-A");
  git(root, "commit", "-qm", "crlf");
  assert.equal(codeFingerprint(root), codeFingerprintAt(root, "HEAD"));
});

test("a deleted file is absent, as in the commit that deletes it", () => {
  const root = repo("deleted");
  unlinkSync(join(root, "src", "App.java")); // not staged yet
  const working = codeFingerprint(root);
  git(root, "rm", "-q", "--cached", "src/App.java");
  git(root, "commit", "-qm", "delete");
  assert.equal(codeFingerprintAt(root, "HEAD"), working);
});

test("the review fingerprint covers docs but not the agent log", () => {
  const root = repo("review");
  const before = treeFingerprint(root);
  writeFileSync(join(root, ".agent-log", "actions.jsonl"), '{"event":"y"}\n');
  assert.equal(treeFingerprint(root), before);
  writeFileSync(join(root, "docs", "notes.md"), "# changed\n");
  assert.notEqual(treeFingerprint(root), before);
});

// The review fingerprint covers every entry of the tree but the agent log (openspec change review-fingerprint-gaps).

// Make a change after an approval, commit it, and say whether the review fingerprint moved. The working tree must give
// the fingerprint of the commit that stores it, before and after.
function moves(root, change) {
  const approved = treeFingerprintAt(root, "HEAD");
  assert.equal(treeFingerprint(root), approved, "the working tree starts as the approved commit");
  change();
  const working = treeFingerprint(root);
  git(root, "add", "-A");
  git(root, "commit", "-qm", "after the approval");
  assert.equal(treeFingerprintAt(root, "HEAD"), working, "the working tree and the commit that stores it agree");
  return working !== approved;
}

// Stage a symlink through the index, then check it out: a real link where the system has them, else a plain file that
// git still knows as a link (core.symlinks=false, the default on Windows).
function link(root, path, target) {
  const blob = execFileSync("git", ["-C", root, "hash-object", "-w", "--stdin"], { input: target, encoding: "utf8" }).trim();
  git(root, "update-index", "--add", "--cacheinfo", `120000,${blob},${path}`);
  git(root, "checkout-index", "-f", path);
}

// On Windows the disk has no executable bit, so it is set in the index; elsewhere the file itself must carry it too.
function makeExecutable(root, path) {
  git(root, "update-index", "--chmod=+x", path);
  chmodSync(join(root, path), 0o755);
}

test("a symlink moves the review fingerprint", () => {
  const root = repo("symlink");
  assert.ok(moves(root, () => link(root, "src/Linked.java", "App.java")), "a symlink added after the approval is not seen");
});

test("a submodule pointer moves the review fingerprint", () => {
  const root = repo("submodule");
  const library = join(root, "library");
  const commit = (message) => git(library, "commit", "-q", "--allow-empty", "-m", message);
  const add = () => {
    mkdirSync(library);
    git(library, "init", "-q");
    commit("one");
  };
  assert.ok(moves(root, add), "a submodule added after the approval is not seen");
  assert.ok(moves(root, () => commit("two")), "a submodule moved after the approval is not seen");
});

test("an executable bit moves the review fingerprint", () => {
  const root = repo("executable");
  assert.ok(moves(root, () => makeExecutable(root, "src/App.java")), "a mode changed after the approval is not seen");
});

test("only the log itself stays out of the review fingerprint", () => {
  const root = repo("agent-log-folder");
  writeFileSync(join(root, ".gitignore"), "target/\n.agent-log/pending.jsonl*\n");
  git(root, "commit", "-qam", "ignore the buffer");
  const write = (name, text) => () => writeFileSync(join(root, ".agent-log", name), text);
  assert.ok(moves(root, write("README.md", "# log\n")), "a file added next to the log is not seen");
  assert.ok(moves(root, write("README.md", "# changed\n")), "a file changed next to the log is not seen");
  assert.ok(!moves(root, write("actions.jsonl", '{"event":"y"}\n')), "the log itself must not move the fingerprint");
  const reviewed = treeFingerprint(root);
  write("pending.jsonl", '{"event":"z"}\n')();
  assert.equal(treeFingerprint(root), reviewed, "the ignored buffer must not move the fingerprint");
});

test("tool output counts once a commit stores it", () => {
  const root = repo("stored-output");
  const reviewed = treeFingerprint(root);
  writeFileSync(join(root, ".agent-log", "pending.jsonl"), '{"event":"z"}\n');
  mkdirSync(join(root, "target", "dod"), { recursive: true });
  writeFileSync(join(root, "target", "dod", "last-green.json"), "{}\n");
  assert.equal(treeFingerprint(root), reviewed, "untracked output of the tools must not move the fingerprint");
  const store = (path) => {
    const before = treeFingerprintAt(root, "HEAD");
    git(root, "add", "-f", path);
    git(root, "commit", "-qm", `store ${path}`);
    assert.equal(treeFingerprint(root), treeFingerprintAt(root, "HEAD"));
    return treeFingerprintAt(root, "HEAD") !== before;
  };
  assert.ok(store(".agent-log/pending.jsonl"), "a committed buffer is not seen");
  assert.ok(store("target/dod/last-green.json"), "a committed dod file is not seen");
  assert.ok(moves(root, () => makeExecutable(root, ".agent-log/actions.jsonl")), "an executable log is not seen");
  assert.ok(moves(root, () => link(root, ".agent-log/actions.jsonl", "elsewhere")), "a log replaced by a symlink is not seen");
});

// The digest of the given [path, blob] lines, as every version of the script has computed it for ordinary files.
const digestOf = (lines) => createHash("sha256").update(lines.map(([path, blob]) => `${path}\0${blob}\n`).join("")).digest("hex");

// A commit of exactly these [mode, blob, path] entries. The blobs need not exist: a fingerprint reads only their ids.
function commitOf(root, entries) {
  git(root, "read-tree", "--empty");
  for (const [mode, blob, path] of entries) git(root, "update-index", "--add", "--cacheinfo", `${mode},${blob},${path}`);
  const tree = String(git(root, "write-tree", "--missing-ok")).trim();
  return String(git(root, "commit-tree", "-m", "synthetic", tree)).trim();
}

const BLOB = (digit) => digit.repeat(40);

test("a tree of ordinary files keeps the digest it always had", () => {
  const root = repo("ordinary");
  const commit = commitOf(root, [
    ["100644", BLOB("1"), ".agent-log/actions.jsonl"],
    ["100644", BLOB("2"), "docs/notes.md"],
    ["100644", BLOB("3"), "src/App.java"],
  ]);
  assert.equal(treeFingerprintAt(root, commit), digestOf([["docs/notes.md", BLOB("2")], ["src/App.java", BLOB("3")]]));
});

test("a tree reviewed under the earlier rule keeps its fingerprint", () => {
  const root = repo("earlier-rule");
  // The versions of scripts/dod-fingerprint.mjs in this repository's history before the rule changed.
  const versions = ["856d138e2e33c3653417e59f3d6afcacfa889a72", "8b8cb3c977e6d12d95963cf1d862847b307a828c", "673f479102230a29ad222dbb489b510c8da889a0"];
  const tree = (script) =>
    commitOf(root, [
      ["100644", BLOB("1"), ".agent-log/README.md"],
      ["100644", BLOB("2"), ".agent-log/actions.jsonl"],
      ["100755", BLOB("3"), ".githooks/pre-commit"],
      ["100644", script, "scripts/dod-fingerprint.mjs"],
    ]);
  const earlier = (script) => digestOf([[".githooks/pre-commit", BLOB("3")], ["scripts/dod-fingerprint.mjs", script]]);
  for (const version of versions) assert.equal(treeFingerprintAt(root, tree(version)), earlier(version), `version ${version}`);
  // Any other version of the script gets the full rule.
  assert.notEqual(treeFingerprintAt(root, tree(BLOB("4"))), earlier(BLOB("4")));
});

// Real approvals: the head commit of each pull request, as merged. CI's harness job has a shallow clone without them.
const project = join(dirname(fileURLToPath(import.meta.url)), "..");
const HEADS = { 178: "25552f6c59c96c86aa637f78b849480f4615bd75", 179: "c9cda0f7e84e4bf48cfca98a883a7787dabbb2e2", 180: "1a4865349b594287cf1feae08315eb2a4c426f0b" };
const inHistory = (commit) => {
  try {
    execFileSync("git", ["-C", project, "cat-file", "-e", `${commit}^{commit}`], { stdio: "ignore" });
    return true;
  } catch {
    return false;
  }
};
const needsHistory = Object.values(HEADS).every(inHistory) ? false : "the clone does not hold the merged pull requests";

test("the recorded approvals of merged pull requests still match", { skip: needsHistory }, () => {
  const approved = new Set();
  for (const line of readFileSync(join(project, ".agent-log", "actions.jsonl"), "utf8").split("\n")) {
    if (line.includes('"verdict":"APPROVE"')) approved.add(JSON.parse(line).tree);
  }
  for (const [pull, head] of Object.entries(HEADS)) {
    assert.ok(approved.has(treeFingerprintAt(project, head)), `pull request ${pull}: no recorded approval has the fingerprint of ${head}`);
  }
});

test("reading the working tree changes neither the index nor the object store", () => {
  const root = repo("read-only");
  writeFileSync(join(root, "src", "New.java"), "class New {}\n"); // untracked, so git add would store it
  const state = () => [readFileSync(join(root, ".git", "index"), "base64"), String(git(root, "count-objects", "-v"))];
  const before = state();
  treeFingerprint(root);
  assert.deepEqual(state(), before);
});

// Guards the index's time on its copy. Windows keeps it on every copy, so only a run on Linux or macOS can fail here.
test("an edit of the same length in the same second as the last git add is seen", () => {
  const root = repo("same-second");
  git(root, "config", "core.trustctime", "false"); // else git may notice the edit by the file's change time
  const file = join(root, "src", "App.java");
  const second = new Date(Date.now() - 60_000);
  const write = (text) => {
    writeFileSync(file, text);
    utimesSync(file, second, second);
  };
  write("class Aaa {}\n");
  git(root, "commit", "-qam", "same second");
  utimesSync(join(root, ".git", "index"), second, second);
  const before = treeFingerprint(root);
  write("class Bbb {}\n");
  assert.notEqual(treeFingerprint(root), before);
});

test("a folder git cannot add gives no fingerprint instead of being skipped", () => {
  const root = repo("unborn");
  mkdirSync(join(root, "nested"));
  git(join(root, "nested"), "init", "-q"); // a repository without a commit: there is no pointer to store
  writeFileSync(join(root, "nested", "Hidden.java"), "class Hidden {}\n");
  assert.throws(() => treeFingerprint(root), /nested/);
});
