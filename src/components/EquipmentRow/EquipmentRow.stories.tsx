import type { Meta, StoryObj } from '@storybook/react-vite';
import { expect, fn, userEvent, within } from 'storybook/test';
import { KNIGHT_ENGLAND_1217 } from '@/data/knight-england-1217';
import { EquipmentRow } from './EquipmentRow';

function requirePiece(id: string) {
  const piece = KNIGHT_ENGLAND_1217.pieces.find((item) => item.id === id);
  if (!piece) {
    throw new Error(`Missing piece fixture: ${id}`);
  }
  return piece;
}

function requireLayer(id: string) {
  const layer = KNIGHT_ENGLAND_1217.layers.find((item) => item.id === id);
  if (!layer) {
    throw new Error(`Missing layer fixture: ${id}`);
  }
  return layer;
}

const helm = requirePiece('eq_great_helm');
const coif = requirePiece('eq_mail_coif');
const surcoat = requirePiece('eq_surcoat');
const hauberk = requirePiece('eq_mail_hauberk');
const gambeson = requirePiece('eq_gambeson');

const outerLayer = requireLayer('outer');
const middleLayer = requireLayer('middle');
const innerLayer = requireLayer('inner');

const meta: Meta<typeof EquipmentRow> = {
  title: 'Equipment/EquipmentRow',
  component: EquipmentRow,
  parameters: {
    layout: 'padded',
  },
  decorators: [
    (Story) => (
      <ul
        role="tree"
        aria-label="Equipment row preview"
        style={{
          listStyle: 'none',
          margin: 0,
          padding: 8,
          width: 280,
          background: 'var(--surface-1)',
          border: '1px solid var(--border-subtle)',
          borderRadius: 10,
        }}
      >
        <Story />
      </ul>
    ),
  ],
  args: {
    piece: helm,
    layer: outerLayer,
    layerCount: 3,
    zoneLabel: 'Head',
    groupBy: 'zone',
    selected: false,
    hovered: false,
    visibility: 'visible',
    tabIndex: 0,
    variant: 'rail',
    onSelect: fn(),
    onHover: fn(),
    onFocusRow: fn(),
    onKeyDown: fn(),
  },
};

export default meta;
type Story = StoryObj<typeof EquipmentRow>;

export const Default: Story = {
  play: async ({ args, canvasElement }) => {
    const canvas = within(canvasElement);
    const row = canvas.getByRole('treeitem', { name: 'Great helm, outer layer, head' });
    await expect(row).toHaveAttribute('aria-selected', 'false');

    await userEvent.hover(row);
    await expect(args.onHover).toHaveBeenCalledWith('eq_great_helm');

    await userEvent.unhover(row);
    await expect(args.onHover).toHaveBeenLastCalledWith(null);

    await userEvent.click(row);
    await expect(args.onSelect).toHaveBeenCalledWith('eq_great_helm');
  },
};

export const AllStates: Story = {
  render: (args) => (
    <>
      <EquipmentRow {...args} piece={helm} layer={outerLayer} zoneLabel="Head" />
      <EquipmentRow {...args} piece={coif} layer={middleLayer} zoneLabel="Head" hovered />
      <EquipmentRow {...args} piece={hauberk} layer={middleLayer} zoneLabel="Torso" selected />
      <EquipmentRow
        {...args}
        piece={surcoat}
        layer={outerLayer}
        zoneLabel="Torso"
        visibility="hidden"
      />
      <EquipmentRow
        {...args}
        piece={gambeson}
        layer={innerLayer}
        zoneLabel="Torso"
        visibility="auto-hidden"
      />
      <EquipmentRow
        {...args}
        piece={gambeson}
        layer={innerLayer}
        zoneLabel="Torso"
        searchMatch={{
          piece: gambeson,
          matchedField: 'altName',
          matchedText: 'aketon',
          ranges: [{ start: 0, end: 6 }],
        }}
      />
      <EquipmentRow
        {...args}
        piece={hauberk}
        layer={middleLayer}
        zoneLabel="Torso"
        groupBy="layer"
      />
    </>
  ),
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    const selectedRow = canvas.getByRole('treeitem', {
      name: 'Mail hauberk, middle layer, torso',
      selected: true,
    });
    await expect(within(selectedRow).getByText('Selected')).toBeInTheDocument();

    const hiddenRow = canvas.getByRole('treeitem', {
      name: 'Surcoat, outer layer, torso, hidden',
    });
    await expect(within(hiddenRow).getByText('Hidden')).toBeInTheDocument();

    const autoHiddenRow = canvas.getByRole('treeitem', {
      name: 'Gambeson, inner layer, torso, temporarily hidden',
    });
    await expect(within(autoHiddenRow).getByText('Temp. hidden')).toBeInTheDocument();

    const altMatchRow = canvas.getByRole('treeitem', {
      name: 'Gambeson, inner layer, torso, matches aketon',
    });
    await expect(altMatchRow.querySelector('mark')).toHaveTextContent('aketon');
  },
};

export const MobileSheetRow: Story = {
  args: {
    piece: hauberk,
    layer: middleLayer,
    zoneLabel: 'Torso',
    variant: 'sheet',
    selected: true,
  },
  render: (args) => (
    <>
      <EquipmentRow
        {...args}
        piece={helm}
        layer={outerLayer}
        zoneLabel="Head"
        selected={false}
      />
      <EquipmentRow {...args} />
    </>
  ),
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    const unselectedRow = canvas.getByRole('treeitem', {
      name: 'Great helm, outer layer, head',
    });
    await expect(unselectedRow).toHaveAttribute('aria-selected', 'false');
    await expect(unselectedRow.querySelectorAll('svg')).toHaveLength(2);

    const row = canvas.getByRole('treeitem', { name: 'Mail hauberk, middle layer, torso' });
    await expect(row).toHaveAttribute('aria-selected', 'true');
  },
};
