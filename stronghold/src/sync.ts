import type { Mail, Player, Profile, TrailEvent } from './game'
import type { Weather, Fort } from './catalog'
export type Exchange = (payload: {
  player: Player
  outbox: Mail[]
  ack: string[]
}) => Promise<{ roster: Player[]; inbox: Mail[] }>
export interface StrongholdProps {
  bridge?: {
    initial: import('./game').Save | null
    book: import('../receipts').Book
    write: (raw: string) => Promise<void>
    photo: (id: string) => string | undefined
    scanner: () => void
  }
  playground?: boolean
  profile?: Profile
  weather?: Weather
  events?: TrailEvent[]
  exchange?: Exchange
  storageKey?: string
  onChange?: (value: { fort: Fort; trophies: number }) => void
}
export const httpExchange =
  (url: string): Exchange =>
  async (data) => {
    const response = await fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(data),
    })
    if (!response.ok) throw Error('Unable to sync')
    return response.json()
  }
