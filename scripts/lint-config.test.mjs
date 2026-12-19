// The linters' configuration (ADR-0014): Error Prone and javac's lint warnings in the backend build, ESLint with the
// type-checked and template accessibility rules in the frontend's `ng lint`. Read as text, because this file runs in
// CI before `mvn verify` installs frontend/node_modules. Run: node --test scripts/lint-config.test.mjs
import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { test } from "node:test";
import { fileURLToPath } from "node:url";

const root = fileURLToPath(new URL("../", import.meta.url));
const read = (path) => (existsSync(join(root, path)) ? readFileSync(join(root, path), "utf8") : "");
// Commented-out configuration does not count.
const withoutXmlComments = (text) => text.replace(/<!--[\s\S]*?-->/g, "");
// Whole-line `//` comments only: a block-comment pattern would also match the `/*` and `*/` inside globs such as
// '**/*.ts'.
const withoutJsComments = (text) => text.replace(/^\s*\/\/.*$/gm, "");

// The <plugin> element that configures maven-compiler-plugin, or "".
function compilerPlugin(pom) {
  return [...pom.matchAll(/<plugin>([\s\S]*?)<\/plugin>/g)].map(([, body]) => body).find((body) => /<artifactId>maven-compiler-plugin<\/artifactId>/.test(body)) ?? "";
}

test("the compiler runs Error Prone with warnings as errors", () => {
  const plugin = compilerPlugin(withoutXmlComments(read("pom.xml")));
  assert.ok(plugin, "pom.xml configures maven-compiler-plugin");
  const processorPaths = /<annotationProcessorPaths>([\s\S]*?)<\/annotationProcessorPaths>/.exec(plugin)?.[1] ?? "";
  assert.match(
    processorPaths,
    /<groupId>com\.google\.errorprone<\/groupId>\s*<artifactId>error_prone_core<\/artifactId>/,
    "error_prone_core is on the annotation processor path",
  );
  const args = [...plugin.matchAll(/<arg>([^<]*)<\/arg>/g)].map(([, arg]) => arg.trim());
  // The flags Error Prone requires (its installation guide; the last one on JDK 21).
  for (const required of ["-XDcompilePolicy=simple", "--should-stop=ifError=FLOW", "-XDaddTypeAnnotationsToSymbol=true", "-Werror"]) {
    assert.ok(args.includes(required), `the compiler gets ${required} (args: ${args.join(" ")})`);
  }
  assert.ok(args.some((arg) => /^-Xplugin:ErrorProne(\s|$)/.test(arg)), "the compiler loads the Error Prone plugin");
  assert.ok(args.some((arg) => /^-Xlint:all(,|$)/.test(arg)), "javac's lint warnings are on");
  // Maven's own JVM runs javac in-process, so the JDK internals Error Prone uses are opened there.
  const jvm = read(".mvn/jvm.config").split(/\s+/).join(" ");
  const packages = ["api", "file", "main", "model", "parser", "processing", "tree", "util"];
  for (const pkg of packages) {
    assert.ok(jvm.includes(`--add-exports jdk.compiler/com.sun.tools.javac.${pkg}=ALL-UNNAMED`), `.mvn/jvm.config exports javac.${pkg}`);
  }
  for (const pkg of ["code", "comp"]) {
    assert.ok(jvm.includes(`--add-opens jdk.compiler/com.sun.tools.javac.${pkg}=ALL-UNNAMED`), `.mvn/jvm.config opens javac.${pkg}`);
  }
});

test("the frontend lint target covers TypeScript and templates with no warnings", () => {
  const angular = JSON.parse(read("frontend/angular.json") || "{}");
  const lint = angular.projects?.frontend?.architect?.lint;
  assert.equal(lint?.builder, "@angular-eslint/builder:lint", "frontend/angular.json has an angular-eslint lint target");
  assert.deepEqual(lint.options?.lintFilePatterns, ["src/**/*.ts", "src/**/*.html"], "it lints the TypeScript and the templates");
  assert.equal(lint.options?.maxWarnings, 0, "no warning is allowed");
  const config = withoutJsComments(read("frontend/eslint.config.mjs"));
  assert.ok(config, "frontend/eslint.config.mjs exists");
  for (const rules of ["recommendedTypeChecked", "tsRecommended", "templateRecommended", "templateAccessibility"]) {
    assert.match(config, new RegExp(`\\.configs\\.${rules}\\b`), `the config applies ${rules}`);
  }
  assert.match(config, /projectService:\s*true/, "the type-checked rules get type information");
  assert.match(config, /processInlineTemplates/, "inline templates are linted too");
});
