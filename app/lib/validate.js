// The client defends its own render path: a malformed server response
// must degrade to an error message, never a white screen.
export function isValidParseResult(data) {
  if (!data || !Array.isArray(data.medicines) || data.medicines.length === 0) {
    return false;
  }
  return data.medicines.every(
    (m) =>
      m &&
      typeof m.name === "string" &&
      m.schedule &&
      typeof m.schedule === "object" &&
      !Array.isArray(m.schedule)
  );
}

export function isValidIxResult(data) {
  if (!data || !Array.isArray(data.interactions)) return false;
  return data.interactions.every(
    (ix) =>
      ix &&
      Array.isArray(ix.drugs) &&
      ix.drugs.every((d) => typeof d === "string") &&
      typeof ix.severity === "string" &&
      typeof ix.effect === "string"
  );
}
