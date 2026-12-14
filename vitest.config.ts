import { configDefaults, defineConfig } from 'vitest/config'
import { WxtVitest } from 'wxt/testing/vitest-plugin'

export default defineConfig({
  plugins: [WxtVitest()],
  test: {
    // `pnpm test:live` runs that file: it fetches word.tips, and the other tests must pass without the network.
    exclude: [...configDefaults.exclude, 'test/live.test.ts'],
  },
})
