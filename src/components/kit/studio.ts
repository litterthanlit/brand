import { createContext, useContext } from 'react'
import type { Kit, KitDoc, Post } from '../../kit/doc'
import type { Format, Subject } from '../../kit/export'
import type { Player } from '../../kit/player'

export const PAGES = ['Overview', 'Motifs', 'Posts', 'Logo', 'Colour', 'Type'] as const
export type Page = (typeof PAGES)[number]

/** The clock is separate, so canvases also work outside the studio. */
export const PlayerContext = createContext<Player | null>(null)

export interface StudioState {
  kit: Kit
  player: Player
  /** Change the document. Edits with the same gesture name in quick succession become one undo step. */
  edit(change: (doc: KitDoc) => KitDoc, gesture?: string): void
  go(page: Page): void
  post: Post
  editPost(change: Partial<Post>, gesture?: string): void
  choosePost(id: string): void
  /** Put the document back to what the project suggests. */
  startOver(): void
  save(subject: Subject, format: Format): void
  notify(message: string): void
}

export const StudioContext = createContext<StudioState | null>(null)

export function useStudio() {
  const studio = useContext(StudioContext)
  if (!studio) throw new Error('useStudio needs a StudioContext')
  return studio
}
