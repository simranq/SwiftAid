import {
  useFonts,
  Montserrat_400Regular,
  Montserrat_600SemiBold,
} from "@expo-google-fonts/montserrat";
import { NavigationContainer } from "@react-navigation/native";
import { createBottomTabNavigator } from "@react-navigation/bottom-tabs";
import { MaterialIcons } from "@expo/vector-icons";

import SplashScreen from "./screens/SplashScreen";
import LoadingScreen from "./screens/LoadingScreen";
import SignupScreen from "./screens/SignupScreen";
import LoginScreen from "./screens/LoginScreen";
import HomeScreen from "./screens/HomeScreen";
import PatientData from "./screens/PatientData";
import EmergencyScreen from "./screens/EmergencyScreen";
import SettingsScreen from "./screens/SettingsScreen";
// import EmergencyHistoryScreen from "./screens/EmergencyHistoryScreen";

const Tab = createBottomTabNavigator();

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
      <Tab.Navigator
        initialRouteName="Splash"
        screenOptions={({ route }) => ({
          headerShown: false,
          tabBarIcon: ({ color, size }) => {
            let iconName;
            if (route.name === "home") iconName = "home";
            // if (route.name === "PatientData") iconName = "assignment";            
            if (route.name === "Signup") iconName = "login";
            // if (route.name === "Splash") iconName = "hourglass-empty";
            return <MaterialIcons name={iconName} size={size} color={color} />;
          },
        })}
      >
        <Tab.Screen name="Home" component={HomeScreen} />
        <Tab.Screen name="PatientData" component={PatientData} />
        <Tab.Screen name="Splash" component={SplashScreen} />
        <Tab.Screen name="Signup" component={SignupScreen} /> 
        <Tab.Screen name="Login" component={LoginScreen} />
        <Tab.Screen name="Emergency" component={EmergencyScreen} />
        <Tab.Screen name="Settings" component={SettingsScreen} />
        {/* <Tab.Screen name="EmergencyHistory" component={EmergencyHistoryScreen} />         */}
      </Tab.Navigator>
    </NavigationContainer>
  );
}