import React, { useState } from "react";
import {
  View,
  Text,
  TextInput,
  Pressable,
  StyleSheet,
  Image,
  ImageBackground,
} from "react-native";
import { LinearGradient } from "expo-linear-gradient";
import { useNavigation } from "@react-navigation/native";
import { MaterialIcons } from "@expo/vector-icons";
import {
  useFonts,
  Montserrat_400Regular,
  Montserrat_600SemiBold,
} from "@expo-google-fonts/montserrat";

export default function LoginScreen() {
  const navigation = useNavigation();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [fontsLoaded] = useFonts({
    Montserrat_400Regular,
    Montserrat_600SemiBold,
  });

  if (!fontsLoaded) return null;

  const handleLogin = () => {
    console.log("Logging in with:", email, password);
  };

  return (
    <ImageBackground
      source={require("../assets/images/login-bg.png")}
      style={styles.background}
      blurRadius={25}
    >
      <View style={styles.card}>
        <Image
          source={require("../assets/images/logo.png")}
          style={styles.logoImage}
        />
        <Text style={styles.title}>Login</Text>
        <Text style={styles.subtitle}>Emergency Access Portal</Text>

        <View style={styles.inputGroup}>
          <MaterialIcons
            name="email"
            size={20}
            color="#ccc"
            style={styles.icon}
          />
          <TextInput
            style={styles.input}
            placeholder="Email"
            placeholderTextColor="#bbb"
            value={email}
            onChangeText={setEmail}
            keyboardType="email-address"
          />
        </View>

        <View style={styles.inputGroup}>
          <MaterialIcons
            name="lock"
            size={20}
            color="#ccc"
            style={styles.icon}
          />
          <TextInput
            style={styles.input}
            placeholder="Password"
            placeholderTextColor="#bbb"
            secureTextEntry
            value={password}
            onChangeText={setPassword}
          />
        </View>

        <Pressable onPress={handleLogin} style={styles.gradientWrapper}>
          <LinearGradient
            colors={["#d29aea", "#e039bc"]}
            start={{ x: 0, y: 0 }}
            end={{ x: 1, y: 0 }}
            style={styles.gradientButton}
          >
            <Text style={styles.buttonText}>Access SwiftAid</Text>
          </LinearGradient>
        </Pressable>

        <Pressable onPress={() => navigation.navigate("Signup")}>
          <Text style={styles.link}>New here? Create an account</Text>
        </Pressable>
      </View>
    </ImageBackground>
  );
}

const styles = StyleSheet.create({
  background: {
    flex: 1,
    justifyContent: "center",
  },
  card: {
    marginHorizontal: 30,
    padding: 25,
    backgroundColor: "rgba(0, 0, 0, 0.4)",
    borderRadius: 20,
    borderColor: "rgba(255, 255, 255, 0.2)",
    borderWidth: 1,
  },
  logoImage: {
    width: 200,
    height: 100,
    borderRadius: 45,
    alignSelf: "center",
    marginBottom: 8,
    resizeMode: "cover",
  },
  title: {
    fontSize: 28,
    fontFamily: "Montserrat_600SemiBold",
    textAlign: "center",
    color: "#fff",
  },
  subtitle: {
    fontSize: 14,
    fontFamily: "Montserrat_400Regular",
    textAlign: "center",
    color: "#eee",
    marginBottom: 30,
  },
  inputGroup: {
    flexDirection: "row",
    alignItems: "center",
    borderBottomWidth: 1,
    borderColor: "#ccc",
    marginBottom: 20,
  },
  icon: {
    marginRight: 10,
  },
  input: {
    flex: 1,
    fontFamily: "Montserrat_400Regular",
    fontSize: 16,
    color: "#fff",
    paddingVertical: 8,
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
  link: {
    marginTop: 20,
    textAlign: "center",
    fontFamily: "Montserrat_400Regular",
    color: "#fff",
  },
});
