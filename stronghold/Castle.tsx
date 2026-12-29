import React, { useEffect, useState, useMemo } from 'react'
import { View, Text, Pressable, AppState, ActivityIndicator } from 'react-native'
import { ArrowLeft, Gem, Cloud, CloudOff } from 'lucide-react-native'
import { useAuth } from '../services/supabase/AuthContext'
import { useTrailclaimStore } from '../data/Journal'
import type { Props } from '../components/Hub'
import { Button, s } from '../components/Field'
import { pine, cream, gold } from '../theme/tokens'
import { Stronghold, type Weather } from './src'
import { minerals } from './src/journey'
import { materials } from './src/catalog'
import { identity, type Scan } from './receipts'
import { type Copy, type Status } from './save'
import { castleEnabled, newSession, openCastle } from './api'

function condition(code: number): Weather['condition'] {
  if (code === 45 || code === 48) return 'mist'
  if ((code >= 71 && code <= 77) || code === 85 || code === 86) return 'snow'
  return code >= 51 ? 'rain' : 'clear'
}

export function Castle(p: Props) {
  const { user, profile } = useAuth()
  if (!user || user.id !== profile?.id)
    return (
      <View style={{ padding: 24, gap: 18 }}>
        <Text style={s.label}>Sign in and load your hiker profile to open Stronghold.</Text>
        <Button name="Back" on={p.back} />
      </View>
    )
  return <Kingdom key={user.id} {...p} uid={user.id} name={profile.display_name} />
}
function Kingdom({ uid, name, navigate, back }: Props & { uid: string; name: string }) {
  const { liveWeather, rocks } = useTrailclaimStore()
  const [copy, setCopy] = useState<Copy>(),
    [status, signal] = useState<Status>('Saving…')
  const [failed, fail] = useState(false),
    [version, refresh] = useState(0)
  const session = useMemo(() => newSession(uid, signal), [uid])
  useEffect(() => {
    let valid = true
    session
      .load()
      .then((snapshot) => {
        if (valid) setCopy({ ...snapshot })
      })
      .catch(() => {
        if (valid) fail(true)
      })
    const sub = AppState.addEventListener('change', () => void session.flush())
    return () => {
      valid = false
      sub.remove()
      void session.close()
    }
  }, [session, version])
  const retry = () => {
    fail(false)
    refresh((n) => n + 1)
  }
  const photos = useMemo(
    () => new Map(rocks.filter((r) => r.user_id === uid).map((r) => [r.id, r.photo_path])),
    [rocks, uid],
  )
  const weather = liveWeather
    ? { condition: condition(liveWeather.weatherCode), tempF: Math.round(liveWeather.tempF) }
    : undefined
  return (
    <View style={{ flex: 1, backgroundColor: pine }}>
      <View
        style={{
          flexDirection: 'row',
          alignItems: 'center',
          paddingHorizontal: 14,
          gap: 10,
          borderBottomColor: '#46604c',
          borderBottomWidth: 1,
        }}
      >
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Back to Trailclaim"
          onPress={back}
          style={{ minHeight: 44, flexDirection: 'row', alignItems: 'center', gap: 6 }}
        >
          <ArrowLeft color={cream} size={18} />
          <Text style={{ color: cream, fontWeight: '700' }}>Trailclaim</Text>
        </Pressable>
        <View style={{ flex: 1 }} />
        <Pressable
          onPress={() => (status === 'Offline' && !copy ? retry() : void session.flush())}
          accessibilityLabel="Sync kingdom"
          style={{ flexDirection: 'row', gap: 4, alignItems: 'center', minHeight: 44 }}
        >
          {status === 'Offline' ? (
            <CloudOff color={gold} size={15} />
          ) : (
            <Cloud color={cream} size={15} />
          )}
          <Text style={{ fontSize: 12, color: cream }}>{failed ? 'Unavailable' : status}</Text>
        </Pressable>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Open rock scanner"
          onPress={() => navigate?.('Rocks')}
          style={{ minHeight: 44, flexDirection: 'row', alignItems: 'center', gap: 4, paddingLeft: 5 }}
        >
          <Gem color={gold} size={17} />
          <Text style={{ color: gold, fontWeight: '700' }}>Rocks</Text>
        </Pressable>
      </View>
      {failed ? (
        <View style={{ flex: 1, justifyContent: 'center', gap: 18, padding: 24 }}>
          <Text style={{ color: cream, fontSize: 21, fontWeight: '700' }}>
            Couldn’t open your kingdom
          </Text>
          <Text style={{ color: cream }}>
            Connect to sync your hiker profile and saved game. Your rock collection is safe.
          </Text>
          <Button color={gold} name="Try again" on={retry} />
        </View>
      ) : !copy ? (
        <ActivityIndicator style={{ flex: 1 }} color={gold} />
      ) : status === 'Conflict' ? (
        <View style={{ flex: 1, justifyContent: 'center', gap: 16, padding: 24 }}>
          <Text style={{ color: cream, fontSize: 21, fontWeight: '700' }}>
            Two versions of your kingdom
          </Text>
          <Text style={{ color: cream }}>
            Another device saved progress while you were playing. Choose which game to keep. Your profile
            and verified rewards stay safe.
          </Text>
          {[true, false].map((remote) => (
            <Button
              key={String(remote)}
              name={remote ? 'Use cloud game' : 'Keep this device’s game'}
              color={gold}
              on={() => {
                session
                  .resolve(remote)
                  .then(retry)
                  .catch(() => fail(true))
              }}
            />
          ))}
        </View>
      ) : (
        <Stronghold
          key={version}
          profile={identity(copy.book, name)}
          weather={weather}
          bridge={{
            initial: copy.state,
            book: copy.book,
            write: session.save,
            photo: (id) => photos.get(id) ?? undefined,
            scanner: () => navigate?.('Rocks'),
          }}
        />
      )}
    </View>
  )
}

export function RewardCard({ id, visit }: { id: string; visit: () => void }) {
  const { user } = useAuth()
  const [msg, set] = useState('Checking your discovery…')
  useEffect(() => {
    if (!user || !castleEnabled) return
    let active = true
    openCastle(user.id)
      .then((book) => {
        if (!active) return
        const item = book.museum.find((m) => m.id === id)
        const receipt = book.receipts.find((v): v is Scan => v.type === 'scan' && v.id === id)
        set(
          receipt
            ? '+' +
                receipt.amount +
                ' ' +
                (receipt.stock == null ? minerals[receipt.index][0] : materials[receipt.stock]) +
                (receipt.bonus ? ' • Includes first discovery bonus' : '')
            : item?.pending
              ? 'Waiting for hike verification.'
              : 'In your museum • No additional materials',
        )
      })
      .catch(() => {
        if (active) set('Open Stronghold online to check your reward.')
      })
    return () => {
      active = false
    }
  }, [user?.id, id])
  if (!user || !castleEnabled) return null
  return (
    <View style={{ ...s.box, backgroundColor: pine, gap: 10 }}>
      <Text style={{ ...s.kicker, color: gold }}>STRONGHOLD</Text>
      <Text style={{ ...s.label, color: cream }}>{msg}</Text>
      <Text style={{ ...s.small, color: cream }}>
        Crafting uses materials. Your original discovery stays here.
      </Text>
      <Button name="Visit Stronghold" color={gold} on={visit} />
    </View>
  )
}
