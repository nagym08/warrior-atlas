import type { LaterTerm, Piece } from '@/types/warrior';

export type MatchField = 'name' | 'altName' | 'searchTerm';

export interface HighlightRange {
  start: number;
  end: number;
}

export interface PieceSearchMatch {
  piece: Piece;
  matchedField: MatchField;
  /** The exact candidate string that matched (name, altName, or searchTerm) */
  matchedText: string;
  /** Character index ranges in `matchedText` to wrap in <mark> */
  ranges: HighlightRange[];
}

export interface EquipmentSearchResult {
  query: string;
  normalizedQuery: string;
  matches: PieceSearchMatch[];
  matchById: Map<string, PieceSearchMatch>;
  laterTermNote: LaterTerm | null;
}

const WORD_BOUNDARY_CHAR = /[\s\-/&'’.,()]/;

/**
 * Strip diacritics and lowercase text for accent- and case-insensitive search.
 */
export function normalizeForSearch(input: string): string {
  return input
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase();
}

interface NormalizedMap {
  normalized: string;
  /** For each index in `normalized`, the corresponding character index in `original` */
  origStart: number[];
  /** Exclusive end index in `original` for each character in `normalized` */
  origEnd: number[];
}

function buildNormalizedMap(original: string): NormalizedMap {
  let normalized = '';
  const origStart: number[] = [];
  const origEnd: number[] = [];

  for (let i = 0; i < original.length; i += 1) {
    const ch = original[i];
    const clean = ch
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .toLowerCase();
    for (let j = 0; j < clean.length; j += 1) {
      normalized += clean[j];
      origStart.push(i);
      origEnd.push(i + 1);
    }
  }

  return { normalized, origStart, origEnd };
}

function mergeRanges(ranges: HighlightRange[]): HighlightRange[] {
  if (ranges.length <= 1) return ranges;
  const sorted = [...ranges].sort((a, b) => a.start - b.start);
  const merged: HighlightRange[] = [sorted[0]];
  for (let i = 1; i < sorted.length; i += 1) {
    const prev = merged[merged.length - 1];
    const curr = sorted[i];
    if (curr.start <= prev.end) {
      prev.end = Math.max(prev.end, curr.end);
    } else {
      merged.push({ ...curr });
    }
  }
  return merged;
}

/**
 * Find word-start match ranges for `normalizedQuery` inside `candidate`.
 *
 * - First checks if the full trimmed query matches starting at any word boundary
 *   (e.g. "great helm" or "helm" in "Great helm").
 * - For multi-word queries, falls back to requiring every token to match the start
 *   of a word in `candidate`.
 * - Returns `null` if there is no match.
 */
export function findWordStartRanges(
  candidate: string,
  normalizedQuery: string,
): HighlightRange[] | null {
  const trimmed = normalizedQuery.trim();
  if (!trimmed) return [];

  const map = buildNormalizedMap(candidate);
  const { normalized, origStart, origEnd } = map;

  const isWordStart = (idx: number): boolean =>
    idx === 0 || WORD_BOUNDARY_CHAR.test(normalized[idx - 1]);

  // 1. Direct phrase match at a word start
  let searchFrom = 0;
  while (searchFrom <= normalized.length - trimmed.length) {
    const idx = normalized.indexOf(trimmed, searchFrom);
    if (idx === -1) break;
    if (isWordStart(idx)) {
      return [
        {
          start: origStart[idx],
          end: origEnd[idx + trimmed.length - 1],
        },
      ];
    }
    searchFrom = idx + 1;
  }

  // 2. Multi-word token match: every token must match at a word start
  const tokens = trimmed.split(/\s+/).filter(Boolean);
  if (tokens.length > 1) {
    const tokenRanges: HighlightRange[] = [];
    for (const token of tokens) {
      let matchedToken = false;
      let pos = 0;
      while (pos <= normalized.length - token.length) {
        const idx = normalized.indexOf(token, pos);
        if (idx === -1) break;
        if (isWordStart(idx)) {
          tokenRanges.push({
            start: origStart[idx],
            end: origEnd[idx + token.length - 1],
          });
          matchedToken = true;
          break;
        }
        pos = idx + 1;
      }
      if (!matchedToken) {
        return null;
      }
    }
    return mergeRanges(tokenRanges);
  }

  return null;
}

/**
 * Check whether an unmatched query corresponds to a warrior's `laterTerms`
 * teaching list (e.g. "plate", "visor", "breastplate", "gauntlet").
 */
export function findLaterTermNote(
  query: string,
  laterTerms?: LaterTerm[],
): LaterTerm | null {
  if (!laterTerms?.length) return null;
  const normalized = normalizeForSearch(query).trim();
  if (!normalized) return null;

  const queryWords = normalized.split(/\s+/).filter(Boolean);

  for (const entry of laterTerms) {
    const termNorm = normalizeForSearch(entry.term).trim();
    if (!termNorm) continue;

    // Exact match, plural match ("plates", "visors"), query contains the term,
    // or user typed a 3+ char prefix of the term ("plat" -> "plate")
    if (
      normalized === termNorm ||
      normalized === `${termNorm}s` ||
      queryWords.some((w) => w === termNorm || w === `${termNorm}s`) ||
      (normalized.length >= 3 && termNorm.startsWith(normalized))
    ) {
      return entry;
    }
  }

  return null;
}

/**
 * Search pieces by name, altNames, and searchTerms with accent/case-insensitive
 * word-start matching, plus teaching empty-state lookup via `laterTerms`.
 */
export function searchEquipment(
  pieces: readonly Piece[],
  query: string,
  laterTerms?: LaterTerm[],
): EquipmentSearchResult {
  const normalizedQuery = normalizeForSearch(query).trim();
  const matches: PieceSearchMatch[] = [];
  const matchById = new Map<string, PieceSearchMatch>();

  if (!normalizedQuery) {
    for (const piece of pieces) {
      const match: PieceSearchMatch = {
        piece,
        matchedField: 'name',
        matchedText: piece.name,
        ranges: [],
      };
      matches.push(match);
      matchById.set(piece.id, match);
    }
    return {
      query,
      normalizedQuery,
      matches,
      matchById,
      laterTermNote: null,
    };
  }

  for (const piece of pieces) {
    const nameRanges = findWordStartRanges(piece.name, normalizedQuery);
    if (nameRanges) {
      const match: PieceSearchMatch = {
        piece,
        matchedField: 'name',
        matchedText: piece.name,
        ranges: nameRanges,
      };
      matches.push(match);
      matchById.set(piece.id, match);
      continue;
    }

    let foundAlt: PieceSearchMatch | null = null;
    for (const alt of piece.altNames ?? []) {
      const altRanges = findWordStartRanges(alt, normalizedQuery);
      if (altRanges) {
        foundAlt = {
          piece,
          matchedField: 'altName',
          matchedText: alt,
          ranges: altRanges,
        };
        break;
      }
    }
    if (foundAlt) {
      matches.push(foundAlt);
      matchById.set(piece.id, foundAlt);
      continue;
    }

    for (const term of piece.searchTerms ?? []) {
      const termRanges = findWordStartRanges(term, normalizedQuery);
      if (termRanges) {
        const match: PieceSearchMatch = {
          piece,
          matchedField: 'searchTerm',
          matchedText: term,
          ranges: termRanges,
        };
        matches.push(match);
        matchById.set(piece.id, match);
        break;
      }
    }
  }

  const laterTermNote =
    matches.length === 0 ? findLaterTermNote(query, laterTerms) : null;

  return {
    query,
    normalizedQuery,
    matches,
    matchById,
    laterTermNote,
  };
}
