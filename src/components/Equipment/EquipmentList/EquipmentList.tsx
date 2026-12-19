import { ChevronDown } from 'lucide-react';
import {
  useCallback,
  useEffect,
  useImperativeHandle,
  useMemo,
  useRef,
  useState,
  type KeyboardEvent,
  type RefObject,
} from 'react';
import { type EquipmentSearchResult, type PieceSearchMatch } from '@/state/search';
import type {
  GroupByMode,
  Piece,
  PieceVisibility,
  WarriorLayer,
  WarriorZone,
} from '@/types/warrior';
import { EquipmentRow } from '../EquipmentRow/EquipmentRow';
import { LayerDepthGlyph } from '../LayerDepthGlyph/LayerDepthGlyph';
import { ZoneIcon } from '../ZoneIcon/ZoneIcon';
import styles from './EquipmentList.module.css';

export interface EquipmentListHandle {
  focusFirstPiece: () => void;
  selectFirstPiece: () => void;
  focusGroup: (groupId: string) => void;
}

export interface EquipmentListProps {
  zones: readonly WarriorZone[];
  layers: readonly WarriorLayer[];
  searchResult: EquipmentSearchResult;
  groupBy: GroupByMode;
  selectedPieceId: string | null;
  hoveredPieceId: string | null;
  visibilityByPieceId?:
    | ReadonlyMap<string, PieceVisibility>
    | Readonly<Record<string, PieceVisibility>>;
  onSelectPiece: (pieceId: string) => void;
  onHoverPiece: (pieceId: string | null) => void;
  onClearQuery?: () => void;
  variant?: 'rail' | 'sheet';
  handleRef?: RefObject<EquipmentListHandle | null>;
}

interface EquipmentGroup {
  id: string;
  key: string;
  label: string;
  kind: GroupByMode;
  icon?: string;
  depth?: number;
  items: Piece[];
}

type TreeNodeDescriptor =
  | { key: string; kind: 'group'; groupId: string }
  | { key: string; kind: 'piece'; pieceId: string; groupId: string };

function getVisibility(
  map: EquipmentListProps['visibilityByPieceId'],
  pieceId: string,
): PieceVisibility {
  if (!map) return 'visible';
  if (map instanceof Map) {
    return map.get(pieceId) ?? 'visible';
  }
  return (map as Readonly<Record<string, PieceVisibility>>)[pieceId] ?? 'visible';
}

/**
 * Grouped, keyboard-accessible equipment tree (§3.7, §4.3–§4.4).
 * Supports Zone or Layer grouping, collapsible groups, search filtering,
 * teaching empty states, roving tabindex, and bidirectional 3D hover sync.
 */
export function EquipmentList({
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
  handleRef,
}: EquipmentListProps) {
  const [collapsedGroupKeys, setCollapsedGroupKeys] = useState<ReadonlySet<string>>(
    () => new Set(),
  );
  const [activeNodeKey, setActiveNodeKey] = useState<string | null>(null);
  const nodeRefs = useRef<Map<string, HTMLLIElement>>(new Map());
  const internalHoverRef = useRef(false);

  const sortedZones = useMemo(
    () => [...zones].sort((a, b) => a.order - b.order),
    [zones],
  );

  const sortedLayers = useMemo(
    () => [...layers].sort((a, b) => a.depth - b.depth),
    [layers],
  );

  const zoneById = useMemo(
    () => new Map(sortedZones.map((zone) => [zone.id, zone])),
    [sortedZones],
  );

  const layerById = useMemo(
    () => new Map(sortedLayers.map((layer) => [layer.id, layer])),
    [sortedLayers],
  );

  const zoneOrderById = useMemo(
    () => new Map(sortedZones.map((zone, idx) => [zone.id, idx])),
    [sortedZones],
  );

  const groups: EquipmentGroup[] = useMemo(() => {
    const matchedPieces = searchResult.matches.map((m) => m.piece);

    if (groupBy === 'layer') {
      return sortedLayers
        .map((layer) => {
          const items = matchedPieces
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

    return sortedZones
      .map((zone) => {
        const items = matchedPieces
          .filter((piece) => piece.zoneIds[0] === zone.id)
          .sort((a, b) => {
            const aDepth = layerById.get(a.layerId)?.depth ?? Number.MAX_SAFE_INTEGER;
            const bDepth = layerById.get(b.layerId)?.depth ?? Number.MAX_SAFE_INTEGER;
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
  }, [groupBy, layerById, searchResult.matches, sortedLayers, sortedZones, zoneOrderById]);

  const hasActiveQuery = searchResult.normalizedQuery.length > 0;

  const isGroupCollapsed = useCallback(
    (groupKey: string) => !hasActiveQuery && collapsedGroupKeys.has(groupKey),
    [collapsedGroupKeys, hasActiveQuery],
  );

  const visibleNodes: TreeNodeDescriptor[] = useMemo(() => {
    const nodes: TreeNodeDescriptor[] = [];
    for (const group of groups) {
      nodes.push({ key: group.key, kind: 'group', groupId: group.id });
      if (!isGroupCollapsed(group.key)) {
        for (const piece of group.items) {
          nodes.push({
            key: `piece:${piece.id}`,
            kind: 'piece',
            pieceId: piece.id,
            groupId: group.id,
          });
        }
      }
    }
    return nodes;
  }, [groups, isGroupCollapsed]);

  const focusNodeByKey = useCallback((key: string) => {
    setActiveNodeKey(key);
    const el = nodeRefs.current.get(key);
    if (el) {
      el.focus();
      el.scrollIntoView?.({ block: 'nearest' });
    }
  }, []);

  const toggleGroup = useCallback((groupKey: string) => {
    setCollapsedGroupKeys((prev) => {
      const next = new Set(prev);
      if (next.has(groupKey)) {
        next.delete(groupKey);
      } else {
        next.add(groupKey);
      }
      return next;
    });
  }, []);

  const expandGroup = useCallback((groupKey: string) => {
    setCollapsedGroupKeys((prev) => {
      if (!prev.has(groupKey)) return prev;
      const next = new Set(prev);
      next.delete(groupKey);
      return next;
    });
  }, []);

  const collapseGroup = useCallback((groupKey: string) => {
    setCollapsedGroupKeys((prev) => {
      if (prev.has(groupKey)) return prev;
      const next = new Set(prev);
      next.add(groupKey);
      return next;
    });
  }, []);

  useImperativeHandle(
    handleRef,
    () => ({
      focusFirstPiece: () => {
        const firstGroup = groups[0];
        const firstPiece = firstGroup?.items[0];
        if (!firstGroup || !firstPiece) return;
        expandGroup(firstGroup.key);
        const pieceKey = `piece:${firstPiece.id}`;
        setActiveNodeKey(pieceKey);
        requestAnimationFrame(() => {
          const el = nodeRefs.current.get(pieceKey);
          el?.focus();
          el?.scrollIntoView?.({ block: 'nearest' });
        });
      },
      selectFirstPiece: () => {
        const firstPiece = groups[0]?.items[0];
        if (firstPiece) {
          onSelectPiece(firstPiece.id);
        }
      },
      focusGroup: (groupId: string) => {
        const target = groups.find((g) => g.id === groupId);
        if (!target) return;
        expandGroup(target.key);
        setActiveNodeKey(target.key);
        requestAnimationFrame(() => {
          const el = nodeRefs.current.get(target.key);
          el?.focus();
          el?.scrollIntoView?.({ block: 'nearest' });
        });
      },
    }),
    [expandGroup, groups, onSelectPiece],
  );

  // Scroll externally hovered piece (e.g. from 3D mesh hover) into view gently
  useEffect(() => {
    if (!hoveredPieceId || internalHoverRef.current) return;
    const el = nodeRefs.current.get(`piece:${hoveredPieceId}`);
    el?.scrollIntoView?.({ block: 'nearest' });
  }, [hoveredPieceId]);

  const handleInternalHover = useCallback(
    (pieceId: string | null) => {
      internalHoverRef.current = pieceId !== null;
      onHoverPiece(pieceId);
    },
    [onHoverPiece],
  );

  // Determine which single node in the tree holds tabIndex={0}
  const rovingKey = useMemo(() => {
    if (activeNodeKey && visibleNodes.some((n) => n.key === activeNodeKey)) {
      return activeNodeKey;
    }
    if (selectedPieceId) {
      const selectedKey = `piece:${selectedPieceId}`;
      if (visibleNodes.some((n) => n.key === selectedKey)) {
        return selectedKey;
      }
    }
    const firstPiece = visibleNodes.find((n) => n.kind === 'piece');
    return firstPiece?.key ?? visibleNodes[0]?.key ?? null;
  }, [activeNodeKey, selectedPieceId, visibleNodes]);

  const handleTreeKeyDown = useCallback(
    (nodeKey: string, event: KeyboardEvent<HTMLLIElement>) => {
      const idx = visibleNodes.findIndex((n) => n.key === nodeKey);
      if (idx === -1) return;
      const node = visibleNodes[idx];

      switch (event.key) {
        case 'ArrowDown': {
          event.preventDefault();
          const next = visibleNodes[idx + 1];
          if (next) {
            focusNodeByKey(next.key);
          }
          break;
        }
        case 'ArrowUp': {
          event.preventDefault();
          const prev = visibleNodes[idx - 1];
          if (prev) {
            focusNodeByKey(prev.key);
          }
          break;
        }
        case 'Home': {
          event.preventDefault();
          if (visibleNodes[0]) {
            focusNodeByKey(visibleNodes[0].key);
          }
          break;
        }
        case 'End': {
          event.preventDefault();
          const last = visibleNodes[visibleNodes.length - 1];
          if (last) {
            focusNodeByKey(last.key);
          }
          break;
        }
        case 'ArrowLeft': {
          event.preventDefault();
          if (node.kind === 'group') {
            if (!isGroupCollapsed(node.key)) {
              collapseGroup(node.key);
            }
          } else {
            const parentGroup = groups.find((g) => g.id === node.groupId);
            if (parentGroup) {
              focusNodeByKey(parentGroup.key);
            }
          }
          break;
        }
        case 'ArrowRight': {
          event.preventDefault();
          if (node.kind === 'group') {
            if (isGroupCollapsed(node.key)) {
              expandGroup(node.key);
            } else {
              const targetGroup = groups.find((g) => g.key === node.key);
              const firstChild = targetGroup?.items[0];
              if (firstChild) {
                focusNodeByKey(`piece:${firstChild.id}`);
              }
            }
          }
          break;
        }
        case 'Enter':
        case ' ': {
          event.preventDefault();
          if (node.kind === 'group') {
            toggleGroup(node.key);
          } else {
            onSelectPiece(node.pieceId);
          }
          break;
        }
        default:
          break;
      }
    },
    [
      collapseGroup,
      expandGroup,
      focusNodeByKey,
      groups,
      isGroupCollapsed,
      onSelectPiece,
      toggleGroup,
      visibleNodes,
    ],
  );

  if (hasActiveQuery && groups.length === 0) {
    return (
      <div className={styles.empty} role="region" aria-label="Search results">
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
    );
  }

  return (
    <ul
      className={`${styles.tree} ${variant === 'sheet' ? styles.sheet : ''}`}
      role="tree"
      aria-label="Equipment list"
      onMouseLeave={() => {
        internalHoverRef.current = false;
        onHoverPiece(null);
      }}
    >
      {groups.map((group) => {
        const collapsed = isGroupCollapsed(group.key);
        return (
          <li
            key={group.key}
            ref={(el) => {
              if (el) nodeRefs.current.set(group.key, el);
              else nodeRefs.current.delete(group.key);
            }}
            role="treeitem"
            aria-expanded={!collapsed}
            aria-label={`${group.label}, ${group.items.length} ${group.items.length === 1 ? 'piece' : 'pieces'}`}
            tabIndex={rovingKey === group.key ? 0 : -1}
            className={styles.groupItem}
            onFocus={() => {
              setActiveNodeKey(group.key);
              handleInternalHover(null);
            }}
            onKeyDown={(event) => handleTreeKeyDown(group.key, event)}
          >
            <div
              className={styles.groupHeader}
              onClick={() => {
                setActiveNodeKey(group.key);
                toggleGroup(group.key);
              }}
            >
              {group.kind === 'layer' && group.depth !== undefined ? (
                <LayerDepthGlyph
                  depth={group.depth}
                  layerCount={sortedLayers.length}
                  size={16}
                />
              ) : (
                <ZoneIcon icon={group.icon ?? 'default'} size={16} />
              )}
              <span className={styles.groupLabel}>{group.label}</span>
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
              <ul role="group" className={styles.groupList}>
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
                      piece={piece}
                      layer={layer}
                      layerCount={sortedLayers.length}
                      zoneLabel={primaryZone?.label ?? piece.zoneIds[0] ?? ''}
                      groupBy={groupBy}
                      selected={selectedPieceId === piece.id}
                      hovered={hoveredPieceId === piece.id}
                      visibility={getVisibility(visibilityByPieceId, piece.id)}
                      searchMatch={searchMatch}
                      tabIndex={rovingKey === pieceKey ? 0 : -1}
                      variant={variant}
                      onSelect={onSelectPiece}
                      onHover={handleInternalHover}
                      onFocusRow={() => setActiveNodeKey(pieceKey)}
                      onKeyDown={(event) => handleTreeKeyDown(pieceKey, event)}
                      rowRef={(el) => {
                        if (el) nodeRefs.current.set(pieceKey, el);
                        else nodeRefs.current.delete(pieceKey);
                      }}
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
