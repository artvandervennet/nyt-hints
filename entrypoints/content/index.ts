// Puts the panel on NYT game pages, in a shadow root: the page's styles can't reach the panel, and the panel's can't reach the page.

import './style.css'
import { createApp } from 'vue'
import { PAGE_ROOT } from '@/composables/popOut'
import App from './App.vue'

export default defineContentScript({
  matches: [
    'https://www.nytimes.com/games/*',
    'https://www.nytimes.com/crosswords/*',
    'https://www.nytimes.com/puzzles/*',
    'https://www.nytimes.com/athletic/connections-sports-edition*',
  ],
  runAt: 'document_idle',
  // The stylesheet goes in the shadow root and not on the page.
  cssInjectionMode: 'ui',

  async main(ctx) {
    const ui = await createShadowRootUi(ctx, {
      name: 'nyt-hints-panel',
      position: 'inline',
      anchor: 'html',
      // style.css resets the host itself, and sets the panel's font and colours there.
      inheritStyles: true,
      // A key pressed on one of the panel's buttons must not reach the game as a guess.
      isolateEvents: true,
      onMount(container, shadow, host) {
        // A click in the panel must not take the keyboard from the game.
        host.addEventListener('mousedown', event => event.preventDefault())
        const app = createApp(App)
        app.provide(PAGE_ROOT, { shadow, container })
        app.mount(container)
        return app
      },
      onRemove: app => app?.unmount(),
    })
    ui.mount()
  },
})
