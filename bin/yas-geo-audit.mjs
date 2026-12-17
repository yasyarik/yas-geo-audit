#!/usr/bin/env node
import { auditUrl } from "../src/audit.mjs";

const args = process.argv.slice(2);
const url = args.find((a) => !a.startsWith("--"));
const asJson = args.includes("--json");
const asMd = args.includes("--markdown");
const minScoreIdx = args.indexOf("--min-score");
const minScore = minScoreIdx !== -1 ? Number(args[minScoreIdx + 1]) : null;

if (!url || args.includes("--help") || args.includes("-h")) {
  console.log(`yas-geo-audit — Free AI Search (GEO) & Technical SEO CLI by YAS (https://yas.ooo)

Usage:
  npx yas-geo-audit <url> [--json] [--markdown] [--min-score <0-100>]

Examples:
  npx yas-geo-audit https://yas.ooo
  npx yas-geo-audit https://example.com --json
  npx yas-geo-audit https://example.com --min-score 80`);
  process.exit(url ? 0 : 1);
}

try {
  const r = await auditUrl(url);

  if (asJson) {
    console.log(JSON.stringify(r, null, 2));
  } else if (asMd) {
    console.log([
      `# YAS AI Visibility & GEO Audit — ${r.url}`,
      `- **AI Readiness Score:** **${r.score.total}/100** (Access ${r.score.access}/25 · Readability ${r.score.readability}/25 · Content ${r.score.content}/25 · Tech ${r.score.tech}/25)`,
      `- **6 AI Bots:** ${r.aiAssistants.map((a) => `${a.name}: ${a.allowed ? "Allowed" : "Blocked"}`).join(" | ")}`,
      `- **Discovery:** robots.txt=${r.files.robotsFound ? "OK" : "Missing"} · llms.txt=${r.files.llmsFound ? "OK" : "Missing"} · sitemap=${r.files.sitemapFound ? "OK" : "Missing"}`,
      `- **Schema JSON-LD:** ${r.schema.types.join(", ") || "None"}`,
      `- **SSR Raw Words:** ${r.ssr.rawWords} · **TTFB:** ${r.perf.ttfbMs} ms`,
      ...(r.fixes.length ? ["", "## Priority Fixes", ...r.fixes.map((f) => `- ${f}`)] : ["", "✓ No high-impact GEO issues detected."]),
      "",
      "_Audited with [yas-geo-audit](https://yas.ooo) — Free deep 6-AI citation check at https://geo.yas.ooo/scan_",
    ].join("\n"));
  } else {
    console.log(`\nYAS AI Visibility & GEO Audit — ${r.url}`);
    console.log(`━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━`);
    console.log(`AI Readiness Score : ${r.score.total}/100  (Access ${r.score.access}/25 · Readability ${r.score.readability}/25 · Content ${r.score.content}/25 · Tech ${r.score.tech}/25)`);
    console.log(`6 AI Assistants    : ${r.aiAssistants.map((a) => `${a.name} ${a.allowed ? "✓" : "✗"}`).join("  ")}`);
    console.log(`Discovery Files    : robots.txt ${r.files.robotsFound ? "✓" : "✗"}  |  llms.txt ${r.files.llmsFound ? "✓" : "✗"}  |  llms-full.txt ${r.files.llmsFullFound ? "✓" : "–"}  |  sitemap.xml ${r.files.sitemapFound ? "✓" : "✗"}`);
    console.log(`Schema JSON-LD     : ${r.schema.count} (${r.schema.types.join(", ") || "none"})`);
    console.log(`SSR / Performance  : ${r.ssr.rawWords} raw HTML words  |  TTFB ${r.perf.ttfbMs} ms  |  HTTPS ${r.perf.https ? "✓" : "✗"}`);
    if (r.fixes.length > 0) {
      console.log(`\nPriority Fixes:`);
      r.fixes.forEach((f, i) => console.log(`  ${i + 1}. ${f}`));
    } else {
      console.log(`\n✓ Strong AI Search foundation — zero critical issues detected.`);
    }
    console.log(`\nDeep 6-AI citation monitor -> https://geo.yas.ooo/scan?url=${encodeURIComponent(r.url)}\n`);
  }

  if (minScore !== null && !Number.isNaN(minScore) && r.score.total < minScore) {
    console.error(`GEO score ${r.score.total} is below --min-score ${minScore}`);
    process.exit(2);
  }
} catch (err) {
  console.error(`Error: ${err.message}`);
  process.exit(1);
}
