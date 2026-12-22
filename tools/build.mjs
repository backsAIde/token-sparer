// Bundles the server into one file for the plugin (plugins are installed by git clone, without
// npm install) and writes the licence texts of every bundled package to plugin/dist/THIRD-PARTY-NOTICES.
import { build } from "esbuild";
import { existsSync, readFileSync, readdirSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";

const ergebnis = await build({
  entryPoints: ["src/server.ts"],
  bundle: true,
  platform: "node",
  format: "esm",
  target: "node20",
  outfile: "plugin/dist/server.mjs",
  legalComments: "none",
  metafile: true,
  banner: { js: "import { createRequire } from 'node:module'; const require = createRequire(import.meta.url);" },
});

// Package roots of all bundled inputs, read from node_modules paths.
const pakete = new Set();
for (const eingabe of Object.keys(ergebnis.metafile.inputs)) {
  const teile = eingabe.split("/");
  const i = teile.lastIndexOf("node_modules");
  if (i < 0) continue;
  const name = teile[i + 1].startsWith("@") ? teile.slice(i + 1, i + 3).join("/") : teile[i + 1];
  pakete.add(join(...teile.slice(0, i + 1), name));
}

const abschnitte = [];
for (const ordner of [...pakete].sort((a, b) => (a < b ? -1 : 1))) {
  const pkg = JSON.parse(readFileSync(join(ordner, "package.json"), "utf8"));
  const datei = readdirSync(ordner).sort().find((f) => /^(licen[cs]e|copying)(\.|$)/i.test(f));
  const text = datei ? readFileSync(join(ordner, datei), "utf8").trim() : `License: ${pkg.license ?? "unknown"}`;
  abschnitte.push(`${pkg.name} ${pkg.version} (${pkg.license ?? "unknown"})\n${"-".repeat(60)}\n${text}`);
}
if (!existsSync(dirname("plugin/dist/THIRD-PARTY-NOTICES.txt"))) throw new Error("plugin/dist missing");
writeFileSync(
  "plugin/dist/THIRD-PARTY-NOTICES.txt",
  "tokenspAIre bundles the following packages in dist/server.mjs.\n\n" + abschnitte.join("\n\n\n") + "\n",
);
console.log(`plugin/dist/server.mjs built, ${pakete.size} bundled packages listed in plugin/dist/THIRD-PARTY-NOTICES.txt`);
