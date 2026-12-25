import { mergeConfig, defineConfig } from 'vitest/config'
import viteConfig from './vite.config.ts'

export default mergeConfig(viteConfig, defineConfig({
  test: {
    environment: 'node',
    include: ['tests/firestore.skill-sets.rules.spec.ts', 'tests/firestore.sharing.rules.spec.ts'],
    fileParallelism: false,
  },
}))
