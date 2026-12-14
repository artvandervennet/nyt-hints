import { defineConfig } from 'wxt'

export default defineConfig({
  modules: ['@wxt-dev/module-vue'],
  // dist/nyt-games-hints.xpi is the file on the release page. Its name has no version in it, so the link to the latest one stays the same.
  outDir: 'dist',
  zip: {
    artifactTemplate: 'nyt-games-hints.xpi',
    // addons.mozilla.org signs the release file, and asks for the source of bundled code even for an add-on it doesn't list.
    zipSources: true,
    sourcesTemplate: 'nyt-games-hints-sources.zip',
  },
  // Firefox still runs Manifest V2 in full, and in V3 a content script can't be given word.tips up front.
  manifestVersion: 2,
  manifest: {
    name: 'NYT Games Hints',
    description: 'Shows word.tips hints and answers in a panel on New York Times game pages.',
    browser_specific_settings: {
      gecko: {
        id: '@nyt-games-hints.local',
        strict_min_version: '121.0',
        // Firefox asks every new extension to say what it collects.
        data_collection_permissions: { required: ['none'] },
      },
    },
    icons: { 48: 'icon.svg', 96: 'icon.svg' },
    permissions: ['storage', 'https://word.tips/*'],
  },
})
