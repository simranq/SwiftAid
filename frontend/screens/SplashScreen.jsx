import { useEffect, useRef } from "react";
import { View, Animated, StyleSheet } from "react-native";
import { useAuth } from "../utils/authContext";

export default function SplashScreen({ navigation }) {
  const { user, loading } = useAuth();
  useEffect(() => {
    if (!loading) {
      // Check if user is authenticated
      if (user) {
        // User is signed in, navigate to main app
        navigation.replace('MainTabs');
      } else {
        // User is not signed in, navigate to login
        navigation.replace('Login');
      }
    }
  }, [user, loading, navigation]);

  const scaleAnim = useRef(new Animated.Value(0)).current;
  useEffect(() => {    
    Animated.timing(scaleAnim, {
      toValue: 1,
      duration: 1500,
      useNativeDriver: true,
    }).start();

    // After the animation, navigate to the Login screen after a delay.
    const timer = setTimeout(() => {
      navigation.navigate("Signup");
    }, 3000);

    return () => clearTimeout(timer);
  }, []);

  return (
    <View style={styles.container}>
      <Animated.Image
        source={require("../assets/logo.png")}
        style={[styles.logo, { transform: [{ scale: scaleAnim }] }]}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: "#FFFFFE",
    justifyContent: "center",
    alignItems: "center",
  },
  logo: {
    width: 200,
    height: 200,
    resizeMode: "contain",
  },
});
