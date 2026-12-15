// The panel in a window of its own, made with Document Picture-in-Picture. The page can't draw outside its own window,
// so this is how the panel gets out of a small browser window: the player can drag this one anywhere on the screen,
// and it stays on top of the game.

import { shallowRef } from 'vue'
import type { InjectionKey } from 'vue'

interface PictureInPicture {
  requestWindow: (options?: { width?: number, height?: number }) => Promise<Window>
}

/** Where the panel lives on the NYT page: the content script's shadow root, and the element the app is mounted in. */
export interface PageRoot {
  shadow: ShadowRoot
  container: HTMLElement
}

export const PAGE_ROOT: InjectionKey<PageRoot> = Symbol('page root')

function pictureInPicture(): PictureInPicture | undefined {
  return (window as Window & { documentPictureInPicture?: PictureInPicture }).documentPictureInPicture
}

/**
 * @param onClosed Runs when the window is gone. `toPage` is true when the player asked for the panel back on the page,
 * and false when they closed the window.
 */
export function usePopOut(root: PageRoot, onClosed: (toPage: boolean) => void) {
  /** The element in the window that the panel goes in, or null while the panel is on the page. */
  const target = shallowRef<HTMLElement | null>(null)
  const supported = !!pictureInPicture()
  let popup: Window | null = null
  let toPage = false

  async function open(size: { width: number, height: number }, title: string) {
    const api = pictureInPicture()
    if (!api || popup) return
    // The browser opens the window only shortly after a click or a press, so nothing is awaited before this.
    let win: Window
    try {
      win = await api.requestWindow(size)
    }
    catch {
      // Too long since the press, as after a slow drag. The panel stays on the page, and ↗ still works.
      return
    }
    popup = win
    toPage = false
    const doc = win.document
    doc.title = title
    doc.body.style.margin = '0'
    // A shadow root like the one on the page, so style.css applies as it is, :host rules included.
    const host = doc.createElement('nyt-hints-panel')
    const shadow = host.attachShadow({ mode: 'open' })
    const style = doc.createElement('style')
    style.textContent = [...root.shadow.querySelectorAll('style')].map(sheet => sheet.textContent).join('\n')
    const mount = doc.createElement('div')
    shadow.append(style, mount)
    doc.body.append(host)
    // A click in this window takes the keyboard from the game. Hand it back, so the player can keep typing.
    doc.addEventListener('pointerup', () => window.focus())
    win.addEventListener('pagehide', () => {
      popup = null
      target.value = null
      onClosed(toPage)
    }, { once: true })
    target.value = mount
  }

  function close(backToPage: boolean) {
    if (!popup) return
    toPage = backToPage
    popup.close()
  }

  return { supported, target, open, close }
}
