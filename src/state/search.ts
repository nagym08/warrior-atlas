import type { LaterTerm, Piece } from '@/types/warrior';

export type MatchField = 'name' | 'altName' | 'searchTerm';

export interface HighlightRange {
  start: number;
  end: number;
}

export interface PieceSearchMatch {
  piece: Piece;
  matchedField: MatchField;
  matchedText: string;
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
const COMBINING_MARKS = /[\u0300-\u036f]/g;
const COMBINING_MARKS_ONLY = /^[\u0300-\u036f]+$/;
const FINAL_SIGMA = /ς/g;

export function normalizeForSearch(input: string): string {
  return input
    .normalize('NFD')
    .replace(COMBINING_MARKS, '')
    .toLowerCase()
    .replace(COMBINING_MARKS, '');
}

interface NormalizedMap {
  normalized: string;
  origStart: number[];
  origEnd: number[];
}

function buildNormalizedMap(original: string): NormalizedMap {
  let stripped = '';
  const strippedStart: number[] = [];
  const strippedEnd: number[] = [];

  let i = 0;
  while (i < original.length) {
    const codePoint = original.codePointAt(i);
    const step = codePoint !== undefined && codePoint > 0xffff ? 2 : 1;
    const ch = original.slice(i, i + step);
    const base = ch.normalize('NFD').replace(COMBINING_MARKS, '');

    if (base.length === 0) {
      if (COMBINING_MARKS_ONLY.test(ch) && strippedEnd.length > 0) {
        strippedEnd[strippedEnd.length - 1] = i + step;
      }
    } else {
      for (let j = 0; j < base.length; j += 1) {
        stripped += base[j];
        strippedStart.push(i);
        strippedEnd.push(i + step);
      }
    }

    i += step;
  }

  const lower = stripped.toLowerCase();
  let normalized = '';
  const origStart: number[] = [];
  const origEnd: number[] = [];

  let k = 0;
  let lowerPos = 0;
  while (k < stripped.length) {
    const codePoint = stripped.codePointAt(k);
    const step = codePoint !== undefined && codePoint > 0xffff ? 2 : 1;
    const lowerLen = stripped.slice(k, k + step).toLowerCase().length;
    const clean = lower
      .slice(lowerPos, lowerPos + lowerLen)
      .replace(COMBINING_MARKS, '');

    for (let j = 0; j < clean.length; j += 1) {
      normalized += clean[j];
      origStart.push(strippedStart[k]);
      origEnd.push(strippedEnd[k + step - 1]);
    }

    k += step;
    lowerPos += lowerLen;
  }

  return { normalized, origStart, origEnd };
}

function mergeRanges(ranges: readonly HighlightRange[]): HighlightRange[] {
  if (ranges.length === 0) return [];
  const sorted = [...ranges].sort((a, b) => a.start - b.start);
  const merged: HighlightRange[] = [{ ...sorted[0] }];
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

function findWordStartMatch(
  map: NormalizedMap,
  needle: string,
): HighlightRange | null {
  const { normalized, origStart, origEnd } = map;
  const haystack = normalized.replace(FINAL_SIGMA, 'σ');
  const target = needle.replace(FINAL_SIGMA, 'σ');
  let pos = 0;

  while (pos <= haystack.length - target.length) {
    const idx = haystack.indexOf(target, pos);
    if (idx === -1) break;
    if (idx === 0 || WORD_BOUNDARY_CHAR.test(haystack[idx - 1])) {
      return {
        start: origStart[idx],
        end: origEnd[idx + target.length - 1],
      };
    }
    pos = idx + 1;
  }

  return null;
}

function findWordStartRangesNormalized(
  candidate: string,
  normalizedQuery: string,
): HighlightRange[] | null {
  if (!normalizedQuery) return [];

  const map = buildNormalizedMap(candidate);
  const phraseMatch = findWordStartMatch(map, normalizedQuery);
  if (phraseMatch) {
    return [phraseMatch];
  }

  const tokens = normalizedQuery.split(/\s+/).filter(Boolean);
  if (tokens.length > 1) {
    const tokenRanges: HighlightRange[] = [];
    for (const token of tokens) {
      const match = findWordStartMatch(map, token);
      if (!match) {
        return null;
      }
      tokenRanges.push(match);
    }
    return mergeRanges(tokenRanges);
  }

  return null;
}

export function findWordStartRanges(
  candidate: string,
  query: string,
): HighlightRange[] | null {
  return findWordStartRangesNormalized(candidate, normalizeForSearch(query).trim());
}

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
    const nameRanges = findWordStartRangesNormalized(piece.name, normalizedQuery);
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
      const altRanges = findWordStartRangesNormalized(alt, normalizedQuery);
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
      const termRanges = findWordStartRangesNormalized(term, normalizedQuery);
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
