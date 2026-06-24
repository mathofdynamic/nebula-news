/**
 * nebula-news — Cloudflare Worker
 *
 * Two independent entrypoints:
 *  - scheduled(): every cron tick it pulls AI news from publisher RSS feeds
 *    (with Google News as a breadth fallback), generates a 2-3 sentence AI
 *    summary of each new article using Workers AI, and forwards it to Telegram.
 *  - fetch(): a free, key-less HTTP news API. /api/search searches a query
 *    across multiple engines (Bing + GDELT, optionally Google), merged and
 *    de-duped; /api/latest pulls the latest across ~85 curated RSS feeds.
 *    Both return title/description/image, optionally Farsi/summarized.
 *    See API.md for the full reference.
 *
 * --- scheduled() (Telegram) pipeline ---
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

// ---- Public search API config -----------------------------------------------
const SEARCH_DEFAULT_LIMIT = 8; // results per request when caller doesn't say
const SEARCH_MAX_LIMIT = 20; // hard cap (each enriched result costs ~3 subrequests)
const ENRICH_CONCURRENCY = 6; // parallel article fetches during enrichment
const TRANSLATE_CONCURRENCY = 5; // parallel Workers AI translation calls
const SEARCH_CACHE_TTL = 600; // seconds to cache a full search response in KV

// ---- /api/latest firehose config --------------------------------------------
const LATEST_DEFAULT_LIMIT = 25; // items returned by default
const LATEST_MAX_LIMIT = 60;
const LATEST_DEFAULT_FEEDS = 20; // feeds fetched/request (free plan = 50 subreq)
const LATEST_MAX_FEEDS = 50;
const FEED_CONCURRENCY = 8; // parallel feed fetches

// One shared browser-y User-Agent for every outbound fetch.
const UA =
  "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36";

const wait = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

async function fetchWithRetry(url, retryCount = 0) {
  try {
    const response = await fetch(url, {
      headers: {
        "User-Agent": UA,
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
    .replace(/&hellip;/g, "…")
    .replace(/&mdash;/g, "—")
    .replace(/&ndash;/g, "–")
    .replace(/&lsquo;/g, "‘")
    .replace(/&rsquo;/g, "’")
    .replace(/&ldquo;/g, "“")
    .replace(/&rdquo;/g, "”")
    .replace(/&middot;/g, "·")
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
  // Some feeds double-encode their HTML (&lt;p&gt;…), so decoding reveals a
  // second layer of markup — strip any tags it exposed.
  t = t.replace(/<[^>]+>/g, " ");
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

// ---- Curated feed registry (for /api/latest) --------------------------------
// ~100 RSS/Atom feeds across categories. Some may go stale or block datacenter
// IPs; the firehose tolerates per-feed failure, so a dead feed just yields [].
const FEEDS = [
  // world / general news
  ["https://feeds.bbci.co.uk/news/world/rss.xml", "BBC News", "world"],
  ["https://feeds.bbci.co.uk/news/rss.xml", "BBC News", "world"],
  ["https://www.theguardian.com/world/rss", "The Guardian", "world"],
  ["https://rss.nytimes.com/services/xml/rss/nyt/World.xml", "The New York Times", "world"],
  ["https://rss.nytimes.com/services/xml/rss/nyt/HomePage.xml", "The New York Times", "world"],
  ["https://feeds.npr.org/1001/rss.xml", "NPR", "world"],
  ["https://www.aljazeera.com/xml/rss/all.xml", "Al Jazeera", "world"],
  ["http://rss.cnn.com/rss/edition.xml", "CNN", "world"],
  ["http://rss.cnn.com/rss/edition_world.xml", "CNN", "world"],
  ["https://www.france24.com/en/rss", "France 24", "world"],
  ["https://rss.dw.com/rdf/rss-en-all", "Deutsche Welle", "world"],
  ["https://timesofindia.indiatimes.com/rssfeedstopstories.cms", "Times of India", "world"],
  ["https://www.japantimes.co.jp/feed/", "The Japan Times", "world"],
  ["https://abcnews.go.com/abcnews/topstories", "ABC News", "world"],
  ["https://www.cbsnews.com/latest/rss/main", "CBS News", "world"],
  ["https://feeds.skynews.com/feeds/rss/world.xml", "Sky News", "world"],
  ["https://www.independent.co.uk/news/world/rss", "The Independent", "world"],
  ["https://feeds.washingtonpost.com/rss/world", "The Washington Post", "world"],
  ["https://time.com/feed/", "TIME", "world"],
  ["https://www.vox.com/rss/index.xml", "Vox", "world"],

  // technology
  ["https://techcrunch.com/feed/", "TechCrunch", "tech"],
  ["https://www.theverge.com/rss/index.xml", "The Verge", "tech"],
  ["https://feeds.arstechnica.com/arstechnica/index", "Ars Technica", "tech"],
  ["https://www.wired.com/feed/rss", "WIRED", "tech"],
  ["https://www.engadget.com/rss.xml", "Engadget", "tech"],
  ["https://www.zdnet.com/news/rss.xml", "ZDNet", "tech"],
  ["https://www.techradar.com/rss", "TechRadar", "tech"],
  ["https://mashable.com/feeds/rss/all", "Mashable", "tech"],
  ["https://gizmodo.com/rss", "Gizmodo", "tech"],
  ["https://venturebeat.com/feed/", "VentureBeat", "tech"],
  ["https://www.cnet.com/rss/news/", "CNET", "tech"],
  ["https://thenextweb.com/feed", "The Next Web", "tech"],
  ["https://hnrss.org/frontpage", "Hacker News", "tech"],
  ["http://rss.slashdot.org/Slashdot/slashdotMain", "Slashdot", "tech"],
  ["https://9to5mac.com/feed/", "9to5Mac", "tech"],
  ["https://feeds.macrumors.com/MacRumors-All", "MacRumors", "tech"],
  ["https://feeds.bbci.co.uk/news/technology/rss.xml", "BBC Technology", "tech"],
  ["https://rss.nytimes.com/services/xml/rss/nyt/Technology.xml", "The New York Times", "tech"],

  // business / finance
  ["https://www.cnbc.com/id/100003114/device/rss/rss.html", "CNBC", "business"],
  ["https://www.cnbc.com/id/19854910/device/rss/rss.html", "CNBC Tech", "business"],
  ["https://www.forbes.com/business/feed/", "Forbes", "business"],
  ["https://www.businessinsider.com/rss", "Business Insider", "business"],
  ["http://feeds.marketwatch.com/marketwatch/topstories/", "MarketWatch", "business"],
  ["https://fortune.com/feed/", "Fortune", "business"],
  ["https://www.theguardian.com/uk/business/rss", "The Guardian", "business"],
  ["https://rss.nytimes.com/services/xml/rss/nyt/Business.xml", "The New York Times", "business"],
  ["https://feeds.bbci.co.uk/news/business/rss.xml", "BBC Business", "business"],
  ["https://finance.yahoo.com/news/rssindex", "Yahoo Finance", "business"],

  // science
  ["https://www.sciencedaily.com/rss/all.xml", "ScienceDaily", "science"],
  ["https://phys.org/rss-feed/", "Phys.org", "science"],
  ["https://www.space.com/feeds/all", "Space.com", "science"],
  ["https://www.newscientist.com/feed/home/", "New Scientist", "science"],
  ["http://rss.sciam.com/ScientificAmerican-Global", "Scientific American", "science"],
  ["https://www.nature.com/nature.rss", "Nature", "science"],
  ["https://www.livescience.com/feeds/all", "Live Science", "science"],
  ["https://www.theguardian.com/science/rss", "The Guardian", "science"],
  ["https://rss.nytimes.com/services/xml/rss/nyt/Science.xml", "The New York Times", "science"],
  ["https://feeds.bbci.co.uk/news/science_and_environment/rss.xml", "BBC Science", "science"],

  // sports
  ["https://feeds.bbci.co.uk/sport/rss.xml", "BBC Sport", "sports"],
  ["https://www.skysports.com/rss/12040", "Sky Sports", "sports"],
  ["https://www.cbssports.com/rss/headlines/", "CBS Sports", "sports"],
  ["https://sports.yahoo.com/rss/", "Yahoo Sports", "sports"],
  ["https://www.theguardian.com/sport/rss", "The Guardian", "sports"],
  ["https://rss.nytimes.com/services/xml/rss/nyt/Sports.xml", "The New York Times", "sports"],

  // health
  ["https://rss.nytimes.com/services/xml/rss/nyt/Health.xml", "The New York Times", "health"],
  ["https://feeds.bbci.co.uk/news/health/rss.xml", "BBC Health", "health"],
  ["https://www.theguardian.com/society/health/rss", "The Guardian", "health"],
  ["https://www.statnews.com/feed/", "STAT", "health"],
  ["https://www.health.harvard.edu/blog/feed", "Harvard Health", "health"],

  // entertainment
  ["https://variety.com/feed/", "Variety", "entertainment"],
  ["https://www.hollywoodreporter.com/feed/", "The Hollywood Reporter", "entertainment"],
  ["https://www.rollingstone.com/feed/", "Rolling Stone", "entertainment"],
  ["https://www.billboard.com/feed/", "Billboard", "entertainment"],
  ["https://deadline.com/feed/", "Deadline", "entertainment"],
  ["https://ew.com/feed/", "Entertainment Weekly", "entertainment"],
  ["https://feeds.bbci.co.uk/news/entertainment_and_arts/rss.xml", "BBC Entertainment", "entertainment"],

  // gaming
  ["https://www.polygon.com/rss/index.xml", "Polygon", "gaming"],
  ["https://kotaku.com/rss", "Kotaku", "gaming"],
  ["https://www.gamespot.com/feeds/news/", "GameSpot", "gaming"],
  ["https://www.pcgamer.com/rss/", "PC Gamer", "gaming"],

  // AI
  ["https://techcrunch.com/category/artificial-intelligence/feed/", "TechCrunch AI", "ai"],
  ["https://venturebeat.com/category/ai/feed/", "VentureBeat AI", "ai"],
  ["https://www.technologyreview.com/topic/artificial-intelligence/feed/", "MIT Technology Review", "ai"],
  ["https://arstechnica.com/ai/feed/", "Ars Technica AI", "ai"],
  ["https://www.wired.com/feed/tag/ai/latest/rss", "WIRED AI", "ai"],
].map(([url, source, category]) => ({ url, source, category }));

const FEED_CATEGORIES = [...new Set(FEEDS.map((f) => f.category))];

// Pick which feeds to fetch this request. For a specific category, take that
// group; for "all", round-robin across categories for balanced breadth.
function selectFeeds(category, maxFeeds) {
  if (category && category !== "all") {
    return FEEDS.filter((f) => f.category === category).slice(0, maxFeeds);
  }
  const byCat = {};
  for (const f of FEEDS) (byCat[f.category] ||= []).push(f);
  const cats = Object.keys(byCat);
  const out = [];
  for (let idx = 0; out.length < maxFeeds; idx++) {
    let added = false;
    for (const c of cats) {
      if (byCat[c][idx]) {
        out.push(byCat[c][idx]);
        added = true;
        if (out.length >= maxFeeds) break;
      }
    }
    if (!added) break;
  }
  return out;
}

// ===========================================================================
//  Public, key-less search API  (GET|POST /api/search)
//
//  Given a free-text query (e.g. "tennis") it searches Bing News and returns
//  each article's title, description and image. Optionally translates the
//  title/description to Farsi and optionally adds an AI summary. Everything is
//  opt-in via params so the caller has full control over the response shape.
//  No API key is required. (Bing News RSS is used because, unlike Google News,
//  it is reachable from datacenter IPs and already carries image + description.)
// ===========================================================================

const CORS_HEADERS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "GET, POST, OPTIONS",
  "Access-Control-Allow-Headers": "Content-Type",
};

function jsonResponse(obj, status = 200) {
  return new Response(JSON.stringify(obj, null, 2), {
    status,
    headers: { "Content-Type": "application/json; charset=utf-8", ...CORS_HEADERS },
  });
}

const clamp = (n, lo, hi) => Math.max(lo, Math.min(hi, n));

// Coerce a query-string or JSON value into a boolean, with a default.
function boolParam(v, dflt) {
  if (v === undefined || v === null || v === "") return dflt;
  if (typeof v === "boolean") return v;
  const s = String(v).toLowerCase();
  if (["1", "true", "yes", "y", "on"].includes(s)) return true;
  if (["0", "false", "no", "n", "off"].includes(s)) return false;
  return dflt;
}

// Run async `fn` over `items` with at most `limit` in flight; preserves order.
async function mapPool(items, limit, fn) {
  const results = new Array(items.length);
  let cursor = 0;
  const runner = async () => {
    while (cursor < items.length) {
      const i = cursor++;
      results[i] = await fn(items[i], i);
    }
  };
  await Promise.all(
    Array.from({ length: Math.min(limit, items.length) }, runner)
  );
  return results;
}

// Bing News search RSS. Unlike Google News it isn't blocked from datacenter
// IPs and returns title + description + image + source in one call.
function buildSearchFeedUrl(query, { mkt }) {
  const u = new URL("https://www.bing.com/news/search");
  u.searchParams.set("q", query);
  u.searchParams.set("format", "rss");
  u.searchParams.set("setmkt", mkt);
  u.searchParams.set("setlang", mkt);
  return u.toString();
}

// Some Bing links are a tracking redirect that carries the real publisher URL
// in its ?url= param. Unwrap it; otherwise return the link as-is.
function bingRealUrl(link) {
  try {
    const u = new URL(link);
    if (/bing\.com\/news\/apiclick/i.test(link)) {
      const real = u.searchParams.get("url");
      if (real) return real;
    }
  } catch {
    /* fall through */
  }
  return link;
}

// Bing's <News:Image> is sometimes a root-relative /th?id=... thumbnail.
function absolutizeBingImage(img) {
  if (!img) return null;
  if (/^https?:\/\//i.test(img)) return img;
  if (img.startsWith("/")) return `https://www.bing.com${img}`;
  return img;
}

// Parse Bing News <item>s into {title, description, image, link, source, ...}.
// Everything we need is already in the feed — no per-article fetch required.
function parseSearchItems(xml) {
  const items = [];
  const blocks = xml.match(/<item[\s\S]*?<\/item>/gi) || [];
  for (const block of blocks) {
    let title = extractTag(block, "title");
    let description = extractTag(block, "description");
    // Decode entities first: the &amp; separators must become & before URL parse.
    const link = decodeEntities(extractTag(block, "link") || "");
    const srcMatch = block.match(/<News:Source[^>]*>([\s\S]*?)<\/News:Source>/i);
    const source = srcMatch ? decodeEntities(srcMatch[1]).trim() : null;
    const imgMatch = block.match(/<News:Image[^>]*>([\s\S]*?)<\/News:Image>/i);
    const image = imgMatch ? absolutizeBingImage(decodeEntities(imgMatch[1]).trim()) : null;
    const dateStr = extractTag(block, "pubDate") || "";
    const ts = dateStr ? Date.parse(dateStr) : NaN;

    if (title) title = decodeEntities(title).trim();
    if (description) description = decodeEntities(description).trim();

    if (title && link) {
      items.push({
        title,
        description: description || null,
        image,
        link: bingRealUrl(link),
        source,
        publishedAt: isNaN(ts) ? null : new Date(ts).toISOString(),
      });
    }
  }
  return items;
}

// ---- Multi-engine search ----------------------------------------------------
// Each engine takes a query and returns the same normalized item shape:
//   { title, description, image, link, source, publishedAt, engine }
// Engines are best-effort: any failure (block, timeout, rate-limit) -> [].

// A single fetch with a hard timeout and NO retry — so a dead/slow engine
// fails fast instead of stalling the whole request behind backoff.
async function fetchOnce(url, { method = "GET", headers, body, timeoutMs = 8000 } = {}) {
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), timeoutMs);
  try {
    return await fetch(url, {
      method,
      headers: { "User-Agent": UA, ...headers },
      body,
      signal: ctrl.signal,
    });
  } finally {
    clearTimeout(timer);
  }
}

const ALL_ENGINES = ["bing", "gdelt", "google"];
const DEFAULT_ENGINES = ["bing", "gdelt"];

function parseEngines(v) {
  if (!v) return DEFAULT_ENGINES;
  const list = String(v)
    .toLowerCase()
    .split(",")
    .map((s) => s.trim())
    .filter((s) => ALL_ENGINES.includes(s));
  return list.length ? list : DEFAULT_ENGINES;
}

// engine: Bing News (primary; reachable from datacenter IPs, has image + desc).
async function engineBing(q, { mkt, limit }) {
  try {
    const res = await fetchOnce(buildSearchFeedUrl(q, { mkt }));
    if (!res.ok) return [];
    const xml = await res.text();
    return parseSearchItems(xml)
      .slice(0, limit * 2)
      .map((it) => ({ ...it, engine: "bing" }));
  } catch {
    return [];
  }
}

// GDELT seendate looks like "20260624T070000Z".
function gdeltDate(s) {
  const m = (s || "").match(/^(\d{4})(\d{2})(\d{2})T(\d{2})(\d{2})(\d{2})Z$/);
  return m ? `${m[1]}-${m[2]}-${m[3]}T${m[4]}:${m[5]}:${m[6]}.000Z` : null;
}

// engine: GDELT DOC API (free, no key; direct URLs + socialimage; intl breadth).
// Rate-limited to ~1 req / 5s on the shared egress IP, so it may return [].
async function engineGdelt(q, { mkt, limit }) {
  try {
    const u = new URL("https://api.gdeltproject.org/api/v2/doc/doc");
    u.searchParams.set("query", /^en/i.test(mkt) ? `${q} sourcelang:eng` : q);
    u.searchParams.set("mode", "ArtList");
    u.searchParams.set("format", "json");
    u.searchParams.set("maxrecords", String(Math.min(limit * 2, 50)));
    u.searchParams.set("sort", "DateDesc");
    u.searchParams.set("timespan", "7d");
    const res = await fetchOnce(u.toString());
    if (!res.ok) return [];
    const txt = await res.text();
    if (!txt.trim().startsWith("{")) return []; // rate-limit notice / HTML
    const data = JSON.parse(txt);
    const arts = Array.isArray(data.articles) ? data.articles : [];
    return arts
      .map((a) => ({
        title: a.title ? decodeEntities(a.title).trim() : null,
        description: null,
        image: a.socialimage || null,
        link: a.url,
        source: a.domain || null,
        publishedAt: gdeltDate(a.seendate),
        engine: "gdelt",
      }))
      .filter((it) => it.title && it.link);
  } catch {
    return [];
  }
}

// Parse Google News <item>s (title carries a " - Source" suffix; link is a
// redirect we leave as-is here). No image/description in this feed.
function parseGoogleItems(xml) {
  const items = [];
  const blocks = xml.match(/<item[\s\S]*?<\/item>/gi) || [];
  for (const block of blocks) {
    let title = extractTag(block, "title");
    const link = extractTag(block, "link");
    const srcMatch = block.match(/<source[^>]*>([\s\S]*?)<\/source>/i);
    const source = srcMatch ? decodeEntities(srcMatch[1]).trim() : null;
    const dateStr = extractTag(block, "pubDate") || "";
    const ts = dateStr ? Date.parse(dateStr) : NaN;
    if (title) title = decodeEntities(title).trim();
    if (title && source && title.endsWith(` - ${source}`)) {
      title = title.slice(0, -(source.length + 3)).trim();
    }
    if (title && link) {
      items.push({
        title,
        description: null,
        image: null,
        link,
        source,
        publishedAt: isNaN(ts) ? null : new Date(ts).toISOString(),
      });
    }
  }
  return items;
}

// engine: Google News (opt-in; usually BLOCKED from Cloudflare IPs -> []).
async function engineGoogle(q, { limit }) {
  try {
    const u = new URL("https://news.google.com/rss/search");
    u.searchParams.set("q", q);
    u.searchParams.set("hl", "en-US");
    u.searchParams.set("gl", "US");
    u.searchParams.set("ceid", "US:en");
    const res = await fetchOnce(u.toString());
    if (!res.ok) return [];
    const xml = await res.text();
    return parseGoogleItems(xml)
      .slice(0, limit * 2)
      .map((it) => ({ ...it, engine: "google" }));
  } catch {
    return [];
  }
}

// Run the selected engines in parallel, merge, de-dupe by normalized URL
// (title as fallback), prefer the richest duplicate, sort newest-first.
async function searchAllEngines(q, { engines, mkt, limit }) {
  const runners = [];
  if (engines.includes("bing")) runners.push(engineBing(q, { mkt, limit }));
  if (engines.includes("gdelt")) runners.push(engineGdelt(q, { mkt, limit }));
  if (engines.includes("google")) runners.push(engineGoogle(q, { limit }));

  const lists = await Promise.all(runners);
  const byKey = new Map();
  for (const list of lists) {
    for (const it of list) {
      const key = normalizeUrl(it.link) || (it.title || "").toLowerCase();
      const existing = byKey.get(key);
      if (!existing) {
        byKey.set(key, it);
      } else {
        // Keep whichever copy has more filled-in fields (image/description).
        const score = (x) => (x.image ? 1 : 0) + (x.description ? 1 : 0);
        if (score(it) > score(existing)) byKey.set(key, it);
      }
    }
  }
  const merged = [...byKey.values()];
  merged.sort((a, b) => (Date.parse(b.publishedAt) || 0) - (Date.parse(a.publishedAt) || 0));
  return merged.slice(0, limit);
}

// ---- Generic feed parsing (for the /api/latest firehose) --------------------

// Best-effort image from an RSS/Atom <item>: media tags, image enclosure, or
// the first <img> inside the content/description.
function extractFeedImage(block) {
  const direct =
    block.match(/<media:content[^>]+url=["']([^"']+)["']/i) ||
    block.match(/<media:thumbnail[^>]+url=["']([^"']+)["']/i) ||
    block.match(/<enclosure[^>]+url=["']([^"']+)["'][^>]*type=["']image\//i) ||
    block.match(/<enclosure[^>]+type=["']image\/[^"']*["'][^>]*url=["']([^"']+)["']/i);
  if (direct) return decodeEntities(direct[1]);
  const content =
    extractTag(block, "content:encoded") ||
    extractTag(block, "description") ||
    extractTag(block, "content") ||
    "";
  const img = content.match(/<img[^>]+src=["']([^"']+)["']/i);
  return img ? decodeEntities(img[1]) : null;
}

// Parse any RSS/Atom feed into the normalized item shape, tagged with its
// source name + category.
function parseFeedItemsRich(xml, source, category) {
  const items = [];
  const blocks = xml.match(/<(item|entry)[\s\S]*?<\/\1>/gi) || [];
  for (const block of blocks) {
    let title = extractTag(block, "title");
    let link = extractTag(block, "link");
    if (!link || !/^https?:/i.test(link)) {
      const href = block.match(/<link[^>]*href=["']([^"']+)["']/i);
      if (href) link = href[1];
    }
    const rawDesc =
      extractTag(block, "description") ||
      extractTag(block, "summary") ||
      extractTag(block, "content:encoded") ||
      "";
    const dateStr =
      extractTag(block, "pubDate") ||
      extractTag(block, "published") ||
      extractTag(block, "updated") ||
      "";
    const ts = dateStr ? Date.parse(dateStr) : NaN;
    const image = extractFeedImage(block);
    if (title) title = decodeEntities(title).trim();
    const description = rawDesc ? htmlToText(rawDesc).slice(0, 400).trim() : null;

    if (title && link && /^https?:/i.test(link)) {
      items.push({
        title,
        description: description || null,
        image,
        link: link.trim(),
        source,
        category,
        publishedAt: isNaN(ts) ? null : new Date(ts).toISOString(),
      });
    }
  }
  return items;
}

// Pull a <meta property|name="prop" content="..."> value (either attr order).
function extractMeta(html, prop) {
  const escaped = prop.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  const patterns = [
    new RegExp(`<meta[^>]+(?:property|name)=["']${escaped}["'][^>]*content=["']([^"']*)["']`, "i"),
    new RegExp(`<meta[^>]+content=["']([^"']*)["'][^>]*(?:property|name)=["']${escaped}["']`, "i"),
  ];
  for (const re of patterns) {
    const m = html.match(re);
    if (m && m[1]) return decodeEntities(m[1]).trim();
  }
  return null;
}

// Best-effort upgrade: fetch the publisher page to (a) replace Bing's thumbnail
// with the article's full-res og:image, (b) get a richer og:description, and
// (c) grab article text for summaries. The Bing feed already provides image +
// description, so this only runs when asked, and any failure leaves the feed
// values intact (many large publishers block datacenter fetches).
async function enrichArticle(item, { wantImage, wantDescription, wantText }) {
  const out = { url: item.link, image: item.image, description: item.description, text: "" };
  if (!wantImage && !wantDescription && !wantText) return out;
  try {
    const html = await fetchWithRetry(item.link);
    if (wantImage) {
      const og = extractMeta(html, "og:image") || extractMeta(html, "twitter:image");
      if (og) out.image = og;
    }
    if (wantDescription) {
      const og =
        extractMeta(html, "og:description") ||
        extractMeta(html, "description") ||
        extractMeta(html, "twitter:description");
      if (og) out.description = og;
    }
    if (wantText) out.text = extractArticleText(html);
  } catch (e) {
    console.log(`enrich failed for ${item.link}: ${e.message}`);
  }
  return out;
}

// Translate a {title, description} pair to Farsi in a single Workers AI call.
// Returns the original strings unchanged if the model is unavailable/errors.
async function translateToFarsi(env, title, description) {
  const prompt =
    "متن انگلیسی زیر را به فارسیِ روان و طبیعی ترجمه کن. " +
    "دقیقاً با همین قالب و بدون هیچ توضیح اضافه پاسخ بده:\n" +
    "TITLE: <ترجمهٔ عنوان>\n" +
    "DESC: <ترجمهٔ توضیح>\n\n" +
    `عنوان: ${title || ""}\n` +
    `توضیح: ${description || ""}`;
  try {
    const res = await env.AI.run(SUMMARY_MODEL, {
      messages: [{ role: "user", content: prompt }],
      max_tokens: 1200,
      temperature: 0.2,
    });
    const msg = res && res.choices && res.choices[0] ? res.choices[0].message : null;
    let raw = ((res && res.response) || (msg && msg.content) || "").trim();
    raw = raw.replace(/<(think|reasoning)>[\s\S]*?<\/\1>/gi, "").trim();
    const tm = raw.match(/TITLE:\s*([\s\S]*?)(?:\n+\s*DESC:|$)/i);
    const dm = raw.match(/DESC:\s*([\s\S]*)$/i);
    return {
      title: tm && tm[1].trim() ? tm[1].trim() : title,
      description: dm && dm[1].trim() ? dm[1].trim() : description,
    };
  } catch (e) {
    console.error(`translate failed: ${e.message}`);
    return { title, description };
  }
}

// Produce a 2-3 sentence summary of an article in the requested language.
async function generateSummary(env, title, text, lang) {
  const input = (text || "").slice(0, MAX_MODEL_INPUT_CHARS).trim();
  if (input.length < 80) return "";
  const prompt =
    lang === "fa"
      ? "متن مقاله زیر را در ۲ تا ۳ جملهٔ بی‌طرفانه به فارسی روان خلاصه کن. فقط خلاصه را بنویس.\n\n" +
        `عنوان: ${title}\n\nمتن:\n${input}`
      : "Summarize the article below in 2-3 neutral sentences. Output only the summary.\n\n" +
        `Title: ${title}\n\nArticle:\n${input}`;
  try {
    const res = await env.AI.run(SUMMARY_MODEL, {
      messages: [{ role: "user", content: prompt }],
      max_tokens: 1200,
      temperature: 0.3,
    });
    const msg = res && res.choices && res.choices[0] ? res.choices[0].message : null;
    let raw = ((res && res.response) || (msg && msg.content) || "").trim();
    return raw.replace(/<(think|reasoning)>[\s\S]*?<\/\1>/gi, "").trim();
  } catch (e) {
    console.error(`summary failed: ${e.message}`);
    return "";
  }
}

// Self-describing payload for GET / so the API documents itself.
function apiInfo() {
  return {
    name: "nebula-news search API",
    description:
      "Free, key-less news search. Query any term and get article titles, " +
      "descriptions and images, optionally translated to Farsi.",
    endpoints: {
      "GET|POST /api/search": {
        summary: "Search any query across multiple news engines (merged + de-duped).",
        params: {
          q: "string (required) — search query, e.g. \"tennis\"",
          limit: `int 1-${SEARCH_MAX_LIMIT} (default ${SEARCH_DEFAULT_LIMIT})`,
          lang: "\"en\" (default) or \"fa\" — translate title/description to Farsi",
          engines: `csv of ${ALL_ENGINES.join("/")} (default ${DEFAULT_ENGINES.join(",")}). google is usually blocked from Cloudflare IPs`,
          image: "bool (default true) — include the article image",
          description: "bool (default true) — include the article description",
          summary: "bool (default false) — add an AI summary in `lang`",
          enrich:
            "bool (default false) — fetch each publisher page for a higher-res " +
            "image and richer description (slower, some sites block it)",
          original:
            "bool (default false) — when lang=fa, also return title_en/description_en",
          mkt: "string (default en-US) — locale for sources, e.g. fa-IR, de-DE",
          cache: `bool (default true) — serve/store the response in KV for ${SEARCH_CACHE_TTL}s`,
        },
        examples: [
          "/api/search?q=tennis",
          "/api/search?q=tennis&lang=fa&limit=5",
          "/api/search?q=climate%20change&image=false&summary=true",
          "/api/search?q=mars&engines=bing,gdelt",
        ],
      },
      "GET|POST /api/latest": {
        summary: "Latest headlines across ~100 curated RSS feeds, optionally filtered.",
        params: {
          category: `one of: all (default), ${FEED_CATEGORIES.join(", ")}`,
          q: "string (optional) — keyword filter over title + description",
          limit: `int 1-${LATEST_MAX_LIMIT} (default ${LATEST_DEFAULT_LIMIT})`,
          feeds: `int 1-${LATEST_MAX_FEEDS} (default ${LATEST_DEFAULT_FEEDS}) — how many feeds to fetch this request`,
          perSource: "int (default 3, 0 = unlimited) — cap results per outlet for diversity",
          lang: "\"en\" (default) or \"fa\"",
          image: "bool (default true)",
          description: "bool (default true)",
          original: "bool (default false) — when lang=fa, also return *_en fields",
          cache: `bool (default true) — KV cache for ${SEARCH_CACHE_TTL}s`,
        },
        examples: [
          "/api/latest",
          "/api/latest?category=tech&limit=30",
          "/api/latest?category=sports&q=tennis",
          "/api/latest?category=world&lang=fa&limit=10",
        ],
      },
    },
    notes: [
      "No API key required. CORS is open.",
      "Free Cloudflare plan allows ~50 outbound fetches per request; that bounds `feeds` and enriched/summarized `limit`.",
    ],
  };
}

async function handleSearch(request, env) {
  // Accept params from the query string (GET) or a JSON body (POST).
  let params;
  if (request.method === "POST") {
    try {
      params = await request.json();
    } catch {
      return jsonResponse({ error: "Invalid JSON body." }, 400);
    }
  } else {
    params = Object.fromEntries(new URL(request.url).searchParams);
  }

  const q = (params.q || params.query || "").toString().trim();
  if (!q) {
    return jsonResponse(
      { error: "Missing required parameter 'q' (the search query)." },
      400
    );
  }

  const lang = (params.lang || "en").toString().toLowerCase() === "fa" ? "fa" : "en";
  const limit = clamp(
    parseInt(params.limit, 10) || SEARCH_DEFAULT_LIMIT,
    1,
    SEARCH_MAX_LIMIT
  );
  const wantImage = boolParam(params.image, true);
  const wantDescription = boolParam(params.description, true);
  const wantSummary = boolParam(params.summary, false);
  const wantOriginal = boolParam(params.original, false);
  // Bing already returns image + description in the feed, so enrichment
  // (fetching each publisher page for higher-res og: data) is opt-in.
  const enrich = boolParam(params.enrich, false);
  const mkt = (params.mkt || "en-US").toString();
  const engines = parseEngines(params.engines);
  const useCache = boolParam(params.cache, true);

  // 0. Serve a recent identical response from KV (saves searches + AI cost).
  const cacheKey =
    "search:" +
    btoa(
      encodeURIComponent(
        JSON.stringify({ q, lang, limit, wantImage, wantDescription, wantSummary, wantOriginal, enrich, mkt, engines })
      )
    );
  if (useCache && env.NEWS_KV) {
    try {
      const hit = await env.NEWS_KV.get(cacheKey);
      if (hit) {
        return new Response(hit, {
          headers: { "Content-Type": "application/json; charset=utf-8", "X-Cache": "HIT", ...CORS_HEADERS },
        });
      }
    } catch (e) {
      console.log(`cache read failed: ${e.message}`);
    }
  }

  // 1. Search every selected engine in parallel, then merge + de-dupe.
  let rawItems;
  try {
    rawItems = await searchAllEngines(q, { engines, mkt, limit });
  } catch (e) {
    return jsonResponse({ error: `Search failed: ${e.message}` }, 502);
  }

  // 2. Optionally enrich (upgrade image/description from the publisher page,
  //    and fetch article text for summaries). Otherwise use the feed values.
  let enriched;
  if (enrich || wantSummary) {
    enriched = await mapPool(rawItems, ENRICH_CONCURRENCY, (it) =>
      enrichArticle(it, { wantImage, wantDescription, wantText: wantSummary })
    );
  } else {
    enriched = rawItems.map((it) => ({
      url: it.link,
      image: it.image,
      description: it.description,
      text: "",
    }));
  }

  // 3. Assemble results, with optional Farsi translation + AI summary.
  const results = await mapPool(rawItems, TRANSLATE_CONCURRENCY, async (it, i) => {
    const en = enriched[i];
    let title = it.title;
    let description = wantDescription ? en.description : undefined;
    const titleEn = title;
    const descEn = description;

    if (lang === "fa") {
      const fa = await translateToFarsi(env, title, description || "");
      title = fa.title;
      if (wantDescription) description = fa.description;
    }

    let summary;
    if (wantSummary) summary = await generateSummary(env, it.title, en.text, lang);

    const out = { title };
    if (wantDescription) out.description = description || null;
    if (wantImage) out.image = en.image;
    out.url = en.url;
    out.source = it.source;
    out.publishedAt = it.publishedAt;
    if (it.engine) out.engine = it.engine;
    if (wantSummary) out.summary = summary || null;
    if (lang === "fa" && wantOriginal) {
      out.title_en = titleEn;
      if (wantDescription) out.description_en = descEn || null;
    }
    return out;
  });

  const payload = JSON.stringify(
    { query: q, lang, engines, count: results.length, results },
    null,
    2
  );
  if (useCache && env.NEWS_KV) {
    try {
      await env.NEWS_KV.put(cacheKey, payload, { expirationTtl: SEARCH_CACHE_TTL });
    } catch (e) {
      console.log(`cache write failed: ${e.message}`);
    }
  }
  return new Response(payload, {
    headers: { "Content-Type": "application/json; charset=utf-8", "X-Cache": "MISS", ...CORS_HEADERS },
  });
}

// ---------------------------------------------------------------------------
//  Firehose:  GET | POST /api/latest
//  Pulls the latest headlines across many curated RSS feeds (optionally one
//  category, optionally keyword-filtered), merged + de-duped + newest-first.
// ---------------------------------------------------------------------------
async function handleLatest(request, env) {
  let params;
  if (request.method === "POST") {
    try {
      params = await request.json();
    } catch {
      return jsonResponse({ error: "Invalid JSON body." }, 400);
    }
  } else {
    params = Object.fromEntries(new URL(request.url).searchParams);
  }

  const category = (params.category || "all").toString().toLowerCase();
  if (category !== "all" && !FEED_CATEGORIES.includes(category)) {
    return jsonResponse(
      { error: `Unknown category '${category}'.`, categories: ["all", ...FEED_CATEGORIES] },
      400
    );
  }
  const lang = (params.lang || "en").toString().toLowerCase() === "fa" ? "fa" : "en";
  const limit = clamp(parseInt(params.limit, 10) || LATEST_DEFAULT_LIMIT, 1, LATEST_MAX_LIMIT);
  const maxFeeds = clamp(parseInt(params.feeds, 10) || LATEST_DEFAULT_FEEDS, 1, LATEST_MAX_FEEDS);
  const wantImage = boolParam(params.image, true);
  const wantDescription = boolParam(params.description, true);
  const wantOriginal = boolParam(params.original, false);
  const keyword = (params.q || params.query || "").toString().trim().toLowerCase();
  // Spread results across outlets so a few prolific feeds don't dominate.
  // 0 = no cap. Default 3 per source.
  const perSource = clamp(parseInt(params.perSource, 10) >= 0 ? parseInt(params.perSource, 10) : 3, 0, limit);
  const useCache = boolParam(params.cache, true);

  const cacheKey =
    "latest:" +
    btoa(
      encodeURIComponent(
        JSON.stringify({ category, lang, limit, maxFeeds, wantImage, wantDescription, wantOriginal, keyword, perSource })
      )
    );
  if (useCache && env.NEWS_KV) {
    try {
      const hit = await env.NEWS_KV.get(cacheKey);
      if (hit) {
        return new Response(hit, {
          headers: { "Content-Type": "application/json; charset=utf-8", "X-Cache": "HIT", ...CORS_HEADERS },
        });
      }
    } catch (e) {
      console.log(`cache read failed: ${e.message}`);
    }
  }

  // 1. Fetch the selected feeds in parallel (best-effort; dead feeds -> []).
  const selected = selectFeeds(category, maxFeeds);
  const lists = await mapPool(selected, FEED_CONCURRENCY, async (f) => {
    try {
      const res = await fetchOnce(f.url, { timeoutMs: 7000 });
      if (!res.ok) return [];
      const xml = await res.text();
      return parseFeedItemsRich(xml, f.source, f.category);
    } catch {
      return [];
    }
  });

  // 2. Merge, de-dupe by normalized URL, optional keyword filter, newest-first.
  const byKey = new Map();
  for (const list of lists) {
    for (const it of list) {
      if (keyword) {
        const hay = `${it.title} ${it.description || ""}`.toLowerCase();
        if (!hay.includes(keyword)) continue;
      }
      const key = normalizeUrl(it.link) || it.title.toLowerCase();
      if (!byKey.has(key)) byKey.set(key, it);
    }
  }
  const merged = [...byKey.values()].sort(
    (a, b) => (Date.parse(b.publishedAt) || 0) - (Date.parse(a.publishedAt) || 0)
  );
  // Diversity pass: first take up to `perSource` newest per outlet, then backfill
  // with the remainder (still newest-first) to reach `limit`.
  let top;
  if (perSource > 0) {
    const counts = {};
    const primary = [];
    const overflow = [];
    for (const it of merged) {
      const n = (counts[it.source] = (counts[it.source] || 0) + 1);
      (n <= perSource ? primary : overflow).push(it);
    }
    top = [...primary, ...overflow].slice(0, limit);
  } else {
    top = merged.slice(0, limit);
  }

  // 3. Assemble + optional Farsi translation.
  const results = await mapPool(top, TRANSLATE_CONCURRENCY, async (it) => {
    let title = it.title;
    let description = wantDescription ? it.description : undefined;
    const titleEn = title;
    const descEn = description;
    if (lang === "fa") {
      const fa = await translateToFarsi(env, title, description || "");
      title = fa.title;
      if (wantDescription) description = fa.description;
    }
    const out = { title };
    if (wantDescription) out.description = description || null;
    if (wantImage) out.image = it.image || null;
    out.url = it.link;
    out.source = it.source;
    out.category = it.category;
    out.publishedAt = it.publishedAt;
    if (lang === "fa" && wantOriginal) {
      out.title_en = titleEn;
      if (wantDescription) out.description_en = descEn || null;
    }
    return out;
  });

  const payload = JSON.stringify(
    {
      category,
      lang,
      feedsQueried: selected.length,
      count: results.length,
      results,
    },
    null,
    2
  );
  if (useCache && env.NEWS_KV) {
    try {
      await env.NEWS_KV.put(cacheKey, payload, { expirationTtl: SEARCH_CACHE_TTL });
    } catch (e) {
      console.log(`cache write failed: ${e.message}`);
    }
  }
  return new Response(payload, {
    headers: { "Content-Type": "application/json; charset=utf-8", "X-Cache": "MISS", ...CORS_HEADERS },
  });
}

export default {
  // HTTP entrypoint: serves the public search API (cron path is `scheduled`).
  async fetch(request, env, ctx) {
    const url = new URL(request.url);
    const path = url.pathname.replace(/\/+$/, "") || "/";

    if (request.method === "OPTIONS") {
      return new Response(null, { status: 204, headers: CORS_HEADERS });
    }
    if (path === "/api/search") {
      if (request.method !== "GET" && request.method !== "POST") {
        return jsonResponse({ error: "Use GET or POST." }, 405);
      }
      return handleSearch(request, env);
    }
    if (path === "/api/latest") {
      if (request.method !== "GET" && request.method !== "POST") {
        return jsonResponse({ error: "Use GET or POST." }, 405);
      }
      return handleLatest(request, env);
    }
    if (path === "/" || path === "/api") {
      return jsonResponse(apiInfo());
    }
    return jsonResponse({ error: "Not found.", path }, 404);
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
