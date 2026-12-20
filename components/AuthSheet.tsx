import { useState } from "react";
import {
  Modal,
  View,
  Text,
  TextInput,
  Pressable,
  KeyboardAvoidingView,
  Platform,
} from "react-native";
import { s, Button } from "./Field";
import { pine, gold, cream, sienna } from "../theme/tokens";
import { useAuth } from "../services/supabase/AuthContext";

export function AuthSheet({
  visible,
  close,
}: {
  visible: boolean;
  close: () => void;
}) {
  const { signIn, signUp } = useAuth();
  const [mode, setMode] = useState<"signin" | "signup">("signin");
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  async function submit() {
    if (!email.trim() || password.length < 6) {
      setError("Enter a valid email and a password of at least 6 characters.");
      return;
    }
    setBusy(true);
    setError("");
    setNotice("");
    try {
      if (mode === "signin") {
        const res = await signIn(email, password);
        if (res.error) setError(res.error);
        else close();
      } else {
        const res = await signUp(email, password, name);
        if (res.error) setError(res.error);
        else if (res.needsConfirmation) {
          setNotice(
            "Account created — check your email to confirm, then sign in.",
          );
          setMode("signin");
        } else {
          close();
        }
      }
    } finally {
      setBusy(false);
    }
  }

  return (
    <Modal transparent visible={visible} animationType="fade" onRequestClose={close}>
      <KeyboardAvoidingView
        behavior={Platform.OS === "ios" ? "padding" : undefined}
        style={{
          flex: 1,
          justifyContent: "center",
          alignItems: "center",
          padding: 16,
          backgroundColor: "#061912b5",
        }}
      >
        <View
          style={[
            s.sheet,
            {
              width: "100%",
              maxWidth: 420,
              borderRadius: 24,
              backgroundColor: cream,
            },
          ]}
        >
          <View style={s.between}>
            <Text style={s.sub}>
              {mode === "signin" ? "Sign in to Trailclaim" : "Create account"}
            </Text>
            <Pressable hitSlop={10} onPress={close}>
              <Text style={s.label}>Close</Text>
            </Pressable>
          </View>
          <Text style={s.small}>
            Sync hikes across devices and verify completed trails against real
            Angeles NF GPS routes.
          </Text>

          {mode === "signup" && (
            <TextInput
              value={name}
              onChangeText={setName}
              placeholder="Display name (e.g. Lee Parsons)"
              placeholderTextColor="#616d64"
              style={[s.box, s.label, { padding: 13 }]}
              autoCapitalize="words"
            />
          )}

          <TextInput
            value={email}
            onChangeText={setEmail}
            placeholder="Email address"
            placeholderTextColor="#616d64"
            style={[s.box, s.label, { padding: 13 }]}
            keyboardType="email-address"
            autoCapitalize="none"
            autoCorrect={false}
          />

          <TextInput
            value={password}
            onChangeText={setPassword}
            placeholder="Password (6+ characters)"
            placeholderTextColor="#616d64"
            style={[s.box, s.label, { padding: 13 }]}
            secureTextEntry
            autoCapitalize="none"
          />

          {!!error && (
            <Text style={[s.small, { color: sienna }]}>{error}</Text>
          )}
          {!!notice && (
            <Text style={[s.small, { color: pine }]}>{notice}</Text>
          )}

          <Button
            name={
              busy
                ? "Working..."
                : mode === "signin"
                  ? "Sign In"
                  : "Create Account"
            }
            color={gold}
            disabled={busy}
            on={submit}
          />

          <Pressable
            onPress={() => {
              setError("");
              setNotice("");
              setMode((m) => (m === "signin" ? "signup" : "signin"));
            }}
            style={{ alignItems: "center", paddingVertical: 6 }}
          >
            <Text style={[s.small, { color: pine }]}>
              {mode === "signin"
                ? "Need an account? Create one"
                : "Already have an account? Sign in"}
            </Text>
          </Pressable>
        </View>
      </KeyboardAvoidingView>
    </Modal>
  );
}
