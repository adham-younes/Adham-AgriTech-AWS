#!/usr/bin/env node
/**
 * Reproducible repository scanner classifying every Supabase reference into:
 * - runtime: active application runtime code (src/)
 * - migration: recovery/schema metadata (database/ or migrations/)
 * - docs: Markdown documentation (*.md)
 * - test: test suites and fixtures (scripts/verify-*.cjs)
 * - unused: debug/test/legacy files (src/app/api/test-*, debug/*, migrations/*)
 *
 * Usage:
 *   node scripts/audit-supabase-refs.mjs
 *   node scripts/audit-supabase-refs.mjs --summary
 */
import { execSync } from "node:child_process"

const summaryOnly = process.argv.includes("--summary")

let files = []
try {
  const out = execSync(
    'rg -l -i "supabase" . --glob "!node_modules" --glob "!.next" --glob "!.git" --glob "!package-lock.json" --glob "!scripts/audit-supabase-refs.mjs"',
    { encoding: "utf8" }
  )
  files = out.split(/\r?\n/).filter(Boolean).map((f) => f.replace(/^\.\//, "")).sort()
} catch (error) {
  if (error.status === 1) {
    files = []
  } else {
    throw error
  }
}

const buckets = {
  runtime: [],
  migration: [],
  docs: [],
  test: [],
  unused: [],
}

for (const file of files) {
  if (file.endsWith(".md")) {
    buckets.docs.push(file)
  } else if (file.startsWith("database/") || file.startsWith("migrations/")) {
    buckets.migration.push(file)
  } else if (file.startsWith("scripts/verify-")) {
    buckets.test.push(file)
  } else if (
    /^src\/app\/api\/(?:test(?:-|\/)|debug\/|migrations\/|platform-test\/)/.test(file) ||
    file === "release-check.mjs"
  ) {
    buckets.unused.push(file)
  } else {
    buckets.runtime.push(file)
  }
}

console.log("=== Supabase Reference Audit ===")
for (const [category, list] of Object.entries(buckets)) {
  console.log(`${category}: ${list.length} files`)
  if (!summaryOnly && list.length > 0) {
    for (const item of list) console.log(`  - ${item}`)
  }
}
console.log(`total: ${files.length} files`)
