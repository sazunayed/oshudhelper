// HEIC/HEIF (iPhone default) often cannot be decoded for a preview outside
// Safari. The server accepts these types and the vision model reads them,
// so the file is sent as-is in that case.
export function isHeic(file) {
  return /\.(heic|heif)$/i.test(file.name || "") || /heic|heif/i.test(file.type || "");
}
