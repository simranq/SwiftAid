import { View, Text, StyleSheet, TouchableOpacity } from 'react-native';
import { useNavigation } from '@react-navigation/native';
import { MaterialIcons } from '@expo/vector-icons';

export default function HomeScreen() {
  const navigation = useNavigation();

  return (
    <View style={styles.container}>
      {/* Header */}
      <Text style={styles.welcome}>Welcome to SwiftAid</Text>
      <Text style={styles.subtext}>Your emergency companion</Text>

      {/* SOS Button */}
      <TouchableOpacity
        style={styles.sosButton}
        onPress={() => navigation.navigate('Emergency')}
      >
        <MaterialIcons name="report" size={24} color="#fff" />
        <Text style={styles.sosText}>Tap for SOS</Text>
      </TouchableOpacity>

      {/* Quick Access */}
      <View style={styles.quickAccess}>
        <TouchableOpacity onPress={() => navigation.navigate('Map')} style={styles.iconBlock}>
          <MaterialIcons name="location-on" size={40} color="#4B0082" />
          <Text style={styles.label}>Nearby Help</Text>
        </TouchableOpacity>

        <TouchableOpacity onPress={() => navigation.navigate('Profile')} style={styles.iconBlock}>
          <MaterialIcons name="person" size={40} color="#4B0082" />
          <Text style={styles.label}>Your Info</Text>
        </TouchableOpacity>

        <TouchableOpacity onPress={() => navigation.navigate('Settings')} style={styles.iconBlock}>
          <MaterialIcons name="settings" size={40} color="#4B0082" />
          <Text style={styles.label}>Settings</Text>
        </TouchableOpacity>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#F8F9FF',
    alignItems: 'center',
    justifyContent: 'center',
    padding: 20,
  },
  welcome: {
    fontSize: 24,
    fontWeight: '600',
    color: '#4B0082',
    marginBottom: 4,
    fontFamily: 'Montserrat',
  },
  subtext: {
    fontSize: 16,
    color: '#555',
    marginBottom: 30,
  },
  sosButton: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#FF3366',
    paddingVertical: 16,
    paddingHorizontal: 30,
    borderRadius: 50,
    marginBottom: 40,
  },
  sosText: {
    color: '#fff',
    fontSize: 18,
    fontWeight: 'bold',
    marginLeft: 10,
  },
  quickAccess: {
    flexDirection: 'row',
    justifyContent: 'space-around',
    width: '100%',
  },
  iconBlock: {
    alignItems: 'center',
  },
  label: {
    textAlign: 'center',
    fontSize: 14,
    color: '#333',
    marginTop: 6,
  },
});
