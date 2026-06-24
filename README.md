<p align="center">
  <img src="banner.png" alt="nebula-news — serverless news aggregation, search API, and Telegram bot on Cloudflare Workers" width="100%">
</p>

# nebula-news

> A [Cloudflare Worker](https://developers.cloudflare.com/workers/) that aggregates AI news from major tech publishers, summarizes and translates each article into **Farsi** with Workers AI, and posts it to a Telegram channel — and also exposes a free, key-less **news search API**. Fully serverless, zero infrastructure to manage.

<p align="left">
  <img alt="Cloudflare Workers" src="https://img.shields.io/badge/Cloudflare-Workers-F38020?logo=cloudflare&logoColor=white">
  <img alt="Workers AI" src="https://img.shields.io/badge/Workers%20AI-Gemma-F38020?logo=cloudflare&logoColor=white">
  <img alt="Telegram" src="https://img.shields.io/badge/Telegram-Bot-26A5E4?logo=telegram&logoColor=white">
  <img alt="Runtime" src="https://img.shields.io/badge/Runtime-JavaScript-F7DF1E?logo=javascript&logoColor=black">
</p>

---

## Overview

`nebula-news` runs on a cron trigger (every 5 minutes by default). On each tick it:

1. **Aggregates** the latest AI articles from a set of publisher RSS feeds (with Google News as a breadth fallback).
2. **Extracts** the real article body — from the feed's `<content:encoded>`/`<description>`, or by fetching the article page when the feed text is too short.
3. **Summarizes & translates** each article into a Farsi headline plus a neutral 2–3 sentence summary using [Workers AI](https://developers.cloudflare.com/workers-ai/) (Google **Gemma**).
4. **Posts** to a Telegram channel with a rich link-preview card and a "read full article" button.
5. **De-duplicates** every story in Cloudflare KV so the same article is never sent twice.

It is intentionally quiet: **failures are logged, never sent to Telegram.**

Separately, the same Worker serves a **free news API** over HTTP — search any
term across multiple engines, or pull the latest across ~85 RSS feeds, with
article titles, descriptions and images, optionally translated to Farsi or
summarized. See **[API.md](./API.md)** for the full reference.

## News API (quick look)

No API key required. Two endpoints:

```bash
BASE="https://nebula-news.<your-subdomain>.workers.dev"

# Search any term across Bing + GDELT (merged, de-duped)
curl "$BASE/api/search?q=tennis&limit=5"

# Same search, translated to Farsi via Workers AI
curl "$BASE/api/search?q=tennis&lang=fa&limit=5"

# Firehose: latest headlines across ~85 curated feeds
curl "$BASE/api/latest?category=tech&limit=20"
curl "$BASE/api/latest?category=world&lang=fa&limit=10"
```

```jsonc
{
  "query": "tennis",
  "lang": "en",
  "engines": ["bing", "gdelt"],
  "count": 1,
  "results": [
    {
      "title": "How to watch Serena Williams at 2026 Wimbledon",
      "description": "Wimbledon airs live on ESPN and streams on ESPN+ ...",
      "image": "https://www.bing.com/th?id=ONUT.Hm_kgniuo1Sh4n3cqtuxDg&pid=News",
      "url": "https://www.nbcsports.com/tennis/news/how-to-watch-serena-williams-wimbledon-2026-comeback",
      "source": "NBC Sports",
      "publishedAt": "2026-06-23T13:15:00.000Z",
      "engine": "bing"
    }
  ]
}
```

Every field is opt-in (`image`, `description`, `summary`, `lang`, `limit`,
`engines`, `category`, …) so you control the response shape. Full parameter
list, response schema, and more examples (JS, Python, POST) are in
**[API.md](./API.md)**, and live sample output across all 9 categories is in
**[TEST_RESULTS.md](./TEST_RESULTS.md)**.

## How it works

```
            ┌──────────────────────────────────────────────────────────┐
 cron tick  │  scheduled()                                             │
 (every 5m) │                                                          │
────────────▶  gatherItems()  ── publisher RSS feeds ──┐               │
            │       │           (Google News fallback) │               │
            │       ▼                                   │               │
            │  de-dupe in-run by normalized link        │               │
            │       │                                   │               │
            │       ▼                                   ▼               │
            │  for each new item ──▶ getArticleText() ──▶ Workers AI    │
            │       │                                     (Gemma → FA)  │
            │       ▼                                                   │
            │  KV seen?  ──yes──▶ skip                                  │
            │       │no                                                 │
            │       ▼                                                   │
            │  sendToTelegram()  ──▶  mark seen in KV (link + title)    │
            └──────────────────────────────────────────────────────────┘
```

### News sources

Publisher feeds (carry real article text, so summaries are grounded):

- TechCrunch — Artificial Intelligence
- Ars Technica — AI
- VentureBeat — AI
- MIT Technology Review — Artificial Intelligence
- WIRED — AI

If **all** publisher feeds return nothing, it falls back to a Google News AI search feed for breadth.

### De-duplication

The same story can appear with a slightly different headline across runs or across feeds. To avoid re-posting it, each sent article is recorded in KV under a **normalized-link key** (fragment and tracking params like `utm_*`/`fbclid` stripped, trailing slash trimmed), with the **title** kept as a secondary fallback key. Records expire after 7 days.

On the **very first run**, the current feed window is seeded as "seen" without sending, so the channel isn't flooded with a backlog burst.

### Safety rails

| Guard | Value | Purpose |
| --- | --- | --- |
| `WINDOW_SIZE` | 15 | newest N items considered per run |
| `MAX_SENT_PER_RUN` | 8 | cap messages per tick; overflow deferred to the next tick |
| `SEEN_TTL_SECONDS` | 7 days | how long a story is remembered |
| `MAX_RETRIES` | 2 | retries (exponential backoff) on fetch failure |
| `MAX_MODEL_INPUT_CHARS` | 6000 | article text truncated before summarizing |

## Project structure

```
.
├── src/
│   └── worker.js              # the entire Worker (news API + scheduled handlers)
├── API.md                     # news API reference (/api/search + /api/latest)
├── TEST_RESULTS.md            # sample live output, 2 tests per category
├── wrangler.jsonc.example     # config template — copy to wrangler.jsonc and fill in
├── package.json
└── .gitignore
```

## Prerequisites

- A [Cloudflare account](https://dash.cloudflare.com/sign-up) with Workers AI enabled.
- [Node.js](https://nodejs.org/) 18+ and [Wrangler](https://developers.cloudflare.com/workers/wrangler/) (installed as a dev dependency).
- A Telegram bot token (from [@BotFather](https://t.me/BotFather)) and the chat/channel ID you want to post to. The bot must be an admin of the target channel.

## Setup

```bash
# 1. Install dependencies
npm install

# 2. Create your local config from the template
cp wrangler.jsonc.example wrangler.jsonc
#    then edit wrangler.jsonc and fill in account_id and TELEGRAM_CHAT_ID

# 3. Create the KV namespace and paste the returned id into wrangler.jsonc
npx wrangler kv namespace create NEWS_KV

# 4. Store the bot token as a secret (NOT committed to the repo)
npx wrangler secret put TELEGRAM_BOT_TOKEN

# 5. Deploy
npm run deploy
```

### Configuration reference

| Binding / var | Where it's set | Description |
| --- | --- | --- |
| `TELEGRAM_BOT_TOKEN` | **secret** (`wrangler secret put`) | Telegram bot token — never in code or config |
| `TELEGRAM_CHAT_ID` | `vars` in `wrangler.jsonc` | Target channel/chat ID, e.g. `-1001234567890` |
| `NEWS_KV` | `kv_namespaces` binding | KV namespace used for de-duplication |
| `AI` | `ai` binding | Workers AI binding (Gemma summarization) |

## Local development

```bash
npm run dev      # run the Worker locally with Wrangler
npm run tail     # stream live logs from the deployed Worker
```

To exercise the scheduled handler locally, trigger the cron event from the `wrangler dev` console (or hit the Worker's scheduled test endpoint per the [Wrangler docs](https://developers.cloudflare.com/workers/runtime-apis/handlers/scheduled/#test-cron-triggers)).

## Customization

All tunables live at the top of `src/worker.js`:

- **`PUBLISHER_FEEDS`** — add or remove RSS feeds.
- **`SUMMARY_MODEL`** — swap the Workers AI model.
- **`WINDOW_SIZE`, `MAX_SENT_PER_RUN`, `SEEN_TTL_SECONDS`** — tune volume and memory.
- The output language/format lives in `generateFarsi()` — adjust the prompt to change language or summary style.

The cron schedule is set in `wrangler.jsonc` under `triggers.crons`.

## Security

- **No credentials are committed.** The bot token is a Wrangler secret; the real `wrangler.jsonc` (which holds your account ID, KV namespace ID, and chat ID) is gitignored. Only `wrangler.jsonc.example` with placeholders is published.
- The Telegram pipeline is unaffected by the HTTP API: the bot token is only read by the cron `scheduled()` handler, never by the public `/api/search` endpoint.
- The search API is **public and key-less by design**. It exposes only news search (no secrets, no account data). If you want to lock it down, put [Cloudflare Access](https://developers.cloudflare.com/cloudflare-one/policies/access/) or a WAF rule in front of the Worker, or add an API-key check at the top of `handleSearch()`.

## License

MIT
