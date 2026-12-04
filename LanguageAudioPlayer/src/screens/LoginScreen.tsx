import React, { useState } from 'react';
import { ActivityIndicator, StyleSheet, Text, TextInput, TouchableOpacity, View } from 'react-native';
import { signIn } from '../services/auth';

export default function LoginScreen({ onSignedIn, notice }: { onSignedIn: () => void; notice?: string }) {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(notice ?? '');
  const ready = !busy && !!email && !!password;

  async function submit() {
    if (!ready) return;
    setBusy(true); setError('');
    try {
      await signIn(email.trim(), password);
      onSignedIn();
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    } finally { setBusy(false); }
  }

  return (
    <View style={styles.container}>
      <Text style={styles.title}>Audio Lessons</Text>
      <Text style={styles.subtitle}>Sign in to load your lessons.</Text>
      <TextInput style={styles.input} placeholder="Email" placeholderTextColor="#999" autoCapitalize="none"
        keyboardType="email-address" autoComplete="email" value={email} onChangeText={setEmail} />
      <TextInput style={styles.input} placeholder="Password" placeholderTextColor="#999" secureTextEntry
        autoComplete="password" value={password} onChangeText={setPassword} onSubmitEditing={submit} />
      <TouchableOpacity style={[styles.button, { opacity: ready ? 1 : 0.5 }]} disabled={!ready} onPress={submit}>
        {busy ? <ActivityIndicator color="#fff" /> : <Text style={styles.buttonText}>Sign in</Text>}
      </TouchableOpacity>
      {!!error && <Text style={styles.error}>{error}</Text>}
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, justifyContent: 'center', padding: 24, backgroundColor: '#f5f5f5' },
  title: { fontSize: 28, fontWeight: 'bold', color: '#000', marginBottom: 4 },
  subtitle: { fontSize: 15, color: '#666', marginBottom: 24 },
  input: {
    backgroundColor: '#fff', borderRadius: 10, borderWidth: 1, borderColor: '#e0e0e0',
    paddingHorizontal: 14, paddingVertical: 12, fontSize: 16, color: '#000', marginBottom: 12,
  },
  button: { backgroundColor: '#007AFF', borderRadius: 10, paddingVertical: 14, alignItems: 'center', marginTop: 4 },
  buttonText: { color: '#fff', fontSize: 17, fontWeight: '600' },
  error: { color: '#d32f2f', marginTop: 16, fontSize: 15 },
});
