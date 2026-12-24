import type { Meta, StoryObj } from '@storybook/react-vite';
import { expect, within } from 'storybook/test';
import { IconName } from '@/types/icon';
import { ZoneIcon } from './ZoneIcon';

const meta: Meta<typeof ZoneIcon> = {
  title: 'Equipment/ZoneIcon',
  component: ZoneIcon,
  parameters: {
    layout: 'centered',
  },
  argTypes: {
    icon: {
      control: 'select',
      options: Object.values(IconName),
    },
  },
  args: {
    icon: IconName.Head,
    size: 22,
  },
};

export default meta;
type Story = StoryObj<typeof ZoneIcon>;

export const SingleIcon: Story = {
  play: async ({ canvasElement }) => {
    const svg = canvasElement.querySelector('svg');
    await expect(svg).not.toBeNull();
    await expect(svg).toHaveAttribute('aria-hidden', 'true');
    await expect(svg).toHaveAttribute('width', '22');
    await expect(svg).toHaveAttribute('height', '22');
  },
};

export const AllZones: Story = {
  render: () => (
    <div style={{ display: 'flex', gap: 24, alignItems: 'center', color: 'var(--text-secondary)' }}>
      {(
        [
          [IconName.Head, 'Head'],
          [IconName.Torso, 'Torso'],
          [IconName.Legs, 'Legs'],
          [IconName.Held, 'Held & worn'],
        ] as const
      ).map(([icon, label]) => (
        <span key={icon} style={{ display: 'inline-flex', gap: 8, alignItems: 'center' }}>
          <ZoneIcon icon={icon} size={22} /> {label}
        </span>
      ))}
    </div>
  ),
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await expect(canvas.getByText('Head')).toBeInTheDocument();
    await expect(canvas.getByText('Torso')).toBeInTheDocument();
    await expect(canvas.getByText('Legs')).toBeInTheDocument();
    await expect(canvas.getByText('Held & worn')).toBeInTheDocument();

    const svgs = canvasElement.querySelectorAll('svg');
    await expect(svgs).toHaveLength(4);
    for (const svg of svgs) {
      await expect(svg).toHaveAttribute('aria-hidden', 'true');
      await expect(svg).toHaveAttribute('width', '22');
    }
  },
};
