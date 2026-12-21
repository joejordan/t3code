// Adds or updates web catalog keys in every locale without reformatting the files, because
// `gt generate` rewrites whole catalogs here. Spec format: see the fork-workflow SKILL.md.
import * as NodeFS from "node:fs";
import * as NodePath from "node:path";

const [dir, specPath] = process.argv.slice(2);
if (!dir || !specPath) {
  console.error("Usage: node insert-i18n-keys.mjs <translations dir> <spec.json>");
  process.exit(2);
}
const { entries } = JSON.parse(NodeFS.readFileSync(specPath, "utf8"));
const keyLine = /^ {2}"([0-9a-f]{16})":/;

for (const file of NodeFS.readdirSync(dir).filter((name) => name.endsWith(".json"))) {
  const locale = NodePath.basename(file, ".json");
  const fullPath = NodePath.join(dir, file);
  const lines = NodeFS.readFileSync(fullPath, "utf8").split("\n");
  for (const entry of entries) {
    const value = entry.values?.[locale];
    if (typeof value !== "string") throw new Error(`${locale}: no value for ${entry.key}`);
    const line = `  "${entry.key}": ${JSON.stringify(value)},`;
    const existing = lines.findIndex((text) => keyLine.exec(text)?.[1] === entry.key);
    if (existing !== -1) {
      if (!/,\s*$/.test(lines[existing]) && !/"\s*$/.test(lines[existing])) {
        throw new Error(`${locale}: ${entry.key} spans several lines; edit it by hand`);
      }
      lines[existing] = lines[existing].trimEnd().endsWith(",") ? line : line.slice(0, -1);
      continue;
    }
    const anchor = entry.after
      ? lines.findIndex((text) => keyLine.exec(text)?.[1] === entry.after)
      : -1;
    if (anchor !== -1 && lines[anchor].trimEnd().endsWith(",")) {
      lines.splice(anchor + 1, 0, line);
      continue;
    }
    // Append before the closing brace: the old last entry gains a comma, the new one has none.
    const close = lines.findLastIndex((text) => text.trim() === "}");
    let last = close - 1;
    while (last >= 0 && lines[last].trim() === "") last -= 1;
    if (!lines[last].trimEnd().endsWith(",")) lines[last] = `${lines[last].trimEnd()},`;
    lines.splice(close, 0, line.slice(0, -1));
  }
  const text = lines.join("\n");
  JSON.parse(text);
  NodeFS.writeFileSync(fullPath, text);
  console.log(`${locale}: ok`);
}
