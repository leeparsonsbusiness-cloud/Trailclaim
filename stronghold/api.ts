import AsyncStorage from '@react-native-async-storage/async-storage'
import { uuid } from 'expo'
import { supabase } from '../services/supabase/client'
import { createSession, type Status, type Copy } from './save'
import type { Cloud } from './receipts'
export const castleEnabled = process.env.EXPO_PUBLIC_STRONGHOLD_ENABLED === 'true'
export const saveKey = (uid: string) => 'trailclaim:stronghold:cloud:v1:' + uid

async function rpc<T>(uid: string, name: string, args: Record<string, unknown> = {}): Promise<T> {
  if (!supabase) throw Error('Not configured')
  const controller = new AbortController()
  const timer = setTimeout(() => controller.abort(), 15000)
  try {
    const { data, error } = await supabase.rpc(name, { p_owner: uid, ...args }).abortSignal(controller.signal)
    if (error || !data) throw Error('Stronghold unavailable')
    return data as T
  } finally {
    clearTimeout(timer)
  }
}
export async function openCastle(uid: string) {
  const data = await rpc<Cloud>(uid, 'stronghold_open')
  if (data.owner !== uid) throw Error('Account changed')
  return data
}
export function newSession(uid: string, signal: (status: Status) => void) {
  const key = saveKey(uid)
  return createSession(uid, {
    read: async () => JSON.parse((await AsyncStorage.getItem(key)) || 'null') as Copy | null,
    write: async (value) => AsyncStorage.setItem(key, JSON.stringify(value)),
    open: () => openCastle(uid),
    push: (rev, token, state) =>
      rpc(uid, 'stronghold_save', { p_revision: rev, p_token: token, p_state: state }),
    id: uuid.v4,
    signal,
  })
}
