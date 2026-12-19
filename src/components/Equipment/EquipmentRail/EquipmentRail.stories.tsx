import type { Meta, StoryObj } from '@storybook/react-vite';
import { useState } from 'react';
import { expect, userEvent, within } from 'storybook/test';
import { KNIGHT_ENGLAND_1217 } from '@/data/knight-england-1217';
import type { GroupByMode, PieceVisibility } from '@/types/warrior';
import { EquipmentRail, type EquipmentRailProps } from './EquipmentRail';

function InteractiveRail(
  props: Omit<
    EquipmentRailProps,
    | 'onSelectPiece'
    | 'onHoverPiece'
    | 'onToggleCollapse'
    | 'onGroupByChange'
    | 'onQueryChange'
  >,
) {
  const [selectedPieceId, setSelectedPieceId] = useState<string | null>(
    props.selectedPieceId,
  );
  const [hoveredPieceId, setHoveredPieceId] = useState<string | null>(
    props.hoveredPieceId,
  );
  const [collapsed, setCollapsed] = useState<boolean>(props.collapsed);
  const [groupBy, setGroupBy] = useState<GroupByMode>(props.groupBy);
  const [query, setQuery] = useState<string>(props.query);

  return (
    <div
      style={{
        height: '800px',
        display: 'flex',
        background:
          'radial-gradient(ellipse 50% 62% at 62% 46%, var(--canvas-bg-center) 0%, var(--canvas-bg-mid) 48%, var(--canvas-bg-edge) 88%)',
      }}
    >
      <EquipmentRail
        {...props}
        selectedPieceId={selectedPieceId}
        hoveredPieceId={hoveredPieceId}
        collapsed={collapsed}
        groupBy={groupBy}
        query={query}
        onSelectPiece={setSelectedPieceId}
        onHoverPiece={setHoveredPieceId}
        onToggleCollapse={() => setCollapsed((prev) => !prev)}
        onGroupByChange={setGroupBy}
        onQueryChange={setQuery}
      />
    </div>
  );
}

const meta: Meta<typeof EquipmentRail> = {
  title: 'Equipment/EquipmentRail',
  component: EquipmentRail,
  parameters: {
    layout: 'fullscreen',
  },
  args: {
    warrior: KNIGHT_ENGLAND_1217,
    selectedPieceId: null,
    hoveredPieceId: null,
    collapsed: false,
    groupBy: 'zone',
    query: '',
    showShortcutHints: true,
  },
  render: (args) => <InteractiveRail {...args} />,
};

export default meta;
type Story = StoryObj<typeof EquipmentRail>;

export const Default: Story = {
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await expect(canvas.getByRole('heading', { level: 1, name: 'Knight' })).toBeInTheDocument();
    await expect(canvas.getByText('Bearing the arms of William Marshal')).toBeInTheDocument();
    await expect(canvas.getByRole('button', { name: 'Zone' })).toHaveAttribute('aria-pressed', 'true');
    await expect(canvas.getByRole('tree', { name: 'Equipment list' })).toBeInTheDocument();
  },
};

export const SelectedPiece: Story = {
  args: {
    selectedPieceId: 'eq_great_helm',
  },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    const helm = canvas.getByRole('treeitem', { name: 'Great helm, outer layer, head' });
    await expect(helm).toHaveAttribute('aria-selected', 'true');
    await expect(within(helm).getByText('Selected')).toBeInTheDocument();
  },
};

export const OccludedAutoPeel: Story = {
  args: {
    selectedPieceId: 'eq_gambeson',
    visibilityByPieceId: {
      eq_surcoat: 'auto-hidden',
      eq_mail_hauberk: 'auto-hidden',
    } satisfies Record<string, PieceVisibility>,
  },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await expect(
      canvas.getByRole('treeitem', {
        name: 'Surcoat, outer layer, torso, temporarily hidden',
      }),
    ).toBeInTheDocument();
    await expect(
      canvas.getByRole('treeitem', {
        name: 'Mail hauberk, middle layer, torso, temporarily hidden',
      }),
    ).toBeInTheDocument();
  },
};

export const GroupedByLayerWithHiddenOuter: Story = {
  args: {
    groupBy: 'layer',
    hoveredPieceId: 'eq_mail_hauberk',
    visibilityByPieceId: {
      eq_great_helm: 'hidden',
      eq_surcoat: 'hidden',
      eq_shield: 'hidden',
      eq_sword_belt: 'hidden',
    } satisfies Record<string, PieceVisibility>,
  },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await expect(canvas.getByRole('button', { name: 'Layer' })).toHaveAttribute('aria-pressed', 'true');
    await expect(canvas.getByText('Outer layer')).toBeInTheDocument();
    await expect(canvas.getByText('Middle layer')).toBeInTheDocument();
    await expect(canvas.getByText('Inner layer')).toBeInTheDocument();
  },
};

export const SearchActive: Story = {
  args: {
    query: 'mail',
  },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await expect(canvas.getByRole('status')).toHaveTextContent('3 results');
    await expect(canvas.queryByText('Great helm')).not.toBeInTheDocument();
    await expect(canvasElement.querySelectorAll('mark').length).toBe(3);
  },
};

export const SearchAltNameMatch: Story = {
  args: {
    query: 'aketon',
  },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await expect(canvas.getByRole('status')).toHaveTextContent('1 result');
    const gambeson = canvas.getByRole('treeitem', { name: 'Gambeson, inner layer, torso' });
    await expect(within(gambeson).getByText(/matches/i)).toBeInTheDocument();
    await expect(gambeson.querySelector('mark')).toHaveTextContent('aketon');
  },
};

export const SearchTeachingEmptyState: Story = {
  args: {
    query: 'plate',
  },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await expect(canvas.getByRole('status')).toHaveTextContent('No results');
    await expect(
      canvas.getByText(/Plate armour came after this knight’s time \(c\. 1217\)\./i),
    ).toBeInTheDocument();
  },
};

export const CollapsedWithHiddenBadges: Story = {
  args: {
    collapsed: true,
    visibilityByPieceId: {
      eq_great_helm: 'hidden',
      eq_mail_coif: 'hidden',
      eq_surcoat: 'hidden',
      eq_mail_hauberk: 'hidden',
      eq_mail_chausses: 'hidden',
      eq_shield: 'hidden',
      eq_sword_belt: 'hidden',
    } satisfies Record<string, PieceVisibility>,
  },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await expect(canvas.getByText('WA')).toBeInTheDocument();
    await expect(canvas.getByRole('button', { name: 'Head, 2 hidden' })).toBeInTheDocument();
    await expect(canvas.getByRole('button', { name: 'Torso, 2 hidden' })).toBeInTheDocument();
    await expect(canvas.getByRole('button', { name: 'Legs, 1 hidden' })).toBeInTheDocument();
    await expect(canvas.getByRole('button', { name: 'Held & worn, 2 hidden' })).toBeInTheDocument();
  },
};

export const InteractiveUserFlow: Story = {
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);

    // Switch grouping to Layer and back to Zone
    await userEvent.click(canvas.getByRole('button', { name: 'Layer' }));
    await expect(canvas.getByText('Outer layer')).toBeInTheDocument();
    await userEvent.click(canvas.getByRole('button', { name: 'Zone' }));

    // Search for an alternative name and select via Enter
    const searchbox = canvas.getByRole('searchbox', { name: 'Search equipment' });
    await userEvent.type(searchbox, 'aketon');
    await expect(canvas.getByRole('status')).toHaveTextContent('1 result');
    await userEvent.keyboard('{Enter}');
    await expect(
      canvas.getByRole('treeitem', { name: 'Gambeson, inner layer, torso' }),
    ).toHaveAttribute('aria-selected', 'true');

    // Clear search, collapse rail, then reopen via collapsed search button
    await userEvent.click(canvas.getByRole('button', { name: 'Clear search' }));
    await expect(searchbox).toHaveValue('');
    await userEvent.click(canvas.getByRole('button', { name: 'Collapse equipment list' }));
    await expect(
      canvas.getByRole('complementary', { name: 'Equipment navigation (collapsed)' }),
    ).toBeInTheDocument();
    await userEvent.click(canvas.getByRole('button', { name: 'Search equipment' }));
    await expect(canvas.getByRole('searchbox', { name: 'Search equipment' })).toHaveFocus();
  },
};
