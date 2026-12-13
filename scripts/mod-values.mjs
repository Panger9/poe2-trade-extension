// Turns a PoB modifier line such as "Adds (3-4) to (5-8) Cold damage to Attacks" into the
// value the trade site filters on for the matching trade text "Adds # to # Cold damage to Attacks".
//
// The trade site compares multi-value stats by their average, so the highest roll of a
// two-value stat is the average of the highest roll of each value: (4 + 8) / 2 = 6.

const NUMBER = String.raw`-?\d+(?:\.\d+)?`;
const SLOT = String.raw`\((${NUMBER})-(${NUMBER})\)|(${NUMBER})`;
const templateCache = new Map();

function escapeRegExp(text) {
  return text.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

function templateRegExp(template) {
  if (templateCache.has(template)) return templateCache.get(template);
  const parts = template.replace(/^\+#/, "#").split("#").map(escapeRegExp);
  const slot = String.raw`[+]?(?:\((?:${NUMBER})-(?:${NUMBER})\)|${NUMBER})`;
  const pattern = new RegExp(`^[+]?${parts.map((part, index) => (index === 0 ? part : `(${slot})${part}`)).join("")}$`, "i");
  templateCache.set(template, pattern);
  return pattern;
}

function slotMax(token) {
  const match = token.replace(/^\+/, "").match(new RegExp(`^(?:${SLOT})$`));
  if (!match) return null;
  if (match[3] != null) return Number(match[3]);
  return Math.max(Number(match[1]), Number(match[2]));
}

function average(values) {
  return values.reduce((sum, value) => sum + value, 0) / values.length;
}

function placeholderCount(template) {
  return (template.match(/#/g) ?? []).length;
}

function matchTemplate(line, template, count) {
  const match = line.match(templateRegExp(template));
  if (!match) return null;
  const values = match.slice(1, count + 1).map(slotMax);
  if (values.some((value) => value == null)) return null;
  return average(values);
}

const POLARITY = { reduced: "increased", increased: "reduced", less: "more", more: "less" };

function swapPolarity(line) {
  return line.replace(/\b(reduced|increased|less|more)\b/gi, (word) => {
    const swapped = POLARITY[word.toLowerCase()];
    return word[0] === word[0].toUpperCase() ? swapped[0].toUpperCase() + swapped.slice(1) : swapped;
  });
}

const NEGATIVE_WORDS = /\b(reduced|less|fewer|lower)\b/i;
const POSITIVE_WORDS = /\b(increased|more|additional|higher)\b/i;

/**
 * @returns {{ value: number, loose: boolean } | null}
 */
export function valueFromModLine(line, template, { strict = false } = {}) {
  if (!line || !template) return null;
  const normalizedLine = String(line).replace(/\s+/g, " ").trim();
  const normalizedTemplate = String(template).replace(/\s+/g, " ").trim();
  const count = placeholderCount(normalizedTemplate);

  if (count === 0) {
    // Flag stats ("Dazes on Hit") have no value; the trade site treats them as 1.
    if (normalizedLine.toLowerCase() === normalizedTemplate.toLowerCase()) return { value: 1, loose: false };
    if (strict) return null;
    // Some flag texts hide a chance ("(10-20)% chance to Daze on Hit" is listed as "Dazes on Hit").
    const hidden = (normalizedLine.match(new RegExp(String.raw`(?:\((?:${NUMBER})-(?:${NUMBER})\)|${NUMBER})`, "g")) ?? [])
      .map(slotMax)
      .filter((value) => value > 0);
    return hidden.length === 1 ? { value: hidden[0], loose: true } : null;
  }

  const direct = matchTemplate(normalizedLine, normalizedTemplate, count);
  if (direct != null) return direct > 0 ? { value: direct, loose: false } : null;

  // "(36-40)% reduced X" is listed by the trade site as a negative "#% increased X".
  const swapped = swapPolarity(normalizedLine);
  if (swapped !== normalizedLine) {
    const inverted = matchTemplate(swapped, normalizedTemplate, count);
    if (inverted != null && inverted > 0) return { value: -inverted, loose: false };
  }

  if (strict) return null;

  // Loose fallback: wording differs slightly (e.g. local/global wording changes).
  if (NEGATIVE_WORDS.test(normalizedLine) && POSITIVE_WORDS.test(normalizedTemplate)) return null;
  const tokens = normalizedLine.match(new RegExp(String.raw`[+]?(?:\((?:${NUMBER})-(?:${NUMBER})\)|${NUMBER})`, "g")) ?? [];
  const values = tokens.map(slotMax).filter((value) => value != null);
  if (!values.length) return null;
  if (values.length !== count && count !== 1) return null;
  const value = values.length === count ? average(values) : Math.max(...values);
  return value > 0 ? { value, loose: true } : null;
}
