// yas-geo-audit — Zero-dependency AI Search (GEO) & Technical SEO auditor (Node 18+)
// Built by YAS (https://yas.ooo)

async function safeFetch(url, timeoutMs = 8000) {
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), timeoutMs);
  const start = Date.now();
  try {
    const res = await fetch(url, {
      redirect: "follow",
      signal: ctrl.signal,
      headers: {
        "user-agent": "yas-geo-audit/1.0 (+https://yas.ooo)",
        accept: "text/html,text/plain,application/xml;q=0.9,*/*;q=0.8",
      },
    });
    const ttfbMs = Date.now() - start;
    const contentType = (res.headers.get("content-type") || "").toLowerCase();
    const xRobots = res.headers.get("x-robots-tag") || "";
    const text = res.ok ? await res.text() : "";
    clearTimeout(timer);
    return { ok: res.ok, status: res.status, ttfbMs, contentType, xRobots, text, finalUrl: res.url };
  } catch (err) {
    clearTimeout(timer);
    return { ok: false, status: 0, ttfbMs: null, contentType: "", xRobots: "", text: "", error: String(err) };
  }
}

function parseRobots(text) {
  const groups = [];
  let current = null;
  const sitemaps = [];
  for (const raw of (text || "").split(/\r?\n/)) {
    const line = raw.replace(/#.*$/, "").trim();
    if (!line) continue;
    const idx = line.indexOf(":");
    if (idx === -1) continue;
    const key = line.slice(0, idx).trim().toLowerCase();
    const val = line.slice(idx + 1).trim();
    if (key === "user-agent") {
      if (!current || current.rules.length > 0) {
        current = { agents: [val.toLowerCase()], rules: [] };
        groups.push(current);
      } else {
        current.agents.push(val.toLowerCase());
      }
    } else if ((key === "disallow" || key === "allow") && current) {
      current.rules.push({ type: key, path: val });
    } else if (key === "sitemap" && val) {
      sitemaps.push(val);
    }
  }
  return { groups, sitemaps };
}

function isBotAllowed(parsed, botName, pathToCheck) {
  const lower = botName.toLowerCase();
  let rules = [];
  for (const g of parsed.groups) {
    if (g.agents.includes(lower)) rules = rules.concat(g.rules);
  }
  if (rules.length === 0) {
    for (const g of parsed.groups) {
      if (g.agents.includes("*")) rules = rules.concat(g.rules);
    }
  }
  if (rules.length === 0) return { allowed: true, rule: "No restrictions" };
  let best = null;
  for (const r of rules) {
    if (r.path === "" && r.type === "disallow") continue;
    const pattern = r.path.replace(/[.+?^${}()|[\]\\]/g, "\\$&").replace(/\*/g, ".*");
    if (new RegExp(`^${pattern}`).test(pathToCheck)) {
      if (!best || r.path.length > best.path.length || (r.path.length === best.path.length && r.type === "allow")) {
        best = r;
      }
    }
  }
  if (!best) return { allowed: true, rule: "Allowed" };
  return { allowed: best.type === "allow", rule: `${best.type === "allow" ? "Allow" : "Disallow"}: ${best.path}` };
}

function extractMeta(html, attrName, attrVal) {
  const rx = new RegExp(`<meta[^>]+${attrName}=["']${attrVal}["'][^>]*>`, "i");
  const m = html.match(rx);
  if (!m) return "";
  const c = m[0].match(/content=["']([^"']*)["']/i);
  return c ? c[1].trim() : "";
}

export async function auditUrl(rawUrl) {
  const normalized = /^https?:\/\//i.test(rawUrl) ? rawUrl : `https://${rawUrl}`;
  const u = new URL(normalized);
  const origin = u.origin;
  const pathname = u.pathname || "/";

  const [pageRes, robotsRes, llmsRes, llmsFullRes, sitemapRes] = await Promise.all([
    safeFetch(u.href),
    safeFetch(`${origin}/robots.txt`),
    safeFetch(`${origin}/llms.txt`),
    safeFetch(`${origin}/llms-full.txt`),
    safeFetch(`${origin}/sitemap.xml`),
  ]);

  if (!pageRes.ok) {
    throw new Error(`Failed to fetch ${u.href} (HTTP ${pageRes.status || "ERR"}: ${pageRes.error || "unreachable"})`);
  }

  const html = pageRes.text;
  const isTextLike = (r) => r.ok && !r.contentType.includes("text/html") && r.text.trim().length > 20 && !/^\s*<!doctype|^\s*<html/i.test(r.text);
  const robotsFound = robotsRes.ok && !robotsRes.contentType.includes("text/html") && robotsRes.text.trim().length > 0;
  const parsedRobots = parseRobots(robotsFound ? robotsRes.text : "");

  const aiAssistants = [
    { name: "ChatGPT", bots: ["GPTBot", "OAI-SearchBot"] },
    { name: "Gemini", bots: ["Google-Extended", "Googlebot"] },
    { name: "Claude", bots: ["ClaudeBot"] },
    { name: "Perplexity", bots: ["PerplexityBot"] },
    { name: "Grok", bots: ["xAI-Bot"] },
    { name: "Copilot", bots: ["Bingbot"] },
  ].map((ai) => {
    const checks = ai.bots.map((b) => ({ bot: b, ...isBotAllowed(parsedRobots, b, pathname) }));
    const blocked = checks.find((c) => !c.allowed);
    return { name: ai.name, allowed: !blocked, rule: (blocked || checks[0]).rule };
  });

  const llmsFound = isTextLike(llmsRes);
  const llmsFullFound = isTextLike(llmsFullRes);
  const sitemapFound = (sitemapRes.ok && /<urlset|<sitemapindex/i.test(sitemapRes.text)) || parsedRobots.sitemaps.length > 0;

  const title = (html.match(/<title[^>]*>([\s\S]*?)<\/title>/i)?.[1] || "").replace(/\s+/g, " ").trim();
  const description = extractMeta(html, "name", "description");
  const metaRobots = extractMeta(html, "name", "robots");
  const isNoindex = /noindex/i.test(metaRobots) || /noindex/i.test(pageRes.xRobots);
  const canonical = (html.match(/<link[^>]+rel=["']canonical["'][^>]*>/i)?.[0]?.match(/href=["']([^"']+)["']/i)?.[1] || "").trim();
  const h1Matches = [...html.matchAll(/<h1\b[^>]*>([\s\S]*?)<\/h1>/gi)].map((m) => m[1].replace(/<[^>]+>/g, "").trim()).filter(Boolean);

  // Extract JSON-LD @types
  const schemaTypes = [];
  for (const m of html.matchAll(/<script[^>]+type=["']application\/ld\+json["'][^>]*>([\s\S]*?)<\/script>/gi)) {
    try {
      const data = JSON.parse(m[1]);
      const walk = (n) => {
        if (!n || typeof n !== "object") return;
        if (Array.isArray(n)) return n.forEach(walk);
        if (Array.isArray(n["@graph"])) n["@graph"].forEach(walk);
        if (n["@type"]) schemaTypes.push(...(Array.isArray(n["@type"]) ? n["@type"] : [n["@type"]]));
      };
      walk(data);
    } catch {}
  }

  // Raw HTML word count (SSR readability)
  const textOnly = html
    .replace(/<script[\s\S]*?<\/script>/gi, " ")
    .replace(/<style[\s\S]*?<\/style>/gi, " ")
    .replace(/<[^>]+>/g, " ")
    .replace(/\s+/g, " ")
    .trim();
  const rawWords = textOnly ? textOnly.split(/\s+/).length : 0;

  // Score (0–100)
  const allowedAiCount = aiAssistants.filter((a) => a.allowed).length;
  let access = Math.round((allowedAiCount / 6) * 16) + (!isNoindex ? 5 : 0) + (robotsFound ? 2 : 0) + (sitemapFound ? 2 : 0);
  let readability = (llmsFound ? 9 : 0) + (schemaTypes.length > 0 ? 9 : 0) + (rawWords >= 250 ? 7 : rawWords >= 80 ? 4 : 1);
  let content = (title.length >= 20 ? 6 : title ? 3 : 0) + (description.length >= 70 ? 6 : description ? 3 : 0) + (h1Matches.length === 1 ? 6 : h1Matches.length > 1 ? 3 : 0) + (rawWords >= 300 ? 7 : 3);
  let tech = (u.protocol === "https:" ? 8 : 0) + (canonical ? 7 : 0) + (pageRes.ttfbMs !== null && pageRes.ttfbMs <= 600 ? 10 : pageRes.ttfbMs <= 1200 ? 6 : 3);
  const total = Math.min(100, access + readability + content + tech);

  const fixes = [];
  if (isNoindex) fixes.push("Remove noindex directive so AI search engines can index this page.");
  if (allowedAiCount < 6) fixes.push(`Unblock AI crawlers in robots.txt (${aiAssistants.filter((a) => !a.allowed).map((a) => a.name).join(", ")}).`);
  if (!llmsFound) fixes.push("Add /llms.txt at site root to give AI assistants a clean index of your key pages.");
  if (schemaTypes.length === 0) fixes.push("Add Organization / Product / FAQPage JSON-LD structured data.");
  if (rawWords < 120) fixes.push(`Low raw HTML text (${rawWords} words) — ensure key content is server-side rendered (SSR).`);
  if (!canonical) fixes.push("Add a <link rel=\"canonical\"> tag.");
  if (h1Matches.length !== 1) fixes.push(`Expected 1 H1 heading, found ${h1Matches.length}.`);

  return {
    url: pageRes.finalUrl || u.href,
    scannedAt: new Date().toISOString(),
    score: { total, access, readability, content, tech },
    aiAssistants,
    files: { robotsFound, llmsFound, llmsFullFound, sitemapFound },
    meta: { title, description, canonical, isNoindex, h1Count: h1Matches.length },
    schema: { count: schemaTypes.length, types: [...new Set(schemaTypes)] },
    ssr: { rawWords },
    perf: { ttfbMs: pageRes.ttfbMs, https: u.protocol === "https:" },
    fixes,
  };
}
