import React, { useState, useEffect } from "react";
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  Switch,
  Alert,
  ScrollView,
  ActivityIndicator,
} from "react-native";
import { MaterialIcons } from "@expo/vector-icons";
import { getAuth } from "firebase/auth";
import { getFirestore, doc, setDoc, onSnapshot } from "firebase/firestore";
import { useNavigation } from "@react-navigation/native";
import {
  useFonts,
  Montserrat_400Regular,
  Montserrat_600SemiBold,
} from "@expo-google-fonts/montserrat";

const diseasesList = [
  "Cardiac",
  "Diabetes",
  "Asthma",
  "Hypertension",
  "Epilepsy",
];

export default function PatientData() {
  const [selected, setSelected] = useState({});
  const [loading, setLoading] = useState(false);
  const [successMsg, setSuccessMsg] = useState("");
  const navigation = useNavigation();

  const [fontsLoaded] = useFonts({
    Montserrat_400Regular,
    Montserrat_600SemiBold,
  });

  useEffect(() => {
    const auth = getAuth();

    const db = getFirestore();
    const user = auth.currentUser;
    if (!user) return;

    const unsub = onSnapshot(doc(db, "users", user.uid), (docSnap) => {
      if (docSnap.exists()) {
        const diseases = docSnap.data().diseases || [];
        const selectedObj = {};
        diseases.forEach((d) => {
          if (d !== "None") selectedObj[d] = true;
        });
        setSelected(selectedObj);
      }
    });

    return () => unsub();
  }, []);

  const handleToggle = (disease) => {
    setSelected((prev) => ({
      ...prev,
      [disease]: !prev[disease],
    }));
    setSuccessMsg("");
  };

  const handleNoneToggle = () => {
    setSelected({});
    setSuccessMsg("");
  };

  const handleSubmit = async () => {
    setLoading(true);
    setSuccessMsg("");
    const auth = getAuth();
    const db = getFirestore();
    const user = auth.currentUser;
    if (!user) {
      setLoading(false);
      Alert.alert("Error", "No user logged in. Please log in again.");
      return;
    }

    const selectedDiseases = Object.keys(selected).filter((d) => selected[d]);
    try {
      await setDoc(
        doc(db, "users", user.uid),
        {
          diseases: selectedDiseases.length > 0 ? selectedDiseases : ["None"],
        },
        { merge: true }
      );
      setLoading(false);
      setSuccessMsg("Your health info has been saved!");
      setTimeout(() => {
        navigation.navigate("HomeScreen");
      }, 1200);
    } catch (err) {
      setLoading(false);
      Alert.alert(
        "Error",
        "We couldn't save your data. Please check your connection and try again."
      );
    }
  };

  if (!fontsLoaded) {
    return (
      <View style={{ flex: 1, justifyContent: "center", alignItems: "center" }}>
        <ActivityIndicator size="large" color="#6724d3" />
      </View>
    );
  }

  return (
    <ScrollView contentContainerStyle={styles.scrollContainer}>
      <View style={styles.container}>
        <View style={styles.iconRow}>
          <MaterialIcons name="person" size={28} color="#6724d3" />
          <Text style={styles.greeting}>Welcome!</Text>
        </View>
        <Text style={styles.title}>
          Let us know about any health conditions you have.
        </Text>
        <Text style={styles.subtitle}>
          This helps us respond quickly in case of an emergency.
        </Text>
        <View style={styles.diseaseList}>
          {diseasesList.map((disease) => (
            <View key={disease} style={styles.row}>
              <Text style={styles.label}>{disease}</Text>
              <Switch
                value={!!selected[disease]}
                onValueChange={() => handleToggle(disease)}
                trackColor={{ false: "#ccc", true: "#b291ff" }}
                thumbColor={selected[disease] ? "#6724d3" : "#f4f3f4"}
              />
            </View>
          ))}
          <View style={styles.row}>
            <Text style={styles.label}>None</Text>
            <Switch
              value={Object.keys(selected).length === 0}
              onValueChange={handleNoneToggle}
              trackColor={{ false: "#ccc", true: "#b291ff" }}
              thumbColor={
                Object.keys(selected).length === 0 ? "#6724d3" : "#f4f3f4"
              }
            />
          </View>
        </View>
        {successMsg ? (
          <View style={styles.successRow}>
            <MaterialIcons name="check-circle" size={22} color="#388e3c" />
            <Text style={styles.success}>{successMsg}</Text>
          </View>
        ) : null}
        <TouchableOpacity
          style={styles.button}
          onPress={handleSubmit}
          disabled={loading}
        >
          {loading ? (
            <ActivityIndicator color="#fff" />
          ) : (
            <Text style={styles.buttonText}>Save & Continue</Text>
          )}
        </TouchableOpacity>
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  scrollContainer: {
    flexGrow: 1,
    justifyContent: "center",
    backgroundColor: "#f3f0fa",
  },
  container: {
    padding: 24,
    margin: 20,
    borderRadius: 16,
    backgroundColor: "rgba(255,255,255,0.95)",
    elevation: 3,
    shadowColor: "#6724d3",
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.15,
    shadowRadius: 8,
  },
  iconRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    marginBottom: 8,
  },
  greeting: {
    fontFamily: "Montserrat_600SemiBold",
    fontSize: 20,
    color: "#6724d3",
    textAlign: "center",
    marginLeft: 8,
  },
  title: {
    fontFamily: "Montserrat_600SemiBold",
    fontSize: 22,
    fontWeight: "bold",
    marginBottom: 8,
    textAlign: "center",
    padding: 10,
    backgroundColor: "#6724d3",
    color: "#fff",
    borderRadius: 8,
  },
  subtitle: {
    fontFamily: "Montserrat_400Regular",
    fontSize: 15,
    color: "#444",
    textAlign: "center",
    marginBottom: 18,
  },
  diseaseList: {
    marginBottom: 16,
  },
  row: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginBottom: 16,
    backgroundColor: "#ede7f6",
    borderRadius: 8,
    paddingHorizontal: 12,
    paddingVertical: 8,
    elevation: 1,
  },
  label: {
    fontFamily: "Montserrat_400Regular",
    fontSize: 17,
    color: "#6724d3",
  },
  button: {
    backgroundColor: "#6724d3",
    padding: 16,
    borderRadius: 8,
    alignItems: "center",
    marginTop: 24,
    width: "60%",
    alignSelf: "center",
    elevation: 2,
  },
  buttonText: {
    color: "#fff",
    fontSize: 18,
    fontWeight: "bold",
    fontFamily: "Montserrat_600SemiBold",
  },
  successRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    marginVertical: 8,
  },
  success: {
    color: "#388e3c",
    fontFamily: "Montserrat_600SemiBold",
    fontSize: 16,
    textAlign: "center",
    marginLeft: 6,
  },
});