import type { StorybookConfig } from '@storybook/nextjs-vite';

const config: StorybookConfig = {
  stories: ['../stories/**/*.stories.@(ts|tsx)'],
  // Keep the visual-regression surface dependency-light. Story files are
  // discovered automatically and rendered directly by the configured framework.
  addons: [],
  framework: {
    name: '@storybook/nextjs-vite',
    options: {},
  },
  docs: true,
  staticDirs: ['../public'],
};

export default config;
