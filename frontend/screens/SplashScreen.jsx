import { useEffect, useRef } from "react";
import { View, Animated, StyleSheet } from "react-native";
import { useAuth } from "../utils/authContext";

export default function SplashScreen({ navigation }) {
  const { user, loading } = useAuth();
  const scaleAnim = useRef(new Animated.Value(0)).current;
  
  useEffect(() => {    
    Animated.timing(scaleAnim, {
      toValue: 1,
      duration: 1500,
      useNativeDriver: true,
    }).start();

    // After the animation, navigate based on auth state
    const timer = setTimeout(() => {
      if (!loading) {
        if (user) {
          // User is signed in, navigate to Home
          navigation.replace('Home');
        } else {
          // User is not signed in, navigate to Signup
          navigation.replace('Signup');
        }
      }
    }, 3000);

    return () => clearTimeout(timer);
  }, [loading, user, navigation]);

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