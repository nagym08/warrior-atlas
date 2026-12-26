import { ChevronDown } from 'lucide-react';
import { useId, useMemo, type Ref } from 'react';
import { EquipmentRow } from '@/components/EquipmentRow/EquipmentRow';
import { LayerDepthGlyph } from '@/components/LayerDepthGlyph/LayerDepthGlyph';
import { ZoneIcon } from '@/components/ZoneIcon/ZoneIcon';
import {
  buildEquipmentGroups,
  getPieceVisibility,
  sortLayers,
  sortZones,
} from '@/state/equipmentGrouping';
import type { EquipmentSearchResult, PieceSearchMatch } from '@/state/search';
import type {
  GroupByMode,
  VisibilityByPieceId,
  WarriorLayer,
  WarriorZone,
} from '@/types/warrior';
import styles from './EquipmentList.module.css';
import { type EquipmentListHandle, useEquipmentTree } from './useEquipmentTree';

export type { EquipmentListHandle };

export interface EquipmentListProps {
  ref?: Ref<EquipmentListHandle>;
  zones: readonly WarriorZone[];
  layers: readonly WarriorLayer[];
  searchResult: EquipmentSearchResult;
  groupBy: GroupByMode;
  selectedPieceId: string | null;
  hoveredPieceId: string | null;
  visibilityByPieceId?: VisibilityByPieceId;
  onSelectPiece: (pieceId: string) => void;
  onHoverPiece: (pieceId: string | null) => void;
  onClearQuery?: () => void;
  variant?: 'rail' | 'sheet';
}

export function EquipmentList({
  ref,
  zones,
  layers,
  searchResult,
  groupBy,
  selectedPieceId,
  hoveredPieceId,
  visibilityByPieceId,
  onSelectPiece,
  onHoverPiece,
  onClearQuery,
  variant = 'rail',
}: EquipmentListProps) {
  const treeId = useId();
  const sortedZones = useMemo(() => sortZones(zones), [zones]);
  const sortedLayers = useMemo(() => sortLayers(layers), [layers]);

  const zoneById = useMemo(
    () => new Map(sortedZones.map((zone) => [zone.id, zone])),
    [sortedZones],
  );

  const layerById = useMemo(
    () => new Map(sortedLayers.map((layer) => [layer.id, layer])),
    [sortedLayers],
  );

  const groups = useMemo(
    () =>
      buildEquipmentGroups(
        searchResult.matches.map((match) => match.piece),
        sortedZones,
        sortedLayers,
        groupBy,
      ),
    [groupBy, searchResult.matches, sortedLayers, sortedZones],
  );

  const hasActiveQuery = searchResult.normalizedQuery.length > 0;

  const {
    rovingKey,
    isGroupCollapsed,
    getNodeRef,
    handleInternalHover,
    handleTreeMouseLeave,
    handleTreeBlur,
    handleTreeKeyDown,
    handleRowFocus,
    handleRowKeyDown,
    handleGroupClick,
    handleGroupFocus,
  } = useEquipmentTree({
    groups,
    hasActiveQuery,
    selectedPieceId,
    hoveredPieceId,
    onSelectPiece,
    onHoverPiece,
    ref,
  });

  if (hasActiveQuery && groups.length === 0) {
    return (
      <div
        className={`${styles.emptyWrap} ${variant === 'sheet' ? styles.sheet : ''}`}
        role="region"
        aria-label="Search results"
      >
        <div className={styles.empty}>
          <p className={styles.emptyTitle}>
            No equipment matches &lsquo;{searchResult.query.trim()}&rsquo;.
          </p>
          <p className={styles.emptyNote}>
            {searchResult.laterTermNote
              ? searchResult.laterTermNote.note
              : 'Try another name or browse the full list.'}
          </p>
          {onClearQuery && (
            <button
              type="button"
              className={styles.emptyAction}
              onClick={onClearQuery}
            >
              Show all equipment
            </button>
          )}
        </div>
      </div>
    );
  }

  return (
    <ul
      className={`${styles.tree} ${variant === 'sheet' ? styles.sheet : ''}`}
      role="tree"
      aria-label="Equipment list"
      onMouseLeave={handleTreeMouseLeave}
      onBlur={handleTreeBlur}
    >
      {groups.map((group) => {
        const collapsed = isGroupCollapsed(group.key);
        const groupListId = `${treeId}-${group.kind}-${group.id}`;
        return (
          <li key={group.key} role="none" className={styles.groupItem}>
            <div
              ref={getNodeRef(group.key)}
              role="treeitem"
              aria-expanded={!collapsed}
              aria-selected={false}
              aria-owns={!collapsed ? groupListId : undefined}
              aria-label={`${group.label}, ${group.items.length} ${group.items.length === 1 ? 'piece' : 'pieces'}`}
              tabIndex={rovingKey === group.key ? 0 : -1}
              className={`${styles.groupHeader} ${hasActiveQuery ? styles.groupHeaderStatic : ''}`}
              onClick={(event) => handleGroupClick(group.key, event.currentTarget)}
              onMouseEnter={() => handleInternalHover(null)}
              onFocus={() => handleGroupFocus(group.key)}
              onKeyDown={(event) => handleTreeKeyDown(group.key, event)}
            >
              {group.kind === 'layer' ? (
                <LayerDepthGlyph
                  depth={group.depth}
                  layerCount={sortedLayers.length}
                  size={16}
                />
              ) : (
                <ZoneIcon icon={group.icon} size={16} />
              )}
              <span className={styles.groupLabel}>{group.label}</span>{' '}
              <span className={styles.groupCount} aria-hidden="true">
                {group.items.length}
              </span>
              {!hasActiveQuery && (
                <ChevronDown
                  size={14}
                  strokeWidth={1.8}
                  className={`${styles.chevron} ${collapsed ? styles.chevronCollapsed : ''}`}
                  aria-hidden="true"
                />
              )}
            </div>

            {!collapsed && (
              <ul
                id={groupListId}
                role="group"
                aria-label={group.label}
                className={styles.groupList}
              >
                {group.items.map((piece) => {
                  const pieceKey = `piece:${piece.id}`;
                  const layer =
                    layerById.get(piece.layerId) ??
                    sortedLayers[0] ?? { id: piece.layerId, label: piece.layerId, depth: 0 };
                  const primaryZone = zoneById.get(piece.zoneIds[0]);
                  const searchMatch: PieceSearchMatch | undefined = hasActiveQuery
                    ? searchResult.matchById.get(piece.id)
                    : undefined;

                  return (
                    <EquipmentRow
                      key={piece.id}
                      ref={getNodeRef(pieceKey)}
                      piece={piece}
                      layer={layer}
                      layerCount={sortedLayers.length}
                      zoneLabel={primaryZone?.label ?? piece.zoneIds[0]}
                      groupBy={groupBy}
                      selected={selectedPieceId === piece.id}
                      hovered={hoveredPieceId === piece.id}
                      visibility={getPieceVisibility(visibilityByPieceId, piece.id)}
                      searchMatch={searchMatch}
                      tabIndex={rovingKey === pieceKey ? 0 : -1}
                      variant={variant}
                      onSelect={onSelectPiece}
                      onHover={handleInternalHover}
                      onFocusRow={handleRowFocus}
                      onKeyDown={handleRowKeyDown}
                    />
                  );
                })}
              </ul>
            )}
          </li>
        );
      })}
    </ul>
  );
}
