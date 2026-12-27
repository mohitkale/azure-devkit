#!/usr/bin/env node
// Checks that the guidance stays current and that the published metadata agrees.
const fs = require("fs");
const path = require("path");

const ROOT = path.join(__dirname, "..");
const read = relativePath => fs.readFileSync(path.join(ROOT, relativePath), "utf8");

let pass = 0, fail = 0;
function check(name, problems) {
  if (problems.length === 0) {
    console.log(`PASS ${name}`);
    pass++;
  } else {
    console.log(`FAIL ${name}: ${problems.join("; ")}`);
    fail++;
  }
}

function markdownFiles(directory) {
  return fs.readdirSync(path.join(ROOT, directory), { withFileTypes: true }).flatMap(entry => {
    const relativePath = path.join(directory, entry.name);
    if (entry.isDirectory()) return markdownFiles(relativePath);
    return entry.name.endsWith(".md") ? [relativePath] : [];
  });
}

const guidance = ["skills", "agents", "commands", "reference"].flatMap(markdownFiles);
const retired = [
  ["Node.js 20", /NODE[:|]20|"~20"/i],
  [".NET 8 or 9", /net[89]\.0|DOTNETCORE[:|][89]/i],
  ["Python file-based Functions model", /"scriptFile"/],
  ["classic administrator flag", /--include-classic-administrators/],
  ["role that does not exist", /Website Reader|Cosmos DB Account Contributor/],
  ["WEBSITES_PORT set for a built-in runtime", /WEBSITES_PORT=\d/]
];
check("guidance has no retired versions, flags, or roles", guidance.flatMap(file =>
  retired.filter(([, pattern]) => pattern.test(read(file))).map(([label]) => `${file}: ${label}`)));

// The API version table is the source. The agent's table and every example must match it.
const tableOf = file => Object.fromEntries(
  [...read(file).matchAll(/^\| `(Microsoft\.[^`]+)` \| `([^`]+)` \|$/gm)].map(match => [match[1], match[2]]));
const pinned = tableOf("skills/bicep-template/SKILL.md");
const agentTable = tableOf("agents/bicep-author.md");
check("the Bicep skill and agent pin the same API versions",
  Object.keys(pinned).length > 0 && JSON.stringify(pinned) === JSON.stringify(agentTable) ? [] : ["the tables differ or are empty"]);
check("Bicep examples use the pinned API versions", guidance.flatMap(file =>
  [...read(file).matchAll(/'(Microsoft\.[\w.\/]+)@([\w-]+)'/g)]
    .filter(([, type, version]) => pinned[type] && pinned[type] !== version)
    .map(([, type, version]) => `${file}: ${type}@${version}`)));

const manifest = JSON.parse(read(".claude-plugin/plugin.json"));
const listing = JSON.parse(read(".claude-plugin/marketplace.json")).plugins[0];
const changelogVersion = read("CHANGELOG.md").match(/^## \[([^\]]+)\]/m)[1];
check("version matches in both manifests and the changelog",
  new Set([manifest.version, listing.version, changelogVersion]).size === 1 ? [] : [`${manifest.version}, ${listing.version}, ${changelogVersion}`]);
check("description matches in both manifests", manifest.description === listing.description ? [] : ["they differ"]);

console.log(`\n${pass} passed, ${fail} failed`);
process.exit(fail > 0 ? 1 : 0);
