import type { Meta, StoryObj } from '@storybook/react-vite';
import { useRef, useState } from 'react';
import { expect, fn, userEvent, within } from 'storybook/test';
import { EquipmentSearch, type EquipmentSearchProps } from './EquipmentSearch';

function ControlledSearch(
  props: Omit<EquipmentSearchProps, 'value' | 'onChange' | 'hasQuery' | 'inputRef'> & {
    initialValue?: string;
    onChangeSpy?: (value: string) => void;
  },
) {
  const [value, setValue] = useState(props.initialValue ?? '');
  const inputRef = useRef<HTMLInputElement | null>(null);
  const hasQuery = value.trim().length > 0;

  return (
    <EquipmentSearch
      {...props}
      value={value}
      hasQuery={hasQuery}
      inputRef={inputRef}
      onChange={(next) => {
        setValue(next);
        props.onChangeSpy?.(next);
      }}
    />
  );
}

const meta: Meta<typeof EquipmentSearch> = {
  title: 'Equipment/EquipmentSearch',
  component: EquipmentSearch,
  parameters: {
    layout: 'padded',
  },
  decorators: [
    (Story) => (
      <div
        style={{
          width: 280,
          padding: '12px 0',
          background: 'var(--surface-1)',
          border: '1px solid var(--border-subtle)',
          borderRadius: 10,
        }}
      >
        <Story />
      </div>
    ),
  ],
  args: {
    value: '',
    resultCount: 10,
    hasQuery: false,
    showShortcutHint: true,
    variant: 'rail',
    onChange: fn(),
    onMoveToResults: fn(),
    onSelectFirstResult: fn(),
  },
};

export default meta;
type Story = StoryObj<typeof EquipmentSearch>;

export const EmptyWithShortcutHint: Story = {
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    const input = canvas.getByRole('searchbox', { name: 'Search equipment' });
    await expect(input).toHaveValue('');
    await expect(canvas.getByText('/')).toBeInTheDocument();
    await expect(canvas.queryByRole('button', { name: 'Clear search' })).not.toBeInTheDocument();
  },
};

export const ActiveQueryWithResults: Story = {
  args: {
    value: 'mail',
    resultCount: 3,
    hasQuery: true,
  },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await expect(canvas.getByRole('status')).toHaveTextContent('3 results');
    await expect(canvas.getByRole('button', { name: 'Clear search' })).toBeInTheDocument();
  },
};

export const TypingAndKeyboardShortcuts: Story = {
  render: (args) => (
    <ControlledSearch
      resultCount={2}
      showShortcutHint={args.showShortcutHint}
      variant={args.variant}
      onMoveToResults={args.onMoveToResults}
      onSelectFirstResult={args.onSelectFirstResult}
      onChangeSpy={args.onChange}
    />
  ),
  play: async ({ args, canvasElement }) => {
    const canvas = within(canvasElement);
    const input = canvas.getByRole('searchbox', { name: 'Search equipment' });

    await userEvent.click(input);
    await userEvent.type(input, 'mail');
    await expect(input).toHaveValue('mail');
    await expect(canvas.getByRole('status')).toHaveTextContent('2 results');

    await userEvent.keyboard('{ArrowDown}');
    await expect(args.onMoveToResults).toHaveBeenCalledTimes(1);

    await userEvent.keyboard('{Enter}');
    await expect(args.onSelectFirstResult).toHaveBeenCalledTimes(1);

    // First Escape clears query while keeping focus
    await userEvent.keyboard('{Escape}');
    await expect(input).toHaveValue('');
    await expect(input).toHaveFocus();

    // Second Escape leaves the field
    await userEvent.keyboard('{Escape}');
    await expect(input).not.toHaveFocus();
  },
};

export const MobileSheetVariant: Story = {
  args: {
    variant: 'sheet',
  },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await expect(canvas.getByRole('searchbox', { name: 'Search equipment' })).toBeInTheDocument();
    await expect(canvas.queryByText('/')).not.toBeInTheDocument();
  },
};
