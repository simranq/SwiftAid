import React, { useState, useEffect } from 'react';
import { View, Text, StyleSheet, TouchableOpacity, ScrollView, TextInput, Dimensions, Modal, ActivityIndicator, Alert } from 'react-native';
import { useNavigation } from '@react-navigation/native';
import { MaterialIcons } from '@expo/vector-icons';
import * as Location from 'expo-location';
import { API_BASE_URL } from '../utils/config';
import { auth, db } from "../utils/firebaseConfig";
const { width } = Dimensions.get('window');

export default function HomeScreen() {
  const [currentScreen, setCurrentScreen] = useState('home');
  const [symptoms, setSymptoms] = useState({ fever: 0, cough: 0, headache: 0, chest_pain: 0, breathing_difficulty: 0 });
  const [predictionReport, setPredictionReport] = useState(null);
  const [loading, setLoading] = useState(false);
  const [profile, setProfile] = useState({ name: '', phone: '', medical_history: '' });
  const [contacts, setContacts] = useState([]);
  const [newContact, setNewContact] = useState({ name: '', phone: '' });
  const [showModal, setShowModal] = useState({ visible: false, title: '', message: '' });
  const [authToken, setAuthToken] = useState(null);
  const [uid, setUid] = useState(null);
  const [location, setLocation] = useState(null);
  const [isAuthReady, setIsAuthReady] = useState(false);

  const navigation = useNavigation();

  // Initialize Firebase and handle authentication
  useEffect(() => {
    const initFirebase = async () => {
      try {
        const unsubscribe = auth.onAuthStateChanged(async (user) => {
          if (user) {
            console.log('User authenticated:', user.uid);
            setUid(user.uid);
            const token = await user.getIdToken();
            setAuthToken(token);
            setIsAuthReady(true);
          } else {

            setShowModal({
              visible: true,
              title: 'Authentication Error',
              message: 'Failed to initialize app. Please restart.'
            });
          }

        });

        return () => unsubscribe();
      } catch (error) {
        console.error("Firebase initialization error:", error);
        setShowModal({
          visible: true,
          title: 'Initialization Error',
          message: 'Failed to initialize the application.'
        });
      }
    };

    initFirebase();

    // Request location permissions
    (async () => {
      try {
        let { status } = await Location.requestForegroundPermissionsAsync();
        if (status !== 'granted') {
          setShowModal({
            visible: true,
            title: 'Permission Denied',
            message: 'Location access is required for SOS functionality.'
          });
          return;
        }
        let currentLocation = await Location.getCurrentPositionAsync({});
        setLocation({
          lat: currentLocation.coords.latitude,
          lng: currentLocation.coords.longitude
        });
      } catch (error) {
        console.error("Location error:", error);
        setShowModal({
          visible: true,
          title: 'Location Error',
          message: 'Failed to get your location.'
        });
      }
    })();
  }, []);

  // Fetch user profile and contacts when the 'Your Info' screen is selected
  useEffect(() => {
    if (currentScreen === 'info' && isAuthReady) {
      fetchUserProfile();
      fetchContacts();
    }
  }, [currentScreen, isAuthReady]);

  // Simple logout function (remove auth context dependency for now)
  const handleLogout = async () => {
    Alert.alert(
      'Logout',
      'Are you sure you want to logout?',
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Logout', onPress: async () => {
            try {
              await auth.signOut();
              // Navigate to login screen
              navigation.reset({
                index: 0,
                routes: [{ name: 'Login' }],
              });
            } catch (error) {
              console.error('Logout error:', error);
              Alert.alert('Error', 'Failed to logout');
            }
          }
        },
      ]
    );
  };

  const fetchUserProfile = async () => {
    if (!uid || !authToken) {
      setShowModal({ visible: true, title: 'Error', message: 'User not authenticated.' });
      return;
    }

    setLoading(true);
    try {
      const response = await fetch(`${API_BASE_URL}/profile?uid=${uid}`, {
        headers: {
          'Authorization': `Bearer ${authToken}`,
          'Content-Type': 'application/json'
        }
      });

      if (response.ok) {
        const data = await response.json();
        setProfile({
          name: data.name || '',
          phone: data.phone || '',
          medical_history: data.medical_history || ''
        });
      } else if (response.status === 404) {
        // Profile doesn't exist yet - this is normal for new users
        console.log('Profile not found, will create one when saved');
      } else {
        throw new Error(`HTTP ${response.status}`);
      }
    } catch (error) {
      console.error("Profile fetch error:", error);
      if (!error.message.includes('404')) {
        setShowModal({
          visible: true,
          title: 'Error',
          message: 'Failed to fetch profile. Please check your connection.'
        });
      }
    } finally {
      setLoading(false);
    }
  };

  const fetchContacts = async () => {
    if (!uid || !authToken) {
      setShowModal({ visible: true, title: 'Error', message: 'User not authenticated.' });
      return;
    }

    setLoading(true);
    try {
      const response = await fetch(`${API_BASE_URL}/contacts?uid=${uid}`, {
        headers: {
          'Authorization': `Bearer ${authToken}`,
          'Content-Type': 'application/json'
        }
      });

      if (response.ok) {
        const data = await response.json();
        setContacts(data.contacts || []);
      } else {
        throw new Error(`HTTP ${response.status}`);
      }
    } catch (error) {
      console.error("Contacts fetch error:", error);
      setShowModal({
        visible: true,
        title: 'Error',
        message: 'Failed to fetch contacts. Please check your connection.'
      });
    } finally {
      setLoading(false);
    }
  };
  const saveProfile = async () => {
    if (!uid || !authToken) {
      setShowModal({ visible: true, title: 'Error', message: 'User not authenticated.' });
      return;
    }

    setLoading(true);
    try {
      const response = await fetch(`${API_BASE_URL}/profile`, {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${authToken}`
        },
        body: JSON.stringify({
          uid: uid,
          ...profile
        }),
      });

      const result = await response.json();
      if (response.ok) {
        setShowModal({
          visible: true,
          title: 'Success',
          message: result.message || 'Profile saved successfully!'
        });
      } else {
        throw new Error(result.detail || `HTTP ${response.status}`);
      }
    } catch (error) {
      console.error("Save profile error:", error);
      setShowModal({
        visible: true,
        title: 'Error',
        message: 'Failed to save profile. Please check your connection.'
      });
    } finally {
      setLoading(false);
    }
  };

  const predictSeverity = async () => {
    if (!uid || !authToken) {
      setShowModal({ visible: true, title: 'Error', message: 'User not authenticated.' });
      return;
    }

    setLoading(true);
    try {
      const response = await fetch(`${API_BASE_URL}/predict`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${authToken}`
        },
        body: JSON.stringify({
          uid: uid,
          symptoms: Object.values(symptoms)
        }),
      });

      if (response.ok) {
        const result = await response.json();
        setPredictionReport({
          predicted_severity: result.severity,
          recommended_actions: result.recommended_actions
        });
      } else {
        const errorData = await response.json();
        throw new Error(errorData.detail || `HTTP ${response.status}`);
      }
    } catch (error) {
      console.error("Prediction error:", error);
      // Fallback to mock prediction if backend fails
      const totalSymptoms = Object.values(symptoms).reduce((acc, curr) => acc + curr, 0);
      const severityMap = ["Low", "Low to Moderate", "Moderate", "High", "Very High", "Critical"];
      const actionMap = [
        "Monitor your condition. No immediate action needed.",
        "Consider consulting a doctor.",
        "Seek medical advice promptly.",
        "Seek urgent medical attention.",
        "Call an ambulance immediately.",
        "Call an ambulance and inform a family member."
      ];

      const severity = severityMap[Math.min(totalSymptoms, 5)] || "Unknown";
      const actions = actionMap[Math.min(totalSymptoms, 5)] || "Seek professional medical help.";

      setPredictionReport({
        predicted_severity: severity,
        recommended_actions: actions
      });

      setShowModal({
        visible: true,
        title: 'Note',
        message: 'Using fallback prediction service. Backend might be unavailable.'
      });
    } finally {
      setLoading(false);
    }
  };

  const triggerSOS = async () => {
    if (!uid || !authToken) {
      setShowModal({ visible: true, title: 'Error', message: 'User not authenticated.' });
      return;
    }

    if (!location) {
      setShowModal({ visible: true, title: 'Error', message: 'Unable to get your location.' });
      return;
    }

    setLoading(true);

    // Navigate to EmergencyScreen immediately
    // In HomeScreen.jsx
    navigation.navigate('Emergency', {
      uid,
      authToken,
      location,
      symptoms: Object.values(symptoms),
    });

    try {
      const response = await fetch(`${API_BASE_URL}/sos`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${authToken}`
        },
        body: JSON.stringify({
          uid: uid,
          location: location,
          symptoms: Object.values(symptoms)
        }),
      });

      const result = await response.json();
      if (response.ok) {
        console.log('SOS sent successfully:', result.message);

      } else {
        throw new Error(result.detail || `HTTP ${response.status}`);
      }
    } catch (error) {
      console.error("SOS error:", error);
    } finally {
      setLoading(false);

    }
  };
  const addEmergencyContact = async () => {
    if (!uid || !authToken) {
      setShowModal({ visible: true, title: 'Error', message: 'User not authenticated.' });
      return;
    }

    if (!newContact.name || !newContact.phone) {
      setShowModal({ visible: true, title: 'Error', message: 'Please fill in all contact fields.' });
      return;
    }

    setLoading(true);
    try {
      const response = await fetch(`${API_BASE_URL}/contacts`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${authToken}`
        },
        body: JSON.stringify({
          uid: uid,
          ...newContact
        }),
      });

      const result = await response.json();
      if (response.ok) {
        setNewContact({ name: '', phone: '' });
        await fetchContacts();
        setShowModal({
          visible: true,
          title: 'Success',
          message: result.message || 'Contact added successfully!'
        });
      } else {
        throw new Error(result.detail || `HTTP ${response.status}`);
      }
    } catch (error) {
      console.error("Add contact error:", error);
      setShowModal({
        visible: true,
        title: 'Error',
        message: 'Failed to add contact. Please check your connection.'
      });
    } finally {
      setLoading(false);
    }
  };

  const renderHomeContent = () => (
    <View style={styles.contentContainer}>
      <Text style={styles.welcome}>Welcome to SwiftAid</Text>
      <Text style={styles.subtext}>Your emergency companion</Text>

      {/* SOS Button */}
      <TouchableOpacity
        style={[styles.sosButton, (loading || !isAuthReady || !location) && styles.disabledButton]}
        onPress={triggerSOS}
        disabled={loading || !isAuthReady || !location}
      >
        {loading ? (
          <ActivityIndicator size="small" color="#fff" />
        ) : (
          <>
            <MaterialIcons name="report" size={24} color="#fff" />
            <Text style={styles.sosText}>
              {!isAuthReady ? 'Initializing...' : !location ? 'Getting Location...' : 'Tap for SOS'}
            </Text>
          </>
        )}
      </TouchableOpacity>

      {/* Symptom Prediction Section */}
      <View style={styles.sectionContainer}>
        <Text style={styles.sectionHeader}>Predict Emergency Severity</Text>
        {Object.keys(symptoms).map(key => (
          <View key={key} style={styles.symptomRow}>
            <Text style={styles.symptomText}>
              {key.replace('_', ' ').replace(/\b\w/g, c => c.toUpperCase())}
            </Text>
            <TouchableOpacity
              onPress={() => setSymptoms({ ...symptoms, [key]: symptoms[key] === 1 ? 0 : 1 })}
              style={[styles.symptomButton, symptoms[key] === 1 && styles.symptomButtonActive]}
            >
              <Text style={[styles.symptomButtonText, symptoms[key] === 1 && styles.symptomButtonTextActive]}>
                {symptoms[key] ? 'Present' : 'Absent'}
              </Text>
            </TouchableOpacity>
          </View>
        ))}
        <TouchableOpacity
          onPress={predictSeverity}
          style={[styles.predictButton, loading && styles.disabledButton]}
          disabled={loading}
        >
          <Text style={styles.predictButtonText}>
            {loading ? 'Predicting...' : 'Predict'}
          </Text>
        </TouchableOpacity>

        {predictionReport && (
          <View style={styles.reportBox}>
            <Text style={styles.reportText}>
              Severity: {predictionReport.predicted_severity}
            </Text>
            <Text style={styles.reportText}>
              Actions: {predictionReport.recommended_actions}
            </Text>
          </View>
        )}
      </View>
    </View>
  );

  const renderNearbyHelpContent = () => (
    <View style={styles.contentContainer}>
      <Text style={styles.sectionHeader}>Nearby Emergency Services</Text>
      <View style={styles.nearbyItem}>
        <Text style={styles.nearbyTitle}>City General Hospital</Text>
        <Text style={styles.nearbySubtitle}>123 Main St, Anytown - 4.5 mi away</Text>
      </View>
      <View style={styles.nearbyItem}>
        <Text style={styles.nearbyTitle}>First Responders Station</Text>
        <Text style={styles.nearbySubtitle}>456 Oak Ave, Anytown - 2.1 mi away</Text>
      </View>
      <View style={styles.nearbyItem}>
        <Text style={styles.nearbyTitle}>SafeCare Clinic</Text>
        <Text style={styles.nearbySubtitle}>789 Pine Rd, Anytown - 7.8 mi away</Text>
      </View>
    </View>
  );

  const renderYourInfoContent = () => (
    <ScrollView style={styles.scrollContainer} contentContainerStyle={styles.scrollContent}>
      <View style={styles.contentContainer}>
        <Text style={styles.sectionHeader}>Personal Profile</Text>
        <View style={styles.inputGroup}>
          <TextInput
            style={styles.input}
            placeholder="Full Name"
            value={profile.name}
            onChangeText={(text) => setProfile({ ...profile, name: text })}
          />
          <TextInput
            style={styles.input}
            placeholder="Phone Number"
            keyboardType="phone-pad"
            value={profile.phone}
            onChangeText={(text) => setProfile({ ...profile, phone: text })}
          />
          <TextInput
            style={styles.inputArea}
            placeholder="Medical History"
            multiline
            value={profile.medical_history}
            onChangeText={(text) => setProfile({ ...profile, medical_history: text })}
          />
          <TouchableOpacity style={[styles.saveButton, (loading || !isAuthReady) && styles.disabledButton]} onPress={saveProfile} disabled={loading || !isAuthReady}>
            <Text style={styles.saveButtonText}>
              {loading ? 'Saving...' : 'Save Profile'}
            </Text>
          </TouchableOpacity>
        </View>

        <Text style={styles.sectionHeader}>Emergency Contacts</Text>
        {contacts.map((contact, index) => (
          <View key={index} style={styles.contactItem}>
            <View>
              <Text style={styles.contactName}>{contact.name}</Text>
              <Text style={styles.contactPhone}>{contact.phone}</Text>
            </View>
          </View>
        ))}
        <View style={styles.inputGroup}>
          <TextInput
            style={styles.input}
            placeholder="Contact Name"
            value={newContact.name}
            onChangeText={(text) => setNewContact({ ...newContact, name: text })}
          />
          <TextInput
            style={styles.input}
            placeholder="Contact Phone"
            keyboardType="phone-pad"
            value={newContact.phone}
            onChangeText={(text) => setNewContact({ ...newContact, phone: text })}
          />
          <TouchableOpacity style={[styles.addButton, (loading || !isAuthReady) && styles.disabledButton]} onPress={addEmergencyContact} disabled={loading || !isAuthReady}>
            <Text style={styles.addButtonText}>
              {loading ? 'Adding...' : 'Add Contact'}
            </Text>
          </TouchableOpacity>
        </View>
      </View>
    </ScrollView>
  );

  const renderSettingsContent = () => (
    <View style={styles.contentContainer}>
      <Text style={styles.sectionHeader}>Settings</Text>
      <Text style={styles.subtext}>App settings and configuration</Text>

      <TouchableOpacity
        style={styles.settingsButton}
        onPress={() => navigation.navigate('Settings')}
      >
        <MaterialIcons name="settings" size={24} color="#4B0082" />
        <Text style={styles.settingsButtonText}>Open Settings Screen</Text>
      </TouchableOpacity>

      <TouchableOpacity
        style={styles.logoutButton}
        onPress={handleLogout}
      >
        <MaterialIcons name="logout" size={24} color="#fff" />
        <Text style={styles.logoutButtonText}>Logout</Text>
      </TouchableOpacity>
    </View>
  );

  const renderScreen = () => {
    switch (currentScreen) {
      case 'home':
        return renderHomeContent();
      case 'nearby':
        return renderNearbyHelpContent();
      case 'info':
        return renderYourInfoContent();
      case 'settings':
        return renderSettingsContent();
      default:
        return renderHomeContent();
    }
  };

  const renderModal = () => (
    <Modal
      animationType="fade"
      transparent={true}
      visible={showModal.visible}
      onRequestClose={() => setShowModal({ visible: false, title: '', message: '' })}
    >
      <View style={styles.modalOverlay}>
        <View style={styles.modalContent}>
          <Text style={styles.modalTitle}>{showModal.title}</Text>
          <Text style={styles.modalMessage}>{showModal.message}</Text>
          <TouchableOpacity
            style={styles.modalButton}
            onPress={() => setShowModal({ visible: false, title: '', message: '' })}
          >
            <Text style={styles.modalButtonText}>OK</Text>
          </TouchableOpacity>
        </View>
      </View>
    </Modal>
  );

  return (
    <View style={styles.container}>
      <ScrollView contentContainerStyle={styles.scrollViewContent}>
        {renderScreen()}
      </ScrollView>

      {/* Bottom Navigation */}
      <View style={styles.bottomNav}>
        <TouchableOpacity style={styles.navItem} onPress={() => setCurrentScreen('home')}>
          <MaterialIcons name="home" size={24} color={currentScreen === 'home' ? '#4B0082' : '#888'} />
          <Text style={[styles.navText, currentScreen === 'home' && styles.navTextActive]}>Home</Text>
        </TouchableOpacity>
        <TouchableOpacity style={styles.navItem} onPress={() => setCurrentScreen('nearby')}>
          <MaterialIcons name="location-on" size={24} color={currentScreen === 'nearby' ? '#4B0082' : '#888'} />
          <Text style={[styles.navText, currentScreen === 'nearby' && styles.navTextActive]}>Nearby Help</Text>
        </TouchableOpacity>
        <TouchableOpacity style={styles.navItem} onPress={() => setCurrentScreen('info')}>
          <MaterialIcons name="person" size={24} color={currentScreen === 'info' ? '#4B0082' : '#888'} />
          <Text style={[styles.navText, currentScreen === 'info' && styles.navTextActive]}>Your Info</Text>
        </TouchableOpacity>
        <TouchableOpacity style={styles.navItem} onPress={() => setCurrentScreen('settings')}>
          <MaterialIcons name="settings" size={24} color={currentScreen === 'settings' ? '#4B0082' : '#888'} />
          <Text style={[styles.navText, currentScreen === 'settings' && styles.navTextActive]}>Settings</Text>
        </TouchableOpacity>
      </View>
      {renderModal()}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#F8F9FF',
    marginTop: 45,
  },
  loadingContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: '#F8F9FF',
  },
  loadingText: {
    fontFamily: 'Montserrat_600SemiBold',
    fontSize: 18,
    textAlign: 'center',
    marginTop: 20,
    color: '#4B0082',
  },
  scrollViewContent: {
    paddingBottom: 80,
    paddingHorizontal: 20,
  },
  contentContainer: {
    width: '100%',
    alignItems: 'center',
    paddingTop: 20,
  },
  welcome: {
    fontSize: 28,
    fontWeight: 'bold',
    color: '#4B0082',
    marginBottom: 8,
    fontFamily: 'Montserrat_600SemiBold',
    textAlign: 'center',
  },
  subtext: {
    fontSize: 16,
    color: '#666',
    marginBottom: 30,
    textAlign: 'center',
    fontFamily: 'Montserrat_600SemiBold',
  },
  sosButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#FF3366',
    paddingVertical: 18,
    paddingHorizontal: 30,
    borderRadius: 25,
    marginBottom: 30,
    width: width * 0.85,
  },
  sosText: {
    color: '#fff',
    fontSize: 20,
    fontWeight: 'bold',
    marginLeft: 12,
    fontFamily: 'Montserrat_600SemiBold',
  },
  disabledButton: {
    opacity: 0.6,
  },
  sectionContainer: {
    width: '100%',
    backgroundColor: '#fff',
    borderRadius: 20,
    padding: 20,
    marginBottom: 20,
    marginTop: 20
  },
  sectionHeader: {
    fontSize: 22,
    fontWeight: 'bold',
    color: '#4B0082',
    marginBottom: 15,
    marginTop: 15,
    textAlign: 'center',
    fontFamily: 'Montserrat_600SemiBold',
  },
  sectionSubtext: {
    fontSize: 14,
    color: '#666',
    marginBottom: 20,
    textAlign: 'center',
    fontFamily: 'Montserrat_400Regular',
  },
  symptomRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 15,
    paddingVertical: 5,
  },
  symptomText: {
    fontSize: 16,
    color: '#333',
    flex: 1,
    fontFamily: 'Montserrat_600SemiBold',
  },
  symptomButton: {
    paddingVertical: 8,
    paddingHorizontal: 20,
    borderRadius: 20,
    borderWidth: 2,
    borderColor: '#4B0082',
    backgroundColor: 'transparent',
  },
  symptomButtonActive: {
    backgroundColor: '#4B0082',
    borderColor: '#4B0082',
  },
  symptomButtonText: {
    color: '#4B0082',
    fontWeight: '600',
    fontFamily: 'Montserrat_600SemiBold',
  },
  symptomButtonTextActive: {
    color: '#fff',
  },
  predictButton: {
    backgroundColor: '#4B0082',
    paddingVertical: 16,
    borderRadius: 12,
    marginTop: 10,

  },
  predictButtonText: {
    color: '#fff',
    fontSize: 18,
    fontWeight: 'bold',
    textAlign: 'center',
    fontFamily: 'Montserrat_600SemiBold',
  },
  reportBox: {
    backgroundColor: '#F0F4FF',
    borderRadius: 12,
    padding: 16,
    marginTop: 20,
    borderLeftWidth: 4,
    borderLeftColor: '#4B0082',
  },
  reportTitle: {
    fontSize: 16,
    fontWeight: 'bold',
    color: '#4B0082',
    marginBottom: 8,
    fontFamily: 'Montserrat_400Regular',
  },
  reportText: {
    fontSize: 14,
    color: '#333',
    marginBottom: 6,
    lineHeight: 20,
    fontFamily: 'Montserrat_600SemiBold',
  },
  reportLabel: {
    fontWeight: 'bold',
    color: '#4B0082',
  },
  hospitalItem: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#f8f8f8',
    borderRadius: 12,
    padding: 15,
    marginBottom: 10,
    width: '100%',
  },
  hospitalInfo: {
    flex: 1,
    marginLeft: 12,
  },
  hospitalText: {
    fontSize: 16,
    color: '#333',
    fontFamily: 'Montserrat_600SemiBold',
  },
  hospitalDetail: {
    fontSize: 14,
    color: '#666',
    marginTop: 4,
    fontFamily: 'Montserrat_600SemiBold',
  },
  noteText: {
    fontSize: 12,
    color: '#666',
    fontStyle: 'italic',
    marginTop: 12,
    textAlign: 'center',
    fontFamily: 'Montserrat_600SemiBold',
  },
  contentContainer: {
    padding: 16,
    backgroundColor: '#f8f9fa',
  },
  sectionHeader: {
    fontSize: 20,
    fontWeight: '700',
    color: '#4B0082',
    marginBottom: 20,
    fontFamily: 'Montserrat_600SemiBold',
    textAlign: 'left',
  },
  nearbyItem: {
    backgroundColor: '#fff',
    borderRadius: 16,
    padding: 18,
    marginBottom: 12,
    width: '100%',
    borderWidth: 1,
    borderColor: '#e8e8e8',
    // Shadow for depth
    shadowColor: '#000',
    shadowOffset: {
      width: 0,
      height: 2,
    },
    shadowOpacity: 0.08,
    shadowRadius: 4,
    elevation: 3,
    // Better touch target
    minHeight: 80,
  },
  nearbyTitle: {
    fontSize: 17,
    fontWeight: '600',
    color: '#4B0082',
    fontFamily: 'Montserrat_600SemiBold',
    lineHeight: 22,
    marginBottom: 6,
  },
  nearbySubtitle: {
    fontSize: 14,
    color: '#666',
    fontFamily: 'Montserrat_400Regular',
    lineHeight: 18,
  },
  statusBadge: {
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 15,
  },
  statusAvailable: {
    backgroundColor: '#e8f5e8',
  },
  statusNotified: {
    backgroundColor: '#ffe8e8',
  },
  statusText: {
    fontSize: 12,
    fontWeight: 'bold',
    fontFamily: 'Montserrat_400Regular',
  },
  loader: {
    marginVertical: 30,
  },
  noDataContainer: {
    alignItems: 'center',
    padding: 30,
  },
  noDataText: {
    fontSize: 16,
    color: '#666',
    marginTop: 12,
    textAlign: 'center',
    fontFamily: 'Montserrat_600SemiBold',
  },
  noDataSubtext: {
    fontSize: 14,
    color: '#999',
    marginTop: 6,
    textAlign: 'center',
    fontFamily: 'Montserrat_600SemiBold',
  },
  scrollContainer: {
    flex: 1,
  },
  scrollContent: {
    paddingBottom: 80,
  },
  inputGroup: {
    width: '100%',
    marginBottom: 20,
  },
  input: {
    height: 50,
    borderColor: '#ddd',
    borderWidth: 1,
    borderRadius: 10,
    paddingHorizontal: 15,
    marginBottom: 15,
    width: '100%',
    fontSize: 16,
    fontFamily: 'Montserrat_600SemiBold',
    backgroundColor: '#fff',
  },
  inputArea: {
    height: 100,
    borderColor: '#ddd',
    borderWidth: 1,
    borderRadius: 10,
    paddingHorizontal: 15,
    paddingTop: 12,
    marginBottom: 15,
    width: '100%',
    textAlignVertical: 'top',
    fontSize: 16,
    fontFamily: 'Montserrat_600SemiBold',
    backgroundColor: '#fff',
  },
  saveButton: {
    backgroundColor: '#4B0082',
    paddingVertical: 16,
    borderRadius: 10,
    alignItems: 'center',
    marginTop: 10,
  },
  saveButtonText: {
    color: '#fff',
    fontSize: 18,
    fontWeight: 'bold',
    fontFamily: 'Montserrat_400Regular',
  },
  contactItem: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: 12,
    borderBottomWidth: 1,
    borderBottomColor: '#eee',
    width: '100%',
  },
  contactName: {
    fontSize: 16,
    fontWeight: '600',
    fontFamily: 'Montserrat_600SemiBold',
    color: '#333',
  },
  contactPhone: {
    fontSize: 14,
    color: '#666',
    fontFamily: 'Montserrat_600SemiBold',
    marginTop: 2,
  },
  noContactsText: {
    fontSize: 14,
    color: '#999',
    textAlign: 'center',
    fontStyle: 'italic',
    marginVertical: 20,
    fontFamily: 'Montserrat_600SemiBold',
  },
  addContactTitle: {
    fontSize: 16,
    fontWeight: 'bold',
    color: '#4B0082',
    marginBottom: 15,
    fontFamily: 'Montserrat_400Regular',
  },
  addButton: {
    backgroundColor: '#4B0082',
    paddingVertical: 16,
    borderRadius: 10,
    alignItems: 'center',
    marginTop: 10,
  },
  addButtonText: {
    color: '#fff',
    fontSize: 16,
    fontWeight: 'bold',
    fontFamily: 'Montserrat_400Regular',
  },
  settingsButton: { 
    marginTop: 20,
    flexDirection: 'row',
    alignItems: 'center',
  },
  settingsButtonText: {
    color: '#4B0082',
    fontSize: 18,
    fontWeight: 'bold',
    fontFamily: 'Montserrat_400Regular',
    marginLeft: 20,
  },
  logoutButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#FF3366',
    padding: 18,
    borderRadius: 10,
    width: '100%',
    marginTop: 20,
    fontFamily: 'Montserrat_400Regular',
  },
  logoutButtonText: {
    color: '#fff',
    fontSize: 18,
    fontWeight: 'bold',
    marginLeft: 10,
    fontFamily: 'Montserrat_400Regular',
  },
  bottomNav: {
    flexDirection: 'row',
    justifyContent: 'space-around',
    alignItems: 'center',
    position: 'absolute',
    bottom: 0,
    left: 0,
    right: 0,
    backgroundColor: '#fff',
    borderTopWidth: 1,
    borderTopColor: '#e0e0e0',
    paddingVertical: 12,

  },
  navItem: {
    flex: 1,
    alignItems: 'center',
    paddingVertical: 5,
  },
  navText: {
    fontSize: 12,
    color: '#888',
    marginTop: 4,
    fontFamily: 'Montserrat_600SemiBold',
  },
  navTextActive: {
    color: '#4B0082',
    fontWeight: 'bold',
  },
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.5)',
    justifyContent: 'center',
    alignItems: 'center',
  },
  modalContent: {
    backgroundColor: '#fff',
    borderRadius: 15,
    padding: 25,
    width: '85%',
    alignItems: 'center',
  },
  modalTitle: {
    fontSize: 20,
    fontWeight: 'bold',
    marginBottom: 10,
    color: '#4B0082',
    fontFamily: 'Montserrat_400Regular',
    textAlign: 'center',
  },
  modalMessage: {
    fontSize: 16,
    textAlign: 'center',
    marginBottom: 25,
    color: '#555',
    lineHeight: 22,
    fontFamily: 'Montserrat_600SemiBold',
  },
  modalButton: {
    backgroundColor: '#4B0082',
    paddingVertical: 12,
    paddingHorizontal: 30,
    borderRadius: 10,
    minWidth: 100,
  },
  modalButtonText: {
    color: '#fff',
    fontSize: 16,
    fontWeight: 'bold',
    textAlign: 'center',
    fontFamily: 'Montserrat_400Regular',
  },
});