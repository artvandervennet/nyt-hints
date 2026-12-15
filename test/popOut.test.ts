// @vitest-environment happy-dom

import { afterEach, expect, test, vi } from 'vitest'
import { usePopOut } from '@/composables/popOut'

/** A stand-in for the window Document Picture-in-Picture opens: a document of its own, and `pagehide` on close. */
function fakeWindow() {
  const events = new EventTarget()
  return Object.assign(events, {
    document: document.implementation.createHTMLDocument(''),
    close: () => events.dispatchEvent(new Event('pagehide')),
  }) as unknown as Window
}

function pageRoot() {
  const host = document.createElement('div')
  const shadow = host.attachShadow({ mode: 'open' })
  const style = document.createElement('style')
  style.textContent = '.panel { color: red; }'
  const container = document.createElement('div')
  shadow.append(style, container)
  return { shadow, container }
}

afterEach(() => {
  delete (window as { documentPictureInPicture?: unknown }).documentPictureInPicture
})

test('without Document Picture-in-Picture the panel can\'t pop out', async () => {
  const popOut = usePopOut(pageRoot(), () => {})
  expect(popOut.supported).toBe(false)
  await popOut.open({ width: 348, height: 600 }, 'Wordle hints')
  expect(popOut.target.value).toBeNull()
})

test('the window gets the panel\'s stylesheet in a shadow root, and a place for the panel', async () => {
  const win = fakeWindow()
  const requestWindow = vi.fn(async () => win)
  Object.assign(window, { documentPictureInPicture: { requestWindow } })
  const popOut = usePopOut(pageRoot(), () => {})
  expect(popOut.supported).toBe(true)

  await popOut.open({ width: 348, height: 600 }, 'Wordle hints')
  expect(requestWindow).toHaveBeenCalledWith({ width: 348, height: 600 })
  expect(win.document.title).toBe('Wordle hints')
  const host = win.document.querySelector('nyt-hints-panel')!
  expect(host.shadowRoot!.querySelector('style')!.textContent).toContain('.panel { color: red; }')
  expect(popOut.target.value?.getRootNode()).toBe(host.shadowRoot)
})

test('putting the panel back and closing the window are told apart', async () => {
  Object.assign(window, { documentPictureInPicture: { requestWindow: async () => fakeWindow() } })
  const closed: boolean[] = []
  const popOut = usePopOut(pageRoot(), toPage => closed.push(toPage))

  await popOut.open({ width: 348, height: 600 }, 'Wordle hints')
  popOut.close(true)
  expect(popOut.target.value).toBeNull()

  await popOut.open({ width: 348, height: 600 }, 'Wordle hints')
  popOut.close(false)
  expect(closed).toEqual([true, false])
})

test('when the browser refuses the window, the panel stays on the page', async () => {
  const requestWindow = vi.fn(async () => {
    throw new DOMException('No user activation', 'NotAllowedError')
  })
  Object.assign(window, { documentPictureInPicture: { requestWindow } })
  const closed: boolean[] = []
  const popOut = usePopOut(pageRoot(), toPage => closed.push(toPage))

  await expect(popOut.open({ width: 348, height: 600 }, 'Wordle hints')).resolves.toBeUndefined()
  expect(popOut.target.value).toBeNull()
  expect(closed).toEqual([])
})
