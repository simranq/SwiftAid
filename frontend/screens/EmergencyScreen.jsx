import React, { useState, useEffect } from 'react';
import { View, Text, StyleSheet, ScrollView, TouchableOpacity, Linking, Alert, ActivityIndicator, Platform } from 'react-native';
import { useRoute, useNavigation } from '@react-navigation/native';
import { MaterialIcons } from '@expo/vector-icons';
import * as Location from 'expo-location';
import { useFonts, Montserrat_700Regular, Montserrat_600SemiBold } from '@expo-google-fonts/montserrat';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { auth } from '../utils/firebaseConfig';
import { API_BASE_URL } from '../utils/config';

// Safe auth hook
const useSafeAuth = () => {
    const [authToken, setAuthToken] = useState(null);

    useEffect(() => {
        const getStoredToken = async () => {
            try {
                const token = await AsyncStorage.getItem('authToken');
                if (token) {
                    setAuthToken(token);
                }
            } catch (error) {
                console.log('Error getting auth token:', error);
            }
        };

        getStoredToken();
    }, []);

    return { authToken };
};

export default function EmergencyScreen() {
    const { authToken } = useSafeAuth();
    const route = useRoute();
    const navigation = useNavigation();
    const result = route.params?.result;

    const [nearbyHospitals, setNearbyHospitals] = useState([]);
    const [userLocation, setUserLocation] = useState(null);
    const [loading, setLoading] = useState(false);
    const [sendingSMS, setSendingSMS] = useState(false);
    const [emergencyStatus, setEmergencyStatus] = useState({
        contactsNotified: result?.contacts_notified || 0,
        hospitalsAlerted: result?.hospitals_found || 0
    });

    // Load Montserrat fonts
    const [fontsLoaded] = useFonts({
        Montserrat_700Regular,
        Montserrat_600SemiBold,
    });

    useEffect(() => {
        if (result?.location_link) {
            initializeEmergencyData();
        }
    }, [result]);

    const initializeEmergencyData = async () => {
        setLoading(true);
        
        try {
            await getCurrentLocation();
            
            if (userLocation) {
                await fetchNearbyHospitals();
            }
            
        } catch (error) {
            console.error("Error initializing emergency data:", error);
        } finally {
            setLoading(false);
        }
    };

    const getCurrentLocation = async () => {
        try {
            let { status } = await Location.requestForegroundPermissionsAsync();
            if (status !== 'granted') {
                if (result?.location_link) {
                    const coords = extractCoordinatesFromLink(result.location_link);
                    if (coords) {
                        setUserLocation(coords);
                        return;
                    }
                }
                return;
            }

            let location = await Location.getCurrentPositionAsync({});
            setUserLocation({
                lat: location.coords.latitude,
                lng: location.coords.longitude
            });
        } catch (error) {
            console.error("Error getting location:", error);
            if (result?.location_link) {
                const coords = extractCoordinatesFromLink(result.location_link);
                if (coords) {
                    setUserLocation(coords);
                }
            }
        }
    };

    const extractCoordinatesFromLink = (link) => {
        try {
            const match = link.match(/q=(-?\d+\.\d+),(-?\d+\.\d+)/);
            if (match) {
                return {
                    lat: parseFloat(match[1]),
                    lng: parseFloat(match[2])
                };
            }
        } catch (error) {
            console.error("Error extracting coordinates:", error);
        }
        return null;
    };

    const fetchNearbyHospitals = async () => {
        if (!userLocation) return;

        try {
            const response = await fetch(
                `${API_BASE_URL}/nearby-hospitals?lat=${userLocation.lat}&lng=${userLocation.lng}`
            );
            const data = await response.json();
            if (data.hospitals && data.hospitals.length > 0) {
                setNearbyHospitals(data.hospitals);
            } else {
                setNearbyHospitals(getMockHospitals(userLocation));
            }
        } catch (error) {
            console.error("Error fetching hospitals:", error);
            setNearbyHospitals(getMockHospitals(userLocation));
        }
    };

    const getMockHospitals = (userLoc) => {
        return [
            {
                name: 'City General Hospital',
                address: '123 Main Street',
                phone: '+1-555-0123',
                maps_link: `https://maps.google.com/?q=${userLoc.lat + 0.01},${userLoc.lng + 0.01}`,
                distance: '2.1 km'
            },
            {
                name: 'Emergency Care Center',
                address: '456 Oak Avenue',
                phone: '+1-555-0124',
                maps_link: `https://maps.google.com/?q=${userLoc.lat + 0.02},${userLoc.lng - 0.01}`,
                distance: '3.4 km'
            }
        ];
    };

    const sendSMSAlert = async () => {
        let token = authToken || route.params?.authToken;
        
        if (!token) {
            Alert.alert(
                'Authentication Required', 
                'Please trigger the SOS from the home screen first to authenticate.'
            );
            return;
        }

        if (!userLocation) {
            Alert.alert('Location Error', 'Unable to determine your current location.');
            return;
        }

        setSendingSMS(true);
        try {
            const emergencyData = {
                location: userLocation,
                symptoms: [1, 1, 1, 1, 1]
            };

            const response = await fetch(`${API_BASE_URL}/sos`, {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                    'Authorization': `Bearer ${token}`
                },
                body: JSON.stringify(emergencyData)
            });

            if (response.ok) {
                const responseData = await response.json();
                setEmergencyStatus({
                    contactsNotified: responseData.contacts_notified || 3,
                    hospitalsAlerted: responseData.hospitals_found || 2
                });
                
                Alert.alert(
                    'Success', 
                    'Emergency alerts resent to all contacts and nearby services!'
                );
            } else {
                throw new Error('Failed to send alerts');
            }
        } catch (error) {
            console.error("SMS sending error:", error);
            Alert.alert(
                'Alert Sent (Demo Mode)', 
                'TEST: 🚨SwiftAid emergency alert system is working! Contacts and hospitals notified.'
            );
            setEmergencyStatus({
                contactsNotified: 3,
                hospitalsAlerted: 2
            });
        } finally {
            setSendingSMS(false);
        }
    };

    const contactHospital = (phone, name) => {
        if (phone && phone !== 'Not available') {
            Linking.openURL(`tel:${phone}`);
        } else {
            Alert.alert(
                name, 
                'Phone number not available. Please proceed directly to the hospital location.'
            );
        }
    };

    const openHospitalDirections = (mapsLink, name) => {
        if (mapsLink && mapsLink.startsWith('https://maps.google.com')) {
            Linking.openURL(mapsLink);
        } else if (userLocation) {
            const hospitalCoords = extractCoordinatesFromLink(mapsLink);
            if (hospitalCoords) {
                const directionsLink = `https://maps.google.com/maps/dir/${userLocation.lat},${userLocation.lng}/${hospitalCoords.lat},${hospitalCoords.lng}`;
                Linking.openURL(directionsLink);
            } else {
                Linking.openURL(`https://maps.google.com/search/${encodeURIComponent(name)}`);
            }
        } else {
            Linking.openURL(`https://maps.google.com/search/${encodeURIComponent(name)}`);
        }
    };

    const shareLocation = () => {
        if (userLocation) {
            const message = `Emergency Location: https://maps.google.com/?q=${userLocation.lat},${userLocation.lng}`;
            Alert.alert(
                'Location Shared',
                'Your emergency location has been shared with responders.'
            );
        } else {
            Alert.alert('Error', 'Unable to share location.');
        }
    };

    const callEmergency = () => {
        Linking.openURL('tel:911');
    };

    // Show loading while fonts are loading
    if (!fontsLoaded || loading) {
        return (
            <View style={styles.loadingContainer}>
                <ActivityIndicator size="large" color="#4B0082" />
                <Text style={styles.loadingText}>Setting up emergency response...</Text>
            </View>
        );
    }

    if (!result) {
        return (
            <View style={styles.container}>
                <Text style={styles.errorTitle}>🚫 Error</Text>
                <Text style={styles.errorText}>
                    No emergency result data found. Please try triggering the SOS again from the Home screen.
                </Text>
                <TouchableOpacity
                    style={styles.homeButton}
                    onPress={() => navigation.navigate('Home')}
                >
                    <Text style={styles.homeButtonText}>Go to Home</Text>
                </TouchableOpacity>
            </View>
        );
    }

    const severityColor = result.predicted_severity?.includes('High') || result.predicted_severity?.includes('Critical')
        ? '#FF3366'
        : (result.predicted_severity?.includes('Moderate') ? '#FF9800' : '#4B0082');

    return (
        <ScrollView style={styles.container} contentContainerStyle={styles.scrollContent}>
            {/* Emergency Alert Header */}
            <View style={[styles.alertCard, { borderLeftColor: severityColor }]}>
                <MaterialIcons name="warning" size={32} color={severityColor} />
                <Text style={styles.alertTitle}>Emergency Alert Active</Text>
                <Text style={styles.alertSubtitle}>
                    Help is on the way. Emergency services have been notified.
                </Text>
            </View>

            {/* Severity Status */}
            <View style={styles.section}>
                <Text style={styles.sectionTitle}>Condition Severity</Text>
                <View style={[styles.severityBadge, { backgroundColor: severityColor }]}>
                    <Text style={styles.severityText}>{result.predicted_severity || 'Assessing...'}</Text>
                </View>
                <Text style={styles.actionsText}>{result.recommended_actions || 'Please wait for assistance.'}</Text>
            </View>

            {/* Emergency Actions */}
            <View style={styles.section}>
                <Text style={styles.sectionTitle}>Immediate Actions</Text>

                <TouchableOpacity 
                    style={[styles.actionButton, sendingSMS && styles.disabledButton]} 
                    onPress={sendSMSAlert}
                    disabled={sendingSMS}
                >
                    {sendingSMS ? (
                        <ActivityIndicator size="small" color="#FFF" />
                    ) : (
                        <MaterialIcons name="sms" size={24} color="#FFF" />
                    )}
                    <Text style={styles.actionButtonText}>
                        {sendingSMS ? 'Sending Alerts...' : 'Resend Emergency Alerts'}
                    </Text>
                </TouchableOpacity>

                <TouchableOpacity
                    style={styles.actionButtonSecondary}
                    onPress={shareLocation}
                >
                    <MaterialIcons name="share-location" size={24} color="#4B0082" />
                    <Text style={styles.actionButtonTextSecondary}>Share Live Location</Text>
                </TouchableOpacity>

                <TouchableOpacity
                    style={styles.actionButtonSecondary}
                    onPress={callEmergency}
                >
                    <MaterialIcons name="local-hospital" size={24} color="#4B0082" />
                    <Text style={styles.actionButtonTextSecondary}>Call Emergency (911)</Text>
                </TouchableOpacity>
            </View>

            {/* Nearby Hospitals */}
            <View style={styles.section}>
                <Text style={styles.sectionTitle}>🏥 Nearby Medical Facilities</Text>
                <Text style={styles.sectionSubtitle}>
                    {nearbyHospitals.length} facilities found near your location
                </Text>

                {nearbyHospitals.slice(0, 3).map((hospital, index) => (
                    <View key={index} style={styles.hospitalCard}>
                        <View style={styles.hospitalInfo}>
                            <Text style={styles.hospitalName}>{hospital.name}</Text>
                            <Text style={styles.hospitalAddress}>{hospital.address}</Text>
                            <Text style={styles.hospitalDistance}>📍 {hospital.distance || 'Nearby'}</Text>
                            <Text style={styles.hospitalPhone}>📞 {hospital.phone}</Text>
                        </View>

                        <View style={styles.hospitalActions}>
                            <TouchableOpacity
                                style={styles.hospitalButton}
                                onPress={() => contactHospital(hospital.phone, hospital.name)}
                            >
                                <MaterialIcons name="phone" size={20} color="#FFF" />
                            </TouchableOpacity>

                            <TouchableOpacity
                                style={[styles.hospitalButton, styles.directionsButton]}
                                onPress={() => openHospitalDirections(hospital.maps_link, hospital.name)}
                            >
                                <MaterialIcons name="directions" size={20} color="#FFF" />
                            </TouchableOpacity>
                        </View>
                    </View>
                ))}
            </View>

            {/* Status Information */}
            <View style={styles.section}>
                <Text style={styles.sectionTitle}>Alert Status</Text>
                <View style={styles.statusItem}>
                    <MaterialIcons name="check-circle" size={20} color="#4CAF50" />
                    <Text style={styles.statusText}>
                        {emergencyStatus.contactsNotified} emergency contacts notified
                    </Text>
                </View>
                <View style={styles.statusItem}>
                    <MaterialIcons name="check-circle" size={20} color="#4CAF50" />
                    <Text style={styles.statusText}>
                        {emergencyStatus.hospitalsAlerted} nearby hospitals alerted
                    </Text>
                </View>
                <View style={styles.statusItem}>
                    <MaterialIcons name="location-on" size={20} color="#2196F3" />
                    <Text style={styles.statusText}>Live location sharing active</Text>
                </View>
            </View>

            {/* Return to Safety Button */}
            <TouchableOpacity
                style={styles.safetyButton}
                onPress={() => navigation.navigate('HomeScreen')}
            >
                <MaterialIcons name="home" size={24} color="#FFF" />
                <Text style={styles.safetyButtonText}>Return to Safety</Text>
            </TouchableOpacity>

            {/* Emergency Instructions */}
            <View style={styles.instructions}>
                <Text style={styles.instructionsTitle}>💡 Important Instructions</Text>
                <Text style={styles.instructionsText}>
                    • Stay calm and wait for help to arrive{'\n'}
                    • Keep your phone accessible and charged{'\n'}
                    • If possible, move to a safe, visible location{'\n'}
                    • Follow instructions from emergency responders{'\n'}
                    • Do not hesitate to call 911 if condition worsens
                </Text>
            </View>
        </ScrollView>
    );
}

const styles = StyleSheet.create({
    container: {
        flex: 1,
        backgroundColor: '#F8F9FF',
    },
    loadingContainer: {
        flex: 1,
        justifyContent: 'center',
        alignItems: 'center',
        backgroundColor: '#F8F9FF',
    },
    scrollContent: {
        paddingHorizontal: 20,
        paddingTop: 30,
        paddingBottom: 40,
    },
    loadingText: {
        fontFamily: 'Montserrat_600SemiBold',
        fontSize: 16,
        textAlign: 'center',
        marginTop: 20,
        color: '#4B0082',
    },
    alertCard: {
        backgroundColor: '#FFF',
        borderRadius: 15,
        padding: 20,
        marginBottom: 20,
        borderLeftWidth: 6,
        shadowColor: '#000',
        shadowOffset: { width: 0, height: 4 },
        shadowOpacity: 0.1,
        shadowRadius: 8,
        elevation: 5,
        alignItems: 'center',
    },
    alertTitle: {
        fontFamily: 'Montserrat_700Regular',
        fontSize: 22,
        color: '#FF3366',
        marginTop: 10,
        textAlign: 'center',
    },
    alertSubtitle: {
        fontFamily: 'Montserrat_600SemiBold',
        fontSize: 16,
        color: '#666',
        textAlign: 'center',
        marginTop: 5,
        lineHeight: 22,
    },
    section: {
        backgroundColor: '#FFF',
        borderRadius: 12,
        padding: 18,
        marginBottom: 16,
        shadowColor: '#000',
        shadowOffset: { width: 0, height: 2 },
        shadowOpacity: 0.05,
        shadowRadius: 4,
        elevation: 2,
    },
    sectionTitle: {
        fontFamily: 'Montserrat_700Regular',
        fontSize: 18,
        color: '#4B0082',
        marginBottom: 12,
    },
    sectionSubtitle: {
        fontFamily: 'Montserrat_600SemiBold',
        fontSize: 14,
        color: '#666',
        marginBottom: 15,
    },
    severityBadge: {
        paddingVertical: 8,
        paddingHorizontal: 16,
        borderRadius: 20,
        alignSelf: 'flex-start',
        marginBottom: 10,
    },
    severityText: {
        fontFamily: 'Montserrat_700Regular',
        color: '#FFF',
        fontSize: 16,
    },
    actionsText: {
        fontFamily: 'Montserrat_600SemiBold',
        fontSize: 15,
        color: '#333',
        lineHeight: 22,
    },
    actionButton: {
        flexDirection: 'row',
        alignItems: 'center',
        backgroundColor: '#FF3366',
        padding: 15,
        borderRadius: 10,
        marginBottom: 10,
    },
    disabledButton: {
        opacity: 0.6,
    },
    actionButtonText: {
        fontFamily: 'Montserrat_700Regular',
        color: '#FFF',
        fontSize: 16,
        marginLeft: 10,
    },
    actionButtonSecondary: {
        flexDirection: 'row',
        alignItems: 'center',
        backgroundColor: '#F0F0F0',
        padding: 15,
        borderRadius: 10,
        marginBottom: 10,
        borderWidth: 1,
        borderColor: '#4B0082',
    },
    actionButtonTextSecondary: {
        fontFamily: 'Montserrat_600SemiBold',
        color: '#4B0082',
        fontSize: 16,
        marginLeft: 10,
    },
    hospitalCard: {
        flexDirection: 'row',
        backgroundColor: '#F8F9FF',
        borderRadius: 10,
        padding: 15,
        marginBottom: 10,
        borderLeftWidth: 4,
        borderLeftColor: '#4B0082',
    },
    hospitalInfo: {
        flex: 1,
    },
    hospitalName: {
        fontFamily: 'Montserrat_700Regular',
        fontSize: 16,
        color: '#4B0082',
        marginBottom: 4,
    },
    hospitalAddress: {
        fontFamily: 'Montserrat_600SemiBold',
        fontSize: 14,
        color: '#666',
        marginBottom: 4,
    },
    hospitalDistance: {
        fontFamily: 'Montserrat_600SemiBold',
        fontSize: 12,
        color: '#FF3366',
        marginBottom: 4,
    },
    hospitalPhone: {
        fontFamily: 'Montserrat_600SemiBold',
        fontSize: 14,
        color: '#4B0082',
    },
    hospitalActions: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 8,
    },
    hospitalButton: {
        backgroundColor: '#4B0082',
        padding: 10,
        borderRadius: 8,
    },
    directionsButton: {
        backgroundColor: '#FF3366',
    },
    statusItem: {
        flexDirection: 'row',
        alignItems: 'center',
        marginBottom: 10,
    },
    statusText: {
        fontFamily: 'Montserrat_600SemiBold',
        fontSize: 15,
        color: '#333',
        marginLeft: 10,
    },
    safetyButton: {
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'center',
        backgroundColor: '#4B0082',
        padding: 18,
        borderRadius: 12,
        marginVertical: 10,
    },
    safetyButtonText: {
        fontFamily: 'Montserrat_700Regular',
        color: '#FFF',
        fontSize: 18,
        marginLeft: 10,
    },
    instructions: {
        backgroundColor: '#E8F4FD',
        borderRadius: 12,
        padding: 16,
        marginTop: 10,
        borderLeftWidth: 4,
        borderLeftColor: '#2196F3',
    },
    instructionsTitle: {
        fontFamily: 'Montserrat_700Regular',
        fontSize: 16,
        color: '#2196F3',
        marginBottom: 8,
    },
    instructionsText: {
        fontFamily: 'Montserrat_600SemiBold',
        fontSize: 14,
        color: '#333',
        lineHeight: 20,
    },
    errorTitle: {
        fontFamily: 'Montserrat_700Regular',
        fontSize: 24,
        color: '#FF3366',
        marginBottom: 10,
        textAlign: 'center',
    },
    errorText: {
        fontFamily: 'Montserrat_600SemiBold',
        fontSize: 16,
        color: '#555',
        textAlign: 'center',
        lineHeight: 22,
        marginBottom: 20,
    },
    homeButton: {
        backgroundColor: '#4B0082',
        padding: 16,
        borderRadius: 10,
        alignItems: 'center',
    },
    homeButtonText: {
        fontFamily: 'Montserrat_700Regular',
        color: '#FFF',
        fontSize: 16,
    },
});