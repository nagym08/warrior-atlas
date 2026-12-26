import type { Meta, StoryObj } from '@storybook/react-vite';
import { expect, fn, userEvent, within } from 'storybook/test';
import { KNIGHT_ENGLAND_1217 } from '@/data/knight-england-1217';
import { searchEquipment } from '@/state/search';
import { EquipmentList } from './EquipmentList';

const fullResult = searchEquipment(
  KNIGHT_ENGLAND_1217.pieces,
  '',
  KNIGHT_ENGLAND_1217.laterTerms,
);

const mailResult = searchEquipment(
  KNIGHT_ENGLAND_1217.pieces,
  'mail',
  KNIGHT_ENGLAND_1217.laterTerms,
);

const plateResult = searchEquipment(
  KNIGHT_ENGLAND_1217.pieces,
  'plate',
  KNIGHT_ENGLAND_1217.laterTerms,
);

const meta: Meta<typeof EquipmentList> = {
  title: 'Equipment/EquipmentList',
  component: EquipmentList,
  parameters: {
    layout: 'padded',
  },
  decorators: [
    (Story) => (
      <div
        style={{
          width: 280,
          height: 520,
          display: 'flex',
          flexDirection: 'column',
          background: 'var(--surface-1)',
          border: '1px solid var(--border-subtle)',
          borderRadius: 10,
          overflow: 'hidden',
        }}
      >
        <Story />
      </div>
    ),
  ],
  args: {
    zones: KNIGHT_ENGLAND_1217.zones,
    layers: KNIGHT_ENGLAND_1217.layers,
    searchResult: fullResult,
    groupBy: 'zone',
    selectedPieceId: null,
    hoveredPieceId: null,
    onSelectPiece: fn(),
    onHoverPiece: fn(),
    onClearQuery: fn(),
  },
};

export default meta;
type Story = StoryObj<typeof EquipmentList>;

export const GroupedByZone: Story = {
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    const tree = canvas.getByRole('tree', { name: 'Equipment list' });
    const headGroup = within(tree).getByRole('treeitem', { name: 'Head, 3 pieces' });
    await expect(headGroup).toHaveAttribute('aria-expanded', 'true');

    const headList = within(tree).getByRole('group', { name: 'Head' });
    const headItems = within(headList).getAllByRole('treeitem');
    await expect(headItems).toHaveLength(3);
    await expect(headItems[0]).toHaveAccessibleName('Great helm, outer layer, head');
    await expect(headItems[1]).toHaveAccessibleName('Mail coif, middle layer, head');
    await expect(headItems[2]).toHaveAccessibleName('Arming cap, inner layer, head');
  },
};

export const GroupedByLayer: Story = {
  args: {
    groupBy: 'layer',
    selectedPieceId: 'eq_mail_hauberk',
  },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await expect(canvas.getByRole('treeitem', { name: 'Outer layer, 4 pieces' })).toBeInTheDocument();
    await expect(canvas.getByRole('treeitem', { name: 'Middle layer, 3 pieces' })).toBeInTheDocument();
    await expect(canvas.getByRole('treeitem', { name: 'Inner layer, 3 pieces' })).toBeInTheDocument();
    await expect(
      canvas.getByRole('treeitem', { name: 'Mail hauberk, middle layer, torso' }),
    ).toHaveAttribute('aria-selected', 'true');
  },
};

export const FilteredSearchResults: Story = {
  args: {
    searchResult: mailResult,
  },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await expect(canvas.queryByText('Held & worn')).not.toBeInTheDocument();
    await expect(canvas.getByText('Head')).toBeInTheDocument();
    await expect(canvas.getByText('Torso')).toBeInTheDocument();
    await expect(canvas.getByText('Legs')).toBeInTheDocument();
    await expect(canvasElement.querySelectorAll('mark')).toHaveLength(3);

    const headGroup = canvas.getByRole('treeitem', { name: 'Head, 1 piece' });
    await userEvent.click(headGroup);
    await expect(headGroup).toHaveAttribute('aria-expanded', 'true');
    await expect(canvas.getByText('coif', { exact: false })).toBeInTheDocument();
  },
};

export const TeachingEmptyState: Story = {
  args: {
    searchResult: plateResult,
  },
  play: async ({ args, canvasElement }) => {
    const canvas = within(canvasElement);
    await expect(
      canvas.getByText(/Plate armour came after this knight’s time \(c\. 1217\)\./i),
    ).toBeInTheDocument();
    await userEvent.click(canvas.getByRole('button', { name: 'Show all equipment' }));
    await expect(args.onClearQuery).toHaveBeenCalledTimes(1);
  },
};

export const KeyboardTreeNavigation: Story = {
  play: async ({ args, canvasElement }) => {
    const canvas = within(canvasElement);
    const helm = canvas.getByRole('treeitem', { name: 'Great helm, outer layer, head' });
    helm.focus();
    await expect(args.onHoverPiece).toHaveBeenCalledWith('eq_great_helm');

    await userEvent.keyboard('{ArrowDown}');
    const coif = canvas.getByRole('treeitem', { name: 'Mail coif, middle layer, head' });
    await expect(coif).toHaveFocus();

    await userEvent.keyboard('{Enter}');
    await expect(args.onSelectPiece).toHaveBeenCalledWith('eq_mail_coif');

    await userEvent.keyboard('{ArrowLeft}');
    const headGroup = canvas.getByRole('treeitem', { name: 'Head, 3 pieces' });
    await expect(headGroup).toHaveFocus();

    await userEvent.keyboard('{ArrowLeft}');
    await expect(headGroup).toHaveAttribute('aria-expanded', 'false');
    await expect(canvas.queryByText('Great helm')).not.toBeInTheDocument();

    await userEvent.keyboard('{ArrowRight}');
    await expect(headGroup).toHaveAttribute('aria-expanded', 'true');
    await expect(canvas.getByText('Great helm')).toBeInTheDocument();

    headGroup.blur();
    await expect(args.onHoverPiece).toHaveBeenLastCalledWith(null);
  },
};

export const MobileSheetVariant: Story = {
  args: {
    variant: 'sheet',
  },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await expect(
      canvas.getByRole('treeitem', { name: 'Great helm, outer layer, head' }),
    ).toBeInTheDocument();
  },
};
