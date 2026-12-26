import { ChevronsLeft, ChevronsRight, Search } from 'lucide-react';
import {
  useEffect,
  useMemo,
  useRef,
  useState,
  type FocusEvent,
  type RefObject,
} from 'react';
import {
  EquipmentList,
  type EquipmentListHandle,
} from '@/components/EquipmentList/EquipmentList';
import { EquipmentSearch } from '@/components/EquipmentSearch/EquipmentSearch';
import { GroupBySwitch } from '@/components/GroupBySwitch/GroupBySwitch';
import { LayerDepthGlyph } from '@/components/LayerDepthGlyph/LayerDepthGlyph';
import { ZoneIcon } from '@/components/ZoneIcon/ZoneIcon';
import {
  countHiddenPiecesByZone,
  sortLayers,
  sortZones,
} from '@/state/equipmentGrouping';
import { searchEquipment, type EquipmentSearchResult } from '@/state/search';
import type { GroupByMode, VisibilityByPieceId, Warrior } from '@/types/warrior';
import styles from './EquipmentRail.module.css';

export interface EquipmentRailProps {
  warrior: Warrior;
  selectedPieceId: string | null;
  hoveredPieceId: string | null;
  visibilityByPieceId?: VisibilityByPieceId;
  searchResult?: EquipmentSearchResult;
  collapsed: boolean;
  groupBy: GroupByMode;
  query: string;
  showShortcutHints?: boolean;
  brandLabel?: string;
  monogram?: string;
  searchInputRef?: RefObject<HTMLInputElement | null>;
  onSelectPiece: (pieceId: string) => void;
  onHoverPiece: (pieceId: string | null) => void;
  onToggleCollapse: () => void;
  onGroupByChange: (groupBy: GroupByMode) => void;
  onQueryChange: (query: string) => void;
  className?: string;
}

type PendingFocusTarget = { type: 'search' } | { type: 'zone'; zoneId: string };

function deriveMonogram(label: string): string {
  const words = label.trim().split(/\s+/).filter(Boolean);
  if (words.length >= 2) {
    return `${words[0][0]}${words[1][0]}`.toUpperCase();
  }
  return label.slice(0, 2).toUpperCase() || 'WA';
}

export function EquipmentRail({
  warrior,
  selectedPieceId,
  hoveredPieceId,
  visibilityByPieceId,
  searchResult,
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
  const collapseBtnRef = useRef<HTMLButtonElement | null>(null);
  const expandBtnRef = useRef<HTMLButtonElement | null>(null);
  const railHadFocusRef = useRef(false);
  const prevCollapsedRef = useRef(collapsed);
  const [pendingFocus, setPendingFocus] = useState<PendingFocusTarget | null>(null);

  const sortedZones = useMemo(() => sortZones(warrior.zones), [warrior.zones]);
  const sortedLayers = useMemo(() => sortLayers(warrior.layers), [warrior.layers]);

  const resolvedSearchResult = useMemo(
    () =>
      searchResult ?? searchEquipment(warrior.pieces, query, warrior.laterTerms),
    [query, searchResult, warrior.laterTerms, warrior.pieces],
  );

  const hiddenCountByZone = useMemo(
    () => countHiddenPiecesByZone(warrior.pieces, visibilityByPieceId),
    [visibilityByPieceId, warrior.pieces],
  );

  const visibleZoneIds = useMemo(
    () => new Set(resolvedSearchResult.matches.map((match) => match.piece.zoneIds[0])),
    [resolvedSearchResult.matches],
  );

  const hasQuery = resolvedSearchResult.normalizedQuery.length > 0;

  const handleRailFocusCapture = () => {
    railHadFocusRef.current = true;
  };

  const handleRailBlurCapture = (event: FocusEvent<HTMLElement>) => {
    const railElement = event.currentTarget;
    if (railElement.contains(event.relatedTarget as Node | null)) {
      return;
    }
    queueMicrotask(() => {
      if (railElement.isConnected && !railElement.contains(document.activeElement)) {
        railHadFocusRef.current = false;
      }
    });
  };

  useEffect(() => {
    const collapsedChanged = prevCollapsedRef.current !== collapsed;
    prevCollapsedRef.current = collapsed;

    if (!collapsed && pendingFocus) {
      if (pendingFocus.type === 'search') {
        setPendingFocus(null);
        effectiveSearchRef.current?.focus();
        return;
      }

      if (groupBy !== 'zone') return;
      if (hasQuery && !visibleZoneIds.has(pendingFocus.zoneId)) return;

      setPendingFocus(null);
      listHandleRef.current?.focusGroup(pendingFocus.zoneId);
      return;
    }

    if (collapsedChanged && railHadFocusRef.current) {
      if (collapsed) {
        expandBtnRef.current?.focus();
      } else {
        collapseBtnRef.current?.focus();
      }
    }
  }, [collapsed, effectiveSearchRef, groupBy, hasQuery, pendingFocus, visibleZoneIds]);

  const resolvedMonogram = monogram ?? deriveMonogram(brandLabel);

  if (collapsed) {
    return (
      <aside
        className={`${styles.rail} ${styles.collapsed} ${className ?? ''}`}
        aria-label="Equipment navigation (collapsed)"
        onFocusCapture={handleRailFocusCapture}
        onBlurCapture={handleRailBlurCapture}
      >
        <h1 className="sr-only">{warrior.name}</h1>

        <div className={styles.monogram} title={`${brandLabel} — ${warrior.name}`}>
          {resolvedMonogram}
        </div>

        <button
          type="button"
          className={styles.zoneBtn}
          aria-label="Search equipment"
          title={showShortcutHints ? 'Search equipment (/)' : 'Search equipment'}
          onClick={() => {
            setPendingFocus({ type: 'search' });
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
                if (hasQuery && !visibleZoneIds.has(zone.id)) {
                  onQueryChange('');
                }
                setPendingFocus({ type: 'zone', zoneId: zone.id });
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
            ref={expandBtnRef}
            type="button"
            className={styles.zoneBtn}
            aria-label="Expand equipment list"
            title={showShortcutHints ? 'Expand list (L)' : 'Expand list'}
            onClick={() => {
              railHadFocusRef.current = true;
              onToggleCollapse();
            }}
          >
            <ChevronsRight size={20} strokeWidth={1.7} aria-hidden="true" />
          </button>
        </div>
      </aside>
    );
  }

  return (
    <aside
      className={`${styles.rail} ${className ?? ''}`}
      aria-label="Equipment navigation"
      onFocusCapture={handleRailFocusCapture}
      onBlurCapture={handleRailBlurCapture}
    >
      <div className={styles.expandedContent}>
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

          <GroupBySwitch value={groupBy} onChange={onGroupByChange} />

          <button
            ref={collapseBtnRef}
            type="button"
            className={styles.iconBtn}
            aria-label="Collapse equipment list"
            title={showShortcutHints ? 'Collapse list (L)' : 'Collapse list'}
            onClick={() => {
              railHadFocusRef.current = true;
              onToggleCollapse();
            }}
          >
            <ChevronsLeft size={18} strokeWidth={1.7} aria-hidden="true" />
          </button>
        </div>

        <EquipmentSearch
          value={query}
          onChange={onQueryChange}
          resultCount={resolvedSearchResult.matches.length}
          hasQuery={hasQuery}
          inputRef={effectiveSearchRef}
          showShortcutHint={showShortcutHints}
          onMoveToResults={() => listHandleRef.current?.focusFirstPiece()}
          onSelectFirstResult={() => listHandleRef.current?.selectFirstPiece()}
        />

        <EquipmentList
          ref={listHandleRef}
          zones={sortedZones}
          layers={sortedLayers}
          searchResult={resolvedSearchResult}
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
      </div>
    </aside>
  );
}
