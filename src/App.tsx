import { useEffect, useRef, useState } from 'react';
import { EquipmentRail } from '@/components/Equipment/EquipmentRail/EquipmentRail';
import { KNIGHT_ENGLAND_1217 } from '@/data/knight-england-1217';
import type { GroupByMode } from '@/types/warrior';

export function App() {
  const [selectedPieceId, setSelectedPieceId] = useState<string | null>(null);
  const [hoveredPieceId, setHoveredPieceId] = useState<string | null>(null);
  const [collapsed, setCollapsed] = useState(false);
  const [groupBy, setGroupBy] = useState<GroupByMode>('zone');
  const [query, setQuery] = useState('');
  const searchInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent) => {
      const target = event.target as HTMLElement | null;
      const inEditable =
        target &&
        (target.tagName === 'INPUT' ||
          target.tagName === 'TEXTAREA' ||
          target.tagName === 'SELECT' ||
          target.isContentEditable);

      if (inEditable || event.metaKey || event.ctrlKey || event.altKey) {
        return;
      }

      if (event.key === 'l' || event.key === 'L') {
        event.preventDefault();
        setCollapsed((prev) => !prev);
      } else if (event.key === '/') {
        event.preventDefault();
        setCollapsed(false);
        requestAnimationFrame(() => searchInputRef.current?.focus());
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, []);

  return (
    <div
      style={{
        display: 'flex',
        height: '100vh',
        width: '100vw',
        overflow: 'hidden',
        background:
          'radial-gradient(ellipse 50% 62% at 58% 46%, var(--canvas-bg-center) 0%, var(--canvas-bg-mid) 48%, var(--canvas-bg-edge) 88%)',
      }}
    >
      <EquipmentRail
        warrior={KNIGHT_ENGLAND_1217}
        selectedPieceId={selectedPieceId}
        hoveredPieceId={hoveredPieceId}
        collapsed={collapsed}
        groupBy={groupBy}
        query={query}
        searchInputRef={searchInputRef}
        onSelectPiece={(id) =>
          setSelectedPieceId((prev) => (prev === id ? null : id))
        }
        onHoverPiece={setHoveredPieceId}
        onToggleCollapse={() => setCollapsed((prev) => !prev)}
        onGroupByChange={setGroupBy}
        onQueryChange={setQuery}
      />
      <main style={{ flex: 1 }} aria-label="3D viewport placeholder" />
    </div>
  );
}
