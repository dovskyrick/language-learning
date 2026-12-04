import { useEffect, useState } from 'react';
import { ActivityIndicator, View } from 'react-native';
import { StatusBar } from 'expo-status-bar';
import { NavigationContainer } from '@react-navigation/native';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import DirectoryScreen from './src/screens/DirectoryScreen';
import LoginScreen from './src/screens/LoginScreen';
import PlayerScreen from './src/screens/PlayerScreen';
import { restore, signOut } from './src/services/auth';
import { SignOutContext } from './src/SignOutContext';
import { Lesson } from './src/types';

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

  useEffect(() => {
    restore().then((ok) => setAuth(ok ? 'signedIn' : 'signedOut'));
  }, []);

  async function logout() {
    await signOut();
    setAuth('signedOut');
  }

  if (auth === 'boot') {
    return (
      <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center', backgroundColor: '#f5f5f5' }}>
        <ActivityIndicator size="large" color="#007AFF" />
      </View>
    );
  }

  if (auth === 'signedOut') {
    return (
      <>
        <LoginScreen onSignedIn={() => setAuth('signedIn')} />
        <StatusBar style="auto" />
      </>
    );
  }

  return (
    <SignOutContext.Provider value={logout}>
    <NavigationContainer>
      <Stack.Navigator
        initialRouteName="Directory"
        screenOptions={{
          headerShown: false, // We're using custom headers
        }}
      >
        <Stack.Screen name="Directory" component={DirectoryScreen} />
        <Stack.Screen name="Player" component={PlayerScreen} />
      </Stack.Navigator>
      <StatusBar style="auto" />
    </NavigationContainer>
    </SignOutContext.Provider>
  );
}
