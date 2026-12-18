import { useState } from "react";
import {
  Image,
  View,
  Text,
  Pressable,
  TextInput,
  ScrollView,
  Modal,
  Platform,
  KeyboardAvoidingView,
} from "react-native";
import MessageCircle from "lucide-react-native/icons/message-circle";
import ChevronRight from "lucide-react-native/icons/chevron-right";
import { Hub, Avatar, Seal, Props, stamp } from "../components/Hub";
import { Registry } from "./Registry";
import { s, Button, Mineral } from "../components/Field";
import { cream, pine, gold, sienna } from "../theme/tokens";

import { useCatalog, useTrailclaimStore } from "../data/Journal";
import { title, scene, parkFor } from "../data/hikes";

function Sheet({
  children,
  close,
  name,
}: {
  children: React.ReactNode;
  close: () => void;
  name: string;
}) {
  return (
    <Modal transparent visible animationType="fade" onRequestClose={close}>
      <KeyboardAvoidingView
        behavior={Platform.OS === "ios" ? "padding" : undefined}
        style={{
          flex: 1,
          justifyContent: "center",
          alignItems: "center",
          padding: 14,
          backgroundColor: "#051d16a6",
        }}
      >
        <View
          style={[
            s.sheet,
            {
              width: "100%",
              maxWidth: 424,
              maxHeight: "86%",
              borderRadius: 22,
            },
          ]}
        >
          <View style={s.between}>
            <Text style={[s.sub, { flex: 1 }]}>{name}</Text>
            <Pressable accessibilityLabel="Close" hitSlop={10} onPress={close}>
              <Text style={s.label}>Close</Text>
            </Pressable>
          </View>
          {children}
        </View>
      </KeyboardAvoidingView>
    </Modal>
  );
}
function ConditionForm({ close }: { close: () => void }) {
  const { park, update, api } = useTrailclaimStore();
  const { trails } = useCatalog();
  const [id, pick] = useState(trails.find((t) => t.park_id === park.id)!.id);
  const [note, edit] = useState("");
  return (
    <Sheet name="Log Condition" close={close}>
      <ScrollView
        keyboardShouldPersistTaps="handled"
        contentContainerStyle={{ gap: 10 }}
      >
        <Text style={s.small}>
          Select a trail. Reports appear locally for 24 hours. Leave out precise
          locations.
        </Text>
        {trails.map((r) => (
          <Pressable
            key={r.id}
            accessibilityRole="radio"
            accessibilityState={{ checked: id === r.id }}
            onPress={() => pick(r.id)}
            style={[
              s.box,
              { padding: 10, backgroundColor: id === r.id ? pine : cream },
            ]}
          >
            <Text style={[s.label, { color: id === r.id ? cream : pine }]}>
              {title(r)}
            </Text>
          </Pressable>
        ))}
        <TextInput
          accessibilityLabel="Condition note"
          value={note}
          onChangeText={edit}
          multiline
          maxLength={180}
          style={[s.box, s.label, { height: 84, textAlignVertical: "top" }]}
          placeholder="What did you see on the trail?"
          placeholderTextColor="#485649"
        />
        <Button
          name="Post condition"
          color={gold}
          disabled={!note.trim()}
          on={() => {
            update((s) => api.conditions.post(s, id, note));
            close();
          }}
        />
      </ScrollView>
    </Sheet>
  );
}
function Messages({ close, start }: { close: () => void; start: string }) {
  const { state, api, update } = useTrailclaimStore();
  const { contacts, events } = useCatalog();
  const [thread, set] = useState(start);
  const [body, edit] = useState("");
  const label = (id: string) =>
    events.find((e) => e.id === id)?.name ??
    (id === "crew" ? "Trail crew" : id);
  const allowed = api.messages.allowed(state, thread);
  const request = state.requests[thread];
  const logs = state.messages.filter((m) => m.thread === thread);
  return (
    <Sheet name={thread ? label(thread) : "Crew & Event Chats"} close={close}>
      {!thread ? (
        <ScrollView contentContainerStyle={{ gap: 10 }}>
          {["crew", ...events.map((e) => e.id), ...contacts].map((id, i) => (
            <View key={id} style={{ gap: 8 }}>
              {i === 3 && (
                <Text style={s.kicker}>DIRECT MESSAGES · OPT IN</Text>
              )}
              <Pressable
                accessibilityRole="button"
                style={[s.box, s.row]}
                onPress={() => set(id)}
              >
                <Avatar name={label(id)} />
                <View style={{ flex: 1 }}>
                  <Text style={s.label}>{label(id)}</Text>
                  <Text style={s.small}>
                    {i < 3
                      ? "Group chat"
                      : id === "Deborah"
                        ? "Mutual crew"
                        : ({
                            incoming: "Message request",
                            sent: "Request pending",
                            accepted: "Accepted",
                          }[state.requests[id]] ?? "Request access")}
                  </Text>
                </View>
                <ChevronRight size={17} color={pine} />
              </Pressable>
            </View>
          ))}
        </ScrollView>
      ) : (
        <>
          <Pressable
            onPress={() => {
              set("");
              edit("");
            }}
          >
            <Text style={s.label}>‹ All conversations</Text>
          </Pressable>
          {allowed ? (
            <>
              <ScrollView
                keyboardShouldPersistTaps="handled"
                contentContainerStyle={{ gap: 10 }}
              >
                {!logs.length && (
                  <Text style={s.small}>
                    You can message {label(thread)}. Messages stay on this
                    device.
                  </Text>
                )}
                {logs.map((m) => (
                  <View
                    key={m.date + m.author}
                    style={[
                      s.box,
                      {
                        alignSelf:
                          m.author === "Lee" ? "flex-end" : "flex-start",
                        maxWidth: "92%",
                      },
                    ]}
                  >
                    <Text style={s.small}>
                      {m.author} · {stamp(m.date)}
                    </Text>
                    <Text style={s.label}>{m.body}</Text>
                  </View>
                ))}
              </ScrollView>
              <View style={s.row}>
                <TextInput
                  value={body}
                  onChangeText={edit}
                  maxLength={600}
                  style={[s.box, s.label, { flex: 1 }]}
                  accessibilityLabel="Message"
                  placeholder="Local message"
                  placeholderTextColor="#535f52"
                />
                <Button
                  name="Send"
                  disabled={!body.trim()}
                  on={() => {
                    update((s) => api.messages.send(s, thread, body));
                    edit("");
                  }}
                />
              </View>
            </>
          ) : (
            <>
              <Text style={s.small}>
                {request === "incoming"
                  ? thread + " would like to message you."
                  : "Direct messages require mutual crew or an accepted request."}
              </Text>
              <Button
                name={
                  request === "incoming"
                    ? "Accept request"
                    : request === "sent"
                      ? "Request pending"
                      : "Send request"
                }
                disabled={request === "sent"}
                on={() => update((s) => api.messages.request(s, thread))}
              />
            </>
          )}
        </>
      )}
    </Sheet>
  );
}
function Feed({
  chat,
  openEvents,
}: {
  chat: (id: string) => void;
  openEvents: () => void;
}) {
  const [form, open] = useState(false);
  const { reports, trail, park, registry, state, api, update } =
    useTrailclaimStore();
  const { events } = useCatalog();
  const featured = events[0];
  const going = featured ? state.going.includes(featured.id) : false;
  return (
    <>
      <View style={s.between}>
        <Text style={s.title}>Campfire</Text>
        <Pressable
          onPress={() => open(true)}
          style={[s.pill, { backgroundColor: pine }]}
        >
          <Text style={[s.small, { color: cream }]}>+ Log Condition</Text>
        </Pressable>
      </View>
      {featured && (
        <View
          style={[
            s.box,
            { backgroundColor: sienna, borderColor: sienna, gap: 8 },
          ]}
        >
          <Text style={[s.small, { color: cream, opacity: 0.9 }]}>
            Upcoming Meetup · Hosted by {featured.host}
          </Text>
          <Text style={[s.sub, { color: cream }]}>{featured.name}</Text>
          <View style={s.between}>
            <Text style={[s.small, { color: cream, flex: 1 }]}>
              {featured.count + Number(going)} attending · {featured.detail}
            </Text>
            <Pressable
              accessibilityRole="button"
              onPress={() => update((s) => api.events.rsvp(s, featured.id))}
              style={[s.pill, { backgroundColor: cream }]}
            >
              <Text style={[s.label, { color: pine }]}>
                {going ? "✓ Going" : "RSVP"}
              </Text>
            </Pressable>
          </View>
          <Pressable onPress={openEvents}>
            <Text style={[s.small, { color: cream, textDecorationLine: "underline" }]}>
              See all Events →
            </Text>
          </Pressable>
        </View>
      )}
      <Text style={s.label}>Live Trail Conditions (24h)</Text>
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={{ gap: 10 }}
      >
        {!reports.length && (
          <Text style={s.small}>
            No fresh reports. Check official park notices.
          </Text>
        )}
        {reports.map((c) => (
          <View
            style={[
              s.box,
              {
                width: 252,
                gap: 6,
                borderLeftWidth: 3,
                borderLeftColor: sienna,
              },
            ]}
            key={c.date}
          >
            <Text style={s.label}>{title(trail(c.trailId))}</Text>
            <Text style={s.small}>{c.note}</Text>
            <Text style={s.small}>
              {c.author} · {stamp(c.date)}
            </Text>
            {c.source !== "local" ? (
              <Seal text="Verified hiker · Sample" />
            ) : (
              <Text style={s.kicker}>LOCAL REPORT</Text>
            )}
          </View>
        ))}
      </ScrollView>
      <Pressable style={[s.box, s.row]} onPress={() => chat("")}>
        <MessageCircle size={22} color={sienna} />
        <Text style={[s.label, { flex: 1 }]}>Crew & Event Chats</Text>
        <ChevronRight color={pine} size={17} />
      </Pressable>
      <Text style={s.kicker}>COMMUNITY · SAMPLE FEED</Text>
      {registry.slice(0, 2).map((r, i) => (
        <View style={s.box} key={r.date}>
          <View style={s.row}>
            <Avatar name={r.hiker} />
            <View style={{ flex: 1 }}>
              <Text style={s.label}>{r.hiker}</Text>
              <Text style={s.small}>{stamp(r.date)}</Text>
            </View>
            <Seal />
          </View>
          <Text style={s.sub}>{title(trail(r.trailId))}</Text>
          <Text style={s.small}>
            {parkFor(trail(r.trailId)).name} · {trail(r.trailId).distance_mi} mi
          </Text>
          {!i ? (
            <Image
              source={scene(trail(r.trailId)).image}
              style={{ width: "100%", height: 126, borderRadius: 12 }}
            />
          ) : (
            <View style={s.row}>
              <Mineral name="Quartz" size={62} />
              <Text style={[s.label, { flex: 1 }]}>
                Rock find · Milky quartz in the conglomerate.
              </Text>
            </View>
          )}
        </View>
      ))}
      <View style={s.box}>
        <Text style={s.sub}>Community Geology Zones</Text>
        <Text style={s.small}>
          {park.name} ·{" "}
          {park.id === "angeles" ? "Quartz & granite" : "Sandstone & shale"}
        </Text>
        <View
          style={{
            height: 148,
            borderRadius: 14,
            overflow: "hidden",
            alignItems: "center",
            justifyContent: "center",
          }}
        >
          <Image source={require("../assets/terrain.jpg")} style={s.photo} />
          <View
            style={{
              width: 114,
              height: 114,
              borderRadius: 58,
              backgroundColor: "#d4a02466",
              borderColor: pine,
              borderWidth: 1,
              borderStyle: "dashed",
            }}
          />
        </View>
        <Text style={s.small}>
          Illustrative region only. Exact sites stay private. Observe rocks in
          place.
        </Text>
      </View>
      {form && <ConditionForm close={() => open(false)} />}
    </>
  );
}
function Events({ chat }: { chat: (id: string) => void }) {
  const { events } = useCatalog();
  const { state, api, update, trail } = useTrailclaimStore();
  return (
    <>
      <Text style={s.title}>Upcoming walks</Text>
      <Text style={s.small}>Sample meetups · RSVPs stay on this device.</Text>
      {events.map((e) => {
        const going = state.going.includes(e.id);
        return (
          <View key={e.id} style={s.box}>
            <Image
              source={scene(trail(e.trail)).image}
              style={{ width: "100%", height: 112, borderRadius: 12 }}
            />
            <Text style={s.kicker}>
              {e.host.toUpperCase()} ·{" "}
              {new Date(
                state.createdAt + 86400000 * e.days,
              ).toLocaleDateString()}
            </Text>
            <Text style={s.sub}>{e.name}</Text>
            <Text style={s.small}>{e.detail}</Text>
            <Text style={s.label}>{e.count + Number(going)} attending</Text>
            <View style={s.row}>
              <Button
                style={{ flex: 1 }}
                name={going ? "✓ Going" : "RSVP"}
                color={going ? gold : pine}
                on={() => update((s) => api.events.rsvp(s, e.id))}
              />
              <Button
                style={{ flex: 1 }}
                name="Event chat"
                color={cream}
                on={() => chat(e.id)}
              />
            </View>
          </View>
        );
      })}
    </>
  );
}
export function CampfireHubScreen(p: Props) {
  const [tab, pick] = useState(0);
  const [chat, open] = useState<string | null>(null);
  return (
    <Hub
      {...p}
      kind="Campfire"
      tabs={["Feed", "Events", "Registry"]}
      index={tab}
      change={pick}
      action={
        <Pressable
          accessibilityLabel="Messages"
          onPress={() => open("")}
          style={{ padding: 10, backgroundColor: pine, borderRadius: 24 }}
        >
          <MessageCircle color={cream} size={22} />
        </Pressable>
      }
    >
      {tab === 0 ? (
        <Feed chat={open} openEvents={() => pick(1)} />
      ) : tab === 1 ? (
        <Events chat={open} />
      ) : (
        <Registry />
      )}
      {chat !== null && <Messages start={chat} close={() => open(null)} />}
    </Hub>
  );
}
