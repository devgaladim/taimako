import React, { useEffect, useState } from 'react';
import { View, ActivityIndicator, TouchableOpacity, Text, Image } from 'react-native';
import { NavigationContainer } from '@react-navigation/native';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import { createBottomTabNavigator } from '@react-navigation/bottom-tabs';

import HomeScreen from './src/screens/HomeScreen';
import CampaignScreen from './src/screens/CampaignScreen';
import DonateScreen from './src/screens/DonateScreen';
import LoginScreen from './src/screens/LoginScreen';
import DashboardScreen from './src/screens/DashboardScreen';
import DashboardCampaignScreen from './src/screens/DashboardCampaignScreen';
import WithdrawScreen from './src/screens/WithdrawScreen';
import CreateCampaignScreen from './src/screens/CreateCampaignScreen';
import { isLoggedIn, logout, setOnSessionExpired } from './src/api/client';

const Stack = createNativeStackNavigator();
const Tabs = createBottomTabNavigator();

const green = '#059669';
const headerStyle = { headerStyle: { backgroundColor: green }, headerTintColor: '#fff' };

// Adresses web (liens partageables : /c/<identifiant>)
const publicScreens = {
  initialRouteName: 'Home',
  screens: { Home: '', Campaign: 'c/:shortId', Donate: 'c/:shortId/don' },
};
const guestLinking = {
  prefixes: [],
  config: { screens: { PublicRoot: publicScreens, Login: 'connexion' } },
};
const memberLinking = {
  prefixes: [],
  config: {
    screens: {
      Explorer: publicScreens,
      MonEspace: {
        path: 'mon-espace',
        initialRouteName: 'Dashboard',
        screens: {
          Dashboard: '', Create: 'nouvelle',
          DashboardCampaign: ':shortId', Withdraw: ':shortId/retrait',
        },
      },
    },
  },
};

const HeaderButton = ({ label, onPress }) => (
  <TouchableOpacity onPress={onPress} style={{ marginRight: 12 }}>
    <Text style={{ color: '#fff', fontWeight: '600' }}>{label}</Text>
  </TouchableOpacity>
);

const Logo = () => (
  <Image
    source={require('./assets/logo-header.png')}
    style={{ width: 122, height: 32 }} resizeMode="contain" accessibilityLabel="Taimako"
  />
);

function PublicStack({ guest }) {
  return (
    <Stack.Navigator screenOptions={headerStyle}>
      <Stack.Screen
        name="Home" component={HomeScreen}
        options={({ navigation }) => ({
          title: 'Cagnottes',
          headerTitle: Logo,
          headerRight: guest
            ? () => <HeaderButton label="Connexion" onPress={() => navigation.navigate('Login')} />
            : undefined,
        })}
      />
      <Stack.Screen name="Campaign" component={CampaignScreen} options={{ title: 'Cagnotte' }} />
      <Stack.Screen name="Donate" component={DonateScreen} options={{ title: 'Faire un don' }} />
    </Stack.Navigator>
  );
}

function DashboardStack({ onLogout }) {
  return (
    <Stack.Navigator
      screenOptions={{ ...headerStyle, headerRight: () => <HeaderButton label="Sortir" onPress={onLogout} /> }}
    >
      <Stack.Screen name="Dashboard" component={DashboardScreen} options={{ title: 'Mon espace' }} />
      <Stack.Screen name="Create" component={CreateCampaignScreen} options={{ title: 'Nouvelle cagnotte' }} />
      <Stack.Screen name="DashboardCampaign" component={DashboardCampaignScreen} options={{ title: 'Cagnotte' }} />
      <Stack.Screen name="Withdraw" component={WithdrawScreen} options={{ title: 'Retirer' }} />
    </Stack.Navigator>
  );
}

function MainTabs({ onLogout }) {
  return (
    <Tabs.Navigator screenOptions={{ headerShown: false, tabBarActiveTintColor: green, tabBarIcon: () => null, tabBarLabelStyle: { fontSize: 13 } }}>
      <Tabs.Screen name="Explorer" component={PublicStack} />
      <Tabs.Screen name="MonEspace" options={{ title: 'Mon espace' }}>
        {() => <DashboardStack onLogout={onLogout} />}
      </Tabs.Screen>
    </Tabs.Navigator>
  );
}

export default function App() {
  const [authed, setAuthed] = useState(null); // null = chargement en cours

  useEffect(() => {
    setOnSessionExpired(() => setAuthed(false));
    isLoggedIn().then(setAuthed);
  }, []);

  const handleLogout = async () => { await logout(); setAuthed(false); };
  const handleLogin = () => setAuthed(true);

  if (authed === null) {
    return (
      <View style={{ flex: 1, justifyContent: 'center' }}>
        <ActivityIndicator color={green} />
      </View>
    );
  }

  return (
    // Sur grand écran, le contenu reste centré ; sur téléphone il occupe toute la largeur
    <View style={{ flex: 1, backgroundColor: '#e2e8f0', alignItems: 'center' }}>
      <View style={{ flex: 1, width: '100%', maxWidth: 960 }}>
        <NavigationContainer
          key={authed ? 'member' : 'guest'}
          linking={authed ? memberLinking : guestLinking}
          documentTitle={{ formatter: (o) => `${o?.title ?? 'Cagnottes'} · Taimako` }}
        >
          {authed ? (
            <MainTabs onLogout={handleLogout} />
          ) : (
            <Stack.Navigator screenOptions={headerStyle}>
              <Stack.Screen name="PublicRoot" options={{ headerShown: false }}>
                {() => <PublicStack guest />}
              </Stack.Screen>
              <Stack.Screen name="Login" options={{ title: 'Connexion' }}>
                {(props) => <LoginScreen {...props} onLogin={handleLogin} />}
              </Stack.Screen>
            </Stack.Navigator>
          )}
        </NavigationContainer>
      </View>
    </View>
  );
}
