// The panel's questions to the background script. A question that can't be asked or gets no answer comes back as a failure, never as an exception.

import { browser } from 'wxt/browser'
import type { GameId } from './games'
import type { ClueHintsResponse, Failure, GameResponse, Message } from './types'

async function ask<Answer>(message: Message): Promise<Answer | Failure> {
  try {
    const answer: Answer | undefined = await browser.runtime.sendMessage(message)
    return answer ?? { ok: false, error: 'No answer from the extension' }
  }
  catch (err) {
    return { ok: false, error: err instanceof Error ? err.message : String(err) }
  }
}

export function getGame(game: GameId, wantDate: string | null, force: boolean): Promise<GameResponse> {
  return ask<GameResponse>({ type: 'getGame', game, wantDate, force })
}

export function getClueHints(game: GameId, slug: string): Promise<ClueHintsResponse> {
  return ask<ClueHintsResponse>({ type: 'getClueHints', game, slug })
}
