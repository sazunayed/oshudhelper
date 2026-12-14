# Team Flexus — Our Goal

## What we are building

**Oshudh** — a prescription reader and medicine safety checker for Bangladesh.

A patient or pharmacist takes a photo of a handwritten prescription. Oshudh reads it and returns:

- A structured medicine list with confidence scores
- A daily dose schedule (it understands Bangladeshi prescribing shorthand like `1+0+1`, English/Bangla mixing, and local brand names)
- Plain-language explanations of each medicine
- Safety checks between the medicines: dangerous interactions and duplicate therapy (for example, two brands of the same drug taken together)

There is no database and no login. The reading is done by an AI model, and the safety checks combine the model with deterministic checks written in our own code, so the most dangerous combinations are caught even if the model misses them.

## The goal

We are **Team Flexus**, finalists at CloudCamp. The final round is on **December 26, 2026 at DIU Ashulia Campus**.

Our goal for the final:

1. Demo Oshudh live, end to end, with zero failures: prescription photo in, medicine list, schedule, and safety warnings out.
2. Show the safety checks working on real Bangladeshi medicine pairs, including the duplicate paracetamol case (Napa + Ace) and an interaction case (Seclo + clopidogrel).
3. Be able to explain, simply and honestly, how it works and why it matters: medicine mistakes and duplicate drugs are a real, everyday risk in Bangladesh, and most people have no easy way to check.

Winning the final is the target. A demo that runs clean and a story the judges remember is how we get there.

## Team

- **Arzu** — team lead, backend and safety-check logic
- Two teammates (building and presenting together)
- **Mentor:** Redwan-Ul-Bari

## Where we are now

- App is built and public on GitHub: https://github.com/lulitaxu/oshudh
- Prescription parsing, dose schedules, and explanations work
- Interaction checking works, and the deterministic duplicate-therapy check is now merged, so known dangerous pairs are caught by code, not just by the model
- Remaining before the final: rehearse the live demo on the exact machine we present from, and keep a backup recording ready in case anything fails on stage

## Rules we work by

- No API keys in the repo or in client-side code, keys live only in server environment variables
- We only claim what the app actually does: no database, no scrapers, no features we have not built
- Verify before saying something works: run it, watch the output, then call it done
