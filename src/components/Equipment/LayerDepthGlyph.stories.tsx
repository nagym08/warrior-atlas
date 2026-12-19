import type { Meta, StoryObj } from '@storybook/react-vite';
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
};
