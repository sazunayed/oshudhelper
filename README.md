# Oshudh — prescription reader for Bangladesh

Built for AI Builders Congress.

## Project structure

```
app/                        Next.js app (run commands from here)
├── app/                    Routes only
│   ├── layout.js           Fonts, metadata/icons, global styles
│   ├── page.js             Home: upload, results, state
│   ├── privacy/ terms/     Legal pages
│   └── api/                parse · explain · interactions · pharmacies
├── components/
│   ├── layout/             Header, FeatureNav, FeatureMenu (phone ⋮), nav-icons, Footer, SplashScreen
│   ├── medicines/          MedicineCard, MedicineEditor, Confidence
│   ├── schedule/           ScheduleView
│   ├── reminders/          Reminders (dose alarms)
│   ├── labs/               LabTestRow
│   ├── pharmacy/           PharmacyFinder, PharmacyMap
│   ├── search/             SearchPanel
│   └── common/             ResultsBoundary
├── lib/
│   ├── constants.js        Shared labels (slots, steps, confidence text)
│   ├── validate.js         Response validators
│   ├── image.js            Image helpers (HEIC check)
│   ├── ai.js · providers/  AI provider wiring (Meta, Gemini)
│   └── …                   reminders, pharmacy, lab-prices, rate-limit, mock
├── styles/                 CSS, imported in order by app/layout.js
│   ├── 01-base.css            tokens, base, hero, upload, buttons
│   ├── 02-features.css        editing, alarms, results split, tabs
│   ├── 03-premium-pass.css    …and the later passes below override
│   ├── 04-professional-pass.css   earlier ones, so keep this order
│   ├── 05-minimal-pass.css
│   ├── 06-home-bar-and-nav.css
│   ├── 07-latest-fixes.css    slim nav, brand/home, footer spacing
│   └── 08-splash.css          opening animation
└── public/                 Icons, manifest, service worker
eval/                       Parser evaluation scripts
```

New styles go in `07-latest-fixes.css` (or a new numbered file), because later files win.

Snap a photo of a handwritten prescription → structured medicine list with
confidence scores → auto-generated daily dose schedule → plain-language
explanations. Handles Bangladeshi prescribing shorthand (`1+0+1` =
morning/noon/night), English/Bangla code-mixing, and local brand names.

## Run it

```bash
cd app
npm install
cp .env.example .env   # MODEL_PROVIDER=mock for now
npm run dev            # http://localhost:3000
```

## Project layout

- `app/app/page.js` — the whole UI: upload → parsing → results
- `app/app/api/parse/route.js` — POST `{ image: dataUrl }`, returns parse JSON.
  Keys stay server-side. Provider picked by `MODEL_PROVIDER` env.
- `app/lib/mock.js` — synthetic sample parse (all demo data is invented)
  so the UI works with zero API access.
- `app/lib/providers/meta.js` — stub for the Meta Model API.
- `parse-prompt.md` — the system prompt (v1, tested). Paste as the system
  message with the image when wiring the real model.

## Wiring Meta's API on day 1

1. Get the endpoint URL, auth format, and vision model ID from the hackathon
   kickoff materials / workshops.
2. Fill in `lib/providers/meta.js`: POST the image + `parse-prompt.md` as the
   system message, parse the JSON from the response, validate the schema.
3. Put the key in `app/.env` as `META_API_KEY` (never in client code).
4. Set `MODEL_PROVIDER=meta` in `app/.env`.
5. Test with 3+ real prescription photos before trusting it live.

The UI, schema, and prompt are smoke-tested with synthetic demo data.
Day 1 is a key swap, not a rewrite.

## Testing the parser (eval harness)

```bash
cd app
npm run eval
```

Drop prescription photos in `eval/images/` (they stay local, never committed),
add the expected medicine list as `eval/expected/<same-name>.json`, and one
command scores every image: per-medicine name + schedule accuracy and an
overall percentage. A synthetic expected case (`eval/expected/sample-demo.json`)
is included as a format reference; pair it with a photo of the same basename to
run it. When the real API is wired, this is how you prove the demo set is
bulletproof before going on stage.

## What's next (post-scaffold)

- Bangla explanations per medicine (Muse Spark reasoning call)
- Interaction / allergy safety checks
- Dose reminders (web push)
- Family mode (multiple profiles)
- Demo script + backup images
