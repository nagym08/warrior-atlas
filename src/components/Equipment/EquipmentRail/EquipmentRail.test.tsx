import { fireEvent, render, screen, within } from '@testing-library/react';
import { useState } from 'react';
import { describe, expect, it, vi } from 'vitest';
import { EquipmentRail, type EquipmentRailProps } from '@/components/Equipment';
import { KNIGHT_ENGLAND_1217 } from '@/data/knight-england-1217';
import type { GroupByMode, PieceVisibility } from '@/types/warrior';

function StatefulRail(
  overrides: Partial<
    Omit<
      EquipmentRailProps,
      'warrior' | 'onSelectPiece' | 'onHoverPiece' | 'onToggleCollapse' | 'onGroupByChange' | 'onQueryChange'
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

describe('EquipmentRail', () => {
  it('renders warrior identity, all 4 zones, 10 pieces, and data-driven layer legend', () => {
    render(<StatefulRail />);

    expect(screen.getByText('Warrior Atlas')).toBeInTheDocument();
    expect(screen.getByRole('heading', { level: 1, name: 'Knight' })).toBeInTheDocument();
    expect(screen.getByText('England · c. 1217')).toBeInTheDocument();
    expect(screen.getByText('Bearing the arms of William Marshal')).toBeInTheDocument();

    const tree = screen.getByRole('tree', { name: 'Equipment list' });
    expect(within(tree).getByText('Head')).toBeInTheDocument();
    expect(within(tree).getByText('Torso')).toBeInTheDocument();
    expect(within(tree).getByText('Legs')).toBeInTheDocument();
    expect(within(tree).getByText('Held & worn')).toBeInTheDocument();
    expect(within(tree).getByText('Great helm')).toBeInTheDocument();
    expect(within(tree).getByText('Gambeson')).toBeInTheDocument();

    const legend = screen.getByLabelText('Layer depth legend');
    expect(within(legend).getByText('Outer')).toBeInTheDocument();
    expect(within(legend).getByText('Middle')).toBeInTheDocument();
    expect(within(legend).getByText('Inner')).toBeInTheDocument();
  });

  it('switches between Zone and Layer grouping and displays zone tags in Layer mode', () => {
    render(<StatefulRail />);

    const layerBtn = screen.getByRole('button', { name: 'Layer' });
    const zoneBtn = screen.getByRole('button', { name: 'Zone' });
    expect(zoneBtn).toHaveAttribute('aria-pressed', 'true');
    expect(layerBtn).toHaveAttribute('aria-pressed', 'false');

    fireEvent.click(layerBtn);

    expect(layerBtn).toHaveAttribute('aria-pressed', 'true');
    expect(zoneBtn).toHaveAttribute('aria-pressed', 'false');

    const tree = screen.getByRole('tree', { name: 'Equipment list' });
    expect(within(tree).getByText('Outer layer')).toBeInTheDocument();
    expect(within(tree).getByText('Middle layer')).toBeInTheDocument();
    expect(within(tree).getByText('Inner layer')).toBeInTheDocument();
  });

  it('selects a piece on click and exposes aria-selected and Selected label', () => {
    const onSelectSpy = vi.fn();
    render(<StatefulRail onSelectSpy={onSelectSpy} />);

    const helmItem = screen.getByRole('treeitem', {
      name: 'Great helm, outer layer, head',
    });
    expect(helmItem).toHaveAttribute('aria-selected', 'false');

    fireEvent.click(helmItem);

    expect(onSelectSpy).toHaveBeenCalledWith('eq_great_helm');
    expect(helmItem).toHaveAttribute('aria-selected', 'true');
    expect(within(helmItem).getByText('Selected')).toBeInTheDocument();
  });

  it('announces hidden and auto-hidden visibility in accessible names and visual tags', () => {
    const visibilityByPieceId: Record<string, PieceVisibility> = {
      eq_surcoat: 'auto-hidden',
      eq_great_helm: 'hidden',
    };
    render(<StatefulRail selectedPieceId="eq_gambeson" visibilityByPieceId={visibilityByPieceId} />);

    const surcoatItem = screen.getByRole('treeitem', {
      name: 'Surcoat, outer layer, torso, temporarily hidden',
    });
    expect(within(surcoatItem).getByText('Temp. hidden')).toBeInTheDocument();

    const helmItem = screen.getByRole('treeitem', {
      name: 'Great helm, outer layer, head, hidden',
    });
    expect(within(helmItem).getByText('Hidden')).toBeInTheDocument();
  });

  it('filters equipment, highlights matched text, attributes alt names, and shows teaching empty state', () => {
    render(<StatefulRail />);

    const searchbox = screen.getByRole('searchbox', { name: 'Search equipment' });

    // Query matching 3 mail items
    fireEvent.change(searchbox, { target: { value: 'mail' } });
    expect(screen.getByRole('status')).toHaveTextContent('3 results');
    expect(screen.queryByText('Great helm')).not.toBeInTheDocument();
    expect(screen.getByText('hauberk', { exact: false })).toBeInTheDocument();
    expect(document.querySelectorAll('mark').length).toBeGreaterThanOrEqual(3);

    // Query matching altName "aketon"
    fireEvent.change(searchbox, { target: { value: 'aketon' } });
    expect(screen.getByRole('status')).toHaveTextContent('1 result');
    const gambesonItem = screen.getByRole('treeitem', {
      name: 'Gambeson, inner layer, torso',
    });
    expect(within(gambesonItem).getByText(/matches/i)).toBeInTheDocument();
    expect(gambesonItem.querySelector('mark')).toHaveTextContent('aketon');

    // Query matching a later-period term ("plate")
    fireEvent.change(searchbox, { target: { value: 'plate' } });
    expect(screen.getByRole('status')).toHaveTextContent('No results');
    expect(
      screen.getByText(/Plate armour came after this knight’s time \(c\. 1217\)\./i),
    ).toBeInTheDocument();

    // Clicking "Show all equipment" resets search
    fireEvent.click(screen.getByRole('button', { name: 'Show all equipment' }));
    expect(searchbox).toHaveValue('');
    expect(screen.getByText('Great helm')).toBeInTheDocument();
  });

  it('supports search keyboard shortcuts: Enter selects first result, Esc clears then blurs', () => {
    const onSelectSpy = vi.fn();
    render(<StatefulRail onSelectSpy={onSelectSpy} />);

    const searchbox = screen.getByRole('searchbox', { name: 'Search equipment' });
    searchbox.focus();
    fireEvent.change(searchbox, { target: { value: 'aketon' } });

    fireEvent.keyDown(searchbox, { key: 'Enter' });
    expect(onSelectSpy).toHaveBeenCalledWith('eq_gambeson');

    // First Esc clears query, keeps focus
    fireEvent.keyDown(searchbox, { key: 'Escape' });
    expect(searchbox).toHaveValue('');
    expect(document.activeElement).toBe(searchbox);

    // Second Esc blurs field
    fireEvent.keyDown(searchbox, { key: 'Escape' });
    expect(document.activeElement).not.toBe(searchbox);
  });

  it('supports keyboard tree navigation (arrows, collapse/expand groups, Enter)', () => {
    const onSelectSpy = vi.fn();
    const onHoverSpy = vi.fn();
    render(<StatefulRail onSelectSpy={onSelectSpy} onHoverSpy={onHoverSpy} />);

    const helmItem = screen.getByRole('treeitem', {
      name: 'Great helm, outer layer, head',
    });
    helmItem.focus();
    expect(onHoverSpy).toHaveBeenLastCalledWith('eq_great_helm');

    // ArrowDown moves to Mail coif
    fireEvent.keyDown(helmItem, { key: 'ArrowDown' });
    const coifItem = screen.getByRole('treeitem', {
      name: 'Mail coif, middle layer, head',
    });
    expect(document.activeElement).toBe(coifItem);
    expect(onHoverSpy).toHaveBeenLastCalledWith('eq_mail_coif');

    // Enter selects focused piece
    fireEvent.keyDown(coifItem, { key: 'Enter' });
    expect(onSelectSpy).toHaveBeenCalledWith('eq_mail_coif');

    // ArrowLeft moves from piece to parent group header ("Head, 3 pieces")
    fireEvent.keyDown(coifItem, { key: 'ArrowLeft' });
    const headGroup = screen.getByRole('treeitem', { name: 'Head, 3 pieces' });
    expect(document.activeElement).toBe(headGroup);
    expect(headGroup).toHaveAttribute('aria-expanded', 'true');

    // Second ArrowLeft collapses group
    fireEvent.keyDown(headGroup, { key: 'ArrowLeft' });
    expect(headGroup).toHaveAttribute('aria-expanded', 'false');
    expect(screen.queryByText('Great helm')).not.toBeInTheDocument();

    // ArrowRight expands group again
    fireEvent.keyDown(headGroup, { key: 'ArrowRight' });
    expect(headGroup).toHaveAttribute('aria-expanded', 'true');
    expect(screen.getByText('Great helm')).toBeInTheDocument();
  });

  it('collapses to 64px rail with hidden-piece badges and expands to focus search', () => {
    const visibilityByPieceId: Record<string, PieceVisibility> = {
      eq_great_helm: 'hidden',
      eq_mail_coif: 'hidden',
      eq_surcoat: 'auto-hidden',
    };
    render(<StatefulRail visibilityByPieceId={visibilityByPieceId} />);

    fireEvent.click(screen.getByRole('button', { name: 'Collapse equipment list' }));

    expect(
      screen.getByRole('complementary', { name: 'Equipment navigation (collapsed)' }),
    ).toBeInTheDocument();
    expect(screen.getByText('WA')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Head, 2 hidden' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Torso, 1 hidden' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Legs' })).toBeInTheDocument();

    // Clicking search in collapsed rail expands and focuses searchbox
    fireEvent.click(screen.getByRole('button', { name: 'Search equipment' }));
    const searchbox = screen.getByRole('searchbox', { name: 'Search equipment' });
    expect(document.activeElement).toBe(searchbox);
  });
});
