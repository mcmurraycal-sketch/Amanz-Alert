# Amanz' Alert — Admissions Evidence Tracker

> **Status, 2026-12-07: archived.** Amanz' Alert is no longer part of my college applications. It's now a money-making and learning project. This document is kept as a historical log of the build. The feature freeze below was an admissions-era rule ("stop building, collect evidence") and no longer applies. The new rule: build only what helps get and keep the first real users.

Private document. Not deployed. Updated continuously through the build → launch → growth phases.

Purpose: capture the raw material that will fuel Common App essays, supplementals, activity descriptions, and interview talking points for the 2027 cycle (Harvard, Yale, Penn/Wharton, Princeton, Dartmouth, Brown).

---

## Mission & operating principles

**Mission (permanent):** *Amanz' Alert is citizen-built accountability infrastructure for South Africa's water. It turns individual outages into a permanent, public record of where water fails, for how long, and who was told, so that residents, journalists, and oversight bodies can hold the responsible institution to account.*

Short form (the `/about` page hero): *"South Africa's public record of water outages — and who has to answer for them."* It is accountability infrastructure, not "a map". The map is one view of the record.

**Feature freeze — decided 2026-12-07.** The product is ahead of the evidence. From here, no new user-facing features. What's still allowed:
- Bug fixes and data-quality fixes (wrong routing, bad geocoding, broken flows)
- Copy, translation review, and verification work (more authorities, native-speaker checks)
- Measurement (the private `/admin/metrics` dashboard and loop tracking)

One pre-approved exception: **Watch My Area** (save an area, get alerted), and only once there are regular users to receive the alerts.

**Why:** what's missing isn't code, it's proof that the system changes anything. The core metric is **documented accountability loops** (complaint sent → reply or silence → outcome recorded), not user counts. Loops are slow, specific, and hard to fake; user counts are none of those.

---

## The story arc (working draft)

**Hook:** *In Makhanda, the taps stopped working again last Tuesday — and no one knew when they'd come back. So I built a map.*

**Problem:** South Africa has chronic water-supply failures. There is no single, public, real-time data source for outages. Municipalities don't publish reliable schedules. Communities rely on rumour and WhatsApp.

**Action:** Built and shipped Amanz' Alert — a crowd-sourced PWA — solo, while in Grade 12. Pilot in Eastern Cape, architected to scale nationally.

**Result:** *(fill in as you go — users, reports submitted, geographic coverage, press, partnerships, policy impact)*

**Why it matters for me:** *(authentic version of: what this taught me about systems, civic agency, building under constraint, the South African context. Avoid generic-founder voice.)*

---

## Metrics log

Update weekly once launched.

| Date       | Users (unique fingerprints) | Reports submitted | Active reports | Municipalities covered | Notes |
|------------|------------------------------|-------------------|----------------|------------------------|-------|
| 2026-05-30 | 1 (me)                       | 1                 | 1              | 1 (Makhanda)           | MVP shipped end-to-end on localhost. First report submitted, appeared on map via realtime in ~1 second. Stack: Next.js PWA + Supabase + MapLibre. |
| 2026-06-10 | —                            | —                 | —              | **239 authorities routable** (187 municipalities + 41 districts + 9 provincial DWS + national + Public Protector) | Complaint routing went live for every metro and the vast majority of SA locals. WC, FS, Gauteng at 100% municipal coverage. |
| 2026-12-07 | 3 (one is likely my own test device) | 8 | 0 | 4 places across 4 provinces | Back after prelims + matric finals; six months with zero promotion. Strangers found it anyway: Mkhambathini, KZN (June) and a reporter in Prince Alfred Hamlet, Witzenberg, WC who filed 3 reports Aug–Oct (last one tagged theft/vandalism). 0 accountability loops logged yet. Private metrics dashboard shipped. |

---

## Milestone journal

The narrative-rich version of the metrics. Each entry: date, what happened, what it felt like, what I learned. This is where good essay sentences are born.

> Example (don't use, write your own):
> **2026-06-12** — First real report from someone I don't know. A woman in Joza, Makhanda, marked "no water" at 6:47am. I refreshed the map and there was a red dot I hadn't placed. Realised I'd built something other people use.

**2026-05-30** — Day 1. Shipped a working MVP end-to-end: opened the map in a browser, tapped "Report an outage," allowed location, picked "No water at all," submitted. The dot appeared on the map a second later. Postgres confirmed the row. Then pushed to GitHub, deployed to Vercel, and **the app went live at https://amanz-alert.vercel.app**. From "no code" to "a real URL on the internet that anyone in South Africa can use" in one session. *(Edit this in your own voice — what did it feel like? What did you not expect? Did anything almost not work?)*

**2026-05-30 (continued)** — Same day, shipped a feature sprint that turned the MVP into something I'd actually be willing to share with strangers: a real droplet logo, custom link-preview card for WhatsApp/iMessage, auto-detection of suburb + municipality on every report, a one-tap WhatsApp share button on submit and on every pin, a bilingual English / isiXhosa toggle on key copy (need a native speaker review before launch), and Confirm/Resolve buttons that let neighbours verify or close out existing reports — with auto-resolution at 2+ "water's back" votes and realtime removal of resolved pins from every open map. The thing finally felt like a product, not a prototype. *(Write in your own voice: what did you feel when the WhatsApp preview rendered properly the first time?)*

**2026-06-07** — Pivot from "tracker" to **civic infrastructure**. Started by asking the right question: *where does the value really lie for the user beyond seeing the outage?* The answer turned into four shipped systems in one session:

  1. **One-tap formal complaint** with a typed `authorities` table routing each complaint to the right municipality + provincial DWS + the Public Protector, the email body citing the Water Services Act and Section 27 of the Constitution. The action is folded into the WhatsApp share text ("log an official complaint — it pressures the municipality to fix it faster") and surfaces next to the share button on the post-submit screen. Complaint counts aggregate publicly per report.
  2. **Duration prediction** on every active outage: median resolution time computed via `percentile_cont` over historical resolved durations, falling back from suburb-level to municipality-level when sample size is too low. "Typical resolution: ~4h based on 6 prior outages in Joza."
  3. **Public reliability scoreboard** at `/stats` ranking SA suburbs by outage frequency and total downtime over trailing 30- and 90-day windows. Ongoing outages count their current age. Designed to be journalist-quotable and pressure-generating.
  4. **`/mine` page** — every reporter can see their own reports (matched by anonymous device fingerprint), with inline "Still out" and "Water's back" buttons — no need to hunt on the map.

Same day, **shipped the SEO foundation** — robots.ts, sitemap.ts, metadataBase, JSON-LD WebSite + Organization schemas — and got the site verified in Google Search Console. Homepage entered Google's index within minutes of verification. *(Write your own line about what it felt like to see "URL is on Google" for the first time.)*

**2026-06-07 (continued)** — Reframed the entire product after asking the harder question: *"What's the actual user value beyond seeing the outage?"* The honest answer was that "see if water is out" alone is information without action. Five shipped systems in response:

  1. **Feed-first information architecture.** Inverted the homepage so users land on the reverse-chronological feed (the activity-rich surface) rather than the map. Map moved to `/map`. Two floating action buttons: Report (bottom-right, primary) and "See my area" (bottom-centre, secondary). The header thinned from seven items to four. The result is an app that opens with *what's happening right now*, not *here's a tool, build your own query*.
  2. **Cluster reliability signal.** Every map pin now shows how many other unresolved reports are within 500m — computed client-side via the Haversine distance helper. ≥3 = "high confidence," 2 = "partial confirmation," 1 = "single report — confirm with neighbours below." Converts a fundamental epistemic question ("is this real?") into a visible answer.
  3. **Four-language support.** Extended the i18n layer from English + isiXhosa to also include Afrikaans and isiZulu — four of South Africa's eleven official languages, covering an estimated 80%+ of the country's home-language population. Language picker became a dropdown. About page + all major surfaces now translate cleanly. *(Honest caveat: I verified the isiXhosa myself; the Afrikaans and isiZulu need native-speaker review before launching in their respective regions — this is documented in the codebase.)*
  4. **About page reframe.** Moved the project's self-description away from "a map" to **"South Africa's first civic water reliability platform."** Four pillars described: *Report* → *Verify* → *Predict* → *Act.* That phrasing is now the canonical framing for press pitches, essays, and partnership conversations.
  5. **Province → municipality → suburb hierarchical reliability data.** Added a `province` field to every report (extracted from reverse-geocoding), built a new `scoreboard_by_province` view, and turned the `/stats` page into a clickable drilldown — see SA at the province level, click a province to drill into its suburbs, filter further by municipality. The hierarchy mirrors how journalists, ward councillors, and municipal officials *actually* think about service-delivery failure: provincial accountability → municipal responsibility → suburb-level lived experience.

By the end of the day, also got the site to **"URL is on Google" status in Search Console** after submitting sitemap + verification meta tag. Live search results take 24–48h after that to actually serve the homepage. *(Write what it felt like the first time you searched the brand name and your own site came up.)*

**2026-06-10** — National authority directory: **5 → 239 verified entries**. Spent the day sweeping the country municipality by municipality, opening every official `.gov.za` contact page, every `municipalities.co.za` directory listing, and where the website was broken or stripped — every official Facebook page. For each one I located the address that actually receives service-delivery complaints (not the generic `info@`), recorded the source URL and the date, then wrote it into the typed `authorities` table that Amanz' Alert's complaint routing reads from at runtime.

By the end of the day: **187 local municipalities, 41 district Water Service Authorities, all 9 provincial DWS offices, the national DWS, and the Public Protector — 239 rows, 238 verified.** **Western Cape, Free State, and Gauteng are 100% complete.** Every metro is covered. The handful of municipalities I couldn't verify — Makana and Blue Crane Route, whose official sites publish phone numbers but no email — are flagged ⚠️ in the verification log rather than guessed at, because the credibility of a routing system is one bad address away from collapse.

The point of the day wasn't the count — it was the *infrastructure*. The directory is now real: a Limpopo resident reporting a Mogalakwena outage and a Western Cape resident reporting a Drakenstein outage both get their complaint emails pre-addressed to the correct customer-care inbox, the correct provincial DWS office, and the Public Protector — with the source URL of every address logged in a public verification document. Live now on amanz-alert.vercel.app; no redeploy required because `loadAuthorities` queries the database at runtime, so every new municipality I verified became immediately routable. *(Write your own honest line about what verifying ~234 South African municipalities one by one actually felt like — the grind, what surprised you, which municipalities had the worst contact pages, what you learned about how SA's local government publishes itself.)*

**2026-06-18** — Official-notice ingestion: built the pipeline to pull *municipal* notices (not just community reports) into the platform, starting with Johannesburg Water. The interesting part is *why it's hard*: JHB Water — the most systematic publisher in the country — posts its daily interruption notices as **scanned photographs**, with the actual content (which suburbs, what times) locked inside the image where no ordinary scraper can read it. So the design became "automate where the data exists, human-curate where it doesn't": a scheduled job fetches each day's notice image, a vision model reads the picture into structured rows, and those land in a new `official_notices` table separate from crowd reports. Built the table, the ingestion function, and the dedupe logic; **deferred switching it on** because the vision step is a metered paid service and activating it means committing to a small recurring bill — a deliberate "don't spend before launch" call. In the interim the same table is populated by hand. The framing that came out of it is the cleanest articulation of the whole product yet: **Amanz' Alert ingests what municipalities publish and crowd-sources what they don't.** *(Write your own honest line about the moment you realised even the country's best-publishing water utility hides its data inside pictures — what that says about how hard SA's water information actually is to access.)*

**2026-12-07** — Back after prelims and matric finals. The codebase had been untouched for almost six months (last commit 18 June). Coming back produced the most useful data point of the year: **the system kept running without me.** The hourly job that expires stale reports had run 4,400+ times with zero failures, the site stayed up, and with no promotion at all, strangers kept using it. Someone in Prince Alfred Hamlet, a small town in the Witzenberg municipality in the Western Cape, filed three reports between August and October, the last one tagging the cause as theft/vandalism. Someone in Mkhambathini, KwaZulu-Natal, filed one in June. I've never met either of them.

Then I did the work I'd been putting off: the "stop building, start counting" work. Wrote the permanent mission statement and declared a feature freeze (top of this doc). Re-framed the `/about` page from "civic water reliability platform" to *"South Africa's public record of water outages — and who has to answer for them."* Built a private metrics dashboard around the number that actually matters, **accountability loops** (complaint sent, institution replies or doesn't, outcome documented), plus a private, hand-curated `accountability_loops` table to record them. Made the metrics honest by construction: my own test devices are excluded from the user count, and loop records never leave the database (the dashboard only ever receives totals).

The first honest measurement immediately found a real bug. Complaint routing matched municipalities with loose text matching, so a complaint from Petervale, a Johannesburg suburb, would have matched the short alias "PE" (Port Elizabeth) and been addressed to Nelson Mandela Bay, the wrong municipality in the wrong province. No complaint had actually been misrouted (none had been sent yet), but the same check showed Mkhambathini wasn't in the authority directory at all. Measuring the system was the first thing that showed me where it was quietly wrong. *(Write your own line: what did it feel like to find out strangers had used it while you weren't looking? And what does it mean that the first real measurement found a bug?)*

---

## Press, partnerships, recognition

- *(none yet — log Grocott's Mail, Daily Maverick, eNCA mentions; Rhodes Univ partnerships; ward councillor engagement; etc.)*

---

## Technical decisions worth citing in essays

Architectural choices that read well when you can explain *why*:

- **PWA over native app.** Met users where they were (Android, WhatsApp-first, data-sensitive) instead of forcing app-store downloads.
- **Anonymous reporting.** Lowered the trust barrier; designed for a country where formal-identity systems exclude many.
- **PostGIS from day one.** Built the schema so "all reports within 5km of X in the last 6 hours" is one fast query, ready for municipality dashboards later.
- **Realtime channel.** A new report shows up on every open map within ~1 second. Network-effect baked in.
- **isiXhosa name + Eastern Cape pilot + bilingual UI.** Started where the problem hurts most, in a language I actually speak. The isiXhosa version of the app is not a translation done for politeness — it's written by someone who can read it and know whether it sounds right. That distinction matters: a lot of "for-Africa" products are built about communities rather than by people in them.
- **UTC storage, local-time display.** Every report is stored in Coordinated Universal Time in the database and rendered in the viewer's local timezone in the browser. The map works identically for someone reporting from Mthatha and a researcher reading the data from London — there's no hardcoded "South Africa time" in the schema, so it scales internationally without rework.
- **Typed authority directory.** Rather than hardcoding municipality emails into the application code, the complaint-routing system reads from a typed `authorities` table — `municipality`, `district`, `province_dws`, `national`, `oversight` — with each row carrying name aliases, a verified-at date, and routing rules. Adding a new municipality is one INSERT, and every complaint surfaces a "Routes to: X, Y, Z" label so the resident knows where their email is going before they send it. Designed so that verifying SA's full set of municipal customer-care addresses is its own meaningful research project that grows the system's coverage without code changes.
- **Feed-first, not map-first.** Most "outage map" projects open with a map and force users to figure out what they're looking at. We open with the feed — reverse-chronological, plain-language reports — because that's the surface a journalist, a ward councillor, or a resident actually wants to scan. The map is one click away for spatial exploration; the feed is one glance away for understanding. The design assumption: *most users come to the site to find out what's happening, not to navigate spatial data.*
- **Automate where the data exists, human-curate where it doesn't.** Municipal notices and community reports are two different data problems. Where a municipality publishes machine-readable notices, ingest them automatically; where it publishes scanned images or nothing, fall back to human curation and crowd reports. Johannesburg Water — the most systematic publisher in SA — still posts its daily notices as scanned JPGs, so reading them requires optical character recognition (a vision model), not a scraper. The `official_notices` table is kept deliberately separate from crowd `reports`, because an authoritative planned-maintenance notice and an anonymous "my water's out" report carry different weight and should never be silently merged. (The vision-based ingestion is built but left switched off pre-launch — it's a metered cost, and standing it up before the product has users would be spending for its own sake.)
- **Cluster reliability as a visible epistemic primitive.** A single anonymous report is weak evidence; sixteen reports clustered within 500m is strong evidence. Rather than hiding that distinction behind moderation or "trusted reporter" badges, we surface the cluster count directly on every pin. The reader does the epistemics, not the platform. This is also why the system encourages adjacent reports rather than de-duplicating them.
- **Four official languages from day one.** English, isiXhosa, Afrikaans, isiZulu. Together these cover an estimated 80%+ of South Africa's home-language speakers. Each of the four can be set as a persistent preference (localStorage), and every translatable surface falls back gracefully to English if a key is missing. This is *not* a "we'll get to it" afterthought — the i18n layer was designed in from the second build session. Important: I verified the isiXhosa as a native speaker; the Afrikaans and isiZulu have NOT yet been reviewed by native speakers and are marked as such in the codebase. That distinction matters for honesty.
- **Province → municipality → suburb hierarchy in the data.** Every report carries all three levels of South Africa's administrative geography. The `/stats` page surfaces this as a drilldown. The schema is shaped this way because *accountability* operates at the same hierarchy: a province-level reliability ranking lets the press pressure the DWS; municipal-level data lets a journalist file an investigation; suburb-level data lets a resident speak to their ward councillor. The product mirrors the politics.
- **Accountability loops, not user counts, as the core metric.** A loop is one complaint followed end to end: sent → reply or silence → outcome documented, with evidence. A documented non-response counts as a closed loop, because silence from an institution *is* the finding. User counts are easy to inflate and say nothing about whether anything changed; loops are slow, specific, and hard to fake. The private dashboard leads with loops for that reason.
- **Honest metrics by construction.** My own test devices are registered in an `internal_fingerprints` table and excluded from headline numbers automatically, so the dashboard can't quietly overclaim. Loop records sit in a table with no public access at all, and the dashboard is fed by a single aggregate-only database function, so even the internal page never sees complaint text or evidence links, only totals.

---

## Application surfaces (where this project goes)

### Common App — Activities list (10 slots)
- **Position:** *Founder, Amanz' Alert*
- **Organisation:** *Amanz' Alert (self-founded)*
- **Description (150 chars):** draft once metrics exist. Examples to iterate on:
  > "Built and shipped a crowd-sourced PWA mapping SA water outages. [N] users in [M] municipalities. Pilot: Eastern Cape; scaling nationally."

### Common App — Additional Information section (~650 words)
The right home for the technical depth + impact story. Use the metrics log as evidence.

### Personal statement (Common App)
*Probably* not the primary subject of the personal statement — that should be more personal. But the project can appear as the lens through which a deeper trait (systems thinking, civic urgency, building when no one asked you to) shows up.

### School-specific supplementals
- **Harvard:** "Additional info" expansion of the build story.
- **Yale:** 200-word activity description — punchy version of the founder line.
- **Penn / Wharton:** Why Wharton — connect to social impact / systems / scaling. Don't pitch it as a "startup" — pitch it as infrastructure-as-public-good.
- **Princeton:** Civic engagement essay — strong fit.
- **Dartmouth:** "Why do you care about X?" supplement — water access, SA context.
- **Brown:** Open Curriculum essay — frame as wanting to combine CS + public policy + African development studies.

### Interviews
Anchor stories to have ready:
- The moment I shipped the first version.
- The first stranger to use it.
- A technical decision I made that I'd defend.
- A user-research moment that changed the product.
- A failure or near-miss I had to recover from.

---

## What NOT to do

- Don't overclaim impact. If 50 people use it, say 50.
- Don't write "AI-powered" anywhere. The whole stack is well-understood pieces composed well — that's the story.
- Don't lead with the tech. Lead with the problem and the person you helped.
- Don't pretend to have done it alone if you bring on collaborators later — credit them, it makes the story stronger.
- Don't let this dominate your application to the exclusion of who you are outside it.

---

## Next admissions-relevant moves

- [x] **Ship to a public URL** (Vercel) — done, live at https://amanz-alert.vercel.app
- [x] **Bilingual UI** in a verified language (English + isiXhosa) — done
- [x] **SEO + Google Search Console verification + indexed homepage** — done
- [x] **Four-language UI infrastructure** (EN, XH, AF, ZU) — done; AF + ZU await native review
- [x] **Civic-action layer** (one-tap routed formal complaint) — done
- [x] **Public reliability scoreboard with province → municipality → suburb drilldown** — done
- [x] **Mission statement + feature freeze + `/about` reframe** — done 2026-12-07 (top of this doc)
- [x] **Private metrics dashboard** (`/admin/metrics`) + accountability-loop tracking — done 2026-12-07
- [ ] **Loop #1.** On the next outage, file a real complaint through the app, then log it in `accountability_loops` with evidence. No reply after 14 days still counts. *(Single highest-leverage next step.)*
- [ ] **Fix complaint routing** before any promotion push. Loose text matching sends Petervale (JHB) to Nelson Mandela Bay via the alias "PE"; 26 aliases of ≤3 letters carry the same risk. Add a province-level fallback so an unmatched municipality still reaches the provincial DWS.
- [ ] **Fill authority gaps** — e.g. Mkhambathini (KZN) is missing; 30 KZN local municipalities verified so far.
- [ ] Add `ADMIN_TOKEN` in Vercel so `/admin/metrics?key=…` works on the live site (the value is in `.env.local`).
- [ ] Register my own test devices in `internal_fingerprints` (open `/admin/metrics` on each device → copy the one-line SQL).
- [ ] Get 10 real users from outside St Andrew's.
- [ ] **Verify isiZulu and Afrikaans translations** with native speakers (Rhodes is multilingual — easy ask).
- [x] **Verify municipal complaint addresses** in the `authorities` table — done 2026-06-10. 239 verified entries: 187 local municipalities, 41 districts, 9 provincial DWS, national DWS, Public Protector. WC, FS, and Gauteng at 100% coverage. *"I personally verified the customer-care intake addresses of 239 South African water authorities — every metro, all 9 provincial Department of Water and Sanitation offices, and the majority of locals across all 9 provinces — so Amanz' Alert's complaint pipeline actually delivers to the right inbox."*
- [ ] Get a Grocott's Mail mention (Grahamstown local paper — easy first press hit).
- [ ] Talk to a Rhodes University researcher in hydrology / public policy → quote.
- [ ] Pitch to a Makhanda ward councillor → partnership angle.
- [ ] Document one user story in detail (with permission) → essay-grade narrative.
- [ ] Publish the dataset (CSV export endpoint) → "open data" angle for Wharton / Brown supplementals.
- [ ] Custom domain (`amanzialert.co.za`, ~R150/year on Domains.co.za) — credibility lift.
- [ ] Push notifications + saved areas — biggest remaining feature.
- [~] **Official-notice ingestion (JHB Water)** — pipeline *built* (table + vision-OCR function + dedupe), **switched off pending billing**. Interim: log official notices by hand into the `official_notices` table. Activate the automation post-launch once there are users to justify the small metered cost. Doubles as an essay line: *"automate where the data exists, human-curate where it doesn't."*

---

## Investor-style one-pager (for adult conversations, not for raising capital)

This is the framing for talking to a Rhodes researcher, a ward councillor, a journalist, or anyone older than you who you want to take the project seriously. *Lift sections wholesale into supplementals where appropriate.*

### In one sentence
**The first public, real-time, crowd-sourced water-outage map for South Africa — and the civic-action infrastructure built on top of it.**

### The problem
South African residents experience ~14 water outages per year on average; in the Eastern Cape, several times more. There is no public, real-time record of which areas are out, no reliable restoration estimates from municipalities, and no aggregated dataset to support press scrutiny or political accountability. A service that ~25 million urban adults rely on operates as a black box.

### The product (four interlocking layers)
1. **Report** — anonymous, 20-second flow. Severity, cause, location (auto-detect, address search, or drag-pin). Propagates to every open map within ~1 second.
2. **Discover** — live map (MapLibre + PostGIS), reverse-chronological feed, address search with 5 km nearby filter, personal "Monitor my reports" page.
3. **Verify** — community confirm/resolve with per-device rate-limiting. Auto-resolve at 2+ neighbour confirmations. Stale reports auto-expire after 24 h via `pg_cron`.
4. **Act (the differentiator)** — one-tap WhatsApp share with action-oriented copy; one-tap formal complaint routed to the matched municipality + provincial DWS + Public Protector, citing the Water Services Act (1997) and Section 27 of the Constitution; predicted resolution time from historical median durations; public reliability scoreboard at `/stats` ranking SA suburbs by frequency and total downtime, journalist-quotable.

### What's actually live today
- **URL:** https://amanz-alert.vercel.app (indexed on Google)
- **Stack:** Next.js 15 + Supabase (Postgres + PostGIS + Realtime + RLS) + MapLibre GL + Vercel
- **Languages:** English + isiXhosa (verified) + Afrikaans + isiZulu (machine-translated, awaiting native review)
- **Offline-capable:** service-worker queue retries failed report submissions when the device reconnects
- **Installable PWA** with custom branding and WhatsApp/iMessage link-preview card
- **Production infra:** realtime channels, anonymous-friendly RLS, fingerprint-based abuse limits, GitHub → Vercel auto-deploy pipeline, sitemap + JSON-LD + Google Search Console registered

### Market & distribution
- **TAM:** 25M+ urban/peri-urban adults in SA affected by water outages
- **Pilot:** Eastern Cape (Makhanda) — highest-incidence region, founder is local + native isiXhosa speaker
- **Viral distribution:** WhatsApp penetration in SA is >95%. Every report includes a one-tap share with pre-written copy; that's the growth loop.
- **Architecture is province-agnostic** — scaling to national coverage is operational (verifying municipal contact addresses), not technical.

### Why now
- SA's water-supply collapse has worsened sharply since 2023.
- Mobile data costs in SA dropped ~40% since 2022, making PWA civic tools viable on prepaid plans.
- No incumbent — prior attempts have been one-off journalism projects or municipality-locked silos. None are real-time, crowd-sourced, action-oriented, *and* multilingual.

### Business model (future, not pre-launch)
- **Free for residents — permanently.** Civic infrastructure.
- Future revenue: anonymized dataset licensing to newsrooms / researchers / insurers; optional municipality admin tier; grant funding from civic-tech / water-focused foundations.
- Operating cost at 50K MAU: ~$50/month on free Supabase + Vercel tiers. Trivially sustainable.

### Team
Single founder. 18, Grade 12 at St Andrew's College in Grahamstown. Native isiXhosa speaker, Eastern Cape resident. Built the entire stack solo across June 2026.

### The ask (not capital — civic)
1. **Press partners** willing to source-credit Amanz' Alert when citing outage data.
2. **One verified email address per SA municipality** — community-contributed, growing the routing directory.
3. **Native-speaker review** of the Afrikaans and isiZulu translations.

---

## Application-surface mapping (where each piece of the project lives in the application)

| Project artefact | Best home in the application |
|---|---|
| The "I built civic infrastructure as an 18-year-old in matric" story | Common App Additional Information |
| Sharp 150-char description | Common App Activities list |
| Personal sentence-pair: "*In Makhanda, the taps stopped working again last Tuesday — and no one knew when they'd come back. So I built a map.*" | Optional personal-statement hook OR the opening of any school-specific essay |
| Multilingual product as proof of "respect for users vs respect for headlines" | Princeton civic essay, Brown Open Curriculum essay |
| `authorities` directory + verified-emails-as-research-project framing | Wharton "Why Wharton" — civic-tech as infrastructure-as-public-good |
| Cluster reliability + duration prediction + scoreboard | Yale STEM short answer; Penn Engineering essay |
| Investor one-pager (above) | Interview prep document — keep it for memory, don't share verbatim |
| Province → municipality → suburb hierarchy as "the product mirrors the politics" | Princeton, Dartmouth — civic engagement essays |

---

## Reusable sentences (lift directly into essays)

Curated, polished one-liners that are factually accurate today. Edit lightly into your own voice; don't copy verbatim.

- *"I store every timestamp in Coordinated Universal Time and render in the viewer's local zone — the map works identically for someone reporting from Mthatha and a researcher reading the data from London."*
- *"The complaint-routing system reads from a typed table, not from hardcoded application code, because verifying South Africa's municipal customer-care addresses is its own meaningful civic-research project."*
- *"I built it bilingually because that's how respect for users actually looks — a Xhosa toggle that wasn't reviewable by a native speaker would have been an insult, not an accommodation."*
- *"Most outage maps open with a map and force users to figure out what they're looking at. Amanz' Alert opens with the feed because that's the surface a resident, a journalist, or a ward councillor actually wants to scan."*
- *"A single anonymous report is weak evidence; sixteen reports clustered within 500m is strong evidence. The platform surfaces that distinction directly on every pin — the reader does the epistemics, not the algorithm."*
- *"The product mirrors the politics: province-level rankings let the press pressure the Department of Water and Sanitation; municipal-level data lets a journalist file an investigation; suburb-level data lets a resident speak to their ward councillor."*
- *"Storing all timestamps in UTC, routing complaints by typed authority, computing duration prediction from historical medians — these aren't features. They're the difference between a project and infrastructure."*
- *"I personally verified the customer-care intake addresses of 239 South African water authorities — every metro, all 9 provincial Department of Water and Sanitation offices, and the majority of locals across every province — so a complaint sent through Amanz' Alert actually arrives at the right inbox."* *(⚠️ Not fully true until the 2026-12-07 routing fix lands. The addresses are verified, but loose name-matching can pick the wrong one. Don't use this sentence until then.)*
- *"Three provinces — Western Cape, Free State, Gauteng — have 100% municipal coverage in the routing directory. The remaining six have every metro plus the highest-population locals. National Department of Water and Sanitation, all 9 of its provincial offices, and the Public Protector are CC'd on every complaint by default."*
- *"The two municipalities I couldn't verify — Makana and Blue Crane Route — I flagged in the verification log as phone-only rather than guess at their email format, because the credibility of a routing system is one bad address away from collapse."*
- *"Amanz' Alert ingests what municipalities publish and crowd-sources what they don't — because even Johannesburg Water, the country's most systematic publisher, still hides its daily notices inside scanned images that no ordinary scraper can read."*
- *"I don't measure Amanz' Alert by how many people open it. I measure it by accountability loops: a complaint followed all the way through to a reply, a fix, or a documented silence. A municipality that never answers is still a finding."*
