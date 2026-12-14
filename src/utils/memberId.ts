export const formatMemberId = (id: string): string => {
  const match = id.match(/^CPI(?:-M-)?(\d+)$/i);
  if (!match) return id;
  const shortNumber = Number(match[1]) % 1000;
  return `CPI${String(shortNumber).padStart(3, '0')}`;
};

export const nextMemberId = (existingIds: string[]): string | null => {
  const usedIds = new Set(existingIds.map(formatMemberId));
  for (let number = 1; number <= 999; number += 1) {
    const candidate = `CPI${String(number).padStart(3, '0')}`;
    if (!usedIds.has(candidate)) return candidate;
  }
  return null;
};
