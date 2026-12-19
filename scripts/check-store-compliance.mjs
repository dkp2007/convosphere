import { existsSync, readFileSync, readdirSync, statSync } from "node:fs";
import path from "node:path";
import process from "node:process";

const root = process.cwd();
const manifestPath = path.join(root, "docs", "store-compliance-manifest.json");
const packagePath = path.join(root, "package.json");
const migrationsPath = path.join(root, "supabase", "migrations");
const storeDisclosurePath = path.join(root, "public", "store-data-disclosures.html");
const privacyPolicyPath = path.join(root, "public", "privacy-policy.html");

function fail(message) {
  failures.push(message);
}

function readJson(filePath) {
  return JSON.parse(readFileSync(filePath, "utf8"));
}

function normalizeMap(value) {
  return Object.fromEntries(Object.entries(value ?? {}).sort(([a], [b]) => a.localeCompare(b)));
}

function diffKeys(current, expected) {
  const currentKeys = new Set(Object.keys(current));
  const expectedKeys = new Set(Object.keys(expected));
  return {
    added: [...currentKeys].filter((key) => !expectedKeys.has(key)).sort(),
    removed: [...expectedKeys].filter((key) => !currentKeys.has(key)).sort(),
  };
}

function collectSourceFiles(entries) {
  const files = [];
  const ignoredDirs = new Set(["node_modules", "dist", ".git", ".netlify", ".vscode", ".claude"]);
  const allowedExtensions = new Set([".ts", ".tsx", ".js", ".jsx", ".mjs", ".json", ".html", ".sql"]);

  for (const entry of entries) {
    const target = path.join(root, entry);
    if (!existsSync(target)) continue;
    const stat = statSync(target);
    if (stat.isFile()) {
      files.push(target);
      continue;
    }
    const stack = [target];
    while (stack.length > 0) {
      const current = stack.pop();
      const currentStat = statSync(current);
      if (currentStat.isDirectory()) {
        if (ignoredDirs.has(path.basename(current))) continue;
        for (const child of readdirSync(current)) {
          stack.push(path.join(current, child));
        }
        continue;
      }
      if (allowedExtensions.has(path.extname(current))) {
        files.push(current);
      }
    }
  }
  return files;
}

function checkTextIncludes(label, text, keywords) {
  const haystack = text.toLowerCase();
  for (const keyword of keywords) {
    if (!haystack.includes(String(keyword).toLowerCase())) {
      fail(`${label} is missing required disclosure keyword: ${keyword}`);
    }
  }
}

const failures = [];

if (!existsSync(manifestPath)) {
  fail("Missing docs/store-compliance-manifest.json.");
} else {
  const manifest = readJson(manifestPath);
  const pkg = readJson(packagePath);
  const runtimeDependencies = normalizeMap(pkg.dependencies);
  const trackedDependencies = normalizeMap(manifest.trackedDependencies);

  const dependencyDiff = diffKeys(runtimeDependencies, trackedDependencies);
  if (dependencyDiff.added.length > 0) {
    fail(`New runtime dependencies need store disclosure review: ${dependencyDiff.added.join(", ")}`);
  }
  if (dependencyDiff.removed.length > 0) {
    fail(`Tracked runtime dependencies were removed; update compliance manifest: ${dependencyDiff.removed.join(", ")}`);
  }
  for (const [name, version] of Object.entries(runtimeDependencies)) {
    if (trackedDependencies[name] && trackedDependencies[name] !== version) {
      fail(`Runtime dependency version changed for ${name}: package.json has ${version}, manifest has ${trackedDependencies[name]}`);
    }
  }

  const migrationText = existsSync(migrationsPath)
    ? collectSourceFiles(["supabase/migrations"]).map((file) => readFileSync(file, "utf8")).join("\n")
    : "";
  const schemaTables = [...migrationText.matchAll(/create table if not exists public\.([A-Za-z0-9_]+)/g)].map((match) => match[1]).sort();
  const trackedTables = [...(manifest.trackedSupabaseTables ?? [])].sort();
  const tableDiff = diffKeys(
    Object.fromEntries(schemaTables.map((table) => [table, true])),
    Object.fromEntries(trackedTables.map((table) => [table, true]))
  );
  if (tableDiff.added.length > 0) {
    fail(`New Supabase tables need Apple/Google disclosure review: ${tableDiff.added.join(", ")}`);
  }
  if (tableDiff.removed.length > 0) {
    fail(`Tracked Supabase tables no longer exist; update compliance manifest: ${tableDiff.removed.join(", ")}`);
  }

  const reviewCadenceDays = Number(manifest.reviewCadenceDays ?? 90);
  const reviewedAt = Date.parse(`${manifest.lastReviewed}T00:00:00Z`);
  if (!Number.isFinite(reviewedAt)) {
    fail("Manifest lastReviewed must be an ISO date like 2026-05-17.");
  } else {
    const ageDays = Math.floor((Date.now() - reviewedAt) / 86400000);
    if (ageDays > reviewCadenceDays) {
      fail(`Store compliance review is ${ageDays} days old; refresh Apple privacy labels and Google Play Data safety.`);
    }
  }

  const storeDisclosure = readFileSync(storeDisclosurePath, "utf8");
  const privacyPolicy = readFileSync(privacyPolicyPath, "utf8");
  checkTextIncludes("Store data disclosure page", storeDisclosure, manifest.publicDisclosureMustMention ?? []);

  const sourceText = collectSourceFiles(["src", "supabase", "server", "public", "package.json"])
    .map((file) => readFileSync(file, "utf8"))
    .join("\n");

  for (const signal of manifest.codeSignals ?? []) {
    const missingPatterns = signal.patterns.filter((pattern) => !sourceText.includes(pattern));
    if (missingPatterns.length > 0) {
      fail(`Compliance signal ${signal.id} is stale; source no longer contains: ${missingPatterns.join(", ")}`);
      continue;
    }
    checkTextIncludes(`Store disclosure for ${signal.id}`, storeDisclosure, signal.storeDisclosureKeywords ?? []);
    checkTextIncludes(`Privacy policy for ${signal.id}`, privacyPolicy, signal.privacyPolicyKeywords ?? []);
  }
}

if (failures.length > 0) {
  console.error("Store compliance check failed:");
  for (const item of failures) {
    console.error(`- ${item}`);
  }
  console.error("\nUpdate docs/store-compliance-manifest.json, public/store-data-disclosures.html, and public/privacy-policy.html before release.");
  process.exit(1);
}

console.log("Store compliance check passed: disclosures match tracked SDKs, data tables, and privacy-sensitive code signals.");
