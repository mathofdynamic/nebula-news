# nebula-news API — Test Results

Generated: 2026-06-24T09:33:58.713Z

For each of the 9 categories: **Test A** = `/api/latest` (recent headlines from that category's RSS feeds) and **Test B** = `/api/search` (a topical query across Bing + GDELT). 4 results each. Run against local `wrangler dev` (real outbound fetches).

---

## Summary

| Category | /api/latest (feeds → results) | /api/search query → results |
| --- | --- | --- |
| world | 20 → 4 | "middle east" → 4 |
| tech | 18 → 4 | "artificial intelligence" → 4 |
| business | 10 → 4 | "stock market" → 4 |
| science | 10 → 4 | "space discovery" → 4 |
| sports | 6 → 4 | "tennis" → 4 |
| health | 5 → 4 | "nutrition" → 4 |
| entertainment | 7 → 4 | "box office" → 4 |
| gaming | 4 → 4 | "video game release" → 4 |
| ai | 5 → 4 | "openai" → 4 |

---

## WORLD

### Test A — `GET /api/latest?category=world&limit=4`
feedsQueried: 20 · returned: 4 · 10165ms · HTTP 200

**1. EU hosts Taliban officials for migrant talks amid protests from rights groups**  
*France 24 · 2026-06-24T09:30:06.000Z*  
<img src="https://s.france24.com/media/display/df1855b4-6faa-11f1-b593-005056bfb2b6/w:1024/p:16x9/EN-20260624-101835-102027-CS.jpg" width="280" alt="">  
An Afghan Taliban delegation met EU officials in Brussels on Tuesday for the first time, an event rights groups denounced as legitimising the Islamists but the EU has defended as a step ​towards making it ‌easier to repatriate failed asylum seekers.  
🔗 https://www.france24.com/en/video/20260624-eu-hosts-taliban-officials-for-migrant-talks-amid-protests-from-rights-groups

**2. Trump Lashes Out at ‘Meaningless’ Senate Rebuke Over Iran War**  
*TIME · 2026-06-24T09:30:03.000Z*  
<img src="https://static.time.com/v3/assets/bltea6093859af6183b/bltd5ecf971505188b5/6a3b9e88d706bf397022a1c9/donald-trump.jpg?branch=production" width="280" alt="">  
Four Republicans joined most Democrats to pass a war powers resolution, though it may just be symbolic.  
🔗 https://time.com/article/2026/06/24/senate-vote-war-powers-resolution-iran-trump-republicans/

**3. 🔴 France confirms first Ebola case in doctor returning from humanitarian mission in DR Congo**  
*France 24 · 2026-06-24T09:29:07.000Z*  
🔗 https://www.france24.com/en/france/20260624-france-confirms-first-ebola-case-in-doctor-returning-from-dr-congo-mission

**4. Spanish PM Sanchez denies 'widespread' corruption after ex-top aide jailed**  
*France 24 · 2026-06-24T09:28:54.000Z*  
<img src="https://s.france24.com/media/display/c8b857ca-6fae-11f1-b428-005056a97e36/w:1024/p:16x9/capture-19161355566a3ba2c65e74d5-31017652.jpg" width="280" alt="">  
Spanish Prime Minister Pedro Sanchez on Wednesday dismissed allegations of "widespread corruption" against his Socialists after an ex-top aide was jailed for a graft scandal, the latest in a string of corruption investigations into Sanchez’s relatives and former top political allies, including his w  
🔗 https://www.france24.com/en/video/20260624-spanish-pm-sanchez-denies-widespread-corruption-after-ex-top-aide-jailed

### Test B — `GET /api/search?q=middle%20east&limit=4`
engines: ["bing","gdelt"] · returned: 4 · 3156ms · HTTP 200

**1. ‘Exploding oil?!’ The Middle East is about to find out**  
*CNN on MSN · 2026-06-24T00:00:25.000Z*  
<img src="http://www.bing.com/th?id=ORMS.9b01358e6ae3c0d3da82d60a11aece04&pid=News" width="280" alt="">  
The moment of truth is just about here.  
🔗 https://www.msn.com/en-us/news/world/exploding-oil-the-middle-east-is-about-to-find-out/ar-AA26ptv1

**2. Rubio kicks off Middle East trip as allies seek answers on Iran**  
*Reuters on MSN · 2026-06-23T22:38:41.000Z*  
<img src="http://www.bing.com/th?id=ONUT.wRM2yVoM9FMAxFG_QFMi5A&pid=News" width="280" alt="">  
By Gram Slattery ABU DHABI, June 24 (Reuters) - U.S. Secretary of State Marco Rubio begins a Middle East tour in earnest on Wednesday, seeking to reassure Gulf allies who view concessions in President ...  
🔗 https://www.msn.com/en-us/news/world/rubio-kicks-off-middle-east-trip-as-allies-seek-answers-on-iran/ar-AA26oOvE

**3. Middle East war: Cathay Pacific to lower fuel surcharges next Wed as oil prices fall**  
*Hong Kong Free Press on MSN · 2026-06-23T21:50:08.000Z*  
<img src="http://www.bing.com/th?id=ONUT.1yJmUS5Nz5WLRWudlqJvTg&pid=News" width="280" alt="">  
Hong Kong airline Cathay Pacific is to lower its fuel surcharges in response to the fall in global oil prices, which shot up in recent months after war broke out in the Middle East. From July 1, ...  
🔗 https://www.msn.com/en-xl/money/economy/middle-east-war-cathay-pacific-to-lower-fuel-surcharges-next-wed-as-oil-prices-fall/ar-AA26p3ze

**4. U.S. Treasury Yields Decline**  
*The Wall Street Journal on MSN · 2026-06-23T11:52:00.000Z*  
U.S. Treasury yields fell, with lower oil prices helping to push yields down.  
🔗 https://www.msn.com/en-us/money/markets/us-treasury-yields-decline/ar-AA26iKfE

---

## TECH

### Test A — `GET /api/latest?category=tech&limit=4`
feedsQueried: 18 · returned: 4 · 6010ms · HTTP 200

**1. The 8 tech and home deals our editors are actually buying this Prime Day**  
*ZDNet · 2026-06-24T09:30:50.000Z*  
ZDNET's editors are shopping for Prime Day just like you - and almost everything we're buying is under $100.  
🔗 https://www.zdnet.com/article/8-tech-deals-our-editors-are-actually-buying-this-amazon-prime-day-2026/

**2. Trump Administration to Meta: Pretty Please Let Us Vet Your AI Models?**  
*Gizmodo · 2026-06-24T09:30:42.000Z*  
<img src="https://gizmodo.com/app/uploads/2026/06/Trump-zuckerberg-1280x1009.jpg" width="280" alt="">  
Trump's AI executive order does not require compliance.  
🔗 https://gizmodo.com/trump-administration-to-meta-pretty-please-let-us-vet-your-ai-models-2000776432

**3. The 17 Best Amazon Prime Day Deals Under $30 We've Found**  
*WIRED · 2026-06-24T09:28:13.000Z*  
<img src="https://media.wired.com/photos/6a3a2e97ea2c52b725f77407/master/pass/The-Best-Amazon-Prime-Day-Deals-Under-$30.jpg" width="280" alt="">  
Everything is expensive. Treat yourself to one of these WIRED-tested and -approved Prime Day picks under $30.  
🔗 https://www.wired.com/story/best-amazon-prime-day-deals-under-30-06-24-2026/

**4. Best Prime Day Vacuum Deals Offer Up to 42% Off (2026): Shark, Dyson, Bissell**  
*WIRED · 2026-06-24T09:22:04.000Z*  
<img src="https://media.wired.com/photos/6a39be772d4e45566000b82c/master/pass/The-Best-Vacuum-Cleaner-Deals-for-Amazon-Prime-Day.jpg" width="280" alt="">  
Move over, spring cleaning. These vacuum deals will give your home the cleanest summer yet thanks to Amazon Prime Day.  
🔗 https://www.wired.com/story/prime-day-vacuum-deals-06-24-2026/

### Test B — `GET /api/search?q=artificial%20intelligence&limit=4`
engines: ["bing","gdelt"] · returned: 4 · 8017ms · HTTP 200

**1. Artificial intelligence set to transform Africa’s industrial sector at the 2026 Manufacturing Indaba**  
*IOL on MSN · 2026-06-24T01:17:51.000Z*  
<img src="http://www.bing.com/th?id=ONUT.nWE06OdeRqVuw7O4gI_NlQ&pid=News" width="280" alt="">  
Artificial intelligence is expected to play a major role in reshaping Africa’s industrial sector, with experts highlighting its potential to improve productivity, efficiency and competitiveness. The ...  
🔗 https://www.msn.com/en-za/news/other/artificial-intelligence-set-to-transform-africa-s-industrial-sector-at-the-2026-manufacturing-indaba/ar-AA26oBBN

**2. Better Artificial Intelligence (AI) Stock to Buy: SpaceX vs. Nvidia**  
*AOL · 2026-06-24T00:47:00.000Z*  
<img src="http://www.bing.com/th?id=ONUT.cF9wIk_1SLlXQighClGAww&pid=News" width="280" alt="">  
SpaceX has numerous ambitions in the artificial intelligence arena, but should retail investors favor it over the GPU giant?  
🔗 https://www.aol.com/articles/better-artificial-intelligence-ai-stock-004700000.html

**3. This Underrated Artificial Intelligence (AI) Stock Has Jumped 231% in 2026. Buy It Hand Over Fist Before It Becomes a Trillion-Dollar Company**  
*The Motley Fool on MSN · 2026-06-23T15:47:00.000Z*  
<img src="http://www.bing.com/th?id=ONUT.pbmVLwgPLEbVqZIoVMotHw&pid=News" width="280" alt="">  
Dell Technologies' growth has accelerated significantly due to AI, and it seems well-placed to sustain its impressive momentum amid booming demand for AI servers.  
🔗 https://www.msn.com/en-us/technology/artificial-intelligence/this-underrated-artificial-intelligence-ai-stock-has-jumped-231-in-2026-buy-it-hand-over-fist-before-it-becomes-a-trillion-dollar-company/ar-AA26nqcO

**4. Commemorating 70 Years of Artificial Intelligence**  
*AOL · 2026-06-22T18:45:00.000Z*  
<img src="http://www.bing.com/th?id=ONUT.jiIL0PFRo4wiihHGtnQHsg&pid=News" width="280" alt="">  
Artificial intelligence is the transformative, strategic technology of the early 21st century. It is significantly reshaping practically every aspect of our lives, including in ways that probably no ...  
🔗 https://www.aol.com/articles/commemorating-70-years-artificial-intelligence-180001000.html

---

## BUSINESS

### Test A — `GET /api/latest?category=business&limit=4`
feedsQueried: 10 · returned: 4 · 3004ms · HTTP 200

**1. Tankmaker KNDS lays out IPO plans amid defense selloff in Europe**  
*CNBC · 2026-06-24T09:25:22.000Z*  
KNDS plans to list shares in Paris and Frankfurt, with current shareholders expected to sell up to 20% of existing share capital.  
🔗 https://www.cnbc.com/2026/06/24/knds-ipo-paris-frankfurt.html

**2. Ukraine is raising the cost of war for Russia — and testing Putin's resolve**  
*CNBC · 2026-06-24T09:15:42.000Z*  
A string of political victories and deep-strike successes has bolstered confidence in Ukraine amid its long-running war with Russia.  
🔗 https://www.cnbc.com/2026/06/24/ukraine-russia-drone-strikes-moscow-escalation.html

**3. A millennial who's tried more than 30 side hustles shares the most lucrative, the biggest flop, and the easiest way to get started**  
*Business Insider · 2026-06-24T09:15:04.000Z*  
<img src="https://i.insider.com/6a3ae24f3d84808d83754ab5?format=jpeg" width="280" alt="">  
"There is a side hustle for everyone," said Cody Berman, who's experimented with more than 30 different ways to make money.  
🔗 https://www.businessinsider.com/financially-independent-millennial-best-worst-side-hustles-earning-money-savings-2026-6

**4. A rare and massive ranch near Aspen was sold to the CEO of Palantir for $120 million. Take a look.**  
*Business Insider · 2026-06-24T09:15:03.000Z*  
<img src="https://i.insider.com/6a397da32d17fe7fdf027bc4?format=jpeg" width="280" alt="">  
A 3,700-acre ranch formerly owned by a monastery was sold to Palantir CEO and billionaire Alex Karp. But he can't build a massive mansion. Here's why.  
🔗 https://www.businessinsider.com/rare-aspen-compound-sold-to-palantir-ceo-for-120m-2026-6

### Test B — `GET /api/search?q=stock%20market&limit=4`
engines: ["bing","gdelt"] · returned: 4 · 8012ms · HTTP 200

**1. Stock market today: S&P 500, Nasdaq hit pause after tech rout with Micron in focus**  
*Yahoo Finance · 2026-06-24T01:08:00.000Z*  
<img src="http://www.bing.com/th?id=ONUT.VWMajRfr4KuRBbnwtI6h4w&pid=News" width="280" alt="">  
Learn more US stock futures steadied on Wednesday after a second bruising day for techs, with Wall Street looking to Micron’s (MU) earnings later for a health check on AI demand. Worries about lofty ...  
🔗 https://finance.yahoo.com/markets/live/stock-market-today-sp-500-nasdaq-hit-pause-after-tech-rout-with-micron-in-focus-230105138.html

**2. Sensex surges over 750 points, Nifty at 24,000; why stock market is rising today**  
*Times Now on MSN · 2026-06-24T00:29:12.000Z*  
<img src="http://www.bing.com/th?id=ONUT.HNxZpKvlsIIfg0MD-6r2qQ&pid=News" width="280" alt="">  
Sensex jumped over 750 points, and Nifty reclaimed 24,000 as RBI rate-hike fears eased, oil prices fell, and global market sentiment improved.  
🔗 https://www.msn.com/en-in/money/markets/sensex-surges-over-750-points-nifty-at-24-000-why-stock-market-is-rising-today/ar-AA26pFPl

**3. Jeremy Grantham: How to invest like a stock market legend**  
*Yahoo Finance · 2026-06-23T23:13:00.000Z*  
<img src="http://www.bing.com/th?id=ONUT.qFYaW_ejoRNLjFsm8IREOg&pid=News" width="280" alt="">  
Legendary billionaire investor Jeremy Grantham tells MoneyWeek that the fight for AI will be one of the most vicious ever seen.  
🔗 https://finance.yahoo.com/markets/stocks/articles/jeremy-grantham-invest-stock-market-040000489.html

**4. Stock Market News, June 23, 2026: Tech Slide Deepens as AI Fears Get Worse**  
*The Wall Street Journal · 2026-06-23T14:56:00.000Z*  
<img src="http://www.bing.com/th?id=ONUT.ZeXRgqXoE-PVkhZEo-MAHQ&pid=News" width="280" alt="">  
Live updates on markets and the top finance, economics and business stories. Plus the latest on oil prices, the Dow, S&P 500 and Nasdaq.  
🔗 https://www.wsj.com/livecoverage/stock-market-today-dow-sp-500-nasdaq-06-23-2026

---

## SCIENCE

### Test A — `GET /api/latest?category=science&limit=4`
feedsQueried: 10 · returned: 4 · 6389ms · HTTP 200

**1. Heat waves threaten health of both young and old**  
*Phys.org · 2026-06-24T08:40:05.000Z*  
<img src="https://scx1.b-cdn.net/csz/news/tmb/2026/heat-wave-3.jpg" width="280" alt="">  
A brutal heat wave blanketing much of Europe has prompted reminders that extreme heat poses a particular threat to the health of children and the elderly.  
🔗 https://phys.org/news/2026-06-threaten-health-young.html

**2. ALMA spots a nine-member stellar family in the act of formation**  
*Phys.org · 2026-06-24T08:40:01.000Z*  
<img src="https://scx1.b-cdn.net/csz/news/tmb/2026/alma-spots-a-nine-memb-1.jpg" width="280" alt="">  
Massive stars much bigger than our sun always come in pairs or groups, not alone. But astronomers don't fully understand how these groupings form. In a new study, astronomers using ALMA have serendipitously discovered a young system containing nine baby stars forming together, and they have detailed  
🔗 https://phys.org/news/2026-06-alma-member-stellar-family-formation.html

**3. H5 bird flu detected in second Australia state**  
*Phys.org · 2026-06-24T08:10:02.000Z*  
<img src="https://scx1.b-cdn.net/csz/news/tmb/2026/australia-was-for-year.jpg" width="280" alt="">  
Scientists have detected the highly contagious H5 bird flu strain in a second Australian state, the nation's agriculture minister said Wednesday.  
🔗 https://phys.org/news/2026-06-h5-bird-flu-australia-state.html

**4. Could mountains be key to unlocking hydrogen’s potential?**  
*The Guardian · 2026-06-24T05:00:37.000Z*  
<img src="https://i.guim.co.uk/img/media/8ea12dcd9aa50d901695d044817c45eaf59b6923/519_0_5202_4160/master/5202.jpg?width=140&quality=85&auto=format&fit=max&s=4692b649038eb2cad856b3c551fc8932" width="280" alt="">  
Researchers assessed likelihood gas was produced during creation of Alps, Pyrenees and Baetic mountains Hydrogen gas is anticipated to play a central role in phasing out fossil fuels, particularly in industries that are proving more challenging to decarbonise, such as chemical production, shipping a  
🔗 https://www.theguardian.com/science/2026/jun/24/mountains-unlock-hydrogen-gas-study

### Test B — `GET /api/search?q=space%20discovery&limit=4`
engines: ["bing","gdelt"] · returned: 4 · 8015ms · HTTP 200

**1. Houston's Created Its Own Problem: The Unnecessary Fight To Snatch Up The Discovery Space Shuttle Continues**  
*MSN on MSN · 2026-06-09T10:25:00.000Z*  
<img src="http://www.bing.com/th?id=ONUT.s8qFIi8rHjW_9I4xOkfHZA&pid=News" width="280" alt="">  
If there is a custody battle to be had, the Smithsonian has it locked down.  
🔗 https://www.msn.com/en-us/news/news/houston-s-created-its-own-problem-the-unnecessary-fight-to-snatch-up-the-discovery-space-shuttle-continues/ar-AA25d7Rv

**2. Texas and the Smithsonian Are Locked in a Custody Battle Over a Space Shuttle**  
*The Wall Street Journal on MSN · 2026-06-03T16:00:00.000Z*  
<img src="http://www.bing.com/th?id=ORMS.292d3b922e257dd17725c32129522137&pid=News" width="280" alt="">  
Two senators earmarked $85 million for the move to Houston—but safely shipping an 86-ton shuttle orbiter cross-country could prove a herculean feat.  
🔗 https://www.msn.com/en-us/news/technology/texas-and-the-smithsonian-are-locked-in-a-custody-battle-over-a-space-shuttle/ar-AA24MeLb

**3. Senators spar over plans to move shuttle Discovery**  
*SpaceNews · 2025-10-06T17:00:00.000Z*  
The Space Shuttle Discovery is currently on display at the National Air and Space Museum’s Udvar-Hazy Center outside Washington. Credit: SpaceNews/Jeff Foust CHRISTCHURCH, New Zealand — A provision in ...  
🔗 https://spacenews.com/senators-spar-over-plans-to-move-shuttle-discovery/

**4. Texas Senators Want to Chop Up Space Shuttle Discovery**  
*Gizmodo · 2025-10-02T10:49:00.000Z*  
Discovery has been on display at the Smithsonian’s National Air and Space Museum for more than a decade. Now, Senators Ted Cruz and John Cornyn want to bring it to Texas. Reading time 3 minutes The ...  
🔗 https://gizmodo.com/texas-senators-want-to-chop-up-space-shuttle-discovery-2000666760

---

## SPORTS

### Test A — `GET /api/latest?category=sports&limit=4`
feedsQueried: 6 · returned: 4 · 2522ms · HTTP 200

**1. Barcelona legend Ronaldinho signs for Ravenna aged 46, will play ‘at least one match’ for Serie C side**  
*Yahoo Sports · 2026-06-24T09:26:28.000Z*  
<img src="https://media.zenfs.com/en/sb_nation_articles_115/3e5efeab05db24e47458d333f5e08950" width="280" alt="">  
The agreement has been officially announced.  
🔗 https://sports.yahoo.com/articles/barcelona-legend-ronaldinho-signs-ravenna-092628583.html

**2. L’Équipe journalist temporarily steps aside amid Jérémy Doku controversy**  
*Yahoo Sports · 2026-06-24T09:25:00.000Z*  
<img src="https://media.zenfs.com/en/get_french_football_news_702/9d2fda9ec60166eabe0a1da70f2d86b7" width="280" alt="">  
L’Équipe have announced that France Pierron, at the heart of the Jérémy Doku controversy, will step aside from her role presenting the L’Équipe de Choc show until the end of the season. Pi...  
🔗 https://sports.yahoo.com/articles/l-quipe-journalist-temporarily-steps-092500581.html

**3. Pirates' Paul Skenes may need to wait two years to win another Cy Young**  
*Yahoo Sports · 2026-06-24T09:21:42.000Z*  
<img src="https://media.zenfs.com/en/the_sporting_news_articles_584/a9f19f00be00f0961154e2c262775dfd" width="280" alt="">  
Pittsburgh Pirates' Paul Skenes is trying to win back-to-back Cy Young Awards, but may have a difficult time thanks to Jacob Misiorowski of the Milwaukee Brewers.  
🔗 https://sports.yahoo.com/articles/pirates-paul-skenes-may-wait-092142980.html

**4. World Cup 2026: England frustrated; Scotland face Brazil; Infantino defends hydration breaks – live**  
*The Guardian · 2026-06-24T09:14:42.000Z*  
<img src="https://i.guim.co.uk/img/media/6ccacf6c9f5a4a0319b30e65e0e6dcceb2c700e9/627_0_5000_4000/master/5000.jpg?width=140&quality=85&auto=format&fit=max&s=6136fee1916e52ff7ecbbdef30e42324" width="280" alt="">  
⚽ All the latest news on a day packed with six matches ⚽ Player guide \| Bracketology \| Golden Boot \| Mail Daniel How do we feel about the penalty that wasn’t? I don’t really see how you can’t give it. Fatawu was in and Konsa launches into him, getting nowhere near the ball with no chance of getti  
🔗 https://www.theguardian.com/football/live/2026/jun/24/world-cup-2026-final-group-games-bosnia-and-herzegovina-qatar-switzerland-canada-scotland-brazil-morocco-haiti-czechia-mexico-south-africa-south-korea-live

### Test B — `GET /api/search?q=tennis&limit=4`
engines: ["bing","gdelt"] · returned: 4 · 8013ms · HTTP 200

**1. Pickleball, Tennis, Soccer: How Social Sports Keep You Mentally and Physically Young**  
*AOL · 2026-06-23T19:04:00.000Z*  
<img src="http://www.bing.com/th?id=ONUT.ueJes1-WMTLheyxozIE8lg&pid=News" width="280" alt="">  
Joining social sports like pickleball, tennis, and swimming may help slow the effects of aging and improve longevity by exercising your brain and body.  
🔗 https://www.aol.com/lifestyle/pickleball-tennis-soccer-social-sports-190434719.html

**2. Sachia Vickery Isn’t Apologizing: “No Tennis Brand Will Pay Me What OnlyFans Does”**  
*Yahoo Sports · 2026-06-23T12:36:00.000Z*  
<img src="http://www.bing.com/th?id=ONUT.OZs3920fW17aI4QSdKikGQ&pid=News" width="280" alt="">  
Ranked outside the top 690 and carrying a five-match losing streak with no victory since January, Sachia Vickery had every reason to expect another short afternoon. Instead, the 31-year-old ...  
🔗 https://sports.yahoo.com/articles/sachia-vickery-isn-t-apologizing-191910503.html

**3. Tennis Stars, Including Novak Djokovic and Carlos Alcaraz, Share Their Marriage Advice with Newlywed Casper Ruud**  
*People on MSN · 2026-06-23T07:40:00.000Z*  
<img src="http://www.bing.com/th?id=ONUT.LNUNe7ZLHUlzrM7hu-JYIw&pid=News" width="280" alt="">  
Ruud married Maria Galligani in Spain earlier this month after eight years together ...  
🔗 https://www.msn.com/en-us/sports/tennis/tennis-stars-including-novak-djokovic-and-carlos-alcaraz-share-their-marriage-advice-with-newlywed-casper-ruud/ar-AA26lPks

**4. Battling egos and stereotypes - the rise of female tennis coaches**  
*BBC on MSN · 2026-06-23T01:20:00.000Z*  
<img src="http://www.bing.com/th?id=ONUT.Us6bBpHPITCPFRJVWY4FQg&pid=News" width="280" alt="">  
In a sport like tennis, which prides itself on gender equality, why are there still so few female coaches and what is being done to address the issue?  
🔗 https://www.msn.com/en-us/sports/tennis/battling-egos-and-stereotypes-the-rise-of-female-tennis-coaches/ar-AA26kh19

---

## HEALTH

### Test A — `GET /api/latest?category=health&limit=4`
feedsQueried: 5 · returned: 4 · 7016ms · HTTP 200

**1. ‘Truly horrific’: the stories of five people affected by the NHS maternity scandal**  
*The Guardian · 2026-06-24T08:36:08.000Z*  
<img src="https://i.guim.co.uk/img/media/e05b082bc1170c16c1daee5094d163eca2416d6b/38_354_6302_5044/master/6302.jpg?width=140&quality=85&auto=format&fit=max&s=9df6f3e294bd2c0fd7e441ba19433a69" width="280" alt="">  
Some see publication of the Nottingham report as a landmark moment, others as bittersweet and traumatic The long-awaited report into maternity failures at Nottingham University Hospitals NHS trust (NUH), the largest investigation of its kind involving about 2,500 families, will be published today. L  
🔗 https://www.theguardian.com/society/2026/jun/22/nhs-maternity-scandal-nottingham-report-five-stories

**2. Opinion: How I used public radio to recruit 20,000 participants for a peer-reviewed study on walking breaks**  
*STAT · 2026-06-24T08:30:00.000Z*  
<img src="https://www.statnews.com/wp-content/uploads/2026/06/AP20134668620718-1024x576.jpg" width="280" alt="">  
“With the right structure, Americans will roll up their sleeves, do the science, and trust the result,” Manoush Zomorodi writes.  
🔗 https://www.statnews.com/2026/06/24/short-walking-breaks-sitting-health-research/?utm_campaign=rss

**3. Opinion: New human embryo editing advances require tough conversations on ethical boundaries**  
*STAT · 2026-06-24T08:30:00.000Z*  
<img src="https://www.statnews.com/wp-content/uploads/2026/06/LabDish_Frame_human-embryo--1024x576.jpg" width="280" alt="">  
Scientists can’t ignore the ethical complexities of new embryo editing advances.  
🔗 https://www.statnews.com/2026/06/24/embryo-editing-dieter-egli-ethical-boundaries-moratorium/?utm_campaign=rss

**4. STAT+: What an abandoned heart failure trial says about ‘breakthrough’ devices that don’t reach patients**  
*STAT · 2026-06-24T08:30:00.000Z*  
<img src="https://www.statnews.com/wp-content/uploads/2026/06/AdobeStock_1877796853-1024x576.jpeg" width="280" alt="">  
An abandoned heart-failure trial offers a rare window into devices that the FDA deems "breakthrough" but never reach patients.  
🔗 https://www.statnews.com/2026/06/24/fda-breakthrough-devices-what-we-learned-livanova-vitaria-results/?utm_campaign=rss

### Test B — `GET /api/search?q=nutrition&limit=4`
engines: ["bing","gdelt"] · returned: 4 · 8014ms · HTTP 200

**1. Study examines how many YouTubers offering nutrition advice are actually qualified to give it**  
*CBC.ca on MSN · 2026-06-24T02:00:00.000Z*  
<img src="http://www.bing.com/th?id=ONUT.FYGshi1iayk_yjlgPc2hdw&pid=News" width="280" alt="">  
Registered dietitian Leah Cahill says people come to her all the time asking about nutrition information they've seen on social media. She is one of the authors of a new study looking at the quality ...  
🔗 https://www.msn.com/en-ca/health/other/study-examines-how-many-youtubers-offering-nutrition-advice-are-actually-qualified-to-give-it/ar-AA26qiEv

**2. ‘New stunting data makes National Nutrition Program urgent’**  
*Manila Standard · 2026-06-21T23:45:00.000Z*  
<img src="http://www.bing.com/th?id=ONUT.A0NzJTZhLxr1Ejijf8wLRA&pid=News" width="280" alt="">  
House Speaker Faustino Dy III on Monday said the latest government data showing a rise in child stunting underscores the urgent need to enact the ...  
🔗 https://manilastandard.net/news/314756125/new-stunting-data-makes-national-nutrition-program-urgent.html

**3. Is Bread Actually Healthy? Here's What Nutrition Experts Say**  
*TIME on MSN · 2026-06-15T08:16:00.000Z*  
<img src="http://www.bing.com/th?id=ORMS.2d99ae37d8a50b6c24666b2d09de74a3&pid=News" width="280" alt="">  
The nutrition profile of bread depends on which type it is, how you consume it, and what else you’re eating.  
🔗 https://www.msn.com/en-us/health/other/is-bread-actually-healthy-heres-what-nutrition-experts-say/ar-AA25GVYi

**4. More consumers checking nutrition labels for protein**  
*Food Dive · 2026-06-12T06:11:00.000Z*  
<img src="http://www.bing.com/th?id=ONUT.naDuhNzBC18HDFmyMGhRnA&pid=News" width="280" alt="">  
Shoppers are increasingly looking for a broader range of information in labels beyond just ingredients to avoid, according to the International Food Information Council.  
🔗 https://www.fooddive.com/news/food-nutrition-labels-ingredient-list-consumer-study/822672/

---

## ENTERTAINMENT

### Test A — `GET /api/latest?category=entertainment&limit=4`
feedsQueried: 7 · returned: 4 · 7021ms · HTTP 200

**1. Dieselpunk Animated Series ‘MechWest’ Lands Global Distribution Deal With Toonz (EXCLUSIVE)**  
*Variety · 2026-06-24T08:03:44.000Z*  
<img src="https://variety.com/wp-content/uploads/2026/06/MechWest.png" width="280" alt="">  
Toonz Media Group has signed a worldwide distribution agreement for “MechWest,” an independently produced CG-animated action-adventure series created by Dave Gallagher and produced by AnimSchool Studios. The company is presenting the series to international buyers at the Annecy Animation Festival. S  
🔗 https://variety.com/2026/tv/markets-festivals/dieselpunk-animated-series-mechwest-global-deal-toonz-1236789010/

**2. Annecy Winner Upamanyu Bhattacharyya’s ‘Heirloom’ Closes French Co-Production With Condor Films, Lands CNC Grant (EXCLUSIVE)**  
*Variety · 2026-06-24T07:42:46.000Z*  
<img src="https://variety.com/wp-content/uploads/2026/06/Heirloom.jpg" width="280" alt="">  
The Indo-French animated feature “Heirloom” has formalized its French co-production with Paris-based Condor Films and secured the CNC’s Aide aux Cinémas du Monde grant. The period family fantasy marks the debut feature of Upamanyu Bhattacharyya. Bhattacharyya previously won the City of Annecy Award   
🔗 https://variety.com/2026/film/festivals/indian-animation-heirloom-condor-films-cnc-grant-1236789001/

**3. Leslie Jones Says It Was ‘Frustrating’ That ‘SNL’ Writers Always Typecast Her as the ‘Girl That Was Angry and Beating Up People’**  
*Variety · 2026-06-24T04:58:54.000Z*  
<img src="https://variety.com/wp-content/uploads/2026/06/MixCollage-23-Jun-2026-09-49-PM-3867.jpg" width="280" alt="">  
“Saturday Night Live” alum Leslie Jones recently told “The Sam Sanders Show” that she found it “frustrating” that the writers at “SNL” would often typecast her as angry and aggressive. “It was kind of frustrating that they would always make me the girl that was angry and beating up people or in love  
🔗 https://variety.com/2026/tv/news/leslie-jones-frustrating-snl-writers-typecast-angry-1236788981/

**4. Larry David on Barack Obama’s ‘Perfect’ Comedic Timing in New HBO Show and Donald Trump’s White House UFC Fight: ‘I Was Embarrassed to Be an American’**  
*Variety · 2026-06-24T04:37:43.000Z*  
<img src="https://variety.com/wp-content/uploads/2026/06/GettyImages-2282519436.jpg" width="280" alt="">  
Larry David is celebrating the United States’ 250th birthday with his new HBO show, “Life, Larry and the Pursuit of Unhappiness: An Almost History of America,” but he wasn’t feeling too patriotic when President Donald Trump marked the nation’s milestone anniversary with a UFC fight at the White Hous  
🔗 https://variety.com/2026/tv/columns/larry-david-barack-obama-hbo-trumps-white-house-ufc-fight-1236788700/

### Test B — `GET /api/search?q=box%20office&limit=4`
engines: ["bing","gdelt"] · returned: 4 · 8011ms · HTTP 200

**1. Cocktail 2 box office collection day 5: Shahid Kapoor, Kriti Sanon and Rashmika Mandanna film is just this close to Rs 100 crore worldwide**  
*The Sunday Guardian Live on MSN · 2026-06-24T02:20:00.000Z*  
<img src="http://www.bing.com/th?id=ONUT.-D2n8_hkGhj0e6dBbzXLOA&pid=News" width="280" alt="">  
India, June 24 -- Shahid Kapoor, Rashmika Mandanna and Kriti Sanon's Cocktail 2 has crossed another milestone at the box office as it entered its first weekday. Released on June 19, the romantic ...  
🔗 https://www.msn.com/en-in/entertainment/bollywood/cocktail-2-box-office-collection-day-5-shahid-kapoor-kriti-sanon-and-rashmika-mandanna-film-is-just-this-close-to-rs-100-crore-worldwide/ar-AA26oQuS

**2. Cocktail 2 Box Office: No Risk, All Return For Maddock Films As The Rom-Com Recovers Entire Budget Via Theatrical Revenue & Non-Theatrical Deals!**  
*Koimoi · 2026-06-24T02:06:00.000Z*  
Cocktail 2 has done remarkable sales with its non-theatrical deals turning profitable for Maddock Films. Decoding the budget & other deets.  
🔗 https://www.koimoi.com/box-office/cocktail-2-box-office-no-risk-all-return-for-maddock-films-as-the-rom-com-recovers-entire-budget-via-theatrical-revenue-non-theatrical-deals/

**3. Peddi box office day 20: Ram Charan and Janhvi Kapoor starrer earns just Rs 0.80 crore on third Tuesday**  
*The Sunday Guardian Live on MSN · 2026-06-24T01:44:00.000Z*  
<img src="http://www.bing.com/th?id=ONUT.Fl1iCIVIxxAzsfixBkIkHg&pid=News" width="280" alt="">  
India, June 24 -- Ram Charan and Janhvi Kapoor's Peddi continues its run at the box office although the pace has slowed down as the film enters its third week in theatres. Directed by Buchi Babu Sana, ...  
🔗 https://www.msn.com/en-in/entertainment/bollywood/peddi-box-office-day-20-ram-charan-and-janhvi-kapoor-starrer-earns-just-rs-0-80-crore-on-third-tuesday/ar-AA26p5kr

**4. ‘Toy Story 5’ had a big opening weekend. What that means for the summer box office**  
*Los Angeles Times · 2026-06-23T07:00:00.000Z*  
<img src="http://www.bing.com/th?id=ONUT.v2U4W8ccDlNOJdepgFCOgw&pid=News" width="280" alt="">  
Disney and Pixar's 'Toy Story 5' notched the biggest opening weekend of the year so far. That's boosting hopes for a big summer box office.  
🔗 https://www.latimes.com/entertainment-arts/business/newsletter/2026-06-23/wide-shot-toy-story-5

---

## GAMING

### Test A — `GET /api/latest?category=gaming&limit=4`
feedsQueried: 4 · returned: 4 · 7020ms · HTTP 200

**1. A proper vampire class is coming to D&D via a Vampire: The Masquerade tie-in**  
*PC Gamer · 2026-06-24T02:49:39.000Z*  
<img src="https://cdn.mos.cms.futurecdn.net/XDGYEgdcDFe2aB9QhUUSvf-1280-80.jpg" width="280" alt="">  
Ready to get your Astarion on?  
🔗 https://www.pcgamer.com/games/rpg/a-proper-vampire-class-is-coming-to-d-and-d-via-a-vampire-the-masquerade-tie-in/

**2. Marathon Mid-Season Update Introduces New Endgame PvE Mode**  
*GameSpot · 2026-06-24T00:59:17.000Z*  
<img src="https://www.gamespot.com/wp-content/uploads/2026/06/Marathon-Mid-Season-Update.jpg?w=300" width="280" alt="">  
The second season of Marathon is only a few weeks old, but Bungie is already providing players with the early word about next month's mid-season update. One of the changes coming to the game is Vault Breaker, a new experimental PvE mode.  As shared on Bungie's official site , Vault Breaker will let   
🔗 https://www.gamespot.com/articles/marathon-mid-season-update-introduces-new-endgame-pve-mode/

**3. The Magic School Bus movie is officially happening with the perfect director**  
*Polygon · 2026-06-24T00:00:20.000Z*  
<img src="https://static0.polygonimages.com/wordpress/wp-content/uploads/2026/06/0_ruv_uub2metsesvk.jpg" width="280" alt="">  
Then Magic School Bus, the beloved cartoon from the 1990s, is getting a live-action film starring Elizabeth Banks  
🔗 https://www.polygon.com/the-magic-school-bus-movie-announced/

**4. A new R-rated Batman movie trilogy begins this year**  
*Polygon · 2026-06-23T23:33:26.000Z*  
<img src="https://static0.polygonimages.com/wordpress/wp-content/uploads/chorus/uploads/chorus_asset/file/23218019/DKR1.jpeg" width="280" alt="">  
You shouldn't have to wait long between films in the Batman: Knightfall Trilogy  
🔗 https://www.polygon.com/batman-knightfall-trilogy-r-rated/

### Test B — `GET /api/search?q=video%20game%20release&limit=4`
engines: ["bing","gdelt"] · returned: 4 · 8009ms · HTTP 200

**1. EA College Football 27 PC Release Info, Specs, and Features**  
*Athlon Sports · 2026-06-22T06:51:00.000Z*  
<img src="http://www.bing.com/th?id=ONUT.D5VCRo8VxWVqQR7XyCCxUQ&pid=News" width="280" alt="">  
EA Sports College Football 27 is coming to PC for the first time. Here's the release date, PC specs, features, crossplay support, and more ...  
🔗 https://athlonsports.com/sports-video-games/college-football-27-pc-release-date-specs

**2. Garfield: Escape From Monday is sticking by its September release date**  
*Polygon on MSN · 2026-06-19T08:00:20.000Z*  
<img src="http://www.bing.com/th?id=ONUT.jMXdp2sVWkVv0q03Lr2-4g&pid=News" width="280" alt="">  
Garfield: Escape From Monday just got a new trailer, one that affirms that the platformer isn't delaying to avoid a busy September.  
🔗 https://www.msn.com/en-us/entertainment/general/garfield-escape-from-monday-is-sticking-by-its-september-release-date/ar-AA266ZEY

**3. NASCAR 26 Announces Release Info And Cover Athlete**  
*Forbes · 2026-06-18T18:53:00.000Z*  
<img src="http://www.bing.com/th?id=ONUT.EwU2poKdh--TreUyqR0trw&pid=News" width="280" alt="">  
Racing revealed NASCAR 26's September 2026 release window and named reigning Cup champion Kyle Larson the cover athlete, pulling the launch a month ahead of NASCAR 25.  
🔗 https://www.forbes.com/sites/brianmazique/2026/06/18/nascar-26-announces-release-info-and-cover-athlete/

**4. My Hero Academia Getting New Video Game Release This Year**  
*ComicBook.com · 2026-06-18T09:30:00.000Z*  
<img src="http://www.bing.com/th?id=ONUT.7J-JCJwSlvwdUKE1RBDhGg&pid=News" width="280" alt="">  
My Hero Academia is officially getting a new video game release later in 2026. Since debuting back in 2016, My Hero Academia has been one of the most popular anime franchises in the world. Naturally, ...  
🔗 https://comicbook.com/gaming/news/mha-my-hero-academia-video-game-release-new-2026/

---

## AI

### Test A — `GET /api/latest?category=ai&limit=4`
feedsQueried: 5 · returned: 4 · 1870ms · HTTP 200

**1. India’s MoEngage bets that the future of marketing is millions of AI agents**  
*TechCrunch AI · 2026-06-23T23:30:00.000Z*  
The all-cash deal gives MoEngage access to technology that assigns AI agents to individual customers.  
🔗 https://techcrunch.com/2026/06/23/indias-moengage-bets-marketings-future-on-millions-of-ai-agents/

**2. Oracle’s 21,000 layoffs help drive its debt-fueled AI investments**  
*Ars Technica AI · 2026-06-23T20:17:38.000Z*  
<img src="https://cdn.arstechnica.net/wp-content/uploads/2026/06/GettyImages-2212917669-1152x648.jpg" width="280" alt="">  
Oracle is spending billions on data center infrastructure to support AI.  
🔗 https://arstechnica.com/ai/2026/06/oracles-21000-layoffs-help-drive-its-debt-fueled-ai-investments/

**3. Anthropic’s Claude Tag is learning your company, one Slack message at a time**  
*TechCrunch AI · 2026-06-23T17:00:00.000Z*  
Anthropic’s new Claude Tag brings an always-on AI teammate to Slack. But beyond productivity, the feature is a strategic play to capture organizational context, institutional knowledge, and enterprise workflows.  
🔗 https://techcrunch.com/2026/06/23/anthropics-claude-tag-is-learning-your-company-one-slack-message-at-a-time/

**4. 4 days left to save up to $190 on TechCrunch Founder Summit 2026**  
*TechCrunch AI · 2026-06-23T14:00:00.000Z*  
Four days left to save up to $190 on your pass to TechCrunch Founder Summit 2026 — the ultimate founder bootcamp — before Early Bird rates end on June 26 at 11:59 p.m. PT. Register today.  
🔗 https://techcrunch.com/2026/06/23/4-days-left-to-save-up-to-190-on-techcrunch-founder-summit-2026/

### Test B — `GET /api/search?q=openai&limit=4`
engines: ["bing","gdelt"] · returned: 4 · 8015ms · HTTP 200

**1. OpenAI’s Next ChatGPT Upgrade With GPT Bidi 1 Could Let AI Talk And Listen Like Humans**  
*Times Now on MSN · 2026-06-24T02:11:09.000Z*  
<img src="http://www.bing.com/th?id=ORMS.50994dd836e24d38dd83904f5d5dcfde&pid=News" width="280" alt="">  
OpenAI may soon launch GPT Bidi 1, a new voice model that could let ChatGPT listen, speak and respond simultaneously for more natural conversations.  
🔗 https://www.msn.com/en-in/money/news/openai-s-next-chatgpt-upgrade-with-gpt-bidi-1-could-let-ai-talk-and-listen-like-humans/ar-AA26qdO4

**2. Former OpenAI team member moves to India, calls it a 'global opportunity hub'**  
*NDTV on MSN · 2026-06-24T00:04:30.000Z*  
<img src="http://www.bing.com/th?id=ONUT.ii96KAAodjmmCFVE-3RUqA&pid=News" width="280" alt="">  
Shyamal Anadkat, a prominent former researcher who led the Applied Evals team at OpenAI, has announced his relocation from the San Francisco Bay Area back to India.  
🔗 https://www.msn.com/en-in/money/news/former-openai-team-member-moves-to-india-calls-it-a-global-opportunity-hub/ar-AA26pgFX

**3. OpenAI’s GPT-Bidi-1 could transform ChatGPT voice chats with real-time conversations**  
*News9Live on MSN · 2026-06-23T21:03:33.000Z*  
<img src="http://www.bing.com/th?id=ONUT.TlU6yZhEiTETrmMuCjOXxg&pid=News" width="280" alt="">  
OpenAI is reportedly testing GPT-Bidi-1, a new bidirectional voice model that could let ChatGPT listen and speak simultaneously for more natural conversations. The model is also expected to handle ...  
🔗 https://www.msn.com/en-in/money/news/openai-s-gpt-bidi-1-could-transform-chatgpt-voice-chats-with-real-time-conversations/ar-AA26oTko

**4. OpenAI wants an all-knowing personal AI agent for everyone on Earth**  
*Digital Trends on MSN · 2026-06-23T03:55:43.000Z*  
<img src="http://www.bing.com/th?id=ONUT.BEAn5dUdZ-KyO8rdv4dKgw&pid=News" width="280" alt="">  
OpenAI is framing personal AGI as the mass-market endpoint of its AI race, but it still has to explain price, access, safeguards, and how an all-knowing assistant would work for everyone.The Latest ...  
🔗 https://www.msn.com/en-us/news/technology/openai-wants-an-all-knowing-personal-ai-agent-for-everyone-on-earth/ar-AA26l6sv

---