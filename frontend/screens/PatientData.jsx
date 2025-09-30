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
  SafeAreaView,
} from "react-native";
import { MaterialIcons } from "@expo/vector-icons";
import { getAuth } from "firebase/auth";
import { getFirestore, doc, setDoc, onSnapshot } from "firebase/firestore";
import { useNavigation } from "@react-navigation/native";
import {
  useFonts,
  Montserrat_400Regular,
  Montserrat_600SemiBold,
  Montserrat_700Bold,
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
    Montserrat_700Bold,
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
        navigation.navigate("Home");
      }, 1500);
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
    <SafeAreaView style={styles.safeArea}>
      {/* Fixed Header */}
      <View style={styles.header}>
        <TouchableOpacity
          style={styles.backButton}
          onPress={() => navigation.goBack()}
        >
          <MaterialIcons name="arrow-back" size={24} color="#4B0082" />
        </TouchableOpacity>
        <Text style={styles.headerTitle}>Patient Data</Text>
        <View style={styles.headerRight} />
      </View>

      {/* Scrollable Content */}
      <ScrollView 
        style={styles.scrollView}
        contentContainerStyle={styles.scrollContainer}
        showsVerticalScrollIndicator={false}
      >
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
                  trackColor={{ false: "#767577", true: "#b291ff" }}
                  thumbColor={selected[disease] ? "#6724d3" : "#f4f3f4"}
                  ios_backgroundColor="#3e3e3e"
                />
              </View>
            ))}
            
            <View style={styles.row}>
              <Text style={styles.label}>None</Text>
              <Switch
                value={Object.keys(selected).length === 0}
                onValueChange={handleNoneToggle}
                trackColor={{ false: "#767577", true: "#b291ff" }}
                thumbColor={
                  Object.keys(selected).length === 0 ? "#6724d3" : "#f4f3f4"
                }
                ios_backgroundColor="#3e3e3e"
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
            style={[styles.button, loading && styles.buttonDisabled]}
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
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: "#f3f0fa",
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 20,
    paddingVertical: 15,
    backgroundColor: '#fff',
    borderBottomWidth: 1,
    borderBottomColor: '#e0e0e0',
    // For iOS shadow
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 3,
    // For Android shadow
    elevation: 3,
  },
  backButton: {
    padding: 5,
  },
  headerTitle: {
    color: '#4B0082',
    fontSize: 18,
    fontFamily: 'Montserrat_600SemiBold',
    textAlign: 'center',
    flex: 1,
  },
  headerRight: {
    width: 34, // Same as back button for balance
  },
  scrollView: {
    flex: 1,
  },
  scrollContainer: {
    flexGrow: 1,
    paddingVertical: 20,
  },
  container: {
    marginHorizontal: 20,
    padding: 20,
    borderRadius: 16,
    backgroundColor: "#fff",
    // Shadow
    shadowColor: "#6724d3",
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 8,
    elevation: 3,
  },
  iconRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    marginBottom: 16,
  },
  greeting: {
    fontFamily: "Montserrat_600SemiBold",
    fontSize: 20,
    color: "#6724d3",
    marginLeft: 8,
  },
  title: {
    fontFamily: "Montserrat_600SemiBold",
    fontSize: 18,
    textAlign: "center",
    marginBottom: 12,
    color: "#333",
    lineHeight: 24,
  },
  subtitle: {
    fontFamily: "Montserrat_400Regular",
    fontSize: 14,
    color: "#666",
    textAlign: "center",
    marginBottom: 24,
    lineHeight: 20,
  },
  diseaseList: {
    marginBottom: 20,
  },
  row: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginBottom: 16,
    backgroundColor: "#f8f5ff",
    borderRadius: 12,
    paddingHorizontal: 16,
    paddingVertical: 14,
    borderWidth: 1,
    borderColor: "#e8e0ff",
  },
  label: {
    fontFamily: "Montserrat_400Regular",
    fontSize: 16,
    color: "#6724d3",
  },
  button: {
    backgroundColor: "#6724d3",
    padding: 16,
    borderRadius: 12,
    alignItems: "center",
    marginTop: 16,
    shadowColor: "#6724d3",
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.3,
    shadowRadius: 4,
    elevation: 3,
  },
  buttonDisabled: {
    backgroundColor: "#b291ff",
  },
  buttonText: {
    color: "#fff",
    fontSize: 16,
    fontFamily: "Montserrat_600SemiBold",
  },
  successRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    marginVertical: 12,
    padding: 12,
    backgroundColor: "#e8f5e8",
    borderRadius: 8,
    borderLeftWidth: 4,
    borderLeftColor: "#388e3c",
  },
  success: {
    color: "#388e3c",
    fontFamily: "Montserrat_600SemiBold",
    fontSize: 14,
    marginLeft: 8,
  },
});