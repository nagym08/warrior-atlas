import { describe, expect, it } from 'vitest';
import { KNIGHT_ENGLAND_1217 } from '@/data/knight-england-1217';
import {
  findLaterTermNote,
  findWordStartRanges,
  normalizeForSearch,
  searchEquipment,
} from '@/state/search';

describe('search utilities', () => {
  it('normalizes case and accents', () => {
    expect(normalizeForSearch('Écu de Maréchal')).toBe('ecu de marechal');
    expect(normalizeForSearch('GREAT HELM')).toBe('great helm');
  });

  it('matches word starts and returns accurate highlight ranges', () => {
    expect(findWordStartRanges('Great helm', 'helm')).toEqual([{ start: 6, end: 10 }]);
    expect(findWordStartRanges('Mail hauberk', 'mail')).toEqual([{ start: 0, end: 4 }]);
    expect(findWordStartRanges('Hose & padding', 'pad')).toEqual([{ start: 7, end: 10 }]);
    expect(findWordStartRanges('Mail hauberk', 'berk')).toBeNull();
  });

  it('matches accented strings accurately with original character indices', () => {
    expect(findWordStartRanges('Écu', 'ecu')).toEqual([{ start: 0, end: 3 }]);
    expect(findWordStartRanges('Épée', 'epe')).toEqual([{ start: 0, end: 3 }]);

    const decomposed = 'e\u0301cu';
    const ranges = findWordStartRanges(decomposed, 'ec');
    expect(ranges).toEqual([{ start: 0, end: 3 }]);
    expect(decomposed.slice(ranges![0].start, ranges![0].end)).toBe('e\u0301c');
  });

  it('applies consistent contextual lowercasing (e.g. Greek final sigma) while preserving offsets', () => {
    expect(findWordStartRanges('ΞΙΦΟΣ', 'ΞΙΦΟΣ')).toEqual([{ start: 0, end: 5 }]);
    expect(findWordStartRanges('ΞΊΦΟΣ', 'ξίφος')).toEqual([{ start: 0, end: 5 }]);
    expect(findWordStartRanges('ξίφος', 'ΞΙΦΟΣ')).toEqual([{ start: 0, end: 5 }]);

    const decomposedGreek = 'ΞΙ\u0301ΦΟΣ';
    const ranges = findWordStartRanges(decomposedGreek, 'ΞΙΦΟΣ');
    expect(ranges).toEqual([{ start: 0, end: 6 }]);
    expect(decomposedGreek.slice(ranges![0].start, ranges![0].end)).toBe('ΞΙ\u0301ΦΟΣ');
  });

  it('normalizes raw queries passed directly to findWordStartRanges', () => {
    expect(findWordStartRanges('Great helm', 'HELM')).toEqual([{ start: 6, end: 10 }]);
    expect(findWordStartRanges('Écu', 'ÉCU')).toEqual([{ start: 0, end: 3 }]);
  });

  it('matches multi-word queries across word starts', () => {
    expect(findWordStartRanges('Great helm', 'great h')).toEqual([{ start: 0, end: 7 }]);
    expect(findWordStartRanges('Sword & belt', 'sword belt')).toEqual([
      { start: 0, end: 5 },
      { start: 8, end: 12 },
    ]);
  });

  it('finds all mail pieces for "mail" and attributes name matches', () => {
    const result = searchEquipment(
      KNIGHT_ENGLAND_1217.pieces,
      'mail',
      KNIGHT_ENGLAND_1217.laterTerms,
    );
    expect(result.matches.map((m) => m.piece.id)).toEqual([
      'eq_mail_coif',
      'eq_mail_hauberk',
      'eq_mail_chausses',
    ]);
    expect(result.matches.every((m) => m.matchedField === 'name')).toBe(true);
    expect(result.laterTermNote).toBeNull();
  });

  it('matches altNames and attributes the matched alternative name', () => {
    const result = searchEquipment(
      KNIGHT_ENGLAND_1217.pieces,
      'aketon',
      KNIGHT_ENGLAND_1217.laterTerms,
    );
    expect(result.matches).toHaveLength(1);
    expect(result.matches[0]).toMatchObject({
      piece: expect.objectContaining({ id: 'eq_gambeson' }),
      matchedField: 'altName',
      matchedText: 'aketon',
      ranges: [{ start: 0, end: 6 }],
    });
  });

  it('matches searchTerms synonyms like "chainmail"', () => {
    const result = searchEquipment(
      KNIGHT_ENGLAND_1217.pieces,
      'chainmail',
      KNIGHT_ENGLAND_1217.laterTerms,
    );
    expect(result.matches.map((m) => m.piece.id)).toEqual([
      'eq_mail_coif',
      'eq_mail_hauberk',
      'eq_mail_chausses',
    ]);
    expect(result.matches[0].matchedField).toBe('searchTerm');
    expect(result.matches[0].matchedText).toBe('chainmail');
  });

  it('returns teaching empty-state note for known later terms', () => {
    const plateResult = searchEquipment(
      KNIGHT_ENGLAND_1217.pieces,
      'plate',
      KNIGHT_ENGLAND_1217.laterTerms,
    );
    expect(plateResult.matches).toHaveLength(0);
    expect(plateResult.laterTermNote).toMatchObject({
      term: 'plate',
      note: expect.stringContaining('c. 1217'),
    });

    const visorNote = findLaterTermNote('visors', KNIGHT_ENGLAND_1217.laterTerms);
    expect(visorNote?.term).toBe('visor');

    const unknownResult = searchEquipment(
      KNIGHT_ENGLAND_1217.pieces,
      'lightsaber',
      KNIGHT_ENGLAND_1217.laterTerms,
    );
    expect(unknownResult.matches).toHaveLength(0);
    expect(unknownResult.laterTermNote).toBeNull();
  });
});
