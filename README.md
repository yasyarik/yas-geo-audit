# yas-geo-audit

Zero-dependency CLI, Node.js library, and native **Model Context Protocol (MCP)** server (`yas-geo-mcp`) to audit any website for **AI Search (GEO)** and Technical SEO readiness — built by [YAS](https://yas.ooo).

## Quick Start (CLI)

```bash
npx yas-geo-audit https://yas.ooo
```

## What It Checks (100% Free, Local, Zero API Keys)
- **0–100 AI Readiness Score** across 4 pillars: AI Bot Access, Machine Readability, Content & Citations, and Tech & Speed.
- **6 Major AI Assistants** (`robots.txt` check): ChatGPT (`GPTBot`, `OAI-SearchBot`), Google Gemini (`Google-Extended`), Claude (`ClaudeBot`), Perplexity (`PerplexityBot`), Grok (`xAI-Bot`), and Microsoft Copilot (`Bingbot`).
- **Discovery Files**: `/llms.txt`, `/llms-full.txt`, and `/sitemap.xml`.
- **Structured Data**: JSON-LD `@type` extraction (`Organization`, `Product`, `FAQPage`, `Article`, etc.).
- **SSR Readability & Speed**: Raw HTML word count (detects JS-only SPA traps) + live TTFB.
- **CI/CD Quality Gate**: `--min-score 80` fails builds when AI readiness drops.

## Native MCP Server (`yas-geo-mcp`) for Cursor, Claude Desktop & Antigravity

`yas-geo-audit` ships a zero-dependency stdio MCP server exposing two tools to AI coding agents:
- **`audit_url`**: Audits any URL for AI Search (GEO) readiness (`0–100` score, AI bots in `robots.txt`, `llms.txt`, JSON-LD Schema, SSR readability, TTFB, and prioritized fixes).
- **`compare_urls`**: Audits and compares 2–5 URLs side-by-side (e.g. your site vs. competitors).

### Cursor / Claude Desktop / Antigravity `mcp_config.json`

```json
{
  "mcpServers": {
    "yas-geo-audit": {
      "command": "npx",
      "args": ["-y", "-p", "yas-geo-audit", "yas-geo-mcp"]
    }
  }
}
```

Or run directly from a local clone:

```json
{
  "mcpServers": {
    "yas-geo-audit": {
      "command": "node",
      "args": ["/absolute/path/to/yas-geo-audit/bin/yas-geo-mcp.mjs"]
    }
  }
}
```

## CLI Options

```bash
npx yas-geo-audit https://example.com --json
npx yas-geo-audit https://example.com --markdown
npx yas-geo-audit https://example.com --min-score 80
```

## Programmatic Usage

```js
import { auditUrl } from "yas-geo-audit";

const report = await auditUrl("https://yas.ooo");
console.log(report.score.total, report.aiAssistants);
```

## Related Free Tools by YAS
- [YAS AI Visibility & GEO Chrome Extension](https://chromewebstore.google.com/detail/yas-ai-visibility-geo/mjmmkkjegkinbglphkajbenadpeiknnl) (Chrome & Edge)
- [YAS AI Search & GEO for Shopify](https://aisearch.yas.ooo)
- [Deep 6-AI Citation Scanner](https://geo.yas.ooo/scan)

## License
MIT © [YAS](https://yas.ooo)
