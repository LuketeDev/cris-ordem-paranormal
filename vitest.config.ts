import { fileURLToPath } from 'node:url'
import { mergeConfig, defineConfig, configDefaults } from 'vitest/config'
import viteConfig from './vite.config.ts'

export default mergeConfig(
  viteConfig,
  defineConfig({
    test: {
      environment: 'jsdom',
      exclude: [...configDefaults.exclude, 'e2e/**', 'tests/firestore.rules.spec.ts', 'tests/firestore.skill-sets.rules.spec.ts', 'tests/firestore.sharing.rules.spec.ts', 'tests/storage.rules.spec.ts'],
      root: fileURLToPath(new URL('./', import.meta.url)),
    },
  }),
)
