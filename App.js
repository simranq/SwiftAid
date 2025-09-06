import {
  useFonts,
  Montserrat_400Regular,
  Montserrat_600SemiBold,
} from "@expo-google-fonts/montserrat";
import { NavigationContainer } from "@react-navigation/native";
import { createNativeStackNavigator } from "@react-navigation/native-stack";
// import { View, Text } from "react-native";

import SplashScreen from "./screens/SplashScreen";
// import FirebaseTestScreen from "./screens/FirebaseTestScreen";

import LoadingScreen from "./screens/LoadingScreen";

import SignupScreen from "./screens/SignupScreen";
import HomeScreen from "./screens/HomeScreen";
import LoginScreen from './screens/LoginScreen';

const Stack = createNativeStackNavigator();

export default function App() {
  const [fontsLoaded] = useFonts({
    Montserrat_400Regular,
    Montserrat_600SemiBold,
  });

  if (!fontsLoaded) {
    return <LoadingScreen />;
  }

  return (
    <NavigationContainer>
      <Stack.Navigator
        initialRouteName="SwiftAid - Every Second Counts"
        screenOptions={{ headerShown: false }}
      >
        <Stack.Screen
          name="SwiftAid - Every Second Counts"
          component={SplashScreen}
        />
        <Stack.Screen name="Signup" component={SignupScreen} />
        <Stack.Screen name="Login" component={LoginScreen} />
        
        <Stack.Screen name="HomeScreen" component={HomeScreen} />

        {/* <Stack.Screen name="FirebaseTestScreen" component={FirebaseTestScreen} /> */}
      </Stack.Navigator>
    </NavigationContainer>
  );
}
