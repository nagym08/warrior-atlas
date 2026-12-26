import { describe, expect, it } from 'vitest';
import { KNIGHT_ENGLAND_1217 } from '@/data/knight-england-1217';
import {
  buildEquipmentGroups,
  countHiddenPiecesByZone,
  getPieceVisibility,
  sortLayers,
  sortZones,
} from '@/state/equipmentGrouping';

describe('equipmentGrouping', () => {
  it('sorts zones by order and layers by depth without mutating input arrays', () => {
    const reversedZones = [...KNIGHT_ENGLAND_1217.zones].reverse();
    const reversedLayers = [...KNIGHT_ENGLAND_1217.layers].reverse();

    expect(sortZones(reversedZones).map((zone) => zone.id)).toEqual([
      'head',
      'torso',
      'legs',
      'held',
    ]);
    expect(reversedZones[0].id).toBe('held');

    expect(sortLayers(reversedLayers).map((layer) => layer.id)).toEqual([
      'outer',
      'middle',
      'inner',
    ]);
    expect(reversedLayers[0].id).toBe('inner');
  });

  it('groups pieces by zone ordered outer to inner', () => {
    const groups = buildEquipmentGroups(
      KNIGHT_ENGLAND_1217.pieces,
      sortZones(KNIGHT_ENGLAND_1217.zones),
      sortLayers(KNIGHT_ENGLAND_1217.layers),
      'zone',
    );

    expect(groups.map((group) => group.id)).toEqual(['head', 'torso', 'legs', 'held']);
    expect(groups[0].items.map((piece) => piece.id)).toEqual([
      'eq_great_helm',
      'eq_mail_coif',
      'eq_arming_cap',
    ]);
  });

  it('groups pieces by layer ordered by primary zone order', () => {
    const groups = buildEquipmentGroups(
      KNIGHT_ENGLAND_1217.pieces,
      sortZones(KNIGHT_ENGLAND_1217.zones),
      sortLayers(KNIGHT_ENGLAND_1217.layers),
      'layer',
    );

    expect(groups.map((group) => group.id)).toEqual(['outer', 'middle', 'inner']);
    expect(groups[0].items.map((piece) => piece.id)).toEqual([
      'eq_great_helm',
      'eq_surcoat',
      'eq_shield',
      'eq_sword_belt',
    ]);
  });

  it('resolves visibility defaults and counts hidden pieces per primary zone', () => {
    const visibility = {
      eq_great_helm: 'hidden',
      eq_mail_coif: 'hidden',
      eq_surcoat: 'auto-hidden',
      eq_gambeson: 'visible',
    } as const;

    expect(getPieceVisibility(visibility, 'eq_great_helm')).toBe('hidden');
    expect(getPieceVisibility(visibility, 'eq_surcoat')).toBe('auto-hidden');
    expect(getPieceVisibility(visibility, 'eq_shield')).toBe('visible');
    expect(getPieceVisibility(undefined, 'eq_shield')).toBe('visible');

    const counts = countHiddenPiecesByZone(KNIGHT_ENGLAND_1217.pieces, visibility);
    expect(counts.get('head')).toBe(2);
    expect(counts.get('torso')).toBe(1);
    expect(counts.get('legs')).toBeUndefined();
  });
});
