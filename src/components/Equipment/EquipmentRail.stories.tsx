import type { Meta, StoryObj } from '@storybook/react-vite';
import { useState } from 'react';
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

export const Default: Story = {};

export const SelectedPiece: Story = {
  args: {
    selectedPieceId: 'eq_great_helm',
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
};

export const SearchActive: Story = {
  args: {
    query: 'mail',
  },
};

export const SearchAltNameMatch: Story = {
  args: {
    query: 'aketon',
  },
};

export const SearchTeachingEmptyState: Story = {
  args: {
    query: 'plate',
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
};
