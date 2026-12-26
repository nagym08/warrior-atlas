import type { Preview } from '@storybook/react-vite';
import '../src/styles/tokens.css';
import '../src/styles/global.css';

const preview: Preview = {
  parameters: {
    controls: {
      matchers: {
        color: /(background|color)$/i,
        date: /Date$/i,
      },
    },
    backgrounds: {
      options: {
        warmStone: { name: 'Warm Stone (surface.1)', value: '#1B1815' },
        warmStoneElevated: { name: 'Warm Stone (surface.2)', value: '#26221E' },
        studioCanvas: { name: 'Studio Canvas', value: '#2E2924' },
      },
    },
  },
  initialGlobals: {
    backgrounds: { value: 'warmStone' },
  },
};

export default preview;
