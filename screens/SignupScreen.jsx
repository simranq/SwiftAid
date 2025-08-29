import React, { useState } from "react";
import {
  View,
  Text,
  TextInput,
  Pressable,
  ImageBackground,
  StyleSheet,
  Alert,
} from "react-native";
import { MaterialIcons } from "@expo/vector-icons";
import { useNavigation } from "@react-navigation/native";
import { LinearGradient } from "expo-linear-gradient";
import {
  useFonts,
  Montserrat_400Regular,
  Montserrat_600SemiBold,
} from "@expo-google-fonts/montserrat";

import { createUserWithEmailAndPassword } from "firebase/auth";
import { auth } from "../utils/firebaseConfig";
import { signUpWithEmail } from "../utils/auth";

import LoadingScreen from "./LoadingScreen";

export default function SignupScreen() {
  const navigation = useNavigation();
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [isPressed, setIsPressed] = useState(false);

  const [fontsLoaded] = useFonts({
    Montserrat_400Regular,
    Montserrat_600SemiBold,
  });

  if (!fontsLoaded) return <LoadingScreen />;

  const handleSignup = async () => {
    if (!name || !email || !password) {
      Alert.alert("Missing Info", "Please fill out all fields.");
      return;
    }

    const result = await signUpWithEmail(name, email, password);

    if (result.success) {
      navigation.replace("HomeScreen");
    } else {
      Alert.alert("Signup Failed", result.error || "Something went wrong. Please try again.");
    }
  };

  return (
    <ImageBackground
      source={require("../assets/login-bg.png")}
      style={styles.background}
      blurRadius={25}
      resizeMode="cover"
    >
      <View style={styles.card}>
        <Text style={styles.title}>Create Account</Text>

        <View style={styles.inputBlock}>
          <MaterialIcons name="person" size={20} color="#4B0082" />
          <TextInput
            placeholder="Full Name"
            placeholderTextColor="#ccc"
            style={styles.input}
            value={name}
            onChangeText={setName}
          />
        </View>

        <View style={styles.inputBlock}>
          <MaterialIcons name="email" size={20} color="#4B0082" />
          <TextInput
            placeholder="Email"
            placeholderTextColor="#ccc"
            style={styles.input}
            value={email}
            onChangeText={setEmail}
            keyboardType="email-address"
          />
        </View>

        <View style={styles.inputBlock}>
          <MaterialIcons name="lock" size={20} color="#4B0082" />
          <TextInput
            placeholder="Password"
            placeholderTextColor="#ccc"
            style={styles.input}
            value={password}
            onChangeText={setPassword}
            secureTextEntry
          />
        </View>

        <Pressable
          onPress={handleSignup}
          onPressIn={() => setIsPressed(true)}
          onPressOut={() => setIsPressed(false)}
          style={styles.gradientWrapper}
        >
          <LinearGradient
            colors={
              isPressed
                ? ["#b291ffff", "#742aebff"]
                : ["#b89ef5ff", "#6724d3ff"]
            }
            start={{ x: 0, y: 0 }}
            end={{ x: 1, y: 0 }}
            style={[
              styles.gradientButton,
              isPressed && { transform: [{ scale: 0.98 }] },
            ]}
          >
            <Text style={styles.buttonText}>Sign Up</Text>
          </LinearGradient>
        </Pressable>

        <Pressable onPress={() => navigation.navigate("Login")}>
          <Text style={styles.loginText}>Already have an account? Log in</Text>
        </Pressable>
      </View>
    </ImageBackground>
  );
}

const styles = StyleSheet.create({
  background: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
  },
  card: {
    width: "85%",
    padding: 25,
    backgroundColor: "rgba(0, 0, 0, 0.4)",
    borderRadius: 20,
    borderColor: "rgba(255, 255, 255, 0.3)",
    borderWidth: 1,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.3,
    shadowRadius: 10,
    elevation: 8,
  },
  title: {
    fontSize: 28,
    fontFamily: "Montserrat_600SemiBold",
    textAlign: "center",
    color: "#fff",
    marginBottom: 20,
  },
  inputBlock: {
    flexDirection: "row",
    alignItems: "center",
    borderBottomWidth: 1,
    borderColor: "#ccc",
    marginBottom: 20,
  },
  input: {
    flex: 1,
    fontFamily: "Montserrat_400Regular",
    fontSize: 16,
    color: "#fff",
    paddingVertical: 8,
    marginLeft: 10,
  },
  gradientWrapper: {
    borderRadius: 8,
    overflow: "hidden",
    marginTop: 10,
  },
  gradientButton: {
    paddingVertical: 12,
    alignItems: "center",
  },
  buttonText: {
    fontFamily: "Montserrat_600SemiBold",
    color: "#fff",
    fontSize: 16,
  },
  loginText: {
    marginTop: 20,
    textAlign: "center",
    fontFamily: "Montserrat_400Regular",
    color: "#fff",
  },
});
