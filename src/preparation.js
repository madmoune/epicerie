export function preparationSteps(text) {
  return text
    .split(/\r\n?|\n/)
    .map((line) => line.trim().replace(/^\d+[.)]\s+/, ""))
    .filter(Boolean);
}
