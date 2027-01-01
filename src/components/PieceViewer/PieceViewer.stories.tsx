import type { Meta, StoryObj } from '@storybook/react-vite';
import { expect, fn, userEvent, waitFor, within } from 'storybook/test';
import { KNIGHT_ENGLAND_1217 } from '@/data/knight-england-1217';
import { PieceViewer } from './PieceViewer';

const greatHelm = KNIGHT_ENGLAND_1217.pieces[0];
const surcoat = KNIGHT_ENGLAND_1217.pieces[3];
const unmodeledHauberk = {
  ...KNIGHT_ENGLAND_1217.pieces[4],
  model: undefined,
};
const modeledPieces = KNIGHT_ENGLAND_1217.pieces.filter((piece) =>
  Boolean(piece.model),
);

const meta = {
  title: 'Viewport/PieceViewer',
  component: PieceViewer,
  parameters: {
    layout: 'fullscreen',
    backgrounds: { default: 'studioCanvas' },
  },
  decorators: [
    (Story) => (
      <div style={{ width: '100vw', height: '100vh' }}>
        <Story />
      </div>
    ),
  ],
  args: {
    modeledPieces,
    onSelectPiece: fn(),
    onViewAction: fn(),
  },
} satisfies Meta<typeof PieceViewer>;

export default meta;
type Story = StoryObj<typeof meta>;

export const EmptyPrompt: Story = {
  args: {
    piece: null,
  },
  play: async ({ canvasElement, args }) => {
    const canvas = within(canvasElement);

    expect(
      canvas.getByRole('heading', { name: 'Select a piece to inspect' }),
    ).toBeInTheDocument();

    const inspectButton = canvas.getByRole('button', {
      name: 'Inspect Great helm',
    });
    await userEvent.click(inspectButton);
    expect(args.onSelectPiece).toHaveBeenCalledWith('eq_great_helm');
  },
};

export const ComingSoon: Story = {
  args: {
    piece: unmodeledHauberk,
    zoneLabel: 'Torso',
    layerLabel: 'Middle',
  },
  play: async ({ canvasElement, args }) => {
    const canvas = within(canvasElement);

    expect(canvas.getByText('Torso · Middle layer')).toBeInTheDocument();
    expect(
      canvas.getByRole('heading', { name: 'Mail hauberk' }),
    ).toBeInTheDocument();
    expect(
      canvas.getByText(/3D model coming soon for Mail hauberk/i),
    ).toBeInTheDocument();

    const inspectButton = canvas.getByRole('button', {
      name: 'Inspect Great helm',
    });
    await userEvent.click(inspectButton);
    expect(args.onSelectPiece).toHaveBeenCalledWith('eq_great_helm');
  },
};

export const GreatHelmStudio: Story = {
  args: {
    piece: greatHelm,
    zoneLabel: 'Head',
    layerLabel: 'Outer',
  },
  play: async ({ canvasElement, args }) => {
    const canvas = within(canvasElement);
    const stage = canvas.queryByRole('button', {
      name: /3D view of Great helm/i,
    });

    if (!stage) {
      expect(
        canvas.getByText(/WebGL 2 is unavailable in this environment/i),
      ).toBeInTheDocument();
      return;
    }

    await waitFor(
      () => {
        expect(canvas.queryByTestId('piece-loading')).not.toBeInTheDocument();
      },
      { timeout: 10000 },
    );

    stage.focus();
    expect(stage).toHaveFocus();

    await userEvent.keyboard('{ArrowRight}');
    expect(args.onViewAction).toHaveBeenCalledWith('orbit-right');
    expect(canvas.getByRole('status')).toHaveTextContent('Rotated right');

    await userEvent.keyboard('{ArrowDown}');
    expect(args.onViewAction).toHaveBeenCalledWith('orbit-down');
    expect(canvas.getByRole('status')).toHaveTextContent('Tilted down');

    await userEvent.keyboard('+');
    expect(args.onViewAction).toHaveBeenCalledWith('zoom-in');
    expect(canvas.getByRole('status')).toHaveTextContent('Zoomed in');

    await userEvent.keyboard('-');
    expect(args.onViewAction).toHaveBeenCalledWith('zoom-out');
    expect(canvas.getByRole('status')).toHaveTextContent('Zoomed out');

    await userEvent.keyboard('r');
    expect(args.onViewAction).toHaveBeenCalledWith('reset');
    expect(canvas.getByRole('status')).toHaveTextContent('View reset');
  },
};

export const GreatHelmReducedMotion: Story = {
  args: {
    piece: greatHelm,
    zoneLabel: 'Head',
    layerLabel: 'Outer',
    reducedMotion: true,
  },
  play: async ({ canvasElement, args }) => {
    const canvas = within(canvasElement);
    const stage = canvas.queryByRole('button', {
      name: /3D view of Great helm/i,
    });

    if (!stage) {
      expect(
        canvas.getByText(/WebGL 2 is unavailable in this environment/i),
      ).toBeInTheDocument();
      return;
    }

    await waitFor(
      () => {
        expect(canvas.queryByTestId('piece-loading')).not.toBeInTheDocument();
      },
      { timeout: 10000 },
    );

    stage.focus();

    await userEvent.keyboard('{ArrowLeft}');
    expect(args.onViewAction).toHaveBeenCalledWith('orbit-left');

    await userEvent.keyboard('R');
    expect(args.onViewAction).toHaveBeenCalledWith('reset');
    expect(canvas.getByRole('status')).toHaveTextContent('View reset');
  },
};

export const SurcoatStudio: Story = {
  args: {
    piece: surcoat,
    zoneLabel: 'Torso',
    layerLabel: 'Outer',
  },
  play: async ({ canvasElement, args }) => {
    const canvas = within(canvasElement);
    const stage = canvas.queryByRole('button', {
      name: /3D view of Surcoat/i,
    });

    if (!stage) {
      expect(
        canvas.getByText(/WebGL 2 is unavailable in this environment/i),
      ).toBeInTheDocument();
      return;
    }

    await waitFor(
      () => {
        expect(canvas.queryByTestId('piece-loading')).not.toBeInTheDocument();
      },
      { timeout: 10000 },
    );

    stage.focus();
    await userEvent.keyboard('{ArrowRight}');
    expect(args.onViewAction).toHaveBeenCalledWith('orbit-right');
  },
};
