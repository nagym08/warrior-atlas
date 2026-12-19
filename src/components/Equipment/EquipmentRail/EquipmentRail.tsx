import { ChevronsLeft, ChevronsRight, Search } from 'lucide-react';
import { useEffect, useMemo, useRef, type RefObject } from 'react';
import { searchEquipment } from '@/state/search';
import type { GroupByMode, PieceVisibility, Warrior } from '@/types/warrior';
import { EquipmentList, type EquipmentListHandle } from '../EquipmentList/EquipmentList';
import { EquipmentSearch } from '../EquipmentSearch/EquipmentSearch';
import { LayerDepthGlyph } from '../LayerDepthGlyph/LayerDepthGlyph';
import { ZoneIcon } from '../ZoneIcon/ZoneIcon';
import styles from './EquipmentRail.module.css';

export interface EquipmentRailProps {
  warrior: Warrior;
  selectedPieceId: string | null;
  hoveredPieceId: string | null;
  /** Visibility state per piece ('visible' | 'hidden' | 'auto-hidden'). Omitted pieces are visible. */
  visibilityByPieceId?:
    | ReadonlyMap<string, PieceVisibility>
    | Readonly<Record<string, PieceVisibility>>;
  collapsed: boolean;
  groupBy: GroupByMode;
  query: string;
  /** Display `/` keyboard shortcut hint in the search box (default true) */
  showShortcutHints?: boolean;
  /** Top brand eyebrow label (default "Warrior Atlas") */
  brandLabel?: string;
  /** Monogram shown when collapsed (default derived from brandLabel initials, e.g. "WA") */
  monogram?: string;
  /** Optional external ref to the search input for global `/` shortcut focusing */
  searchInputRef?: RefObject<HTMLInputElement | null>;
  onSelectPiece: (pieceId: string) => void;
  onHoverPiece: (pieceId: string | null) => void;
  onToggleCollapse: () => void;
  onGroupByChange: (groupBy: GroupByMode) => void;
  onQueryChange: (query: string) => void;
  className?: string;
}

function deriveMonogram(label: string): string {
  const words = label.trim().split(/\s+/).filter(Boolean);
  if (words.length >= 2) {
    return `${words[0][0]}${words[1][0]}`.toUpperCase();
  }
  return label.slice(0, 2).toUpperCase() || 'WA';
}

function getVisibility(
  map: EquipmentRailProps['visibilityByPieceId'],
  pieceId: string,
): PieceVisibility {
  if (!map) return 'visible';
  if (map instanceof Map) {
    return map.get(pieceId) ?? 'visible';
  }
  return (map as Readonly<Record<string, PieceVisibility>>)[pieceId] ?? 'visible';
}

/**
 * Docked left equipment sidenav / rail (§2.1, §3.7).
 * - Expanded (280px): Warrior identity header, Zone|Layer switch, search field,
 *   collapsible keyboard tree, and data-driven layer depth legend.
 * - Collapsed (64px): Brand monogram, quick-search button, zone icon buttons with
 *   hidden-piece count badges, and expand toggle.
 */
export function EquipmentRail({
  warrior,
  selectedPieceId,
  hoveredPieceId,
  visibilityByPieceId,
  collapsed,
  groupBy,
  query,
  showShortcutHints = true,
  brandLabel = 'Warrior Atlas',
  monogram,
  searchInputRef,
  onSelectPiece,
  onHoverPiece,
  onToggleCollapse,
  onGroupByChange,
  onQueryChange,
  className,
}: EquipmentRailProps) {
  const internalSearchRef = useRef<HTMLInputElement | null>(null);
  const effectiveSearchRef = searchInputRef ?? internalSearchRef;
  const listHandleRef = useRef<EquipmentListHandle | null>(null);
  const pendingFocusAction = useRef<
    { type: 'search' } | { type: 'zone'; zoneId: string } | null
  >(null);

  const sortedZones = useMemo(
    () => [...warrior.zones].sort((a, b) => a.order - b.order),
    [warrior.zones],
  );

  const sortedLayers = useMemo(
    () => [...warrior.layers].sort((a, b) => a.depth - b.depth),
    [warrior.layers],
  );

  const searchResult = useMemo(
    () => searchEquipment(warrior.pieces, query, warrior.laterTerms),
    [query, warrior.laterTerms, warrior.pieces],
  );

  const hiddenCountByZone = useMemo(() => {
    const counts = new Map<string, number>();
    for (const piece of warrior.pieces) {
      const vis = getVisibility(visibilityByPieceId, piece.id);
      if (vis === 'hidden' || vis === 'auto-hidden') {
        const primaryZone = piece.zoneIds[0];
        if (primaryZone) {
          counts.set(primaryZone, (counts.get(primaryZone) ?? 0) + 1);
        }
      }
    }
    return counts;
  }, [visibilityByPieceId, warrior.pieces]);

  // Execute deferred focus when expanding from collapsed rail search or zone buttons
  useEffect(() => {
    if (collapsed || !pendingFocusAction.current) return;
    const action = pendingFocusAction.current;
    pendingFocusAction.current = null;

    if (action.type === 'search') {
      effectiveSearchRef.current?.focus();
    } else if (action.type === 'zone') {
      listHandleRef.current?.focusGroup(action.zoneId);
    }
  }, [collapsed, effectiveSearchRef]);

  const resolvedMonogram = monogram ?? deriveMonogram(brandLabel);

  if (collapsed) {
    return (
      <aside
        className={`${styles.rail} ${styles.collapsed} ${className ?? ''}`}
        aria-label="Equipment navigation (collapsed)"
      >
        <div className={styles.monogram} title={`${brandLabel} — ${warrior.name}`}>
          {resolvedMonogram}
        </div>

        <button
          type="button"
          className={styles.zoneBtn}
          aria-label="Search equipment"
          title={showShortcutHints ? 'Search equipment (/)' : 'Search equipment'}
          onClick={() => {
            pendingFocusAction.current = { type: 'search' };
            onToggleCollapse();
          }}
        >
          <Search size={20} strokeWidth={1.7} aria-hidden="true" />
        </button>

        {sortedZones.map((zone) => {
          const hiddenCount = hiddenCountByZone.get(zone.id) ?? 0;
          const label =
            hiddenCount > 0 ? `${zone.label}, ${hiddenCount} hidden` : zone.label;
          return (
            <button
              key={zone.id}
              type="button"
              className={styles.zoneBtn}
              aria-label={label}
              title={label}
              onClick={() => {
                if (groupBy !== 'zone') {
                  onGroupByChange('zone');
                }
                pendingFocusAction.current = { type: 'zone', zoneId: zone.id };
                onToggleCollapse();
              }}
            >
              <ZoneIcon icon={zone.icon} size={22} />
              {hiddenCount > 0 && (
                <span className={styles.badge} aria-hidden="true">
                  {hiddenCount}
                </span>
              )}
            </button>
          );
        })}

        <div className={styles.spacer} />

        <div className={styles.collapsedBottom}>
          <button
            type="button"
            className={styles.zoneBtn}
            aria-label="Expand equipment list"
            title={showShortcutHints ? 'Expand list (L)' : 'Expand list'}
            onClick={onToggleCollapse}
          >
            <ChevronsRight size={20} strokeWidth={1.7} aria-hidden="true" />
          </button>
        </div>
      </aside>
    );
  }

  const hasQuery = searchResult.normalizedQuery.length > 0;

  return (
    <aside
      className={`${styles.rail} ${className ?? ''}`}
      aria-label="Equipment navigation"
    >
      <header className={styles.brand}>
        <div className={`${styles.eyebrow} ${styles.brandEyebrow}`}>{brandLabel}</div>
        <h1 className={styles.display}>{warrior.name}</h1>
        <p className={styles.subtitle}>{warrior.subtitle}</p>
        {warrior.armsOf && (
          <p className={styles.arms}>
            Bearing the arms of {warrior.armsOf.shortName ?? warrior.armsOf.person}
          </p>
        )}
      </header>

      <div className={styles.railHead}>
        <h2 className={styles.sectionHeading}>Equipment</h2>

        <div className={styles.segmented} role="group" aria-label="Group equipment by">
          <button
            type="button"
            className={styles.segBtn}
            aria-pressed={groupBy === 'zone'}
            onClick={() => onGroupByChange('zone')}
          >
            Zone
          </button>
          <button
            type="button"
            className={styles.segBtn}
            aria-pressed={groupBy === 'layer'}
            onClick={() => onGroupByChange('layer')}
          >
            Layer
          </button>
        </div>

        <button
          type="button"
          className={styles.iconBtn}
          aria-label="Collapse equipment list"
          title={showShortcutHints ? 'Collapse list (L)' : 'Collapse list'}
          onClick={onToggleCollapse}
        >
          <ChevronsLeft size={18} strokeWidth={1.7} aria-hidden="true" />
        </button>
      </div>

      <EquipmentSearch
        value={query}
        onChange={onQueryChange}
        resultCount={searchResult.matches.length}
        hasQuery={hasQuery}
        inputRef={effectiveSearchRef}
        showShortcutHint={showShortcutHints}
        onMoveToResults={() => listHandleRef.current?.focusFirstPiece()}
        onSelectFirstResult={() => listHandleRef.current?.selectFirstPiece()}
      />

      <EquipmentList
        zones={sortedZones}
        layers={sortedLayers}
        searchResult={searchResult}
        groupBy={groupBy}
        selectedPieceId={selectedPieceId}
        hoveredPieceId={hoveredPieceId}
        visibilityByPieceId={visibilityByPieceId}
        onSelectPiece={onSelectPiece}
        onHoverPiece={onHoverPiece}
        onClearQuery={() => {
          onQueryChange('');
          effectiveSearchRef.current?.focus();
        }}
        handleRef={listHandleRef}
      />

      <footer className={styles.railFoot} aria-label="Layer depth legend">
        {sortedLayers.map((layer) => (
          <span key={layer.id} className={styles.legendItem}>
            <LayerDepthGlyph
              depth={layer.depth}
              layerCount={sortedLayers.length}
              size={14}
            />
            {layer.label}
          </span>
        ))}
      </footer>
    </aside>
  );
}
