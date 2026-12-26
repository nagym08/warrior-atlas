import type { Meta, StoryObj } from '@storybook/react-vite';
import { useState } from 'react';
import { expect, fn, userEvent, within } from 'storybook/test';
import type { GroupByMode } from '@/types/warrior';
import { GroupBySwitch, type GroupBySwitchProps } from './GroupBySwitch';

function ControlledGroupBySwitch(
  props: Omit<GroupBySwitchProps, 'onChange'> & {
    onChangeSpy?: (value: GroupByMode) => void;
  },
) {
  const [value, setValue] = useState<GroupByMode>(props.value);

  return (
    <GroupBySwitch
      {...props}
      value={value}
      onChange={(next) => {
        setValue(next);
        props.onChangeSpy?.(next);
      }}
    />
  );
}

const meta: Meta<typeof GroupBySwitch> = {
  title: 'Equipment/GroupBySwitch',
  component: GroupBySwitch,
  parameters: {
    layout: 'centered',
  },
  args: {
    value: 'zone',
    variant: 'rail',
    onChange: fn(),
  },
};

export default meta;
type Story = StoryObj<typeof GroupBySwitch>;

export const ZoneSelected: Story = {
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await expect(canvas.getByRole('group', { name: 'Group equipment by' })).toBeInTheDocument();
    await expect(canvas.getByRole('button', { name: 'Zone' })).toHaveAttribute('aria-pressed', 'true');
    await expect(canvas.getByRole('button', { name: 'Layer' })).toHaveAttribute('aria-pressed', 'false');
  },
};

export const LayerSelected: Story = {
  args: {
    value: 'layer',
  },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await expect(canvas.getByRole('button', { name: 'Zone' })).toHaveAttribute('aria-pressed', 'false');
    await expect(canvas.getByRole('button', { name: 'Layer' })).toHaveAttribute('aria-pressed', 'true');
  },
};

export const InteractiveToggle: Story = {
  render: (args) => (
    <ControlledGroupBySwitch
      key={args.value}
      value={args.value}
      variant={args.variant}
      ariaLabel={args.ariaLabel}
      onChangeSpy={args.onChange}
    />
  ),
  play: async ({ args, canvasElement }) => {
    const canvas = within(canvasElement);
    const zoneBtn = canvas.getByRole('button', { name: 'Zone' });
    const layerBtn = canvas.getByRole('button', { name: 'Layer' });

    await userEvent.click(layerBtn);
    await expect(args.onChange).toHaveBeenCalledWith('layer');
    await expect(layerBtn).toHaveAttribute('aria-pressed', 'true');
    await expect(zoneBtn).toHaveAttribute('aria-pressed', 'false');

    await userEvent.click(zoneBtn);
    await expect(args.onChange).toHaveBeenCalledWith('zone');
    await expect(zoneBtn).toHaveAttribute('aria-pressed', 'true');
    await expect(layerBtn).toHaveAttribute('aria-pressed', 'false');
  },
};

export const MobileSheetVariant: Story = {
  args: {
    variant: 'sheet',
  },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await expect(canvas.getByRole('button', { name: 'Zone' })).toHaveAttribute('aria-pressed', 'true');
  },
};
