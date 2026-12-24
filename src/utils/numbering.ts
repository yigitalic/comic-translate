import { Bubble, NumberingFormat } from '../types/comic';

function pad2(n: number): string {
  return String(Math.max(1, Math.floor(n))).padStart(2, '0');
}

/**
 * Formats a bubble's identifier according to user preference.
 * - short: "7.9.1" (or "7.9" when panel has only 1 bubble if collapseSingle is true)
 * - full:  "S07-P09-B01"
 */
export function formatBubbleCode(
  bubble: Pick<Bubble, 'pageNumber' | 'panelNumber' | 'bubbleIndex'>,
  format: NumberingFormat = 'short',
  panelBubbleCount?: number
): string {
  if (format === 'full') {
    return `S${pad2(bubble.pageNumber)}-P${pad2(bubble.panelNumber)}-B${pad2(bubble.bubbleIndex)}`;
  }
  if (panelBubbleCount === 1) {
    return `${bubble.pageNumber}.${bubble.panelNumber}`;
  }
  return `${bubble.pageNumber}.${bubble.panelNumber}.${bubble.bubbleIndex}`;
}

/**
 * Sorts bubbles in reading order: panelNumber ASC, then bubbleIndex ASC.
 * Also re-indexes bubbleIndex cleanly per panel (1, 2, 3...).
 */
export function normalizeBubbleNumbering(bubbles: Bubble[], pageNumber: number): Bubble[] {
  const sorted = [...bubbles].sort((a, b) => {
    if (a.panelNumber !== b.panelNumber) return a.panelNumber - b.panelNumber;
    if (a.bubbleIndex !== b.bubbleIndex) return a.bubbleIndex - b.bubbleIndex;
    if (Math.abs(a.bbox.y - b.bbox.y) > 25) return a.bbox.y - b.bbox.y;
    return a.bbox.x - b.bbox.x;
  });

  const panelCounters = new Map<number, number>();
  return sorted.map((b) => {
    const pNum = Math.max(1, b.panelNumber || 1);
    const nextIdx = (panelCounters.get(pNum) ?? 0) + 1;
    panelCounters.set(pNum, nextIdx);
    return {
      ...b,
      pageNumber,
      panelNumber: pNum,
      bubbleIndex: nextIdx,
    };
  });
}

/**
 * Applies deterministic glossary term replacements onto a translated text string.
 * Only replaces terms with mode === 'translate' or mode === 'keep' where source still appears.
 */
export function applyGlossaryRulesToText(
  text: string,
  terms: { source: string; target: string; mode: string }[]
): string {
  if (!text) return text;
  let result = text;
  // Sort longest source terms first to prevent partial overlap replacements
  const active = terms
    .filter((t) => (t.mode === 'translate' || t.mode === 'keep') && t.source.trim().length > 0)
    .sort((a, b) => b.source.length - a.source.length);

  for (const term of active) {
    const replacement = term.mode === 'keep' ? term.source : term.target.trim() || term.source;
    const escaped = term.source.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    const regex = new RegExp(`(?<![\\p{L}\\p{N}])${escaped}(?![\\p{L}\\p{N}])`, 'giu');
    result = result.replace(regex, replacement);
  }
  return result;
}
