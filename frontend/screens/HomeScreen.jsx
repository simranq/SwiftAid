import React, { useState, useEffect } from 'react';
import { View, Text, StyleSheet, TouchableOpacity, ScrollView, TextInput, Dimensions, Modal, ActivityIndicator, Alert } from 'react-native';
import { useNavigation } from '@react-navigation/native';
import { MaterialIcons } from '@expo/vector-icons';
import * as Location from 'expo-location';

// Import your Firebase configuration
import { auth, db } from "../utils/firebaseConfig";

// Dimensions to handle screen size changes
const { width } = Dimensions.get('window');

// Set the base URL for your FastAPI backend
const API_BASE_URL = 'http://127.0.0.1:8000';

export default function HomeScreen() {
  const [currentScreen, setCurrentScreen] = useState('home'); // Fixed: use useState directly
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
            // Sign in anonymously if no user is found
            try {
              const userCredential = await auth.signInAnonymously();
              console.log('Anonymous user created:', userCredential.user.uid);
            } catch (error) {
              console.error("Anonymous sign-in failed:", error);
              setShowModal({ 
                visible: true, 
                title: 'Authentication Error', 
                message: 'Failed to initialize app. Please restart.' 
              });
            }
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
        { text: 'Logout', onPress: async () => {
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
        setShowModal({ 
          visible: true, 
          title: 'SOS Sent!', 
          message: result.message || 'Emergency services have been alerted!' 
        });
      } else {
        throw new Error(result.detail || `HTTP ${response.status}`);
      }
    } catch (error) {
      console.error("SOS error:", error);
      setShowModal({ 
        visible: true, 
        title: 'Error', 
        message: 'Failed to send SOS. Please check your connection and try again.' 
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
        onPress={() => navigation.navigate('SettingsScreen')}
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
  },
  scrollViewContent: {
    paddingBottom: 80,
    paddingHorizontal: 20,
    alignItems: 'center',
    justifyContent: 'center',
  },
  contentContainer: {
    width: '100%',
    alignItems: 'center',
    paddingTop: 50,
  },
  welcome: {
    fontSize: 24,
    fontWeight: '600',
    color: '#4B0082',
    marginBottom: 4,
  },
  subtext: {
    fontSize: 16,
    color: '#555',
    marginBottom: 30,
    textAlign: 'center',
  },
  sosButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#FF3366',
    paddingVertical: 16,
    paddingHorizontal: 30,
    borderRadius: 50,
    marginBottom: 40,
    width: width * 0.8,
  },
  sosText: {
    color: '#fff',
    fontSize: 18,
    fontWeight: 'bold',
    marginLeft: 10,
  },
  disabledButton: {
    opacity: 0.6,
  },
  sectionContainer: {
    width: '100%',
    backgroundColor: '#fff',
    borderRadius: 20,
    padding: 20,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 5,
    elevation: 5,
    marginBottom: 20,
  },
  sectionHeader: {
    fontSize: 20,
    fontWeight: 'bold',
    color: '#4B0082',
    marginBottom: 15,
    textAlign: 'center',
  },
  symptomRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 10,
  },
  symptomText: {
    fontSize: 16,
    color: '#333',
  },
  symptomButton: {
    paddingVertical: 5,
    paddingHorizontal: 15,
    borderRadius: 20,
    borderWidth: 1,
    borderColor: '#ccc',
  },
  symptomButtonActive: {
    backgroundColor: '#4B0082',
    borderColor: '#4B0082',
  },
  symptomButtonText: {
    color: '#333',
    fontWeight: '600',
  },
  symptomButtonTextActive: {
    color: '#fff',
  },
  predictButton: {
    backgroundColor: '#4B0082',
    paddingVertical: 15,
    borderRadius: 10,
    marginTop: 10,
  },
  predictButtonText: {
    color: '#fff',
    fontSize: 16,
    fontWeight: 'bold',
    textAlign: 'center',
  },
  reportBox: {
    backgroundColor: '#f0f0f0',
    borderRadius: 10,
    padding: 15,
    marginTop: 15,
  },
  reportText: {
    fontSize: 14,
    color: '#333',
    marginBottom: 5,
  },
  nearbyItem: {
    backgroundColor: '#f0f0f0',
    borderRadius: 10,
    padding: 15,
    marginBottom: 10,
    width: '100%',
  },
  nearbyTitle: {
    fontSize: 16,
    fontWeight: 'bold',
    color: '#4B0082',
  },
  nearbySubtitle: {
    fontSize: 14,
    color: '#555',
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
    height: 40,
    borderColor: '#ccc',
    borderWidth: 1,
    borderRadius: 10,
    paddingHorizontal: 10,
    marginBottom: 10,
    width: '100%',
  },
  inputArea: {
    height: 80,
    borderColor: '#ccc',
    borderWidth: 1,
    borderRadius: 10,
    paddingHorizontal: 10,
    paddingTop: 10,
    marginBottom: 10,
    width: '100%',
    textAlignVertical: 'top',
  },
  saveButton: {
    backgroundColor: '#4B0082',
    paddingVertical: 15,
    borderRadius: 10,
    alignItems: 'center',
  },
  saveButtonText: {
    color: '#fff',
    fontSize: 16,
    fontWeight: 'bold',
  },
  contactItem: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: 10,
    borderBottomWidth: 1,
    borderBottomColor: '#eee',
    width: '100%',
  },
  contactName: {
    fontSize: 16,
    fontWeight: '600',
  },
  contactPhone: {
    fontSize: 14,
    color: '#555',
  },
  addButton: {
    backgroundColor: '#4B0082',
    paddingVertical: 15,
    borderRadius: 10,
    alignItems: 'center',
    marginTop: 10,
  },
  addButtonText: {
    color: '#fff',
    fontSize: 16,
    fontWeight: 'bold',
  },
  settingsButton: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#fff',
    padding: 15,
    borderRadius: 10,
    marginBottom: 15,
    borderWidth: 1,
    borderColor: '#4B0082',
    width: '100%',
  },
  settingsButtonText: {
    color: '#4B0082',
    fontSize: 16,
    fontWeight: 'bold',
    marginLeft: 10,
  },
  logoutButton: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#FF3366',
    padding: 15,
    borderRadius: 10,
    width: '100%',
  },
  logoutButtonText: {
    color: '#fff',
    fontSize: 16,
    fontWeight: 'bold',
    marginLeft: 10,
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
    borderTopColor: '#ccc',
    paddingVertical: 10,
  },
  navItem: {
    flex: 1,
    alignItems: 'center',
  },
  navText: {
    fontSize: 12,
    color: '#888',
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
    borderRadius: 10,
    padding: 20,
    width: '80%',
    alignItems: 'center',
  },
  modalTitle: {
    fontSize: 20,
    fontWeight: 'bold',
    marginBottom: 10,
    color: '#4B0082',
  },
  modalMessage: {
    fontSize: 16,
    textAlign: 'center',
    marginBottom: 20,
    color: '#555',
  },
  modalButton: {
    backgroundColor: '#4B0082',
    paddingVertical: 10,
    paddingHorizontal: 20,
    borderRadius: 10,
  },
  modalButtonText: {
    color: '#fff',
    fontSize: 16,
    fontWeight: 'bold',
  },
});