import { composeStories, setProjectAnnotations } from '@storybook/react-vite';
import { describe, it } from 'vitest';
import preview from '../../.storybook/preview';

setProjectAnnotations([preview]);

type StoryModule = Parameters<typeof composeStories>[0];

const storyModules = import.meta.glob<StoryModule>('../components/**/*.stories.tsx', {
  eager: true,
});

interface RunnableStory {
  run: () => Promise<void>;
}

for (const [filePath, moduleExports] of Object.entries(storyModules)) {
  const composed = composeStories(moduleExports) as Record<string, RunnableStory>;
  const suiteName = filePath.replace(/^\.\.\/components\//, '');

  describe(`Storybook: ${suiteName}`, () => {
    for (const [storyName, Story] of Object.entries(composed)) {
      it(storyName, async () => {
        await Story.run();
      });
    }
  });
}
