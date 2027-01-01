import assert from "node:assert/strict";
import { existsSync, readdirSync, readFileSync } from "node:fs";
import path from "node:path";
import test from "node:test";
import { fileURLToPath } from "node:url";
import ts from "typescript";

const root = fileURLToPath(new URL("../", import.meta.url));

function workspace(folder, sources) {
  const dir = path.join(root, folder);
  const manifest = JSON.parse(readFileSync(path.join(dir, "package.json"), "utf8"));
  return {
    dir,
    sources,
    name: manifest.name,
    dependencies: { ...manifest.dependencies, ...manifest.peerDependencies },
  };
}

const web = workspace("apps/web", ["*", "src", "server", "scripts"]);
const mobile = workspace("apps/mobile", ["*", "app", "src", "__tests__"]);
const packages = readdirSync(path.join(root, "packages"), { withFileTypes: true })
  .filter(
    (entry) =>
      entry.isDirectory() && existsSync(path.join(root, "packages", entry.name, "package.json")),
  )
  .map((entry) => workspace(`packages/${entry.name}`, ["src"]));
const apps = [web, mobile];

function allowed(owner, file, specifier) {
  const isApp = apps.includes(owner);
  if (isApp && specifier.startsWith("@/")) {
    specifier = path.join(owner.dir, "src", specifier.slice(2));
  }
  if (owner === web && specifier.startsWith("@server/")) {
    specifier = path.join(owner.dir, "server", specifier.slice(8));
  }
  if (specifier.startsWith(".") || path.isAbsolute(specifier)) {
    const target = path.resolve(owner.dir, path.dirname(file), specifier);
    return target.startsWith(owner.dir + path.sep);
  }

  const name = specifier
    .split("/")
    .slice(0, specifier.startsWith("@") ? 2 : 1)
    .join("/");
  if (apps.some((app) => name === app.name)) return false;
  const shared = packages.some((pkg) => pkg.name === name);
  if (shared || name.startsWith("@gamestackr/")) {
    return shared && specifier === name && Object.hasOwn(owner.dependencies, name);
  }
  return isApp || Object.hasOwn(owner.dependencies, name);
}

function violations(owner, file, code) {
  const invalid = [];
  function visit(node) {
    let ref;
    if (ts.isImportDeclaration(node) || ts.isExportDeclaration(node)) ref = node.moduleSpecifier;
    else if (ts.isImportTypeNode(node)) ref = node.argument.literal;
    else if (ts.isExternalModuleReference(node)) ref = node.expression;
    else if (
      ts.isCallExpression(node) &&
      (node.expression.kind === ts.SyntaxKind.ImportKeyword ||
        (ts.isIdentifier(node.expression) && node.expression.text === "require"))
    ) {
      ref = node.arguments[0];
    }
    if (ref && ts.isStringLiteralLike(ref) && !allowed(owner, file, ref.text)) {
      invalid.push(ref.text);
    }
    ts.forEachChild(node, visit);
  }
  visit(ts.createSourceFile(file, code, ts.ScriptTarget.Latest));
  return invalid;
}

function sourceFiles(owner) {
  return ts.sys.readDirectory(
    owner.dir,
    [".ts", ".tsx", ".mjs", ".js", ".jsx", ".mts", ".cts", ".cjs"],
    ["**/node_modules"],
    owner.sources,
  );
}

test("les points d’entrée en racine et les modules imbriqués sont contrôlés", () => {
  const files = sourceFiles(web);
  for (const file of ["vite.config.ts", "server.mjs", "src/api/queries.ts"]) {
    assert.ok(files.includes(path.join(web.dir, file)), file);
  }
  assert.ok(sourceFiles(mobile).includes(path.join(mobile.dir, "jest.setup.ts")));
});

for (const owner of [...apps, ...packages]) {
  test(`dépendances de ${owner.name}`, () => {
    const files = sourceFiles(owner);
    assert.ok(files.length, "Aucune source à contrôler");
    const invalid = files.flatMap((file) =>
      violations(owner, path.relative(owner.dir, file), readFileSync(file, "utf8")).map(
        (ref) => `${path.relative(root, file)} → ${ref}`,
      ),
    );
    assert.deepEqual(invalid, [], "Utiliser une dépendance déclarée et son entrée publique");
  });
}

test("les imports locaux et les packages publics déclarés sont autorisés", () => {
  assert.deepEqual(
    violations(
      web,
      "src/routes/a.tsx",
      `
    import { api } from "@/api/queries";
    export { helper } from "../lib/helper";
    import type { Game } from "@gamestackr/api-types";
    const example = 'import("mobile")';
    // import "@gamestackr/utils/src/index";
  `,
    ),
    [],
  );
});

test("les imports de types, réexports et chargements dynamiques respectent les frontières", () => {
  assert.deepEqual(
    violations(
      mobile,
      "app/index.tsx",
      `
    import type { Client } from "../../web/src/api/client";
    export * from "@gamestackr/api-client/src/hooks";
    const app = import("web");
    const utils = require("../../../packages/utils");
    type Secret = import("@/../../web/server/secret").Key;
  `,
    ),
    [
      "../../web/src/api/client",
      "@gamestackr/api-client/src/hooks",
      "web",
      "../../../packages/utils",
      "@/../../web/server/secret",
    ],
  );
});

test("un package partagé ne dépend pas des apps ou de dépendances non déclarées", () => {
  const shared = { dir: path.join(root, "packages/shared"), dependencies: {} };
  assert.deepEqual(
    violations(
      shared,
      "src/index.ts",
      `
    import "@/api/client";
    import "@server/cache";
    import "mobile/src/app";
    export * from "@gamestackr/utils";
    import "react-native";
  `,
    ),
    ["@/api/client", "@server/cache", "mobile/src/app", "@gamestackr/utils", "react-native"],
  );
});
