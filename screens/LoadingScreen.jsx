import { View, Text, StyleSheet, ActivityIndicator } from "react-native";

export default function LoadingScreen() {
  return (
    <View style={styles.container}>
      <ActivityIndicator size="large" color="#8133ffff" />
      <Text style={styles.text}>SwiftAid is loading...</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
    backgroundColor: "#F8F0FB", 
  },
  text: {
    marginTop: 16,
    fontSize: 16,
    color: "#4B0082",
    fontFamily: "Montserrat_400Regular",
  },
});
