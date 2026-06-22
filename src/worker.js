/**
 * nebula-news — scheduled Cloudflare Worker
 *
 * Every cron tick it pulls AI news from publisher RSS feeds (with Google News
 * as a breadth fallback), generates a 2-3 sentence AI summary of each new
 * article using Workers AI, and forwards it to a Telegram channel.
 *
 * Design notes:
 *  - It NEVER sends error messages to Telegram. Failures are logged only.
 *  - Publisher feeds are aggregated (they carry real article bodies, so the
 *    summaries are real). Google News is used only if all publishers are empty.
 *  - The article body comes from the feed's <content:encoded>/<description>
 *    when it's long enough; otherwise we fetch the article URL and extract text.
 *  - A Farsi headline + summary is produced by Workers AI (Gemma).
 *  - De-duplication is done in KV, keyed on the article's normalized link
 *    (with the title as a fallback key), so the same story is never sent
 *    twice even if its headline changes between runs or across feeds.
 *  - On the first run it seeds KV with the current feed (marking it "seen"
 *    without sending) so it doesn't backfill the whole feed as a burst.
 *
 * Bindings / vars (set via wrangler / dashboard, NOT in code):
 *  - env.TELEGRAM_BOT_TOKEN  (secret)
 *  - env.TELEGRAM_CHAT_ID    (var)
 *  - env.NEWS_KV             (KV namespace binding)
 *  - env.AI                  (Workers AI binding)
 */

// Publisher feeds carry real article text -> real summaries. Aggregated.
const PUBLISHER_FEEDS = [
  "https://techcrunch.com/category/artificial-intelligence/feed/",
  "https://arstechnica.com/ai/feed/",
  "https://venturebeat.com/category/ai/feed/",
  "https://www.technologyreview.com/topic/artificial-intelligence/feed/",
  "https://www.wired.com/feed/tag/ai/latest/rss",
];
// Used only when the publisher feeds return nothing (breadth fallback).
const GOOGLE_NEWS =
  "https://news.google.com/rss/search?q=AI&hl=en-US&gl=US&ceid=US:en";

// Gemma 4 (MoE, built from Gemini 3 research) — strong multilingual incl.
// Farsi, currently available on Workers AI. It's a reasoning model, so we
// strip any <think>/reasoning blocks before parsing.
const SUMMARY_MODEL = "@cf/google/gemma-4-26b-a4b-it";

const MAX_RETRIES = 2;
const INITIAL_DELAY_MS = 500;
const WINDOW_SIZE = 15; // newest N items considered per run
const MAX_SENT_PER_RUN = 8; // cap messages/run; overflow deferred to next tick
const SEEN_TTL_SECONDS = 7 * 24 * 60 * 60;
const MIN_BODY_CHARS = 400; // below this, fetch the article page for more text
const MAX_MODEL_INPUT_CHARS = 6000; // truncate article text before summarizing

const wait = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

async function fetchWithRetry(url, retryCount = 0) {
  try {
    const response = await fetch(url, {
      headers: {
        "User-Agent":
          "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36",
        Accept: "application/rss+xml, application/xml, text/xml, text/html, */*",
        "Accept-Language": "en-US,en;q=0.9",
      },
    });
    if (!response.ok) throw new Error(`HTTP ${response.status} ${response.statusText}`);
    const body = await response.text();
    if (!body || body.length < 100) throw new Error("Empty/too-short response body");
    return body;
  } catch (error) {
    if (retryCount < MAX_RETRIES) {
      const delay = INITIAL_DELAY_MS * Math.pow(2, retryCount);
      console.log(`Retry ${retryCount + 1}/${MAX_RETRIES} for ${url} after ${delay}ms (${error.message})`);
      await wait(delay);
      return fetchWithRetry(url, retryCount + 1);
    }
    throw error;
  }
}

function extractTag(xml, tag) {
  const patterns = [
    new RegExp(`<${tag}[^>]*>\\s*<!\\[CDATA\\[([\\s\\S]*?)\\]\\]>\\s*</${tag}>`, "i"),
    new RegExp(`<${tag}[^>]*>([\\s\\S]*?)</${tag}>`, "i"),
  ];
  for (const pattern of patterns) {
    const match = xml.match(pattern);
    if (match && match[1]) return match[1].trim();
  }
  return null;
}

function decodeEntities(s) {
  return s
    .replace(/&amp;/g, "&")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&#0*39;/g, "'")
    .replace(/&apos;/g, "'")
    .replace(/&nbsp;/g, " ")
    .replace(/&#(\d+);/g, (_, n) => String.fromCharCode(parseInt(n, 10)))
    .replace(/&#x([0-9a-f]+);/gi, (_, n) => String.fromCharCode(parseInt(n, 16)));
}

function htmlToText(html) {
  if (!html) return "";
  let t = html;
  t = t.replace(/<script[\s\S]*?<\/script>/gi, " ");
  t = t.replace(/<style[\s\S]*?<\/style>/gi, " ");
  t = t.replace(/<!--[\s\S]*?-->/g, " ");
  t = t.replace(/<\/(p|div|br|li|h[1-6])\s*>/gi, "\n");
  t = t.replace(/<[^>]+>/g, " ");
  t = decodeEntities(t);
  return t.replace(/[ \t]+/g, " ").replace(/\n\s*\n+/g, "\n").trim();
}

// Pull article body from raw HTML by joining its <p> paragraphs (filters most
// nav/boilerplate). Falls back to a flat strip if no good paragraphs found.
function extractArticleText(html) {
  const paras = [];
  const re = /<p[^>]*>([\s\S]*?)<\/p>/gi;
  let m;
  while ((m = re.exec(html)) !== null) {
    const text = htmlToText(m[1]);
    if (text.length >= 40) paras.push(text);
  }
  const joined = paras.join("\n");
  return joined.length >= 200 ? joined : htmlToText(html);
}

function parseItems(xml) {
  const items = [];
  const blocks = xml.match(/<(item|entry)[\s\S]*?<\/\1>/gi) || [];
  for (const block of blocks) {
    const title = extractTag(block, "title");
    let link = extractTag(block, "link");
    if (!link || !/^https?:/i.test(link)) {
      const href = block.match(/<link[^>]*href=["']([^"']+)["']/i);
      if (href) link = href[1];
    }
    const content =
      extractTag(block, "content:encoded") ||
      extractTag(block, "content") ||
      extractTag(block, "description") ||
      extractTag(block, "summary") ||
      "";
    const dateStr =
      extractTag(block, "pubDate") ||
      extractTag(block, "published") ||
      extractTag(block, "updated") ||
      "";
    const ts = dateStr ? Date.parse(dateStr) : NaN;

    if (title && link && /^https?:/i.test(link)) {
      items.push({ title, link, content, ts: isNaN(ts) ? 0 : ts });
    }
  }
  return items;
}

// Aggregate publisher feeds; fall back to Google News only if all are empty.
// Returns newest-first, de-duped by title, capped to WINDOW_SIZE.
async function gatherItems() {
  let all = [];
  for (const url of PUBLISHER_FEEDS) {
    try {
      const xml = await fetchWithRetry(url);
      const items = parseItems(xml);
      all.push(...items);
      console.log(`Feed OK ${url}: ${items.length} items`);
    } catch (e) {
      console.log(`Feed failed ${url}: ${e.message}`);
    }
  }

  if (all.length === 0) {
    console.log("No publisher items; falling back to Google News.");
    try {
      all = parseItems(await fetchWithRetry(GOOGLE_NEWS));
    } catch (e) {
      console.log(`Google News fallback failed: ${e.message}`);
    }
  }

  all.sort((a, b) => b.ts - a.ts);

  const seen = new Set();
  const deduped = [];
  for (const it of all) {
    // Prefer the link as identity; fall back to the title if it's unusable.
    const key = normalizeUrl(it.link) || it.title.toLowerCase();
    if (!seen.has(key)) {
      seen.add(key);
      deduped.push(it);
    }
  }
  return deduped.slice(0, WINDOW_SIZE);
}

// Get the best available article text for an item (feed body, else fetch page).
async function getArticleText(item) {
  let body = htmlToText(item.content || "");
  if (body.length < MIN_BODY_CHARS && item.link) {
    try {
      const html = await fetchWithRetry(item.link);
      const fetched = extractArticleText(html);
      if (fetched.length > body.length) body = fetched;
    } catch (e) {
      console.log(`Article fetch failed for ${item.link}: ${e.message}`);
    }
  }
  return body;
}

// Produce a Farsi headline + 2-3 sentence Farsi summary via Workers AI (Gemma).
// Returns { faTitle, summary }; both may be "" on failure (we still send).
// Note: Gemma's chat template has no "system" role, so the instruction goes in
// the user message (and in Farsi, which nudges Farsi output).
async function generateFarsi(env, title, text) {
  const input = (text || "").slice(0, MAX_MODEL_INPUT_CHARS).trim();
  if (input.length < 80) return { faTitle: "", summary: "" };

  const prompt =
    "متن زیر یک مقاله خبری درباره هوش مصنوعی است. " +
    "دقیقاً با همین قالب و بدون هیچ توضیح اضافه پاسخ بده:\n" +
    "TITLE: <ترجمهٔ روان و کوتاه عنوان به فارسی>\n" +
    "SUMMARY: <خلاصهٔ ۲ تا ۳ جمله‌ای و بی‌طرفانهٔ مقاله به زبان فارسی روان>\n\n" +
    `عنوان: ${title}\n\nمقاله:\n${input}`;

  try {
    const res = await env.AI.run(SUMMARY_MODEL, {
      messages: [{ role: "user", content: prompt }],
      // Gemma 4 reasons before answering; leave room for thinking + the answer
      // or `content` comes back null (finish_reason: "length").
      max_tokens: 2000,
      temperature: 0.3,
    });
    // Response shape varies: simple Workers AI uses `res.response`; OpenAI-style
    // (Gemma 4) puts the answer in `res.choices[0].message.content`.
    const msg = res && res.choices && res.choices[0] ? res.choices[0].message : null;
    let raw = ((res && res.response) || (msg && msg.content) || "").trim();
    // If thinking is inlined as tags, drop it before parsing.
    raw = raw.replace(/<(think|reasoning)>[\s\S]*?<\/\1>/gi, "").trim();

    const tm = raw.match(/TITLE:\s*([\s\S]*?)(?:\n+\s*SUMMARY:|$)/i);
    const sm = raw.match(/SUMMARY:\s*([\s\S]*)$/i);
    const faTitle = tm ? tm[1].trim() : "";
    let summary = sm ? sm[1].trim() : "";
    if (!summary) summary = raw; // fallback: use whole output as the summary
    return { faTitle, summary };
  } catch (e) {
    console.error(`AI (Farsi) failed: ${e.message}`);
    return { faTitle: "", summary: "" };
  }
}

const escapeHtml = (s) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");

// Legacy/fallback dedup key (kept so headline-only matches still de-dupe).
function seenKey(title) {
  return `sent:${btoa(encodeURIComponent(title))}`;
}

// Canonicalize an article URL so the same story maps to one stable key:
// drop the fragment and common tracking params, and trim a trailing slash.
// The hostname is already lowercased by the URL parser.
function normalizeUrl(link) {
  try {
    const u = new URL(link);
    u.hash = "";
    const stripExact = new Set([
      "fbclid", "gclid", "mc_cid", "mc_eid", "ref", "cmpid", "ncid",
      "ito", "sr_share", "amp", "guccounter",
    ]);
    const kept = [];
    for (const [k, v] of u.searchParams) {
      const lk = k.toLowerCase();
      if (stripExact.has(lk) || lk.startsWith("utm_")) continue;
      kept.push([k, v]);
    }
    u.search = "";
    for (const [k, v] of kept) u.searchParams.append(k, v);
    return u.toString().replace(/\/+$/, "");
  } catch {
    return (link || "").trim();
  }
}

// Primary dedup key: the normalized destination link.
function linkKey(link) {
  return `seen:${btoa(encodeURIComponent(normalizeUrl(link)))}`;
}

async function sendToTelegram(env, item, fa) {
  const headline = fa && fa.faTitle ? fa.faTitle : item.title;
  const summary = fa ? fa.summary : "";

  let text = `📰 <b>${escapeHtml(headline)}</b>`;
  if (summary) text += `\n\n${escapeHtml(summary)}`;

  const response = await fetch(
    `https://api.telegram.org/bot${env.TELEGRAM_BOT_TOKEN}/sendMessage`,
    {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        chat_id: env.TELEGRAM_CHAT_ID,
        text,
        parse_mode: "HTML",
        // Keep the rich article preview card even though the URL isn't in the text.
        link_preview_options: { url: item.link },
        // A proper tappable inline button instead of an inline text link.
        reply_markup: {
          inline_keyboard: [[{ text: "📖 خواندن مقاله کامل", url: item.link }]],
        },
      }),
    }
  );
  if (!response.ok) {
    const errorText = await response.text();
    throw new Error(`Telegram API ${response.status}: ${errorText}`);
  }
}

// Process one item end-to-end: summarize + send + mark seen.
async function processAndSend(env, item) {
  const text = await getArticleText(item);
  const fa = await generateFarsi(env, item.title, text);
  await sendToTelegram(env, item, fa);
  // Mark seen under both the link key (primary) and the title key (fallback).
  const record = JSON.stringify({
    sentAt: new Date().toISOString(),
    title: item.title,
    link: item.link,
  });
  await env.NEWS_KV.put(linkKey(item.link), record, { expirationTtl: SEEN_TTL_SECONDS });
  await env.NEWS_KV.put(seenKey(item.title), record, { expirationTtl: SEEN_TTL_SECONDS });
  return fa;
}

export default {
  // This is a cron-only worker; respond to stray HTTP hits so they don't error.
  async fetch(request, env, ctx) {
    return new Response("nebula-news: scheduled worker (no HTTP endpoint).", { status: 200 });
  },

  async scheduled(event, env, ctx) {
    try {
      if (!env.TELEGRAM_BOT_TOKEN || !env.TELEGRAM_CHAT_ID) {
        console.error("Missing TELEGRAM_BOT_TOKEN or TELEGRAM_CHAT_ID — aborting.");
        return;
      }

      const items = await gatherItems();
      if (items.length === 0) {
        console.log("No items gathered.");
        return;
      }

      // First-ever run: seed KV so we don't backfill the whole feed as a burst.
      const initialized = await env.NEWS_KV.get("feed:initialized");
      if (!initialized) {
        for (const item of items) {
          const record = JSON.stringify({
            seededAt: new Date().toISOString(),
            title: item.title,
            link: item.link,
          });
          await env.NEWS_KV.put(linkKey(item.link), record, { expirationTtl: SEEN_TTL_SECONDS });
          await env.NEWS_KV.put(seenKey(item.title), record, { expirationTtl: SEEN_TTL_SECONDS });
        }
        await env.NEWS_KV.put("feed:initialized", new Date().toISOString());
        console.log(`Seeded ${items.length} items on first run; nothing sent.`);
        return;
      }

      // Send oldest-first so messages arrive in chronological order.
      const ordered = items.slice().reverse();
      let sent = 0;

      for (const item of ordered) {
        if (sent >= MAX_SENT_PER_RUN) {
          console.log(`Hit per-run cap (${MAX_SENT_PER_RUN}); remaining deferred to next tick.`);
          break;
        }
        // Skip if we've sent this link before (or, as a fallback, this title).
        if (await env.NEWS_KV.get(linkKey(item.link))) continue;
        if (await env.NEWS_KV.get(seenKey(item.title))) continue;

        try {
          await processAndSend(env, item);
          sent++;
          console.log(`Sent: ${item.title}`);
        } catch (err) {
          // Don't mark as sent so it retries next tick. Log only — never alert.
          console.error(`Failed to send "${item.title}": ${err.message}`);
        }
      }

      if (sent === 0) console.log("No new items to send.");
    } catch (error) {
      // Intentionally NO Telegram error message. Log only.
      console.error("scheduled run failed:", error && error.message ? error.message : error);
    }
  },
};
