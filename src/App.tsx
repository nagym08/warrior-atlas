import { useEffect, useMemo, useRef, useState } from 'react';
import styles from '@/App.module.css';
import { EquipmentRail } from '@/components/EquipmentRail/EquipmentRail';
import { KNIGHT_ENGLAND_1217 } from '@/data/knight-england-1217';
import { searchEquipment } from '@/state/search';
import type { GroupByMode } from '@/types/warrior';

export function App() {
  const [selectedPieceId, setSelectedPieceId] = useState<string | null>(null);
  const [hoveredPieceId, setHoveredPieceId] = useState<string | null>(null);
  const [collapsed, setCollapsed] = useState(false);
  const [groupBy, setGroupBy] = useState<GroupByMode>('zone');
  const [query, setQuery] = useState('');
  const [pendingSearchFocus, setPendingSearchFocus] = useState(false);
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
      } else if (event.key === 'Escape') {
        setSelectedPieceId(null);
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, []);

  return (
    <div className={styles.shell}>
      <EquipmentRail
        warrior={KNIGHT_ENGLAND_1217}
        selectedPieceId={selectedPieceId}
        hoveredPieceId={hoveredPieceId}
        searchResult={searchResult}
        collapsed={collapsed}
        groupBy={groupBy}
        query={query}
        searchInputRef={searchInputRef}
        onSelectPiece={setSelectedPieceId}
        onHoverPiece={setHoveredPieceId}
        onToggleCollapse={() => setCollapsed((prev) => !prev)}
        onGroupByChange={setGroupBy}
        onQueryChange={setQuery}
      />
      <main className={styles.viewport} aria-label="3D viewport placeholder" />
    </div>
  );
}
