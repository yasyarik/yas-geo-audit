#!/usr/bin/env node
// yas-geo-mcp — Zero-dependency Model Context Protocol (MCP) stdio server for AI Search (GEO) audits
// Built by YAS (https://yas.ooo) — works in Cursor, Claude Desktop, Antigravity, VS Code & Windsurf.

import { auditUrl } from "../src/audit.mjs";

const SERVER_INFO = {
  name: "yas-geo-mcp",
  version: "1.1.0",
};

const TOOLS = [
  {
    name: "audit_url",
    description:
      "Audit any public URL for AI Search (GEO) & Technical SEO readiness (0-100 score): " +
      "6 AI crawlers in robots.txt (ChatGPT, Gemini, Claude, Perplexity, Grok, Copilot), " +
      "llms.txt / llms-full.txt, sitemap.xml, JSON-LD Schema.org types, SSR raw HTML word count, " +
      "TTFB latency, and prioritized remediation steps.",
    inputSchema: {
      type: "object",
      properties: {
        url: {
          type: "string",
          description: "Target website URL (e.g. https://yas.ooo or example.com)",
        },
      },
      required: ["url"],
    },
  },
  {
    name: "compare_urls",
    description:
      "Run parallel AI Search (GEO) audits on 2 to 5 URLs (e.g. your site vs competitors) " +
      "and return a structured side-by-side comparison of scores, AI crawler access, llms.txt, and Schema.org.",
    inputSchema: {
      type: "object",
      properties: {
        urls: {
          type: "array",
          items: { type: "string" },
          minItems: 2,
          maxItems: 5,
          description: "List of 2-5 website URLs to compare.",
        },
      },
      required: ["urls"],
    },
  },
];

let useContentLengthFraming = false;

function writeMessage(msg) {
  const json = JSON.stringify(msg);
  if (useContentLengthFraming) {
    const len = Buffer.byteLength(json, "utf8");
    process.stdout.write(`Content-Length: ${len}\r\n\r\n${json}`);
  } else {
    process.stdout.write(`${json}\n`);
  }
}

function sendResult(id, result) {
  writeMessage({ jsonrpc: "2.0", id, result });
}

function sendError(id, code, message) {
  writeMessage({ jsonrpc: "2.0", id, error: { code, message } });
}

async function handleRequest(msg) {
  const { id, method, params } = msg;

  // Notifications have no id and require no response
  if (id === undefined || id === null) {
    return;
  }

  try {
    if (method === "initialize") {
      const clientProto = params?.protocolVersion || "2024-11-05";
      return sendResult(id, {
        protocolVersion: clientProto,
        capabilities: { tools: {} },
        serverInfo: SERVER_INFO,
      });
    }

    if (method === "ping") {
      return sendResult(id, {});
    }

    if (method === "tools/list") {
      return sendResult(id, { tools: TOOLS });
    }

    if (method === "tools/call") {
      const toolName = params?.name;
      const args = params?.arguments || {};

      if (toolName === "audit_url") {
        const rawUrl = String(args.url || "").trim();
        if (!rawUrl) {
          return sendResult(id, {
            isError: true,
            content: [{ type: "text", text: "Missing required argument: url" }],
          });
        }
        const report = await auditUrl(rawUrl);
        return sendResult(id, {
          content: [
            {
              type: "text",
              text: JSON.stringify(
                {
                  ...report,
                  poweredBy: "YAS AI Visibility & GEO (https://yas.ooo | https://geo.yas.ooo)",
                },
                null,
                2
              ),
            },
          ],
        });
      }

      if (toolName === "compare_urls") {
        const list = Array.isArray(args.urls) ? args.urls.map((u) => String(u).trim()).filter(Boolean).slice(0, 5) : [];
        if (list.length < 2) {
          return sendResult(id, {
            isError: true,
            content: [{ type: "text", text: "Provide at least 2 URLs in `urls`." }],
          });
        }
        const settled = await Promise.allSettled(list.map((u) => auditUrl(u)));
        const results = settled.map((r, idx) =>
          r.status === "fulfilled"
            ? {
                url: r.value.url,
                totalScore: r.value.score.total,
                breakdown: r.value.score,
                aiCrawlersAllowed: `${r.value.aiAssistants.filter((a) => a.allowed).length}/6`,
                llmsTxt: r.value.files.llmsFound,
                schemaTypes: r.value.schema.types,
                ssrWords: r.value.ssr.rawWords,
                ttfbMs: r.value.perf.ttfbMs,
                topFixes: r.value.fixes.slice(0, 3),
              }
            : { url: list[idx], error: String(r.reason?.message || r.reason) }
        );
        return sendResult(id, {
          content: [
            {
              type: "text",
              text: JSON.stringify(
                {
                  comparedAt: new Date().toISOString(),
                  results,
                  poweredBy: "YAS AI Visibility & GEO (https://yas.ooo | https://geo.yas.ooo)",
                },
                null,
                2
              ),
            },
          ],
        });
      }

      return sendError(id, -32601, `Unknown tool: ${toolName}`);
    }

    return sendError(id, -32601, `Method not found: ${method}`);
  } catch (err) {
    return sendResult(id, {
      isError: true,
      content: [{ type: "text", text: `Audit error: ${err?.message || String(err)}` }],
    });
  }
}

// Parse both newline-delimited JSON-RPC (MCP 2025+) and Content-Length framed JSON-RPC (LSP/MCP 2024)
let buf = Buffer.alloc(0);

let inFlight = 0;
let stdinEnded = false;

function maybeExit() {
  if (stdinEnded && inFlight === 0) {
    process.exit(0);
  }
}

function dispatchMessage(raw) {
  inFlight += 1;
  Promise.resolve()
    .then(() => handleRequest(JSON.parse(raw)))
    .catch((err) => {
      sendError(null, -32700, `Parse error: ${err?.message || String(err)}`);
    })
    .finally(() => {
      inFlight -= 1;
      maybeExit();
    });
}

function drainBuffer() {
  while (buf.length > 0) {
    const strHead = buf.slice(0, Math.min(buf.length, 64)).toString("utf8");
    if (/^Content-Length:/i.test(strHead)) {
      useContentLengthFraming = true;
      const sepIdx = buf.indexOf("\r\n\r\n");
      if (sepIdx === -1) return;
      const headerStr = buf.slice(0, sepIdx).toString("utf8");
      const m = headerStr.match(/Content-Length:\s*(\d+)/i);
      if (!m) {
        buf = buf.slice(sepIdx + 4);
        continue;
      }
      const bodyLen = Number(m[1]);
      const totalNeeded = sepIdx + 4 + bodyLen;
      if (buf.length < totalNeeded) return;
      const bodyStr = buf.slice(sepIdx + 4, totalNeeded).toString("utf8");
      buf = buf.slice(totalNeeded);
      dispatchMessage(bodyStr);
    } else {
      const nlIdx = buf.indexOf("\n");
      if (nlIdx === -1) return;
      const line = buf.slice(0, nlIdx).toString("utf8").trim();
      buf = buf.slice(nlIdx + 1);
      if (!line) continue;
      dispatchMessage(line);
    }
  }
}

process.stdin.on("data", (chunk) => {
  buf = Buffer.concat([buf, chunk]);
  drainBuffer();
});

process.stdin.on("end", () => {
  stdinEnded = true;
  maybeExit();
});
