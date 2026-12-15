import { useEffect, useState } from 'react';
import { ActivityIndicator, StyleSheet, View } from 'react-native';
import { StatusBar } from 'expo-status-bar';
import { NavigationContainer } from '@react-navigation/native';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import DirectoryScreen from './src/screens/DirectoryScreen';
import LoginScreen from './src/screens/LoginScreen';
import PlayerScreen from './src/screens/PlayerScreen';
import { restore, signOut } from './src/services/auth';
import { SignOutContext } from './src/SignOutContext';
import { Lesson } from './src/types';
import { AudioEngineProvider, createAudioEngine } from './src/audio';
import { theme } from './src/theme';

// Define navigation types
export type RootStackParamList = {
  Directory: undefined;
  Player: {
    lesson: Lesson;
  };
};

const Stack = createNativeStackNavigator<RootStackParamList>();

type AuthState = 'boot' | 'signedOut' | 'signedIn';

export default function App() {
  const [auth, setAuth] = useState<AuthState>('boot');
  const [engine] = useState(createAudioEngine);

  useEffect(() => {
    restore().then((ok) => setAuth(ok ? 'signedIn' : 'signedOut'));
  }, []);

  async function logout() {
    await signOut();
    setAuth('signedOut');
  }

  if (auth === 'boot') {
    return (
      <SafeAreaProvider>
        <View style={styles.boot}>
          <ActivityIndicator size="small" color={theme.colors.accent} />
        </View>
        <StatusBar style="dark" />
      </SafeAreaProvider>
    );
  }

  if (auth === 'signedOut') {
    return (
      <SafeAreaProvider>
        <LoginScreen onSignedIn={() => setAuth('signedIn')} />
        <StatusBar style="dark" />
      </SafeAreaProvider>
    );
  }

  return (
    <SafeAreaProvider>
      <AudioEngineProvider engine={engine}>
        <SignOutContext.Provider value={logout}>
          <NavigationContainer>
            <Stack.Navigator
              initialRouteName="Directory"
              screenOptions={{
                headerShown: false,
                contentStyle: { backgroundColor: theme.colors.background },
              }}
            >
              <Stack.Screen name="Directory" component={DirectoryScreen} />
              <Stack.Screen name="Player" component={PlayerScreen} />
            </Stack.Navigator>
            <StatusBar style="dark" />
          </NavigationContainer>
        </SignOutContext.Provider>
      </AudioEngineProvider>
    </SafeAreaProvider>
  );
}

const styles = StyleSheet.create({
  boot: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: theme.colors.background,
  },
});
