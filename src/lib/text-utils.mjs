export function cleanExcerpt(value, limit = 240) {
  if (typeof value !== "string" || !Number.isInteger(limit) || limit < 1) return "";
  const text = value.replace(/\s+/g, " ").trim();
  if (text.length <= limit) return text;
  const slice = text.slice(0, limit);
  const boundary = slice.lastIndexOf(" ");
  return `${slice.slice(0, boundary > limit * 0.65 ? boundary : limit).trimEnd()}…`;
}
