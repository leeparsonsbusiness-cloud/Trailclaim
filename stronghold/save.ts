import type { Save } from './src/game'
import { type Book, type Cloud, snapshot } from './receipts'

export type Status = 'Saved' | 'Saving…' | 'Offline' | 'Conflict' | 'Storage full'
export type Copy = {
  owner: string
  revision: number
  book: Book
  state: Save | null
  pending: string | null
  inFlight: string | null
}
type Ports = {
  read: () => Promise<Copy | null>
  write: (value: Copy) => Promise<void>
  open: () => Promise<Cloud>
  push: (
    rev: number,
    token: string,
    state: Save,
  ) => Promise<{ revision: number; token?: string; conflict?: boolean }>
  id: () => string
  signal: (v: Status) => void
}
function unpack(server: Cloud): Copy {
  const { state, token, revision, ...book } = server
  return { owner: book.owner, revision, state, book, pending: null, inFlight: null }
}
// A screen can disappear while its last save is still on the network.
// Only order opens and closes for this account on this device. Edits can
// still reach disk immediately, even when a network request is slow.
const transitions = new Map<string, Promise<void>>()
function transition<T>(owner: string, action: () => Promise<T>): Promise<T> {
  const result = (transitions.get(owner) ?? Promise.resolve()).then(action)
  const done = result.then(
    () => {},
    () => {},
  )
  transitions.set(owner, done)
  void done.then(() => {
    if (transitions.get(owner) === done) transitions.delete(owner)
  })
  return result
}
// A durable latest-state outbox. Serialize local writes independently of the
// network, retain in-flight identity across restarts and detect remote edits.
export function createSession(owner: string, port: Ports) {
  let local: Copy,
    disk = Promise.resolve(),
    syncing: Promise<void> | undefined,
    conflict = false
  let timer: ReturnType<typeof setTimeout> | undefined
  const check = (copy: Copy) => {
    if (
      !copy ||
      copy.owner !== owner ||
      copy.book.owner !== owner ||
      (copy.state && (copy.state.home.id !== owner || copy.state.home.region !== copy.book.region))
    )
      throw Error('Save owner mismatch')
    return copy
  }
  function persist() {
    const current = { ...local }
    disk = disk.catch(() => {}).then(() => port.write(current))
    return disk
  }
  async function load() {
    const cached = await port.read()
    if (cached) check(cached)
    let server: Cloud
    try {
      server = await port.open()
    } catch (error) {
      if (!cached) throw error
      local = cached
      port.signal('Offline')
      return local
    }
    const remote = check(unpack(server))
    if (cached?.pending && server.token !== cached.pending) {
      local = { ...cached, book: remote.book }
      if (server.token && cached.inFlight === server.token) local.revision = remote.revision
      else if (remote.revision !== cached.revision) {
        conflict = true
        port.signal('Conflict')
        return local
      }
    } else local = remote
    local.inFlight = null
    await persist()
    port.signal(local.pending ? 'Saving…' : 'Saved')
    if (local.pending) void flush()
    return local
  }
  function flush(): Promise<void> {
    if (syncing) return syncing
    if (!local?.pending || !local.state || conflict) return Promise.resolve()
    const token = local.pending
    syncing = pushLatest().then(() => {
      syncing = undefined
      if (local.pending && local.pending !== token) return flush()
    })
    return syncing
  }
  async function pushLatest() {
    if (!local.pending || !local.state) return
    const token = local.pending,
      state = local.state
    port.signal('Saving…')
    try {
      // If a write lost its acknowledgement and the player made more edits,
      // distinguish our own earlier write from a real second-device change.
      if (local.inFlight && local.inFlight !== token) {
        const head = await port.open()
        if (head.owner !== owner) throw Error('Session changed')
        if (head.token === local.inFlight) local.revision = head.revision
      }
      local.inFlight = token
      await persist()
      const result = await port.push(local.revision, token, state)
      if (result.conflict) {
        conflict = true
        port.signal('Conflict')
        return
      }
      if (result.token !== token) throw Error('Unknown write')
      local.revision = result.revision
      local.inFlight = null
      if (local.pending === token) local.pending = null
      await persist()
      port.signal(local.pending ? 'Saving…' : 'Saved')
    } catch {
      port.signal('Offline')
    }
  }
  async function save(raw: string) {
    const state = JSON.parse(raw) as Save
    if (!local || state.home.id !== owner || state.home.region !== local.book.region)
      throw Error('Save owner mismatch')
    local.state = snapshot(state)
    local.pending = port.id()
    try {
      await persist()
    } catch (err) {
      port.signal('Storage full')
      throw err
    }
    if (!conflict) port.signal('Saving…')
    clearTimeout(timer)
    timer = setTimeout(() => void flush(), 450)
  }
  async function resolve(useCloud: boolean) {
    await disk
    const head = await port.open()
    const remote = check(unpack(head))
    if (useCloud) local = remote
    else {
      local.revision = head.revision
      local.inFlight = null
      local.book = remote.book
    }
    conflict = false
    await persist()
    if (!useCloud) await flush()
    return local
  }
  function close() {
    return transition(owner, async () => {
      await disk.catch(() => {})
      clearTimeout(timer)
      await flush()
    })
  }
  return {
    load: () => transition(owner, load),
    save,
    flush,
    close,
    resolve: (useCloud: boolean) => transition(owner, () => resolve(useCloud)),
  }
}
