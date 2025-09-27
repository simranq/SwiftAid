import React, { useState, useEffect } from "react";
import {
  View,
  Text,
  TextInput,
  Pressable,
  ImageBackground,
  StyleSheet,
  Alert,
  ActivityIndicator,
} from "react-native";
import { MaterialIcons } from "@expo/vector-icons";
import { useNavigation } from "@react-navigation/native";
import { LinearGradient } from "expo-linear-gradient";
import {
  useFonts,
  Montserrat_400Regular,
  Montserrat_600SemiBold,
} from "@expo-google-fonts/montserrat";
import { signInWithEmailAndPassword } from "firebase/auth";
import { doc, getDoc } from "firebase/firestore";
import NetInfo from "@react-native-community/netinfo";
import { auth, db } from "../utils/firebaseConfig";

const LoginScreen = () => {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState("");
  const navigation = useNavigation();

  const [fontsLoaded] = useFonts({
    Montserrat_400Regular,
    Montserrat_600SemiBold,
  });

  useEffect(() => {
    const unsubscribe = NetInfo.addEventListener((state) => {
      if (!state.isConnected) {
        Alert.alert("No Internet", "Please connect to proceed.");
      }
    });
    return () => unsubscribe();
  }, []);

  const handleLogin = async () => {
    setLoading(true);
    setErrorMsg("");
    try {
      const userCredential = await signInWithEmailAndPassword(auth, email, password);
      const user = userCredential.user;
      
      // Get Firebase token for backend testing
      const token = await user.getIdToken();
      console.log('=== FIREBASE TOKEN FOR BACKEND TESTING ===');
      console.log('Token:', token);
      console.log('Token length:', token.length);
      console.log('User UID:', user.uid);
      console.log('Email:', user.email);
      console.log('=== END TOKEN ===');
      
      const userDoc = await getDoc(doc(db, "users", user.uid));
      const userData = userDoc.exists() ? userDoc.data() : null;

      setLoading(false);
      
      navigation.navigate("PatientData", { userData });
      
    } catch (error) {
      setLoading(false);
      setErrorMsg(error.message);
    }
  };

  if (!fontsLoaded) return <ActivityIndicator size="large" color="#742aeb" />;

  return (
    <ImageBackground
      source={require("../assets/login-bg.png")}
      style={styles.background}
      blurRadius={25}
      resizeMode="cover"
    >
      <View style={styles.container}>
        <Text style={styles.title}>You're Safe Here</Text>

        <View style={styles.inputWrapper}>
          <MaterialIcons name="email" size={20} color="#6724d3" />
          <TextInput
            placeholder="Email"
            placeholderTextColor="#aaa"
            style={styles.input}
            value={email}
            onChangeText={setEmail}
            autoCapitalize="none"
            keyboardType="email-address"
            textContentType="emailAddress"
          />
        </View>

        <View style={styles.inputWrapper}>
          <MaterialIcons name="lock" size={20} color="#6724d3" />
          <TextInput
            placeholder="Password"
            placeholderTextColor="#aaa"
            style={styles.input}
            secureTextEntry
            value={password}
            onChangeText={setPassword}
            textContentType="password"
          />
        </View>

        {errorMsg ? <Text style={styles.error}>{errorMsg}</Text> : null}

        <Pressable onPress={handleLogin} style={styles.buttonWrapper}>
          <LinearGradient
            colors={["#b291ff", "#742aeb"]}
            start={{ x: 0, y: 0 }}
            end={{ x: 1, y: 0 }}
            style={styles.button}
          >
            {loading ? (
              <ActivityIndicator color="#fff" />
            ) : (
              <Text style={styles.buttonText}>Log In</Text>
            )}
          </LinearGradient>
        </Pressable>

        <Text style={styles.footerText}>
          Don't have an account?{" "}
          <Text
            style={styles.link}
            onPress={() => navigation.navigate("Signup")}
          >
            Sign up
          </Text>
        </Text>
      </View>
    </ImageBackground>
  );
};

export default LoginScreen;

const styles = StyleSheet.create({
  background: {
    flex: 1,
    justifyContent: "center",
  },
  container: {
    padding: 24,
    backgroundColor: "rgba(255,255,255,0.85)",
    margin: 20,
    borderRadius: 16,
  },
  title: {
    fontFamily: "Montserrat_600SemiBold",
    fontSize: 28,
    color: "#6724d3",
    marginBottom: 24,
    textAlign: "center",
  },
  inputWrapper: {
    flexDirection: "row",
    alignItems: "center",
    borderBottomWidth: 1,
    borderColor: "#ccc",
    marginBottom: 16,
  },
  input: {
    flex: 1,
    padding: 8,
    fontFamily: "Montserrat_400Regular",
    fontSize: 16,
    color: "#333",
  },
  error: {
    color: "#d32f2f",
    fontFamily: "Montserrat_400Regular",
    fontSize: 14,
    marginBottom: 8,
    textAlign: "center",
  },
  buttonWrapper: {
    marginTop: 24,
    borderRadius: 8,
    overflow: "hidden",
  },
  button: {
    paddingVertical: 12,
    alignItems: "center",
  },
  buttonText: {
    fontFamily: "Montserrat_600SemiBold",
    fontSize: 18,
    color: "#fff",
  },
  footerText: {
    marginTop: 16,
    fontFamily: "Montserrat_400Regular",
    textAlign: "center",
    color: "#444",
  },
  link: {
    color: "#742aeb",
    fontWeight: "bold",
  },
});
