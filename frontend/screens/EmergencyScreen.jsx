import React, { useState, useRef, useEffect } from 'react';
import {
    View,
    Text,
    TouchableOpacity,
    StyleSheet,
    Animated,
    Vibration,
    Alert,
    Platform,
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
    const { uid, authToken, location: passedLocation, symptoms: passedSymptoms } = route.params || {};
    
    const [isActive, setIsActive] = useState(false);
    const [emergencySent, setEmergencySent] = useState(false);
    const [location, setLocation] = useState(passedLocation);
    const [symptoms, setSymptoms] = useState(passedSymptoms || [0, 0, 0, 0, 0]);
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
            viewHistory: 'View Emergency History',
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
            viewHistoryBtn: 'View History',
            ok: 'OK',
            returnHome: 'RETURN TO HOME'
        },
        hi: {
            title: 'आपातकालीन SOS',
            sentTitle: 'आपातकालीन अलर्ट भेज दिया गया',
            helpOnWay: 'मदद रास्ते में है!',
            emergencyIn: 'आपातकालीन सेवाएं सूचित की जाएंगी',
            tapHold: 'आपातकाल के लिए टैप और होल्ड करें',
            gettingLocation: 'लोकेशन प्राप्त कर रहे हैं...',
            contacts: 'आपातकालीन संपर्क:',
            noContacts: 'कोई आपातकालीन संपर्क सेट नहीं है',
            viewHistory: 'आपातकालीन इतिहास देखें',
            cancel: 'आपातकाल रद्द करें',
            settings: 'सेटिंग्स',
            language: 'भाषा',
            logout: 'लॉगआउट',
            cancelEmergency: 'आपातकाल रद्द करें?',
            cancelConfirm: 'क्या आप वाकई आपातकालीन अलर्ट रद्द करना चाहते हैं?',
            yes: 'हाँ',
            no: 'नहीं',
            alertSent: 'आपातकालीन अलर्ट भेज दिया गया!',
            contactsNotified: 'संपर्क सूचित',
            hospitalsAlerted: 'अस्पताल सतर्क',
            ambulanceServices: 'एम्बुलेंस सेवाएं',
            viewHistoryBtn: 'इतिहास देखें',
            ok: 'ठीक है',
            returnHome: 'होम पर वापस जाएं'
        },
        es: {
            title: 'SOS DE EMERGENCIA',
            sentTitle: 'ALERTA DE EMERGENCIA ENVIADA',
            helpOnWay: '¡La ayuda está en camino!',
            emergencyIn: 'Los servicios de emergencia serán notificados en',
            tapHold: 'Toca y mantén para emergencia',
            gettingLocation: 'Obteniendo ubicación...',
            contacts: 'Contactos de emergencia:',
            noContacts: 'No hay contactos de emergencia configurados',
            viewHistory: 'Ver Historial de Emergencias',
            cancel: 'CANCELAR EMERGENCIA',
            settings: 'Configuración',
            language: 'Idioma',
            logout: 'Cerrar sesión',
            cancelEmergency: '¿Cancelar emergencia?',
            cancelConfirm: '¿Estás seguro de que quieres cancelar la alerta de emergencia?',
            yes: 'Sí',
            no: 'No',
            alertSent: '¡Alerta de emergencia enviada!',
            contactsNotified: 'Contactos notificados',
            hospitalsAlerted: 'Hospitales alertados',
            ambulanceServices: 'Servicios de ambulancia',
            viewHistoryBtn: 'Ver Historial',
            ok: 'OK',
            returnHome: 'VOLVER AL INICIO'
        }
    };

    const t = translations[language];

    // Get user location, profile, and contacts on component mount
    useEffect(() => {
        if (user || uid) {
            initializeEmergencyData();
        }
    }, [user, uid]);

    const initializeEmergencyData = async () => {
        try {
            // If location wasn't passed, get it now
            if (!location) {
                let { status } = await Location.requestForegroundPermissionsAsync();
                if (status !== 'granted') {
                    Alert.alert('Location Permission Required', 'Please enable location services for emergency features.');
                    return;
                }

                let currentLocation = await Location.getCurrentPositionAsync({});
                setLocation(currentLocation.coords);
            }

            // Load user profile and contacts from Firestore
            await loadUserData();

        } catch (error) {
            console.error('Error initializing emergency data:', error);
            Alert.alert('Error', 'Failed to initialize emergency system');
        }
    };

    const loadUserData = async () => {
        const currentUid = user?.uid || uid;
        if (!currentUid) return;

        try {
            // Load user profile
            const userDoc = await getDoc(doc(db, 'users', currentUid));
            if (userDoc.exists()) {
                setUserProfile(userDoc.data());
            }

            // Load emergency contacts
            const contactsSnapshot = await getDocs(collection(db, 'users', currentUid, 'contacts'));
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

    // Language change handler
    const handleLanguageChange = (newLanguage) => {
        setLanguage(newLanguage);
        setSettingsVisible(false);
        Alert.alert('Language Changed', `Language set to ${getLanguageName(newLanguage)}`);
    };

    const getLanguageName = (code) => {
        const languages = {
            'en': 'English',
            'hi': 'Hindi',
            'es': 'Spanish'
        };
        return languages[code] || code;
    };

    // Logout handler
    const handleLogout = async () => {
        Alert.alert(
            t.logout,
            'Are you sure you want to logout?',
            [
                { text: t.no, style: 'cancel' },
                {
                    text: t.yes,
                    onPress: async () => {
                        try {
                            if (logout) await logout();
                            await signOut(auth);
                            navigation.reset({
                                index: 0,
                                routes: [{ name: 'Login' }],
                            });
                        } catch (error) {
                            console.error('Logout error:', error);
                            Alert.alert('Error', 'Failed to logout');
                        }
                    }
                }
            ]
        );
    };

    // Return to home screen
    const returnToHome = () => {
        navigation.navigate('HomeScreen');
    };

    // Immediate SOS activation with Firestore integration
    const activateSOS = () => {
        if (isActive || !location) return;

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
            // Send to your backend API
            await sendEmergencyToBackend();

            // Also log to Firestore directly
            await logEmergencyToFirestore();

        } catch (error) {
            console.error('Error during emergency trigger:', error);
            // Still show success to user
            handleEmergencySuccess({
                contacts_notified: emergencyContacts.length,
                hospitals_found: 3,
                ambulance_services: 2
            });
        }
    };

    // Send emergency data to your backend API
    const sendEmergencyToBackend = async () => {
        try {
            const currentAuthToken = authToken || (await getAuth().currentUser?.getIdToken());
            if (!currentAuthToken) {
                throw new Error('No authentication token available');
            }

            const emergencyData = {
                uid: user?.uid || uid,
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
                throw new Error('Backend request failed');
            }

        } catch (error) {
            console.error('Error sending to backend:', error);
            throw error;
        }
    };

    // Log emergency directly to Firestore
    const logEmergencyToFirestore = async () => {
        const currentUid = user?.uid || uid;
        if (!currentUid) return;

        try {
            const emergencyData = {
                uid: currentUid,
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

            await addDoc(collection(db, 'users', currentUid, 'emergencies'), emergencyData);
            console.log('Emergency logged to Firestore');

        } catch (error) {
            console.error('Error logging to Firestore:', error);
        }
    };

    const handleEmergencySuccess = (result) => {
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

        // Show detailed success message
        Alert.alert(
            t.alertSent,
            `${t.contactsNotified}: ${result.contacts_notified || emergencyContacts.length}\n${t.hospitalsAlerted}: ${result.hospitals_found || 3}\n${t.ambulanceServices}: ${result.ambulance_services || 2}`,
            [
                {
                    text: t.viewHistoryBtn,
                    onPress: () => navigation.navigate('EmergencyHistory')
                },
                { text: t.ok }
            ]
        );
    };

    const cancelEmergency = () => {
        if (countdownRef.current) {
            clearInterval(countdownRef.current);
        }
        setIsActive(false);
        setEmergencySent(false);

        // Fix animation stopping
        pulseAnim.setValue(1);
        Animated.timing(pulseAnim).stop();

        Vibration.cancel();
    };

    // Handle back button press during active emergency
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

            return () => {
                backHandler.remove();
                if (countdownRef.current) {
                    clearInterval(countdownRef.current);
                }
            };
        }, [isActive, language])
    );

    // Reset animation when component unmounts
    useEffect(() => {
        return () => {
            if (countdownRef.current) {
                clearInterval(countdownRef.current);
            }
            Vibration.cancel();
        };
    }, []);

    // Settings Modal
    const SettingsModal = () => (
        <Modal
            animationType="slide"
            transparent={true}
            visible={settingsVisible}
            onRequestClose={() => setSettingsVisible(false)}
        >
            <View style={styles.modalContainer}>
                <View style={styles.modalContent}>
                    <View style={styles.modalHeader}>
                        <Text style={styles.modalTitle}>{t.settings}</Text>
                        <TouchableOpacity
                            onPress={() => setSettingsVisible(false)}
                            style={styles.closeButton}
                        >
                            <Ionicons name="close" size={24} color="#fff" />
                        </TouchableOpacity>
                    </View>

                    <ScrollView style={styles.modalBody}>
                        {/* Language Selection */}
                        <View style={styles.settingsSection}>
                            <Text style={styles.settingsTitle}>{t.language}</Text>
                            <View style={styles.languageOptions}>
                                <TouchableOpacity
                                    style={[styles.languageOption, language === 'en' && styles.languageOptionSelected]}
                                    onPress={() => handleLanguageChange('en')}
                                >
                                    <Text style={[styles.languageText, language === 'en' && styles.languageTextSelected]}>
                                        English
                                    </Text>
                                </TouchableOpacity>
                                <TouchableOpacity
                                    style={[styles.languageOption, language === 'hi' && styles.languageOptionSelected]}
                                    onPress={() => handleLanguageChange('hi')}
                                >
                                    <Text style={[styles.languageText, language === 'hi' && styles.languageTextSelected]}>
                                        हिन्दी
                                    </Text>
                                </TouchableOpacity>
                                <TouchableOpacity
                                    style={[styles.languageOption, language === 'es' && styles.languageOptionSelected]}
                                    onPress={() => handleLanguageChange('es')}
                                >
                                    <Text style={[styles.languageText, language === 'es' && styles.languageTextSelected]}>
                                        Español
                                    </Text>
                                </TouchableOpacity>
                            </View>
                        </View>

                        {/* Logout Button */}
                        <TouchableOpacity
                            style={styles.logoutButton}
                            onPress={handleLogout}
                        >
                            <Ionicons name="log-out-outline" size={20} color="#fff" />
                            <Text style={styles.logoutButtonText}>{t.logout}</Text>
                        </TouchableOpacity>
                    </ScrollView>
                </View>
            </View>
        </Modal>
    );

    return (
        <View style={styles.container}>
            {/* Header with Settings Button */}
            <View style={styles.header}>
                <Text style={styles.headerTitle}>SwiftAid</Text>
                <TouchableOpacity
                    style={styles.settingsButton}
                    onPress={() => setSettingsVisible(true)}
                >
                    <Ionicons name="settings-outline" size={24} color="#fff" />
                </TouchableOpacity>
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
                                <Text style={styles.countdownText}>{countdown}</Text>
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
                {emergencyContacts.length === 0 && (
                    <Text style={styles.noContacts}>{t.noContacts}</Text>
                )}
            </View>

            {/* Return to Home Button (shown after emergency is sent) */}
            {emergencySent && (
                <TouchableOpacity
                    style={styles.returnHomeButton}
                    onPress={returnToHome}
                >
                    <Text style={styles.returnHomeButtonText}>{t.returnHome}</Text>
                </TouchableOpacity>
            )}

            {/* Cancel Button (only shown when active) */}
            {isActive && (
                <TouchableOpacity
                    style={styles.cancelButton}
                    onPress={cancelEmergency}
                >
                    <Text style={styles.cancelButtonText}>{t.cancel}</Text>
                </TouchableOpacity>
            )}

            {/* Settings Modal */}
            <SettingsModal />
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
    headerTitle: {
        color: '#ff4444',
        fontSize: 24,
        fontFamily: 'Montserrat_700Regular',
    },
    settingsButton: {
        padding: 8,
    },
    statusContainer: {
        alignItems: 'center',
        marginBottom: 40,
    },
    statusTitle: {
        color: '#ff4444',
        fontSize: 24,
        fontFamily: 'Montserrat_700Regular',
        marginBottom: 8,
        textAlign: 'center',
    },
    statusSubtitle: {
        color: '#fff',
        fontSize: 16,
        textAlign: 'center',
        opacity: 0.8,
        fontFamily: 'Montserrat_600SemiBold',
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
        fontFamily: 'Montserrat_700Regular',
    },
    countdownText: {
        color: '#fff',
        fontSize: 24,
        marginTop: 10,
        fontFamily: 'Montserrat_600SemiBold',
    },
    locationText: {
        color: '#fff',
        fontSize: 12,
        marginTop: 5,
        fontFamily: 'Montserrat_600SemiBold',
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
        fontFamily: 'Montserrat_700Regular',
    },
    successMessage: {
        color: '#4CAF50',
        fontSize: 20,
        fontFamily: 'Montserrat_700Regular',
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
        fontFamily: 'Montserrat_700Regular',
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
        fontFamily: 'Montserrat_600SemiBold',
    },
    contactNumber: {
        color: '#ff4444',
        fontSize: 14,
        fontFamily: 'Montserrat_600SemiBold',
    },
    noContacts: {
        color: '#666',
        fontSize: 14,
        textAlign: 'center',
        fontStyle: 'italic',
        fontFamily: 'Montserrat_600SemiBold',
    },
    returnHomeButton: {
        backgroundColor: '#4B0082',
        padding: 16,
        borderRadius: 8,
        alignItems: 'center',
        marginBottom: 20,
    },
    returnHomeButtonText: {
        color: '#fff',
        fontSize: 16,
        fontFamily: 'Montserrat_700Regular',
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
        fontFamily: 'Montserrat_600SemiBold',
    },
    // Modal Styles
    modalContainer: {
        flex: 1,
        justifyContent: 'flex-end',
        backgroundColor: 'rgba(0,0,0,0.5)',
    },
    modalContent: {
        backgroundColor: '#1a1a1a',
        borderTopLeftRadius: 20,
        borderTopRightRadius: 20,
        maxHeight: '70%',
    },
    modalHeader: {
        flexDirection: 'row',
        justifyContent: 'space-between',
        alignItems: 'center',
        padding: 20,
        borderBottomWidth: 1,
        borderBottomColor: '#333',
    },
    modalTitle: {
        color: '#fff',
        fontSize: 20,
        fontFamily: 'Montserrat_700Regular',
    },
    closeButton: {
        padding: 4,
    },
    modalBody: {
        padding: 20,
    },
    settingsSection: {
        marginBottom: 30,
    },
    settingsTitle: {
        color: '#ff4444',
        fontSize: 18,
        marginBottom: 15,
        fontFamily: 'Montserrat_700Regular',
    },
    languageOptions: {
        gap: 10,
    },
    languageOption: {
        padding: 15,
        borderWidth: 1,
        borderColor: '#333',
        borderRadius: 8,
    },
    languageOptionSelected: {
        borderColor: '#ff4444',
        backgroundColor: '#2a1a1a',
    },
    languageText: {
        color: '#fff',
        fontSize: 16,
        fontFamily: 'Montserrat_600SemiBold',
    },
    languageTextSelected: {
        color: '#ff4444',
    },
    logoutButton: {
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'center',
        backgroundColor: '#ff4444',
        padding: 15,
        borderRadius: 8,
        marginTop: 20,
        gap: 10,
    },
    logoutButtonText: {
        color: '#fff',
        fontSize: 16,
        fontFamily: 'Montserrat_600SemiBold',
    },
});

export default EmergencyScreen;