# Build in Public — Job Swipe (Jinder)

A ready-to-use content kit for the writing team. It turns how we actually built
Job Swipe into a sequence of "build in public" posts — each with a hook, the
story, the real technical substance, a screenshot to attach, and draft copy you
can adapt for X/Twitter and LinkedIn.

> **Product in one line:** A job seeker swipes through live job posts. Each card
> is paired with the real decision maker (the person you'd report to) and a
> ready-to-send email. Swipe right and it sends from your own inbox.
>
> **Live:** https://jinder.ai

## How to use this doc

- Each **Episode** below is a self-contained post kit. You don't have to post
  them in order, but together they tell the whole build story front to back.
- **Draft copy** is a starting point in our voice — tighten it, don't just paste.
- **Attach** the listed screenshot(s) from `./screenshots/`. Mobile files are
  `m-*.png`, desktop are `d-*.png`.
- Anything in _italics in a note_ is a decision for you (e.g. whether to mention
  the contest). When in doubt, leave infra specifics (account IDs, keys) out.

## The spine (our real timeline)

Each phase below maps to a real commit, in order:

| # | Phase | What shipped |
|---|-------|--------------|
| 1 | Mock-first shell | Full app running with **zero** API keys |
| 2 | Real auth | Cognito email/password + dev session fallback |
| 3 | Ship to AWS | Dockerized, on ECS, HTTPS at `jinder.ai` |
| 4 | The GTM data stack | Apify, ZoomInfo GTM.ai, NeverBounce, Unipile, OpenAI |
| 5 | Grounded email writing | Anti-hallucination number/claim checks |
| 6 | Design to the wireframes | Every screen rebuilt to spec (M1–M14 / D1–D7) |
| 7 | The color system | Flame-red palette + semantic design tokens |
| 8 | Responsive + trim | Tablet layouts; removed Microsoft sign-in |
| 9 | The production bug | Google sign-in `redirect_uri_mismatch`, fixed in prod |
| 10 | The polish pass | States, skeletons, motion, accessibility, avatars |

The one-liner for the whole series: **"We built a Tinder for job-hunting that
emails the decision maker for you — here's every step."**

---

## Episode 1 — The idea: swipe right on your next job

**Hook:** What if job hunting felt like Tinder, and swiping right actually sent a
personal email to the person who'd hire you?

**The story:** Applying to jobs is a black hole — forms, portals, no replies. We
flipped it. One screen: a live job post, the actual decision maker behind it, and
a drafted email that sounds like you. Swipe left to pass, swipe right to send —
from your own inbox, so it's a real email, not another application in a queue.

**What's on the card (and why it works):**
- A **live** job post (not a stale board listing).
- The **decision maker** — the person you'd report to, not a recruiter inbox.
- A **ready-to-send email** grounded in real facts about the company.

**Takeaway:** The best product pitches fit on one screen. If the core loop
doesn't, the product is too complicated.

**Visual:** `m-deck.png` (the swipe card — this is the money shot).

![m-deck.png](screenshots/m-deck.png)


**Draft — X thread opener:**
> Job hunting is a black hole. Forms, portals, silence.
>
> So we built the opposite: swipe through live jobs, see the person who'd
> actually hire you, and swipe right to send them a real email — from your inbox.
>
> Here's how we built it in public 🧵

**Draft — LinkedIn:**
> We kept hearing the same thing: "I've applied to 80 jobs and heard nothing."
> The problem isn't effort — it's that applications go into a void. So we built
> Job Swipe: one card, one live role, the real decision maker, and an email
> that's ready to send from your own inbox. Swipe right, it sends. That's it.
> Follow along — we're building the whole thing in public.

**Tags:** #buildinpublic #jobsearch #startups

---

## Episode 2 — Mock-first: we built the whole app before touching an API key

**Hook:** We built the entire app — every screen, the full flow — before signing
up for a single external API. Here's the trick.

**The story:** Job Swipe depends on five paid external services (job scraping,
company data, email verification, inbox sending, AI writing). Waiting on
credentials and credits would have blocked everything. Instead we put a single
switch at the center of the app: `USE_MOCKS=true`. With it on, every provider
returns deterministic fake data and auth uses a seeded dev user. The app runs
end-to-end on a laptop with no secrets. When the real keys arrived, we flipped
the switch — the UI never knew the difference.

**What we actually did:**
- One env flag (`USE_MOCKS`) gates real vs. fake across the whole app.
- Mock data is **deterministic**, so screenshots and demos are reproducible.
- Local dev needs only Docker (Postgres) + `npm run dev`. No cloud, no keys.

**Takeaway:** Decouple "build the product" from "integrate the vendors." A mock
switch buys you weeks of unblocked progress and a demo that always works.

**Visual:** `d-campaigns.png` (a full dashboard running on pure mock data).

![d-campaigns.png](screenshots/d-campaigns.png)


**Draft — X:**
> Rule we set on day 1: the app must run with **zero** API keys.
>
> One env flag — USE_MOCKS=true — makes every external service return fake (but
> realistic, deterministic) data.
>
> We built every screen before we integrated a single vendor. Flip the flag →
> it's live.

**Tags:** #buildinpublic #indiehackers #softwarearchitecture

---

## Episode 3 — Every vendor hides behind an interface

**Hook:** We never call a vendor's SDK directly. Every external service has two
implementations behind one interface: a mock and the real thing.

**The story:** Five providers power Job Swipe — Apify (job scraping), ZoomInfo
GTM.ai (company + people data), NeverBounce (email verification), Unipile
(sending from your inbox), OpenAI (writing the drafts). Each lives behind a small
typed interface with a mock version and a real version. Swapping one never
touches the rest of the app, and every single call is logged with its cost.

**What we actually did:**
- `lib/providers/*` — one interface per vendor, mock + real impl.
- Nothing sensitive ever runs in the browser; all provider calls are server-side.
- Every call is written to a `provider_calls` table **with its cost**, so spend
  is observable from day one.

**Takeaway:** Interfaces at the vendor boundary = you can start mocked, swap
vendors, and track cost without rewrites. Future-you is grateful.

**Visual:** `d-deck.png` (company stats + "who you'd report to" — all vendor data

![d-deck.png](screenshots/d-deck.png)

flowing through those interfaces).

**Draft — X:**
> 5 paid APIs power the app. The app knows about 0 of them directly.
>
> Each vendor sits behind a tiny interface with a mock + real impl. Swapping one
> never touches the UI, and every call is logged with its $ cost.

**Tags:** #buildinpublic #api #engineering

---

## Episode 4 — The spine: Postgres, a queue, and four background workflows

**Hook:** The swipe is the easy part. The real engine is four background
workflows running off a queue.

**The story:** When you create a campaign ("Head of Growth, remote, US"), a lot
happens off-screen: we pull live job posts, enrich each with company and
decision-maker data, verify emails, write drafts, pace the sends so you don't
look like a spammer, and process replies when they come back. We run all of that
on a background worker (pg-boss on Postgres) as four workflows — **pull, send,
webhook, export** — plus a scheduler that re-pulls fresh jobs every 7 days.

**What we actually did:**
- **Pull:** scrape + enrich + verify + draft → "ready to swipe" cards.
- **Send:** paced sending from the user's own inbox (spacing + sending hours).
- **Webhook:** inbound replies classified as Replied / Interested / Out of office.
- **Export:** data export.
- A 7-day re-pull scheduler; repeat pulls only fetch **new** jobs so we don't
  re-bill for data we already have.

**Takeaway:** User-facing apps feel instant because the slow, expensive work
happens in the background. Design the queue early.

**Visual:** `d-inbox.png` (replies flowing back in — the webhook workflow's

![d-inbox.png](screenshots/d-inbox.png)

output).

**Draft — LinkedIn:**
> The swipe animation gets the attention. The part I'm proud of is invisible:
> four background workflows (pull, send, webhook, export) on a Postgres-backed
> queue that find live jobs, enrich them with real company data, pace every send
> so it lands like a human wrote it, and route replies back to you. Plus a
> scheduler that refreshes jobs weekly — and never pays twice for the same data.

**Tags:** #buildinpublic #backend #distributedsystems

---

## Episode 5 — Real auth without the rewrite

**Hook:** We added real accounts (AWS Cognito) without changing a line of
feature code. The dev session saw to that.

**The story:** All through the mock phase, the app used a seeded dev user so we
never hit a login wall. When it was time for real accounts, we added Cognito
email/password behind the same session abstraction the dev user already used.
Local dev still uses the seeded session; production uses Cognito. Same code path.

**What we actually did:**
- Cognito for email/password; tokens verified with `jose`.
- A dev-session fallback locally so there's no auth friction while building.
- Later: Google sign-in via Cognito's Hosted UI (that becomes Episode 9…).

**Takeaway:** Hide auth behind a session interface from day one. Swapping a fake
user for a real identity provider should be a config change, not a refactor.

**Visual:** `d-login.png` and `d-signup.png` (the finished auth, hero panel + the

![d-login.png](screenshots/d-login.png)

![d-signup.png](screenshots/d-signup.png)


sample card).

**Draft — X:**
> We didn't bolt auth on at the end.
>
> From day 1 the app talked to a "session" — backed by a seeded dev user while we
> built. Adding real accounts (Cognito) later was a config swap, not a rewrite.
>
> Build the seam before you need it.

**Tags:** #buildinpublic #auth #aws

---

## Episode 6 — Shipping day: Docker → ECS → a real domain

**Hook:** Going from "runs on my laptop" to "live at jinder.ai with HTTPS" is its
own mini-project. Here's the pipeline.

**The story:** We containerized the web app and the background worker, pushed the
images to a registry, and ran them as two services on AWS (ECS). A load balancer
with a managed TLS certificate gives us HTTPS, and DNS points `jinder.ai` at it.
Every change now follows the same loop: build locally → verify → build image →
push → roll the services → wait for healthy → smoke-test the live URL.

**What we actually did:**
- Two containers: `web` and `worker`, same image, different entrypoints.
- Runs on AWS ECS behind a load balancer; HTTPS via a managed certificate + DNS.
- Infrastructure is written as code and committed (not click-ops).
- A repeatable deploy loop that always ends by curling the live site.

**Takeaway:** Make deploy boring and repeatable early. The first deploy is hard;
the fiftieth should be one command.

**Visual:** `d-campaigns.png` (same build, now live on the real domain).

![d-campaigns.png](screenshots/d-campaigns.png)


**Draft — LinkedIn:**
> "Works on my machine" → live at jinder.ai with HTTPS.
>
> Web + worker containers, running as two services on AWS, behind a load balancer
> with a managed cert, infra committed as code. Every deploy now: build → verify
> → push → roll → wait for healthy → smoke-test the live URL. Boring on purpose.

_Note: keep account IDs / region / ARNs out of public posts._

**Tags:** #buildinpublic #devops #aws #docker

---

## Episode 7 — Turning on the real GTM stack

**Hook:** Flip-the-switch day. `USE_MOCKS=false`, real keys in — and the fake
data became real jobs, real people, real emails.

**The story:** This is the payoff for Episodes 2–3. One by one, the mock
providers got their real counterparts: Apify scrapes live job posts, ZoomInfo
GTM.ai enriches each with company facts and the actual decision maker, NeverBounce
verifies the email is deliverable, OpenAI writes the draft, and Unipile sends it
from the user's own connected inbox. Because every vendor was already behind an
interface, turning them on was configuration — not new architecture.

**What we actually did:**
- **Apify** → live job posts. **ZoomInfo GTM.ai** → company + decision-maker data.
- **NeverBounce** → email verification (no bounces). **OpenAI** → drafts.
- **Unipile** → send from the user's own Gmail/Outlook; auto-registered webhooks
  catch the replies.
- Each integration landed in its own commit, fully mockable, cost-logged.

**Takeaway:** If the mock phase was done right, "go live" is anticlimactic in the
best way. That's the goal.

**Visual:** `d-company.png` (the company deep-dive — real enrichment data).

![d-company.png](screenshots/d-company.png)


**Draft — X:**
> Switch-flip day. USE_MOCKS=false.
>
> Apify → live jobs. ZoomInfo → the real decision maker. NeverBounce → verified
> email. OpenAI → the draft. Unipile → sends from YOUR inbox.
>
> Fake data → real jobs, real people. No rewrite — just keys.

**Tags:** #buildinpublic #gtm #ai #sales

---

## Episode 8 — Making the AI stop lying

**Hook:** An AI that writes cold emails will confidently make things up. We made
ours physically unable to.

**The story:** The drafted email has to reference real facts ("you just raised a
Series B," "you're hiring a Head of Growth"). Early versions hallucinated details
that weren't in the data — a credibility killer in a cold email. We replaced the
"trust the model" approach with deterministic checks: every number/claim in the
draft must trace back to a real data point, and if it can't, we fall back to a
guaranteed claim-free version. We also built a local harness to test the writer
in isolation.

**What we actually did:**
- Deterministic **grounded-number checks** — claims must map to source data.
- A **guaranteed claim-free fallback** when grounding fails: boring but never wrong.
- A local writer harness to iterate on prompt + checks without sending anything.

**Takeaway:** For anything customer-facing, don't ask the model to be honest —
verify it after the fact and have a safe fallback. Trust, but verify in code.

**Visual:** `m-edit.png` (the review-message screen where the grounded draft lands).

![m-edit.png](screenshots/m-edit.png)


**Draft — LinkedIn:**
> Cold-email AI has one job and one failure mode: making stuff up.
>
> We stopped asking the model to be accurate and started checking it. Every claim
> in the draft has to trace to a real data point. If it can't, we ship a
> claim-free version instead. Never clever, never wrong. In cold outreach, wrong
> is unforgivable.

**Tags:** #buildinpublic #ai #llm #prompposting

---

## Episode 9 — Designing to the spec: 21 screens, pixel by pixel

**Hook:** We had a working app that looked like a prototype. Then we rebuilt
every single screen to the design spec — all 21 of them.

**The story:** The shell was functional but generic. We had a full wireframe spec
(14 mobile screens, 7 desktop) with exact type, spacing, and components. We
rebuilt the entire UI to match: a shared primitive kit (pill buttons, cards,
status pills, the swipe card), consistent 44px touch targets, inline SVG icons,
and a mobile-first layout that becomes a sidebar app on desktop.

**What we actually did:**
- A shared component library so every screen is built from the same primitives.
- Mobile (390px) with a bottom tab bar → desktop (≥768px) with a sidebar.
- Verified **screen by screen** against the spec with automated screenshots.

**Takeaway:** "Functional" and "finished" are different projects. Budget real
time for the second one — and verify against the spec with screenshots, not vibes.

**Visual:** grid of `m-onb-roles.png`, `m-campaigns.png`, `m-deck.png`,

![m-onb-roles.png](screenshots/m-onb-roles.png)

![m-campaigns.png](screenshots/m-campaigns.png)

![m-deck.png](screenshots/m-deck.png)



`m-settings.png` (the system, consistent across screens).

**Draft — X:**
> Had a working app that looked like a prototype.
>
> Rebuilt all 21 screens to the design spec — one shared component kit, exact
> type + spacing, 44px touch targets everywhere.
>
> Before/after is night and day. Functional ≠ finished.

**Tags:** #buildinpublic #design #ui #frontend

---

## Episode 10 — Picking a color and a system, not just a color

**Hook:** We didn't just "pick a red." We built a design-token system so the whole
app changes with one edit.

**The story:** We moved to a flame-red palette — flame red for primary actions,
a deep red for hero moments, clean white/gray backgrounds like Tinder, blush for
soft fills, orange for unread, mint and butter for status. The important part
isn't the colors; it's that they're **semantic tokens** (brand, brand-deep,
accent, blush…). Change the token, and every button, pill, and link updates in
lockstep. No hunting for hex codes.

**What we actually did:**
- Semantic tokens (not raw hex) across Tailwind + CSS variables.
- A fixed status vocabulary (Sent / Replied / Interested / Out of office), each
  with its own pill style, used everywhere.
- Later tightened contrast to meet accessibility (AA) on the edge cases.

**Takeaway:** Name colors by **role**, not by hue. "brand" survives a rebrand;
"red" doesn't.

**Visual:** `d-deck.png` + `m-deck.png` (the palette in action, both breakpoints).

![d-deck.png](screenshots/d-deck.png)

![m-deck.png](screenshots/m-deck.png)



**Draft — LinkedIn:**
> We rebranded the app in one commit. Not because we're fast — because colors are
> named by role, not by hue. `brand`, `brand-deep`, `accent`, `blush`… change the
> token, every button and pill follows. If you're still typing hex codes into
> components, this is your sign to stop.

**Tags:** #buildinpublic #designsystems #css #frontend

---

## Episode 11 — Responsive, and the art of removing things

**Hook:** We made it great on tablets — and we deleted the Microsoft sign-in
button. Shipping is as much about cutting as adding.

**The story:** The app was built mobile-first and worked great on phones and wide
desktops, but the in-between (tablets, 768–1024px) was cramped — sidebar plus
three columns squeezed into too little space. We reworked the breakpoints so side
panels stack until there's genuinely room. Same release, we removed the Microsoft
sign-in option: it added friction and nobody was using it. Less surface, fewer
bugs, clearer choice.

**What we actually did:**
- Side-by-side panels (deck, inbox, settings) only kick in at the `lg` breakpoint;
  below that they stack. Fluid type and spacing fill the tablet band.
- Removed Microsoft SSO entirely — button, handler, and icon.

**Takeaway:** Every option you add is a thing to maintain and a decision you force
on the user. Removing the unused one is a feature.

**Visual:** `t768-deck.png` (the tablet layout that used to be cramped).

![t768-deck.png](screenshots/t768-deck.png)


**Draft — X:**
> Two changes, one release:
>
> 1. Fixed the tablet layouts (768–1024 was cramped — panels now stack until
>    there's real room).
> 2. Deleted the Microsoft sign-in button nobody used.
>
> Shipping is cutting as much as adding.

**Tags:** #buildinpublic #responsive #ux

---

## Episode 12 — The production bug: a sign-in saga

**Hook:** "Google sign-in is broken." The app was innocent. Here's how we traced a
bug all the way out to Google's servers — and why the error was invisible.

**The story:** Google sign-in failed in production with a cryptic "Access blocked:
this app's request is invalid." We traced the whole chain — app → our auth
service → Google — and found Google itself was rejecting it:
`Error 400: redirect_uri_mismatch`. The real callback URL wasn't on Google's
allowlist. Worse: our login page was silently swallowing the failure, so it just
looked like nothing happened. We fixed both — added the exact redirect URI on
Google's side, and made the app **show** sign-in errors instead of hiding them.

**What we actually did:**
- Probed the live redirect chain to prove the failure was Google-side, not ours.
- Fixed the allowlist (the exact callback URL) in the identity provider config.
- Made the login page render SSO errors server-side so failures are never silent
  again.

**Takeaway:** Two lessons. (1) In prod, trace the whole chain before blaming your
code. (2) A bug that fails silently is worse than one that shouts — make failures
visible.

**Visual:** `d-login.png` (the login that now surfaces errors instead of eating

![d-login.png](screenshots/d-login.png)

them). _You can also attach the real "Access blocked" error screenshot if you
want the dramatic before._

**Draft — LinkedIn:**
> "Google login is broken." Spent an hour proving our code was innocent.
>
> Traced the full chain — app → auth service → Google — and there it was, from
> Google itself: Error 400 redirect_uri_mismatch. One missing URL on an
> allowlist. The nastier bug? Our login page was swallowing the error, so it
> looked like nothing happened. We fixed the config AND made failures loud.
>
> Silent failures are the real enemy.

**Tags:** #buildinpublic #debugging #oauth #lessonslearned

---

## Episode 13 — The polish pass: the 10% that's 90% of the feel

**Hook:** The app worked. Then we spent a full pass on the stuff users feel but
never name: press states, loading, motion, and real avatars.

**The story:** We ran a dedicated polish pass through a simple lens — states, hit
areas, contrast, layout shift, type, and motion. Buttons got a pressed state so
taps feel real. Loading screens became skeletons that match the final layout
(instead of a spinner that makes the page jump). We respected
`prefers-reduced-motion` for accessibility. Blank placeholder circles became real
initials. None of it is a "feature" — all of it is why the app feels finished.

**What we actually did:**
- **Pressed states** on every button/chip; scoped transitions so nothing animates
  by accident.
- **Skeleton** loading states that mirror the real layout — no content jump.
- **Reduced-motion** support; fixed a one-frame timing bug in the swipe animation.
- **Avatar initials** from real names; a consistent type scale; AA contrast fixes;
  on-brand error and 404 pages.

**Takeaway:** "Finished" lives in the details nobody can name but everybody feels.
Schedule the polish pass — it won't happen by accident.

**Visual:** `m-inbox.png` + `d-inbox.png` (real initials, status pills, the

![m-inbox.png](screenshots/m-inbox.png)

![d-inbox.png](screenshots/d-inbox.png)


finished feel).

**Draft — X:**
> The app worked. Then we did a polish pass on what users feel but never name:
>
> • press states on every button
> • skeletons instead of a jumping spinner
> • reduced-motion support
> • real initials instead of blank circles
>
> Not features. Just the difference between "works" and "finished."

**Tags:** #buildinpublic #ux #designdetails #frontend

---

## Episode 14 (meta) — Our actual workflow

**Hook:** The repeatable loop behind every one of these posts.

**The story:** None of this was heroic all-nighters. It was a boring, repeatable
loop: build behind mocks, verify locally (typecheck + production build +
automated screenshots at phone/tablet/desktop) **before** anything ships, then
build the image, push, roll the services, wait for healthy, and smoke-test the
live site. Verify locally first, deploy second — every single time.

**What we actually did — the loop:**
1. Build the change behind the mock switch.
2. `typecheck` + `build` + screenshot across breakpoints locally.
3. Only then: image → push → roll ECS services → wait healthy → curl the live URL.
4. Every commit message is a plain-English changelog (great post fuel — see the
   spine table above).

**Takeaway:** A boring, repeatable loop is what lets you move fast without
breaking prod. Speed comes from the process, not the heroics.

**Visual:** a montage of `m-campaigns.png`, `m-deck.png`, `m-inbox.png` (the

![m-campaigns.png](screenshots/m-campaigns.png)

![m-deck.png](screenshots/m-deck.png)

![m-inbox.png](screenshots/m-inbox.png)



product the loop produced).

**Draft — LinkedIn:**
> People think shipping fast means moving recklessly. Opposite. Our loop: build
> behind mocks → verify locally (types, build, screenshots on 3 screen sizes) →
> then push, roll, wait healthy, smoke-test live. Verify first, deploy second,
> every time. The boring loop is the superpower.

**Tags:** #buildinpublic #engineering #process

---

## Visual asset index

All files are in `./screenshots/`. Mobile = `m-`, desktop = `d-`, tablet = `t768-`.

| Screen | Mobile | Desktop |
|--------|--------|---------|
| Login | `m-login.png` | `d-login.png` |
| Sign up | — | `d-signup.png` |
| Onboarding — email | `m-onb-email.png` | — |
| Onboarding — LinkedIn | `m-onb-linkedin.png` | — |
| Onboarding — roles | `m-onb-roles.png` | `d-onb-roles.png` |
| Onboarding — wins | `m-onb-wins.png` | — |
| Campaigns (dashboard) | `m-campaigns.png` | `d-campaigns.png` |
| New campaign | `m-new.png` | `d-new.png` |
| Swipe deck ⭐ | `m-deck.png` | `d-deck.png` |
| Company deep-dive | `m-company.png` | `d-company.png` |
| Review message | `m-edit.png` | `d-edit.png` |
| Inbox | `m-inbox.png` | `d-inbox.png` |
| Conversation | `m-convo.png` | `d-convo.png` |
| Settings | `m-settings.png` | `d-settings.png` |
| Deck (tablet) | — | `t768-deck.png` |

⭐ = the hero shot. If a post can only have one image, use the swipe deck.

## Voice & format tips for the team

- **Lead with the problem or the surprise,** not the tech. "Job hunting is a black
  hole" beats "We used Next.js 16."
- **One idea per post.** Each episode is already scoped to one idea — resist
  merging them.
- **X/Twitter:** short lines, line breaks between beats, one image, end with a
  hook or question. Threads work great for Episodes 1, 4, 9, 13.
- **LinkedIn:** a 3–5 line story with a takeaway lands better than a feature list.
- **Always attach a visual.** Posts with the product screenshot outperform
  text-only every time.
- **Safe to say:** the product, the flow, the architecture ideas, the lessons.
  **Leave out:** API keys, AWS account IDs/ARNs, customer data, and _decide
  deliberately_ whether to name the contest or specific paid vendors.
