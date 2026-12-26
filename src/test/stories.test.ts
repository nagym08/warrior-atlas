import { composeStories, setProjectAnnotations } from '@storybook/react-vite';
import { describe, it } from 'vitest';
import preview from '../../.storybook/preview';

setProjectAnnotations([preview]);

type StoryModule = Parameters<typeof composeStories>[0];

const storyModules = import.meta.glob<StoryModule>('../**/*.stories.{ts,tsx}', {
  eager: true,
});

interface RunnableStory {
  run: () => Promise<void>;
}

if (Object.keys(storyModules).length === 0) {
  throw new Error('No story modules matched ../**/*.stories.{ts,tsx}');
}

for (const [filePath, moduleExports] of Object.entries(storyModules)) {
  const composed = composeStories(moduleExports) as Record<string, RunnableStory>;
  const suiteName = filePath.replace(/^\.\.\/(?:components\/)?/, '');

  describe(`Storybook: ${suiteName}`, () => {
    for (const [storyName, Story] of Object.entries(composed)) {
      it(storyName, async () => {
        await Story.run();
      });
    }
  });
}
