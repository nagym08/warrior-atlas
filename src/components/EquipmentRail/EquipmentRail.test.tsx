import { render, screen } from '@testing-library/react';
import { useState } from 'react';
import { userEvent } from 'storybook/test';
import { describe, expect, it, vi } from 'vitest';
import { EquipmentRail, type EquipmentRailProps } from '@/components/EquipmentRail/EquipmentRail';
import { KNIGHT_ENGLAND_1217 } from '@/data/knight-england-1217';
import { searchEquipment } from '@/state/search';
import type { GroupByMode } from '@/types/warrior';

function StatefulRail(
  overrides: Partial<
    Omit<
      EquipmentRailProps,
      | 'warrior'
      | 'onSelectPiece'
      | 'onHoverPiece'
      | 'onToggleCollapse'
      | 'onGroupByChange'
      | 'onQueryChange'
    >
  > & {
    onSelectSpy?: (pieceId: string) => void;
    onHoverSpy?: (pieceId: string | null) => void;
  } = {},
) {
  const [selectedPieceId, setSelectedPieceId] = useState<string | null>(
    overrides.selectedPieceId ?? null,
  );
  const [hoveredPieceId, setHoveredPieceId] = useState<string | null>(
    overrides.hoveredPieceId ?? null,
  );
  const [collapsed, setCollapsed] = useState<boolean>(overrides.collapsed ?? false);
  const [groupBy, setGroupBy] = useState<GroupByMode>(overrides.groupBy ?? 'zone');
  const [query, setQuery] = useState<string>(overrides.query ?? '');

  return (
    <EquipmentRail
      warrior={KNIGHT_ENGLAND_1217}
      selectedPieceId={selectedPieceId}
      hoveredPieceId={hoveredPieceId}
      visibilityByPieceId={overrides.visibilityByPieceId}
      searchResult={overrides.searchResult}
      collapsed={collapsed}
      groupBy={groupBy}
      query={query}
      onSelectPiece={(id) => {
        setSelectedPieceId(id);
        overrides.onSelectSpy?.(id);
      }}
      onHoverPiece={(id) => {
        setHoveredPieceId(id);
        overrides.onHoverSpy?.(id);
      }}
      onToggleCollapse={() => setCollapsed((prev) => !prev)}
      onGroupByChange={setGroupBy}
      onQueryChange={setQuery}
    />
  );
}

describe('EquipmentRail edge cases', () => {
  it('moves focus from search to the first piece even if its group was collapsed', async () => {
    render(<StatefulRail />);

    const headGroup = screen.getByRole('treeitem', { name: 'Head, 3 pieces' });
    await userEvent.click(headGroup);
    expect(headGroup).toHaveAttribute('aria-expanded', 'false');

    const searchbox = screen.getByRole('searchbox', { name: 'Search equipment' });
    await userEvent.click(searchbox);
    await userEvent.keyboard('{ArrowDown}');

    expect(
      screen.getByRole('treeitem', { name: 'Great helm, outer layer, head' }),
    ).toHaveFocus();
  });

  it('expands into zone mode and focuses the clicked zone when collapsed from layer mode', async () => {
    render(<StatefulRail collapsed groupBy="layer" />);

    await userEvent.click(screen.getByRole('button', { name: 'Torso' }));

    expect(screen.getByRole('button', { name: 'Zone' })).toHaveAttribute(
      'aria-pressed',
      'true',
    );
    expect(screen.getByRole('treeitem', { name: 'Torso, 3 pieces' })).toHaveFocus();
  });

  it('clears a filtering search query when clicking a hidden zone in the collapsed rail', async () => {
    render(<StatefulRail collapsed query="aketon" />);

    await userEvent.click(screen.getByRole('button', { name: 'Head' }));

    expect(screen.getByRole('searchbox', { name: 'Search equipment' })).toHaveValue('');
    expect(screen.getByRole('treeitem', { name: 'Head, 3 pieces' })).toHaveFocus();
  });

  it('preserves a level-1 warrior heading when collapsed', () => {
    render(<StatefulRail collapsed />);

    expect(screen.getByRole('heading', { level: 1, name: 'Knight' })).toBeInTheDocument();
  });

  it('clears hovered piece when keyboard focus leaves the equipment tree', async () => {
    const onHoverSpy = vi.fn();
    render(
      <div>
        <StatefulRail onHoverSpy={onHoverSpy} />
        <button type="button">Outside target</button>
      </div>,
    );

    const helm = screen.getByRole('treeitem', { name: 'Great helm, outer layer, head' });
    helm.focus();
    expect(onHoverSpy).toHaveBeenLastCalledWith('eq_great_helm');

    await userEvent.click(screen.getByRole('button', { name: 'Outside target' }));
    expect(onHoverSpy).toHaveBeenLastCalledWith(null);
  });

  it('stops Escape propagation when blurring an empty search box', async () => {
    const parentKeyDown = vi.fn();
    render(
      <div onKeyDown={parentKeyDown}>
        <StatefulRail />
      </div>,
    );

    const searchbox = screen.getByRole('searchbox', { name: 'Search equipment' });
    await userEvent.click(searchbox);
    await userEvent.keyboard('{Escape}');

    expect(searchbox).not.toHaveFocus();
    expect(parentKeyDown).not.toHaveBeenCalled();
  });

  it('uses an externally supplied searchResult when provided', () => {
    const searchResult = searchEquipment(
      KNIGHT_ENGLAND_1217.pieces,
      'mail',
      KNIGHT_ENGLAND_1217.laterTerms,
    );
    render(<StatefulRail query="mail" searchResult={searchResult} />);

    expect(screen.getByRole('status')).toHaveTextContent('3 results');
    expect(screen.queryByText('Great helm')).not.toBeInTheDocument();
  });

  it('restores keyboard focus between collapse and expand buttons and clears active hover on collapse', async () => {
    const onHoverSpy = vi.fn();
    render(<StatefulRail onHoverSpy={onHoverSpy} />);

    const helm = screen.getByRole('treeitem', { name: 'Great helm, outer layer, head' });
    helm.focus();
    expect(onHoverSpy).toHaveBeenLastCalledWith('eq_great_helm');

    const collapseBtn = screen.getByRole('button', { name: 'Collapse equipment list' });
    collapseBtn.focus();
    await userEvent.keyboard('{Enter}');

    const expandBtn = screen.getByRole('button', { name: 'Expand equipment list' });
    expect(expandBtn).toHaveFocus();
    expect(onHoverSpy).toHaveBeenLastCalledWith(null);

    await userEvent.keyboard('{Enter}');
    expect(screen.getByRole('button', { name: 'Collapse equipment list' })).toHaveFocus();
  });
});
