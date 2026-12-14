const BRAND_TO_GENERIC = new Map([
  ["napa", "paracetamol"],
  ["napa extra", "paracetamol"],
  ["napa extend", "paracetamol"],
  ["ace", "paracetamol"],
  ["paracetamol", "paracetamol"],
  ["acetaminophen", "paracetamol"],
  ["seclo", "omeprazole"],
  ["omeprazole", "omeprazole"],
  ["pantonix", "pantoprazole"],
  ["pantoprazole", "pantoprazole"],
  ["cortan", "prednisolone"],
  ["prednisolone", "prednisolone"],
  ["calbo", "calcium"],
  ["calcium", "calcium"],
  ["moxibac", "moxifloxacin"],
  ["moxifloxacin", "moxifloxacin"],
  ["ramoril", "ramipril"],
  ["ramipril", "ramipril"],
  ["clopidogrel", "clopidogrel"],
]);

const KNOWN_PAIRS = [
  {
    generics: ["omeprazole", "clopidogrel"],
    severity: "major",
    effect:
      "Omeprazole can weaken clopidogrel, so the blood thinner may not protect as well. Tell the doctor before taking them together.",
  },
];

function normalizeName(name) {
  let n = String(name || "")
    .toLowerCase()
    .trim()
    .replace(/\s+/g, " ");
  n = n.replace(/\s+\d+(?:\.\d+)?\s*(?:mg|g|ml|mcg|iu)\s*$/, "").trim();
  n = n.replace(/\s+\d+(?:\.\d+)?$/, "").trim();
  return n;
}

function displayName(name) {
  const n = normalizeName(name);
  return n.replace(/\b\w/g, (c) => c.toUpperCase());
}

function resolveGeneric(name) {
  return BRAND_TO_GENERIC.get(normalizeName(name)) || null;
}

function duplicateEffect(drugs, generic) {
  if (generic === "paracetamol") {
    return `${drugs.join(" and ")} are both paracetamol. Taking both together doubles the paracetamol dose, which can damage the liver. Take only one.`;
  }
  return `${drugs.join(" and ")} are both ${generic}. Taking both together doubles the dose. Take only one, and ask a pharmacist which one to keep.`;
}

function findingKey(finding) {
  const parts = (finding.drugs || []).map((d) => {
    const generic = resolveGeneric(d);
    return generic || normalizeName(d);
  });
  return parts.sort().join("|");
}

export function findDeterministicFindings(medicines) {
  const byGeneric = new Map();
  const displayByGeneric = new Map();
  for (const m of medicines || []) {
    if (!m || typeof m.name !== "string" || !m.name.trim()) continue;
    const generic = resolveGeneric(m.name);
    if (!generic) continue;
    const key = normalizeName(m.name);
    if (!byGeneric.has(generic)) {
      byGeneric.set(generic, new Map());
      displayByGeneric.set(generic, displayName(m.name));
    }
    byGeneric.get(generic).set(key, displayName(m.name));
  }
  const findings = [];
  for (const [generic, names] of byGeneric) {
    if (names.size < 2) continue;
    const drugs = [...names.values()];
    findings.push({
      drugs,
      severity: "major",
      effect: duplicateEffect(drugs, generic),
    });
  }
  for (const pair of KNOWN_PAIRS) {
    const [a, b] = pair.generics;
    if (!displayByGeneric.has(a) || !displayByGeneric.has(b)) continue;
    findings.push({
      drugs: [displayByGeneric.get(a), displayByGeneric.get(b)],
      severity: pair.severity,
      effect: pair.effect,
    });
  }
  const seen = new Set();
  return findings.filter((f) => {
    const key = findingKey(f);
    if (seen.has(key)) return false;
    seen.add(key);
    return true;
  });
}

export function mergeFindings(deterministic, ai) {
  const keys = new Set((deterministic || []).map(findingKey));
  const extra = (ai || []).filter((f) => !keys.has(findingKey(f)));
  return [...(deterministic || []), ...extra];
}
