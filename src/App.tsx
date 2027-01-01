import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import styles from '@/App.module.css';
import { EquipmentRail } from '@/components/EquipmentRail/EquipmentRail';
import { PieceViewer } from '@/components/PieceViewer/PieceViewer';
import { KNIGHT_ENGLAND_1217 } from '@/data/knight-england-1217';
import { searchEquipment } from '@/state/search';
import type { GroupByMode } from '@/types/warrior';

function isCompactViewport(): boolean {
  if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') {
    return false;
  }
  return window.matchMedia('(max-width: 767px)').matches;
}

export function App() {
  const [selectedPieceId, setSelectedPieceId] = useState<string | null>(null);
  const [hoveredPieceId, setHoveredPieceId] = useState<string | null>(null);
  const [collapsed, setCollapsed] = useState(isCompactViewport);
  const [groupBy, setGroupBy] = useState<GroupByMode>('zone');
  const [query, setQuery] = useState('');
  const [pendingSearchFocus, setPendingSearchFocus] = useState(false);
  const [resetViewNonce, setResetViewNonce] = useState(0);
  const searchInputRef = useRef<HTMLInputElement | null>(null);

  const searchResult = useMemo(
    () =>
      searchEquipment(
        KNIGHT_ENGLAND_1217.pieces,
        query,
        KNIGHT_ENGLAND_1217.laterTerms,
      ),
    [query],
  );

  const modeledPieces = useMemo(
    () => KNIGHT_ENGLAND_1217.pieces.filter((piece) => Boolean(piece.model)),
    [],
  );

  const selectedPiece = useMemo(
    () =>
      selectedPieceId
        ? (KNIGHT_ENGLAND_1217.pieces.find(
            (piece) => piece.id === selectedPieceId,
          ) ?? null)
        : null,
    [selectedPieceId],
  );

  const selectedZoneLabel = useMemo(() => {
    if (!selectedPiece) return undefined;
    return KNIGHT_ENGLAND_1217.zones.find(
      (zone) => zone.id === selectedPiece.zoneIds[0],
    )?.label;
  }, [selectedPiece]);

  const selectedLayerLabel = useMemo(() => {
    if (!selectedPiece) return undefined;
    return KNIGHT_ENGLAND_1217.layers.find(
      (layer) => layer.id === selectedPiece.layerId,
    )?.label;
  }, [selectedPiece]);

  const hasActiveModel = Boolean(selectedPiece?.model);

  const handleSelectPiece = useCallback((pieceId: string) => {
    setSelectedPieceId(pieceId);
    if (isCompactViewport()) {
      setCollapsed(true);
    }
  }, []);

  useEffect(() => {
    if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') {
      return;
    }
    const mediaQuery = window.matchMedia('(max-width: 767px)');
    const handleViewportChange = (event: MediaQueryListEvent) => {
      if (event.matches) {
        setCollapsed(true);
      }
    };
    mediaQuery.addEventListener('change', handleViewportChange);
    return () => mediaQuery.removeEventListener('change', handleViewportChange);
  }, []);

  useEffect(() => {
    if (!pendingSearchFocus || collapsed) return;
    setPendingSearchFocus(false);
    searchInputRef.current?.focus();
  }, [collapsed, pendingSearchFocus]);

  useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.repeat || event.metaKey || event.ctrlKey || event.altKey) {
        return;
      }

      const target = event.target as HTMLElement | null;
      const inEditableOrModal =
        target !== null &&
        (target.tagName === 'INPUT' ||
          target.tagName === 'TEXTAREA' ||
          target.tagName === 'SELECT' ||
          target.isContentEditable ||
          Boolean(
            target.closest(
              'input, textarea, select, [contenteditable="true"], [role="dialog"]',
            ),
          ));

      if (inEditableOrModal) {
        return;
      }

      if (event.key === 'l' || event.key === 'L') {
        event.preventDefault();
        setCollapsed((prev) => !prev);
      } else if (event.key === '/') {
        event.preventDefault();
        setCollapsed(false);
        setPendingSearchFocus(true);
      } else if ((event.key === 'r' || event.key === 'R') && hasActiveModel) {
        event.preventDefault();
        setResetViewNonce((prev) => prev + 1);
      } else if (event.key === 'Escape') {
        setSelectedPieceId(null);
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [hasActiveModel]);

  return (
    <div className={styles.shell}>
      <EquipmentRail
        className={styles.rail}
        warrior={KNIGHT_ENGLAND_1217}
        selectedPieceId={selectedPieceId}
        hoveredPieceId={hoveredPieceId}
        searchResult={searchResult}
        collapsed={collapsed}
        groupBy={groupBy}
        query={query}
        searchInputRef={searchInputRef}
        onSelectPiece={handleSelectPiece}
        onHoverPiece={setHoveredPieceId}
        onToggleCollapse={() => setCollapsed((prev) => !prev)}
        onGroupByChange={setGroupBy}
        onQueryChange={setQuery}
      />
      <main className={styles.viewport}>
        <PieceViewer
          piece={selectedPiece}
          modeledPieces={modeledPieces}
          zoneLabel={selectedZoneLabel}
          layerLabel={selectedLayerLabel}
          resetViewNonce={resetViewNonce}
          onSelectPiece={handleSelectPiece}
        />
      </main>
    </div>
  );
}
