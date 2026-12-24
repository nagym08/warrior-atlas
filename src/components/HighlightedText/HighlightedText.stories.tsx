import type { Meta, StoryObj } from '@storybook/react-vite';
import { expect } from 'storybook/test';
import { HighlightedText } from './HighlightedText';

const meta: Meta<typeof HighlightedText> = {
  title: 'Equipment/HighlightedText',
  component: HighlightedText,
  parameters: {
    layout: 'centered',
  },
  args: {
    text: 'Great helm',
    ranges: [{ start: 6, end: 10 }],
  },
};

export default meta;
type Story = StoryObj<typeof HighlightedText>;

export const SingleRange: Story = {
  play: async ({ canvasElement }) => {
    const marks = canvasElement.querySelectorAll('mark');
    await expect(marks).toHaveLength(1);
    await expect(marks[0]).toHaveTextContent('helm');
    await expect(canvasElement).toHaveTextContent('Great helm');
  },
};

export const MultipleRanges: Story = {
  args: {
    text: 'Sword & belt',
    ranges: [
      { start: 0, end: 5 },
      { start: 8, end: 12 },
    ],
  },
  play: async ({ canvasElement }) => {
    const marks = canvasElement.querySelectorAll('mark');
    await expect(marks).toHaveLength(2);
    await expect(marks[0]).toHaveTextContent('Sword');
    await expect(marks[1]).toHaveTextContent('belt');
  },
};

export const NoRanges: Story = {
  args: {
    text: 'Mail hauberk',
    ranges: [],
  },
  play: async ({ canvasElement }) => {
    await expect(canvasElement.querySelectorAll('mark')).toHaveLength(0);
    await expect(canvasElement).toHaveTextContent('Mail hauberk');
  },
};

export const UnsortedAndOverlappingRanges: Story = {
  args: {
    text: 'Sword & belt',
    ranges: [
      { start: 8, end: 12 },
      { start: 0, end: 5 },
      { start: 3, end: 7 },
    ],
  },
  play: async ({ canvasElement }) => {
    await expect(canvasElement).toHaveTextContent('Sword & belt');
    const marks = Array.from(canvasElement.querySelectorAll('mark')).map(
      (node) => node.textContent,
    );
    await expect(marks).toEqual(['Sword &', 'belt']);
  },
};
