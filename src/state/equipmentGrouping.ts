import type { IconName } from '@/types/icon';
import type {
  GroupByMode,
  Piece,
  PieceVisibility,
  VisibilityByPieceId,
  WarriorLayer,
  WarriorZone,
} from '@/types/warrior';

export type EquipmentGroup =
  | {
      id: string;
      key: string;
      label: string;
      kind: 'zone';
      icon: IconName;
      items: Piece[];
    }
  | {
      id: string;
      key: string;
      label: string;
      kind: 'layer';
      depth: number;
      items: Piece[];
    };

export function sortZones(zones: readonly WarriorZone[]): WarriorZone[] {
  return [...zones].sort((a, b) => a.order - b.order);
}

export function sortLayers(layers: readonly WarriorLayer[]): WarriorLayer[] {
  return [...layers].sort((a, b) => a.depth - b.depth);
}

export function getPieceVisibility(
  visibilityByPieceId: VisibilityByPieceId | undefined,
  pieceId: string,
): PieceVisibility {
  return visibilityByPieceId?.[pieceId] ?? 'visible';
}

export function countHiddenPiecesByZone(
  pieces: readonly Piece[],
  visibilityByPieceId: VisibilityByPieceId | undefined,
): Map<string, number> {
  const counts = new Map<string, number>();
  for (const piece of pieces) {
    const visibility = getPieceVisibility(visibilityByPieceId, piece.id);
    if (visibility === 'hidden' || visibility === 'auto-hidden') {
      const primaryZone = piece.zoneIds[0];
      counts.set(primaryZone, (counts.get(primaryZone) ?? 0) + 1);
    }
  }
  return counts;
}

export function buildEquipmentGroups(
  pieces: readonly Piece[],
  sortedZones: readonly WarriorZone[],
  sortedLayers: readonly WarriorLayer[],
  groupBy: GroupByMode,
): EquipmentGroup[] {
  if (groupBy === 'layer') {
    const zoneOrderById = new Map(sortedZones.map((zone, idx) => [zone.id, idx]));
    return sortedLayers
      .map((layer) => {
        const items = pieces
          .filter((piece) => piece.layerId === layer.id)
          .sort((a, b) => {
            const aOrder = zoneOrderById.get(a.zoneIds[0]) ?? Number.MAX_SAFE_INTEGER;
            const bOrder = zoneOrderById.get(b.zoneIds[0]) ?? Number.MAX_SAFE_INTEGER;
            return aOrder - bOrder;
          });
        return {
          id: layer.id,
          key: `group:layer:${layer.id}`,
          label: `${layer.label} layer`,
          kind: 'layer' as const,
          depth: layer.depth,
          items,
        };
      })
      .filter((group) => group.items.length > 0);
  }

  const layerDepthById = new Map(sortedLayers.map((layer) => [layer.id, layer.depth]));
  return sortedZones
    .map((zone) => {
      const items = pieces
        .filter((piece) => piece.zoneIds[0] === zone.id)
        .sort((a, b) => {
          const aDepth = layerDepthById.get(a.layerId) ?? Number.MAX_SAFE_INTEGER;
          const bDepth = layerDepthById.get(b.layerId) ?? Number.MAX_SAFE_INTEGER;
          return aDepth - bDepth;
        });
      return {
        id: zone.id,
        key: `group:zone:${zone.id}`,
        label: zone.label,
        kind: 'zone' as const,
        icon: zone.icon,
        items,
      };
    })
    .filter((group) => group.items.length > 0);
}
