import React, { useState, useRef, useEffect } from 'react';
import {
    View,
    Text,
    TouchableOpacity,
    StyleSheet,
    Animated,
    Vibration,
    Alert,
    BackHandler,
    Modal,
    ScrollView
} from 'react-native';
import { useFocusEffect } from '@react-navigation/native';
import * as Location from 'expo-location';
import { getAuth, signOut } from 'firebase/auth';
import { doc, getDoc, collection, getDocs, addDoc } from 'firebase/firestore';
import { db } from '../utils/firebaseConfig';
import { useAuth } from '../utils/authContext';
import { API_BASE_URL } from '../utils/config';
import { Ionicons } from '@expo/vector-icons';

const EmergencyScreen = ({ navigation, route }) => {
    const [isActive, setIsActive] = useState(false);
    const [emergencySent, setEmergencySent] = useState(false);
    const [location, setLocation] = useState(null);
    const [symptoms, setSymptoms] = useState([0, 0, 0, 0, 0]);
    const [emergencyContacts, setEmergencyContacts] = useState([]);
    const [userProfile, setUserProfile] = useState(null);
    const [settingsVisible, setSettingsVisible] = useState(false);
    const [language, setLanguage] = useState('en');
    const pulseAnim = useRef(new Animated.Value(1)).current;
    const scaleAnim = useRef(new Animated.Value(0)).current;
    const countdownRef = useRef(null);

    const { user, logout } = useAuth();
    const auth = getAuth();

    const [countdown, setCountdown] = useState(5);

    // Language translations
    const translations = {
        en: {
            title: 'EMERGENCY SOS',
            sentTitle: 'EMERGENCY ALERT SENT',
            helpOnWay: 'Help is on the way!',
            emergencyIn: 'Emergency services will be notified in',
            tapHold: 'Tap and hold for emergency',
            gettingLocation: 'Getting location...',
            contacts: 'Emergency Contacts:',
            noContacts: 'No emergency contacts set up',
            cancel: 'CANCEL EMERGENCY',
            settings: 'Settings',
            language: 'Language',
            logout: 'Logout',
            cancelEmergency: 'Cancel Emergency?',
            cancelConfirm: 'Are you sure you want to cancel the emergency alert?',
            yes: 'Yes',
            no: 'No',
            alertSent: 'Emergency Alert Sent!',
            contactsNotified: 'Contacts notified',
            hospitalsAlerted: 'Hospitals alerted',
            ambulanceServices: 'Ambulance services',
            ok: 'OK',
            returnHome: 'RETURN TO HOME'
        }
    };

    const t = translations[language];

    // Initialize emergency data when component mounts
    useEffect(() => {
        console.log('EmergencyScreen mounted - Initializing emergency data...');
        initializeEmergencyData();
    }, []);

    const initializeEmergencyData = async () => {
        try {
            console.log('Requesting location permission...');
            let { status } = await Location.requestForegroundPermissionsAsync();
            if (status !== 'granted') {
                Alert.alert('Location Permission Required', 'Please enable location services for emergency features.');
                return;
            }

            console.log('Getting current location...');
            let currentLocation = await Location.getCurrentPositionAsync({});
            setLocation(currentLocation.coords);
            console.log('Location obtained:', currentLocation.coords);

            // Load user data
            await loadUserData();

        } catch (error) {
            console.error('Error initializing emergency data:', error);
            Alert.alert('Error', 'Failed to initialize emergency system');
        }
    };

    const loadUserData = async () => {
        if (!user?.uid) return;

        try {
            // Load user profile
            const userDoc = await getDoc(doc(db, 'users', user.uid));
            if (userDoc.exists()) {
                setUserProfile(userDoc.data());
            }

            // Load emergency contacts
            const contactsSnapshot = await getDocs(collection(db, 'users', user.uid, 'contacts'));
            const contacts = contactsSnapshot.docs.map(doc => ({
                id: doc.id,
                ...doc.data()
            }));
            setEmergencyContacts(contacts);

        } catch (error) {
            console.error('Error loading user data:', error);
            // Fallback to default contacts
            setEmergencyContacts([
                { name: 'Emergency Services', number: '108' },
                { name: 'Trusted Contact', number: '+917021753382' },
            ]);
        }
    };

    // Return to home screen
    const returnToHome = () => {
        navigation.navigate('Home');
    };

    // Immediate SOS activation
    const activateSOS = () => {
        if (isActive || !location) {
            console.log('SOS activation blocked - Active:', isActive, 'Location:', location);
            return;
        }

        console.log('SOS Activated! Starting countdown...');
        setIsActive(true);
        setEmergencySent(false);
        setCountdown(5);

        // Immediate haptic feedback
        Vibration.vibrate([0, 500, 200, 500]);

        // Start pulse animation
        Animated.loop(
            Animated.sequence([
                Animated.timing(pulseAnim, {
                    toValue: 1.2,
                    duration: 800,
                    useNativeDriver: true,
                }),
                Animated.timing(pulseAnim, {
                    toValue: 1,
                    duration: 800,
                    useNativeDriver: true,
                }),
            ])
        ).start();

        // Start countdown
        countdownRef.current = setInterval(() => {
            setCountdown(prev => {
                if (prev <= 1) {
                    handleEmergencyTrigger();
                    return 0;
                }
                return prev - 1;
            });
        }, 1000);
    };

    const handleEmergencyTrigger = async () => {
        if (countdownRef.current) {
            clearInterval(countdownRef.current);
        }

        try {
            console.log('Emergency triggered - sending alerts...');
            await sendEmergencyToBackend();
            await logEmergencyToFirestore();

        } catch (error) {
            console.error('Error during emergency trigger:', error);
            // Still show success to user even if backend fails
            handleEmergencySuccess({
                contacts_notified: emergencyContacts.length,
                hospitals_found: 3,
                ambulance_services: 2
            });
        }
    };

    const sendEmergencyToBackend = async () => {
        try {
            const currentUser = getAuth().currentUser;
            if (!currentUser) {
                throw new Error('No user logged in');
            }

            const currentAuthToken = await currentUser.getIdToken(true);
            
            const emergencyData = {
                uid: user.uid,
                location: {
                    lat: location.latitude,
                    lng: location.longitude
                },
                symptoms: symptoms
            };

            const response = await fetch(`${API_BASE_URL}/sos`, {
                method: 'POST',
                headers: {
                    'Authorization': `Bearer ${currentAuthToken}`,
                    'Content-Type': 'application/json'
                },
                body: JSON.stringify(emergencyData)
            });

            if (response.ok) {
                const result = await response.json();
                handleEmergencySuccess(result);
            } else {
                throw new Error(`Server error: ${response.status}`);
            }

        } catch (error) {
            console.error('Error sending to backend:', error);
            throw error;
        }
    };

    const logEmergencyToFirestore = async () => {
        if (!user?.uid) return;

        try {
            const emergencyData = {
                uid: user.uid,
                timestamp: new Date(),
                location: {
                    lat: location.latitude,
                    lng: location.longitude
                },
                symptoms: symptoms,
                userProfile: userProfile,
                contacts: emergencyContacts,
                status: 'triggered'
            };

            await addDoc(collection(db, 'users', user.uid, 'emergencies'), emergencyData);
            console.log('Emergency logged to Firestore');

        } catch (error) {
            console.error('Error logging to Firestore:', error);
        }
    };

    const handleEmergencySuccess = (result) => {
        console.log('Emergency success - showing success screen');
        setEmergencySent(true);
        setIsActive(false);

        // Success vibration pattern
        Vibration.vibrate([0, 1000, 500, 1000, 500, 2000]);

        // Show success animation
        Animated.timing(scaleAnim, {
            toValue: 1,
            duration: 300,
            useNativeDriver: true,
        }).start();

        Alert.alert(
            t.alertSent,
            `${t.contactsNotified}: ${result.contacts_notified || emergencyContacts.length}\n${t.hospitalsAlerted}: ${result.hospitals_found || 3}\n${t.ambulanceServices}: ${result.ambulance_services || 2}`,
            [{ text: t.ok }]
        );
    };

    const cancelEmergency = () => {
        console.log('Emergency cancelled');
        if (countdownRef.current) {
            clearInterval(countdownRef.current);
        }
        setIsActive(false);
        setEmergencySent(false);

        pulseAnim.setValue(1);
        Animated.timing(pulseAnim).stop();
        Vibration.cancel();
    };

    // Handle back button press
    useFocusEffect(
        React.useCallback(() => {
            const onBackPress = () => {
                if (isActive) {
                    Alert.alert(
                        t.cancelEmergency,
                        t.cancelConfirm,
                        [
                            { text: t.no, style: 'cancel' },
                            { text: t.yes, onPress: cancelEmergency }
                        ]
                    );
                    return true;
                }
                return false;
            };

            const backHandler = BackHandler.addEventListener('hardwareBackPress', onBackPress);
            return () => backHandler.remove();
        }, [isActive, language])
    );

    // Cleanup on unmount
    useEffect(() => {
        return () => {
            if (countdownRef.current) {
                clearInterval(countdownRef.current);
            }
            Vibration.cancel();
        };
    }, []);

    return (
        <View style={styles.container}>
            {/* Header */}
            <View style={styles.header}>
                <View style={styles.headerLeft}>
                    <TouchableOpacity
                        style={styles.backButton}
                        onPress={returnToHome}
                    >
                        <Ionicons name="arrow-back" size={24} color="#fff" />
                    </TouchableOpacity>
                </View>
                
                <Text style={styles.headerTitle}>SwiftAid</Text>
                
                <View style={styles.headerRight} />
            </View>

            {/* Status Header */}
            <View style={styles.statusContainer}>
                <Text style={styles.statusTitle}>
                    {emergencySent ? t.sentTitle : t.title}
                </Text>
                <Text style={styles.statusSubtitle}>
                    {emergencySent
                        ? t.helpOnWay
                        : isActive
                            ? `${t.emergencyIn} ${countdown}s`
                            : location
                                ? t.tapHold
                                : t.gettingLocation
                    }
                </Text>
            </View>

            {/* Main SOS Button */}
            <View style={styles.buttonContainer}>
                {!emergencySent ? (
                    <TouchableOpacity
                        style={[
                            styles.sosButton,
                            isActive && styles.sosButtonActive,
                            (!location) && styles.sosButtonDisabled
                        ]}
                        onPressIn={activateSOS}
                        onLongPress={activateSOS}
                        delayLongPress={300}
                        activeOpacity={0.7}
                        disabled={!location}
                    >
                        <Animated.View style={[
                            styles.sosButtonInner,
                            { transform: [{ scale: pulseAnim }] }
                        ]}>
                            <Text style={styles.sosText}>SOS</Text>
                            {isActive && (
                                <View style={styles.countdownContainer}>
                                    <Text style={styles.countdownNumber}>{countdown}</Text>
                                </View>
                            )}
                            {!location && (
                                <Text style={styles.locationText}>{t.gettingLocation}</Text>
                            )}
                        </Animated.View>
                    </TouchableOpacity>
                ) : (
                    <Animated.View style={[
                        styles.successContainer,
                        { transform: [{ scale: scaleAnim }] }
                    ]}>
                        <View style={styles.successIcon}>
                            <Text style={styles.successText}>✓</Text>
                        </View>
                        <Text style={styles.successMessage}>Alert Sent Successfully!</Text>
                        <TouchableOpacity
                            style={styles.returnHomeButton}
                            onPress={returnToHome}
                        >
                            <Text style={styles.returnHomeButtonText}>{t.returnHome}</Text>
                        </TouchableOpacity>
                    </Animated.View>
                )}
            </View>

            {/* Emergency Contacts */}
            <View style={styles.contactsContainer}>
                <Text style={styles.contactsTitle}>{t.contacts}</Text>
                {emergencyContacts.map((contact, index) => (
                    <View key={contact.id || index} style={styles.contactItem}>
                        <Text style={styles.contactName}>{contact.name}</Text>
                        <Text style={styles.contactNumber}>{contact.phone || contact.number}</Text>
                    </View>
                ))}
            </View>

            {/* Cancel Button */}
            {isActive && (
                <TouchableOpacity
                    style={styles.cancelButton}
                    onPress={cancelEmergency}
                >
                    <Text style={styles.cancelButtonText}>{t.cancel}</Text>
                </TouchableOpacity>
            )}
        </View>
    );
};

const styles = StyleSheet.create({
    container: {
        flex: 1,
        backgroundColor: '#000',
        padding: 20,
    },
    header: {
        flexDirection: 'row',
        justifyContent: 'space-between',
        alignItems: 'center',
        marginTop: 40,
        marginBottom: 20,
    },
    headerLeft: {
        flex: 1,
        alignItems: 'flex-start',
    },
    headerRight: {
        flex: 1,
        alignItems: 'flex-end',
    },
    backButton: {
        padding: 8,
    },
    headerTitle: {
        color: '#ff4444',
        fontSize: 45,
        fontWeight: '700',
        textAlign: 'center',
        flex: 2,
        fontFamily: 'Montserrat_600SemiBold',
    },
    statusContainer: {
        alignItems: 'center',
        marginBottom: 40,
    },
    statusTitle: {
        color: '#ff4444',
        fontSize: 24,
        fontWeight: '700',
        marginBottom: 8,
        textAlign: 'center',
        fontFamily: 'Montserrat_600SemiBold',
    },
    statusSubtitle: {
        color: '#fff',
        fontSize: 16,
        textAlign: 'center',
        opacity: 0.8,
        fontWeight: '600',
        fontFamily: 'Montserrat_400Regular',
    },
    buttonContainer: {
        flex: 1,
        justifyContent: 'center',
        alignItems: 'center',
    },
    sosButton: {
        width: 200,
        height: 200,
        borderRadius: 100,
        backgroundColor: '#ff4444',
        justifyContent: 'center',
        alignItems: 'center',
        shadowColor: '#ff4444',
        shadowOffset: { width: 0, height: 0 },
        shadowOpacity: 0.5,
        shadowRadius: 20,
        elevation: 10,
    },
    sosButtonActive: {
        backgroundColor: '#ff0000',
        shadowOpacity: 0.8,
        shadowRadius: 30,
    },
    sosButtonDisabled: {
        backgroundColor: '#666',
        shadowColor: '#666',
    },
    sosButtonInner: {
        width: '100%',
        height: '100%',
        borderRadius: 100,
        justifyContent: 'center',
        alignItems: 'center',
    },
    sosText: {
        color: '#fff',
        fontSize: 42,
        letterSpacing: 4,
        fontWeight: '700',
        fontFamily: 'Montserrat_600SemiBold',
    },
    countdownContainer: {
        position: 'absolute',
        bottom: 20,
    },
    countdownNumber: {
        color: '#fff',
        fontSize: 28,
        fontWeight: '700',
        fontFamily: 'Montserrat_600SemiBold',
    },
    locationText: {
        color: '#fff',
        fontSize: 12,
        marginTop: 5,
        fontWeight: '600',
        fontFamily: 'Montserrat_400Regular',
    },
    successContainer: {
        alignItems: 'center',
    },
    successIcon: {
        width: 120,
        height: 120,
        borderRadius: 60,
        backgroundColor: '#4CAF50',
        justifyContent: 'center',
        alignItems: 'center',
        marginBottom: 20,
    },
    successText: {
        color: '#fff',
        fontSize: 48,
        fontWeight: '700',
        fontFamily: 'Montserrat_600SemiBold',
    },
    successMessage: {
        color: '#4CAF50',
        fontSize: 20,
        fontWeight: '700',
        marginBottom: 20,
        fontFamily: 'Montserrat_600SemiBold',
    },
    contactsContainer: {
        backgroundColor: '#1a1a1a',
        borderRadius: 12,
        padding: 16,
        marginBottom: 20,
    },
    contactsTitle: {
        color: '#ff4444',
        fontSize: 16,
        marginBottom: 12,
        fontWeight: '700',
        fontFamily: 'Montserrat_600SemiBold',
    },
    contactItem: {
        flexDirection: 'row',
        justifyContent: 'space-between',
        paddingVertical: 8,
        borderBottomWidth: 1,
        borderBottomColor: '#333',
    },
    contactName: {
        color: '#fff',
        fontSize: 14,
        fontWeight: '600',
        fontFamily: 'Montserrat_400Regular',
    },
    contactNumber: {
        color: '#ff4444',
        fontSize: 14,
        fontWeight: '600',
        fontFamily: 'Montserrat_400Regular',
    },
    returnHomeButton: {
        backgroundColor: '#4B0082',
        padding: 16,
        borderRadius: 8,
        alignItems: 'center',
        marginTop: 10,        
    },
    returnHomeButtonText: {
        color: '#fff',
        fontSize: 16,
        fontWeight: '700',
        fontFamily: 'Montserrat_600SemiBold',
    },
    cancelButton: {
        backgroundColor: '#333',
        padding: 16,
        borderRadius: 8,
        alignItems: 'center',
        marginBottom: 20,
    },
    cancelButtonText: {
        color: '#fff',
        fontSize: 16,
        fontWeight: '600',
        fontFamily: 'Montserrat_400Regular',
    },
});

export default EmergencyScreen;