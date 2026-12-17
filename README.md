# yas-geo-audit

Zero-dependency CLI & Node.js library to audit any website for **AI Search (GEO)** and Technical SEO readiness — built by [YAS](https://yas.ooo).

## Quick Start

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
- [YAS AI Visibility & GEO Browser Extension](https://yas.ooo) (Chrome, Edge & Firefox)
- [YAS AI Search & GEO for Shopify](https://aisearch.yas.ooo)
- [Deep 6-AI Citation Scanner](https://geo.yas.ooo/scan)

## License
MIT © [YAS](https://yas.ooo)
