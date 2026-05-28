export function resolveMaxStat(statMaxData, statId, contexts = []) {
  const stat = statMaxData?.stats?.[statId];
  if (!stat) return null;

  for (const context of contexts.filter(Boolean)) {
    const contextMax = stat.contexts?.[context];
    if (Number.isFinite(contextMax) && contextMax > 0) {
      return {
        max: contextMax,
        source: "context",
        context,
        stat
      };
    }
  }

  if (Number.isFinite(stat.max) && stat.max > 0) {
    return {
      max: stat.max,
      source: "global",
      context: null,
      stat
    };
  }

  return null;
}

export function calculateWeight(maxValue) {
  if (!Number.isFinite(maxValue) || maxValue <= 0) return null;
  return Number((100 / maxValue).toPrecision(3));
}
