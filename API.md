# nebula-news Search API

A free, **key-less** news API served by the same Cloudflare Worker that powers
the AI-news-to-Telegram bot. It has two endpoints:

- **`/api/search`** — search any term (e.g. `tennis`) across **multiple news
  engines** (Bing + GDELT, optionally Google), merged and de-duplicated.
- **`/api/latest`** — the latest headlines across **~85 curated RSS feeds** in
  9 categories, optionally filtered by keyword.

Both return article **title**, **description**, **image**, source link and
publish date — optionally translated to **Farsi** and (for search) with an
**AI summary**. Every field is opt-in, so the caller has full control over the
response shape.

- **No API key. No auth.** Just call it.
- **Search engines:** Bing News RSS + [GDELT](https://www.gdeltproject.org/)
  (both reachable from datacenter IPs). Google News is available but **blocked
  from Cloudflare IPs**, so it's off by default.
- **Firehose:** ~85 RSS/Atom feeds (BBC, NYT, Guardian, TechCrunch, WIRED,
  CNBC, ESPN-style sports, science, gaming, AI, …). Dead/blocked feeds are
  skipped per-request.
- **Translation / summaries:** Cloudflare Workers AI (Gemma), only when requested.

---

## Base URL

After deploying the Worker (`npm run deploy`), the API lives at your Worker's URL:

```
https://nebula-news.<your-subdomain>.workers.dev
```

Replace `<your-subdomain>` with your `*.workers.dev` subdomain (or your custom
domain). All examples below use `$BASE` for that origin.

---

## Endpoints

| Method      | Path          | Description                              |
| ----------- | ------------- | ---------------------------------------- |
| `GET`       | `/`           | Self-describing JSON (this API's schema) |
| `GET`/`POST`| `/api/search` | Search news by query (multi-engine)      |
| `GET`/`POST`| `/api/latest` | Latest headlines across ~85 RSS feeds    |

`OPTIONS` is handled for CORS preflight. CORS is open (`Access-Control-Allow-Origin: *`),
so the API is callable directly from a browser.

---

## `GET | POST /api/search`

Send parameters either as **query-string** params (GET) or as a **JSON body**
(POST with `Content-Type: application/json`). Names and meanings are identical.

### Parameters

| Param         | Type    | Default   | Description |
| ------------- | ------- | --------- | ----------- |
| `q` (or `query`) | string | — **(required)** | The search term, e.g. `tennis`. |
| `limit`       | int     | `8`       | Number of results, `1`–`20`. |
| `engines`     | csv     | `bing,gdelt` | Which engines to merge: any of `bing`, `gdelt`, `google`. `google` is usually blocked from Cloudflare IPs (returns nothing from the deployed Worker). |
| `lang`        | string  | `en`      | `en` = leave as-is. `fa` = translate `title` and `description` to Farsi via Workers AI. |
| `image`       | bool    | `true`    | Include the `image` field. |
| `description` | bool    | `true`    | Include the `description` field. |
| `summary`     | bool    | `false`   | Add an AI-generated 2–3 sentence `summary` (in `lang`). Requires fetching the article, so it's slower and may be `null` for sites that block bots. |
| `enrich`      | bool    | `false`   | Fetch each publisher page to upgrade the Bing thumbnail to the article's full-res `og:image` and a richer `og:description`. Slower; some large publishers block datacenter fetches (the feed values are kept on failure). |
| `original`    | bool    | `false`   | When `lang=fa`, also return the untranslated `title_en` / `description_en`. |
| `mkt`         | string  | `en-US`   | Bing market/locale for the *source* results, e.g. `fa-IR`, `de-DE`, `en-GB`. |
| `cache`       | bool    | `true`    | Serve/store the response in KV for 10 minutes (set `false` to force-refresh). |

Booleans accept `true/false`, `1/0`, `yes/no`, `on/off` (and real JSON booleans in POST bodies).

### Response

```jsonc
{
  "query": "tennis",
  "lang": "en",
  "engines": ["bing", "gdelt"],
  "count": 2,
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

Per-result fields:

| Field          | Type           | Notes |
| -------------- | -------------- | ----- |
| `title`        | string         | Article headline (Farsi when `lang=fa`). |
| `description`  | string \| null | Short description. Only present when `description=true`. |
| `image`        | string \| null | Image URL. Only present when `image=true`. `null` if none found. |
| `url`          | string         | The real publisher article URL (Bing redirect links are unwrapped). |
| `source`       | string \| null | Publisher name. |
| `publishedAt`  | string \| null | ISO-8601 timestamp. |
| `summary`      | string \| null | Only present when `summary=true`. |
| `engine`       | string         | Which engine produced this result (`bing` / `gdelt` / `google`). |
| `title_en`     | string         | Only when `lang=fa` **and** `original=true`. |
| `description_en` | string \| null | Only when `lang=fa` **and** `original=true`. |

Response headers include `X-Cache: HIT` or `MISS`.

### Errors

Errors are returned as JSON with the appropriate status code:

```json
{ "error": "Missing required parameter 'q' (the search query)." }
```

| Status | When |
| ------ | ---- |
| `400`  | Missing `q`, or invalid JSON body. |
| `404`  | Unknown path. |
| `405`  | Method other than GET/POST on `/api/search`. |
| `502`  | The upstream news search failed. |

---

## `GET | POST /api/latest`

The **firehose**: latest headlines pulled across ~85 curated RSS feeds, merged,
de-duplicated, spread across outlets, and sorted newest-first. Unlike `/api/search`
it isn't a keyword search — it's "what's new right now" — but you can narrow it
with a `category` and/or an optional `q` keyword filter.

### Parameters

| Param         | Type    | Default | Description |
| ------------- | ------- | ------- | ----------- |
| `category`    | string  | `all`   | One of: `all`, `world`, `tech`, `business`, `science`, `sports`, `health`, `entertainment`, `gaming`, `ai`. |
| `q` (or `query`) | string | —     | Optional keyword filter over title + description. |
| `limit`       | int     | `25`    | Number of results, `1`–`60`. |
| `feeds`       | int     | `20`    | How many feeds to fetch this request, `1`–`50`. For `category=all` they're sampled round-robin across categories. |
| `perSource`   | int     | `3`     | Max results per outlet (for source diversity). `0` = no cap. |
| `lang`        | string  | `en`    | `fa` translates `title`/`description` to Farsi. |
| `image`       | bool    | `true`  | Include the `image` field. |
| `description` | bool    | `true`  | Include the `description` field. |
| `original`    | bool    | `false` | When `lang=fa`, also return `title_en`/`description_en`. |
| `cache`       | bool    | `true`  | Serve/store the response in KV for 10 minutes. |

### Response

```jsonc
{
  "category": "tech",
  "lang": "en",
  "feedsQueried": 18,
  "count": 2,
  "results": [
    {
      "title": "YouTube settles early test case over social media addiction",
      "description": "The company agreed to settle ...",
      "image": "https://...jpg",
      "url": "https://www.engadget.com/...",
      "source": "Engadget",
      "category": "tech",
      "publishedAt": "2026-06-23T18:02:00.000Z"
    }
  ]
}
```

Same per-result fields as `/api/search` (plus `category`), minus `engine`/`summary`.

> **Note on feeds & the free plan.** Cloudflare's free plan allows ~50 outbound
> fetches per request, which is why `feeds` defaults to 20 and caps at 50. To
> sweep *all* ~85 feeds in one call you'd use a paid plan (1000 subrequests) or
> just call per-category. A few outlets (ESPN, IGN, …) block datacenter requests
> and are skipped automatically.

---

## Examples

### cURL — basic

```bash
curl "$BASE/api/search?q=tennis&limit=5"
```

### cURL — Farsi, with originals

```bash
curl "$BASE/api/search?q=artificial%20intelligence&lang=fa&limit=5&original=true"
```

### cURL — only titles + descriptions (no images), with AI summaries

```bash
curl "$BASE/api/search?q=climate%20change&image=false&summary=true"
```

### cURL — POST with a JSON body

```bash
curl -X POST "$BASE/api/search" \
  -H "Content-Type: application/json" \
  -d '{ "q": "wimbledon", "limit": 3, "lang": "fa" }'
```

### cURL — choose engines

```bash
curl "$BASE/api/search?q=mars&engines=bing,gdelt"
```

### cURL — latest headlines (firehose)

```bash
curl "$BASE/api/latest"                              # latest across all categories
curl "$BASE/api/latest?category=tech&limit=30"       # latest tech
curl "$BASE/api/latest?category=sports&q=tennis"     # latest sports mentioning tennis
curl "$BASE/api/latest?category=world&lang=fa&limit=10"  # latest world news in Farsi
```

### JavaScript (browser / Node)

```js
const res = await fetch(`${BASE}/api/search?q=tennis&lang=fa&limit=5`);
const data = await res.json();
for (const a of data.results) {
  console.log(a.title, "—", a.url);
}
```

### Python

```python
import requests

r = requests.get(f"{BASE}/api/search", params={
    "q": "tennis",
    "lang": "fa",
    "limit": 5,
    "image": "true",
})
for a in r.json()["results"]:
    print(a["title"], a["url"])
```

---

## Notes & limits

- **Farsi (`lang=fa`) and `summary=true`** call Workers AI and are therefore
  slower and subject to your account's Workers AI usage. English, no-summary
  requests need no AI at all.
- **`enrich` / `summary`** fetch the publisher's page. Some large sites (ESPN,
  etc.) block datacenter requests; in that case the image/description fall back
  to Bing's feed values and `summary` may be `null`. The `url` is always returned.
- **Caching** (on by default, 10 min) is keyed on the full set of options, so
  `tennis&lang=fa` and `tennis&lang=en` are cached separately. It both speeds up
  repeated calls and reduces Workers AI cost. Pass `cache=false` to bypass.
- **Result cap:** `limit` is clamped to `20`. Each enriched/summarized result
  costs one extra outbound fetch, so keep `limit` modest when using those flags.

---

## How it works (pipelines)

**`/api/search`** — fan out to engines, merge, then optionally enrich/translate:

```
q ──► [bing] [gdelt] (google)  ──► merge + de-dupe by URL ──► newest-first
        (parallel, best-effort)              │
                       (enrich? / summary?) ──► fetch publisher page ──► og:image / og:description / text
                                    │
                          (lang=fa?) ──► Workers AI translate title + description
                                    │
                          (summary?) ──► Workers AI summarize article text
                                    │
                                 JSON response  (cached in KV for 10 min)
```

**`/api/latest`** — fan out to many feeds, merge, diversify:

```
category ──► select feeds ──► fetch N in parallel (best-effort) ──► parse items
                                    │
                  merge + de-dupe ──► (q keyword filter?) ──► newest-first ──► cap per source
                                    │
                          (lang=fa?) ──► Workers AI translate ──► JSON response (cached 10 min)
```

The cron-driven Telegram pipeline (`scheduled`) is unchanged and independent of
both endpoints.
