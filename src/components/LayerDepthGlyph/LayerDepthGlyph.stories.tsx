import type { Meta, StoryObj } from '@storybook/react-vite';
import { expect, within } from 'storybook/test';
import { LayerDepthGlyph } from './LayerDepthGlyph';

const meta: Meta<typeof LayerDepthGlyph> = {
  title: 'Equipment/LayerDepthGlyph',
  component: LayerDepthGlyph,
  parameters: {
    layout: 'centered',
  },
  args: {
    depth: 0,
    layerCount: 3,
    size: 24,
    tone: 'default',
  },
};

export default meta;
type Story = StoryObj<typeof LayerDepthGlyph>;

export const ThreeLayers: Story = {
  render: () => (
    <div style={{ display: 'flex', gap: 28, alignItems: 'center', color: 'var(--text-secondary)' }}>
      <span style={{ display: 'inline-flex', gap: 8, alignItems: 'center' }}>
        <LayerDepthGlyph depth={0} layerCount={3} size={24} /> Outer
      </span>
      <span style={{ display: 'inline-flex', gap: 8, alignItems: 'center' }}>
        <LayerDepthGlyph depth={1} layerCount={3} size={24} /> Middle
      </span>
      <span style={{ display: 'inline-flex', gap: 8, alignItems: 'center' }}>
        <LayerDepthGlyph depth={2} layerCount={3} size={24} /> Inner
      </span>
    </div>
  ),
  play: async ({ canvasElement }) => {
    const svgs = canvasElement.querySelectorAll('svg');
    await expect(svgs).toHaveLength(3);
    for (const svg of svgs) {
      await expect(svg.querySelectorAll('circle')).toHaveLength(3);
      await expect(svg).toHaveAttribute('aria-hidden', 'true');
    }
  },
};

export const FourLayersDataDriven: Story = {
  render: () => (
    <div style={{ display: 'flex', gap: 24, alignItems: 'center', color: 'var(--text-secondary)' }}>
      {['Over', 'Outer', 'Mid', 'Base'].map((label, depth) => (
        <span key={label} style={{ display: 'inline-flex', gap: 8, alignItems: 'center' }}>
          <LayerDepthGlyph depth={depth} layerCount={4} size={24} /> {label}
        </span>
      ))}
    </div>
  ),
  play: async ({ canvasElement }) => {
    const svgs = canvasElement.querySelectorAll('svg');
    await expect(svgs).toHaveLength(4);
    for (const svg of svgs) {
      await expect(svg.querySelectorAll('circle')).toHaveLength(4);
    }
  },
};

export const InvertedOnAccent: Story = {
  render: () => (
    <div
      style={{
        display: 'inline-flex',
        gap: 16,
        padding: '10px 16px',
        borderRadius: 999,
        background: 'var(--accent)',
        color: 'var(--text-on-accent)',
      }}
    >
      <LayerDepthGlyph depth={0} layerCount={3} size={20} tone="inverted" />
      <LayerDepthGlyph depth={1} layerCount={3} size={20} tone="inverted" />
      <LayerDepthGlyph depth={2} layerCount={3} size={20} tone="inverted" />
    </div>
  ),
  play: async ({ canvasElement }) => {
    const svgs = canvasElement.querySelectorAll('svg');
    await expect(svgs).toHaveLength(3);
    await expect(svgs[0].querySelector('circle')).toHaveAttribute(
      'stroke',
      'var(--text-on-accent)',
    );
  },
};

export const FiveLayersNoOverlap: Story = {
  args: {
    depth: 3,
    layerCount: 5,
    size: 24,
  },
  play: async ({ canvasElement }) => {
    const circles = Array.from(canvasElement.querySelectorAll('circle'));
    await expect(circles).toHaveLength(5);

    for (let i = 0; i < circles.length - 1; i += 1) {
      const outer = circles[i];
      const inner = circles[i + 1];
      const outerRadius = Number(outer.getAttribute('r'));
      const outerHalfStroke = Number(outer.getAttribute('stroke-width') ?? 0) / 2;
      const innerRadius = Number(inner.getAttribute('r'));
      const innerHalfStroke = Number(inner.getAttribute('stroke-width') ?? 0) / 2;

      await expect(outerRadius - outerHalfStroke).toBeGreaterThan(
        innerRadius + innerHalfStroke,
      );
    }
  },
};

export const StandaloneAccessible: Story = {
  args: {
    depth: 1,
    layerCount: 3,
    size: 24,
    label: 'Middle layer',
  },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    const img = canvas.getByRole('img', { name: 'Middle layer' });
    await expect(img).not.toHaveAttribute('aria-hidden');
  },
};
