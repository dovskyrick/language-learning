import React, { useRef, useState } from 'react';
import {
  ActivityIndicator,
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { signIn } from '../services/auth';
import { theme } from '../theme';

type FocusedField = 'email' | 'password' | null;

export default function LoginScreen({
  onSignedIn,
  notice,
}: {
  onSignedIn: () => void;
  notice?: string;
}) {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(notice ?? '');
  const [focused, setFocused] = useState<FocusedField>(null);
  const passwordRef = useRef<TextInput>(null);
  const ready = !busy && !!email.trim() && !!password;

  async function submit() {
    if (!ready) return;
    setBusy(true);
    setError('');
    try {
      await signIn(email.trim(), password);
      onSignedIn();
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    } finally {
      setBusy(false);
    }
  }

  return (
    <SafeAreaView style={styles.safeArea}>
      <KeyboardAvoidingView
        style={styles.flex}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      >
        <ScrollView
          contentContainerStyle={styles.content}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
        >
          <View style={styles.brand}>
            <View style={styles.mark} />
            <Text style={styles.eyebrow}>Language lessons</Text>
          </View>

          <Text style={styles.title}>Welcome back.</Text>
          <Text style={styles.subtitle}>Sign in to continue your lessons.</Text>

          <View style={styles.form}>
            <Text style={styles.label}>Email</Text>
            <TextInput
              style={[styles.input, focused === 'email' && styles.inputFocused]}
              placeholder="you@example.com"
              placeholderTextColor={theme.colors.faint}
              autoCapitalize="none"
              autoCorrect={false}
              keyboardType="email-address"
              autoComplete="email"
              returnKeyType="next"
              value={email}
              onChangeText={setEmail}
              onFocus={() => setFocused('email')}
              onBlur={() => setFocused(null)}
              onSubmitEditing={() => passwordRef.current?.focus()}
            />

            <Text style={styles.label}>Password</Text>
            <TextInput
              ref={passwordRef}
              style={[styles.input, focused === 'password' && styles.inputFocused]}
              placeholder="Your password"
              placeholderTextColor={theme.colors.faint}
              secureTextEntry
              autoComplete="password"
              returnKeyType="done"
              value={password}
              onChangeText={setPassword}
              onFocus={() => setFocused('password')}
              onBlur={() => setFocused(null)}
              onSubmitEditing={submit}
            />

            <TouchableOpacity
              style={[styles.button, !ready && styles.buttonDisabled]}
              disabled={!ready}
              onPress={submit}
              activeOpacity={0.85}
            >
              {busy ? (
                <ActivityIndicator color={theme.colors.surface} />
              ) : (
                <Text style={styles.buttonText}>Sign in</Text>
              )}
            </TouchableOpacity>

            {!!error && <Text style={styles.error}>{error}</Text>}
          </View>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: theme.colors.background,
  },
  flex: {
    flex: 1,
  },
  content: {
    flexGrow: 1,
    justifyContent: 'center',
    paddingHorizontal: 28,
    paddingVertical: 40,
  },
  brand: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    marginBottom: 20,
  },
  mark: {
    width: 10,
    height: 10,
    borderRadius: 5,
    backgroundColor: theme.colors.accent,
  },
  eyebrow: {
    ...theme.typography.eyebrow,
    color: theme.colors.accent,
  },
  title: {
    ...theme.typography.title,
    fontSize: 36,
    lineHeight: 42,
    color: theme.colors.ink,
    marginBottom: 8,
  },
  subtitle: {
    ...theme.typography.body,
    color: theme.colors.muted,
    marginBottom: 36,
  },
  form: {
    width: '100%',
  },
  label: {
    ...theme.typography.eyebrow,
    color: theme.colors.muted,
    marginBottom: 8,
  },
  input: {
    backgroundColor: theme.colors.surface,
    borderRadius: theme.radii.md,
    borderWidth: 1,
    borderColor: theme.colors.line,
    paddingHorizontal: 16,
    paddingVertical: 14,
    fontSize: 16,
    color: theme.colors.ink,
    marginBottom: 18,
  },
  inputFocused: {
    borderColor: theme.colors.accent,
  },
  button: {
    backgroundColor: theme.colors.ink,
    borderRadius: theme.radii.md,
    paddingVertical: 16,
    alignItems: 'center',
    marginTop: 8,
  },
  buttonDisabled: {
    opacity: 0.4,
  },
  buttonText: {
    color: theme.colors.surface,
    fontSize: 16,
    fontWeight: '600',
    letterSpacing: 0.2,
  },
  error: {
    color: theme.colors.danger,
    marginTop: 16,
    fontSize: 14,
    lineHeight: 20,
  },
});
