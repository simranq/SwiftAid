import React, { useState, useEffect } from 'react';
import { 
    View, 
    Text, 
    TouchableOpacity, 
    StyleSheet, 
    Alert, 
    ScrollView,
    Switch,
    Platform
} from 'react-native';
import * as Notifications from 'expo-notifications';
import * as Device from 'expo-device';
import { useAuth } from '../utils/authContext';
import { Ionicons } from '@expo/vector-icons';

// Configure notification handler
Notifications.setNotificationHandler({
    handleNotification: async () => ({
        shouldShowAlert: true,
        shouldPlaySound: true,
        shouldSetBadge: true,
    }),
});

const NotificationSettingsScreen = ({ navigation }) => {
    const { user } = useAuth();
    const [expoPushToken, setExpoPushToken] = useState('');
    const [notificationPermissions, setNotificationPermissions] = useState(false);
    
    // Notification settings state
    const [settings, setSettings] = useState({
        emergencyAlerts: true,
        nearbyEmergencies: true,
        contactNotifications: true,
        soundEnabled: true,
        vibrationEnabled: true,
        priorityMode: false,
        quietHours: false,
        quietStart: '22:00',
        quietEnd: '07:00'
    });

    const [loading, setLoading] = useState(false);

    // Check and request notification permissions
    useEffect(() => {
        checkNotificationPermissions();
        registerForPushNotifications();
    }, []);

    const checkNotificationPermissions = async () => {
        const { status } = await Notifications.getPermissionsAsync();
        setNotificationPermissions(status === 'granted');
    };

    const registerForPushNotifications = async () => {
        if (!Device.isDevice) {
            Alert.alert('Must use physical device for Push Notifications');
            return;
        }

        const { status: existingStatus } = await Notifications.getPermissionsAsync();
        let finalStatus = existingStatus;

        if (existingStatus !== 'granted') {
            const { status } = await Notifications.requestPermissionsAsync();
            finalStatus = status;
        }

        if (finalStatus !== 'granted') {
            Alert.alert('Failed to get push token for push notifications!');
            return;
        }

        setNotificationPermissions(true);
        
        try {
            const token = (await Notifications.getExpoPushTokenAsync({
                projectId: 'your-project-id', // Replace with your Expo project ID
            })).data;
            setExpoPushToken(token);
            console.log('Expo Push Token:', token);
            
            // Send token to your backend
            await sendTokenToBackend(token);
        } catch (error) {
            console.error('Error getting push token:', error);
        }

        if (Platform.OS === 'android') {
            Notifications.setNotificationChannelAsync('default', {
                name: 'default',
                importance: Notifications.AndroidImportance.MAX,
                vibrationPattern: [0, 250, 250, 250],
                lightColor: '#FF231F7C',
            });
        }
    };

    const sendTokenToBackend = async (token) => {
        if (!user) return;
        
        try {
            // Replace with your backend endpoint
            await fetch(`${API_BASE_URL}/notification-token`, {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                },
                body: JSON.stringify({
                    uid: user.uid,
                    expoPushToken: token,
                    device: Platform.OS
                }),
            });
        } catch (error) {
            console.error('Error sending token to backend:', error);
        }
    };

    const requestNotificationPermission = async () => {
        setLoading(true);
        try {
            const { status } = await Notifications.requestPermissionsAsync();
            if (status === 'granted') {
                setNotificationPermissions(true);
                await registerForPushNotifications();
                Alert.alert('Success', 'Notification permissions granted!');
            } else {
                Alert.alert(
                    'Permission Required',
                    'Notifications are essential for emergency alerts. Please enable them in your device settings.',
                    [
                        { text: 'Cancel', style: 'cancel' },
                        { text: 'Open Settings', onPress: openAppSettings }
                    ]
                );
            }
        } catch (error) {
            console.error('Error requesting notification permission:', error);
            Alert.alert('Error', 'Failed to request notification permissions');
        } finally {
            setLoading(false);
        }
    };

    const openAppSettings = () => {
        // You might want to use Linking.openSettings() for this
        Alert.alert('Info', 'Please go to Settings > Notifications > SwiftAid to enable notifications');
    };

    const handleSettingToggle = async (setting) => {
        if (!notificationPermissions && (setting === 'emergencyAlerts' || setting === 'nearbyEmergencies' || setting === 'contactNotifications')) {
            await requestNotificationPermission();
            return;
        }

        setSettings(prev => ({
            ...prev,
            [setting]: !prev[setting]
        }));

        // Save settings to backend
        await saveSettingsToBackend({
            ...settings,
            [setting]: !settings[setting]
        });
    };

    const saveSettingsToBackend = async (newSettings) => {
        if (!user) return;

        try {
            await fetch(`${API_BASE_URL}/notification-settings`, {
                method: 'PUT',
                headers: {
                    'Content-Type': 'application/json',
                },
                body: JSON.stringify({
                    uid: user.uid,
                    notificationSettings: newSettings,
                    expoPushToken: expoPushToken
                }),
            });
        } catch (error) {
            console.error('Error saving notification settings:', error);
        }
    };

    const testNotification = async () => {
        if (!notificationPermissions) {
            await requestNotificationPermission();
            return;
        }

        try {
            await Notifications.scheduleNotificationAsync({
                content: {
                    title: "Test Emergency Alert",
                    body: "This is a test notification from SwiftAid",
                    data: { type: 'test', screen: 'emergency' },
                    sound: settings.soundEnabled,
                    vibrate: settings.vibrationEnabled ? [0, 250, 250, 250] : [],
                },
                trigger: { seconds: 1 },
            });
            Alert.alert('Success', 'Test notification sent!');
        } catch (error) {
            console.error('Error sending test notification:', error);
            Alert.alert('Error', 'Failed to send test notification');
        }
    };

    const NotificationSection = ({ title, children }) => (
        <View style={styles.section}>
            <Text style={styles.sectionTitle}>{title}</Text>
            <View style={styles.sectionContent}>
                {children}
            </View>
        </View>
    );

    const NotificationToggle = ({ icon, title, description, value, onToggle, disabled = false }) => (
        <View style={[styles.toggleItem, disabled && styles.disabledItem]}>
            <View style={styles.toggleLeft}>
                <Ionicons name={icon} size={22} color={disabled ? "#ccc" : "#4B0082"} />
                <View style={styles.toggleTextContainer}>
                    <Text style={[styles.toggleTitle, disabled && styles.disabledText]}>{title}</Text>
                    {description && (
                        <Text style={[styles.toggleDescription, disabled && styles.disabledText]}>
                            {description}
                        </Text>
                    )}
                </View>
            </View>
            <Switch
                value={value}
                onValueChange={onToggle}
                disabled={disabled}
                trackColor={{ false: '#f0f0f0', true: '#4B0082' }}
                thumbColor={value ? '#fff' : '#f4f3f4'}
            />
        </View>
    );

    return (
        <View style={styles.container}>
            {/* Header */}
            <View style={styles.header}>
                <TouchableOpacity 
                    style={styles.backButton}
                    onPress={() => navigation.goBack()}
                >
                    <Ionicons name="arrow-back" size={24} color="#4B0082" />
                </TouchableOpacity>
                <Text style={styles.headerTitle}>Notifications</Text>
                <View style={styles.headerRight} />
            </View>

            <ScrollView style={styles.scrollView} showsVerticalScrollIndicator={false}>
                {/* Permission Status */}
                {!notificationPermissions && (
                    <View style={styles.permissionBanner}>
                        <Ionicons name="notifications-off-outline" size={24} color="#fff" />
                        <View style={styles.permissionTextContainer}>
                            <Text style={styles.permissionTitle}>Notifications Disabled</Text>
                            <Text style={styles.permissionSubtitle}>
                                Enable to receive emergency alerts and important updates
                            </Text>
                        </View>
                        <TouchableOpacity 
                            style={styles.enableButton}
                            onPress={requestNotificationPermission}
                            disabled={loading}
                        >
                            <Text style={styles.enableButtonText}>
                                {loading ? 'Enabling...' : 'Enable'}
                            </Text>
                        </TouchableOpacity>
                    </View>
                )}

                {/* Emergency Alerts Section */}
                <NotificationSection title="Emergency Alerts">
                    <NotificationToggle
                        icon="warning-outline"
                        title="Emergency Alerts"
                        description="Critical alerts about your safety"
                        value={settings.emergencyAlerts && notificationPermissions}
                        onToggle={() => handleSettingToggle('emergencyAlerts')}
                        disabled={!notificationPermissions}
                    />
                    <NotificationToggle
                        icon="location-outline"
                        title="Nearby Emergencies"
                        description="Alerts about emergencies in your area"
                        value={settings.nearbyEmergencies && notificationPermissions}
                        onToggle={() => handleSettingToggle('nearbyEmergencies')}
                        disabled={!notificationPermissions}
                    />
                    <NotificationToggle
                        icon="people-outline"
                        title="Contact Notifications"
                        description="When your emergency contacts need help"
                        value={settings.contactNotifications && notificationPermissions}
                        onToggle={() => handleSettingToggle('contactNotifications')}
                        disabled={!notificationPermissions}
                    />
                </NotificationSection>

                {/* Notification Preferences */}
                <NotificationSection title="Preferences">
                    <NotificationToggle
                        icon="volume-high-outline"
                        title="Sound"
                        description="Play sound for notifications"
                        value={settings.soundEnabled}
                        onToggle={() => handleSettingToggle('soundEnabled')}
                    />
                    <NotificationToggle
                        icon="phone-portrait-outline"
                        title="Vibration"
                        description="Vibrate for notifications"
                        value={settings.vibrationEnabled}
                        onToggle={() => handleSettingToggle('vibrationEnabled')}
                    />
                    <NotificationToggle
                        icon="alert-circle-outline"
                        title="Priority Mode"
                        description="Override Do Not Disturb for emergencies"
                        value={settings.priorityMode}
                        onToggle={() => handleSettingToggle('priorityMode')}
                    />
                </NotificationSection>

                {/* Quiet Hours */}
                <NotificationSection title="Quiet Hours">
                    <NotificationToggle
                        icon="moon-outline"
                        title="Enable Quiet Hours"
                        description="Silence non-emergency notifications during specified hours"
                        value={settings.quietHours}
                        onToggle={() => handleSettingToggle('quietHours')}
                    />
                    {settings.quietHours && (
                        <View style={styles.quietHoursContainer}>
                            <Text style={styles.quietHoursText}>
                                Quiet Hours: {settings.quietStart} - {settings.quietEnd}
                            </Text>
                            <Text style={styles.quietHoursNote}>
                                Emergency alerts will always come through
                            </Text>
                        </View>
                    )}
                </NotificationSection>

                {/* Test Section */}
                <NotificationSection title="Test Notifications">
                    <TouchableOpacity 
                        style={[
                            styles.testButton,
                            (!notificationPermissions || loading) && styles.testButtonDisabled
                        ]}
                        onPress={testNotification}
                        disabled={!notificationPermissions || loading}
                    >
                        <Ionicons name="notifications-outline" size={20} color="#fff" />
                        <Text style={styles.testButtonText}>
                            Send Test Notification
                        </Text>
                    </TouchableOpacity>
                    <Text style={styles.testDescription}>
                        Verify your notification settings are working correctly
                    </Text>
                </NotificationSection>

                {/* Token Info (for debugging) */}
                {__DEV__ && expoPushToken && (
                    <NotificationSection title="Debug Info">
                        <View style={styles.tokenContainer}>
                            <Text style={styles.tokenLabel}>Expo Push Token:</Text>
                            <Text style={styles.tokenValue} selectable>
                                {expoPushToken.substring(0, 20)}...
                            </Text>
                        </View>
                    </NotificationSection>
                )}

                {/* Spacer */}
                <View style={styles.spacer} />
            </ScrollView>
        </View>
    );
};

const styles = StyleSheet.create({
    container: {
        flex: 1,
        backgroundColor: '#F8F9FF',
    },
    header: {
        flexDirection: 'row',
        alignItems: 'center',
        paddingHorizontal: 20,
        paddingTop: 60,
        paddingBottom: 20,
        backgroundColor: '#fff',
        borderBottomWidth: 1,
        borderBottomColor: '#e0e0e0',
    },
    backButton: {
        padding: 5,
        marginRight: 15,
    },
    headerTitle: {
        color: '#4B0082',
        fontSize: 20,
        fontFamily: 'Montserrat_400Regular',
        flex: 1,
    },
    headerRight: {
        width: 34,
    },
    scrollView: {
        flex: 1,
        paddingHorizontal: 20,
        paddingTop: 10,
    },
    permissionBanner: {
        flexDirection: 'row',
        alignItems: 'center',
        backgroundColor: '#FF3366',
        borderRadius: 12,
        padding: 16,
        marginBottom: 20,
    },
    permissionTextContainer: {
        flex: 1,
        marginLeft: 12,
        marginRight: 12,
    },
    permissionTitle: {
        color: '#fff',
        fontSize: 16,
        fontFamily: 'Montserrat_400Regular',
        marginBottom: 2,
    },
    permissionSubtitle: {
        color: '#fff',
        fontSize: 12,
        fontFamily: 'Montserrat_500Medium',
        opacity: 0.9,
    },
    enableButton: {
        backgroundColor: 'rgba(255,255,255,0.2)',
        paddingHorizontal: 16,
        paddingVertical: 8,
        borderRadius: 8,
    },
    enableButtonText: {
        color: '#fff',
        fontSize: 14,
        fontFamily: 'Montserrat_600SemiBold',
    },
    section: {
        marginTop: 25,
    },
    sectionTitle: {
        color: '#4B0082',
        fontSize: 16,
        fontFamily: 'Montserrat_400Regular',
        marginBottom: 12,
        marginLeft: 5,
    },
    sectionContent: {
        backgroundColor: '#fff',
        borderRadius: 15,
        overflow: 'hidden',
        shadowColor: '#000',
        shadowOffset: { width: 0, height: 1 },
        shadowOpacity: 0.1,
        shadowRadius: 3,
        elevation: 2,
    },
    toggleItem: {
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'space-between',
        paddingVertical: 18,
        paddingHorizontal: 20,
        borderBottomWidth: 1,
        borderBottomColor: '#f0f0f0',
    },
    disabledItem: {
        opacity: 0.6,
    },
    toggleLeft: {
        flexDirection: 'row',
        alignItems: 'flex-start',
        flex: 1,
    },
    toggleTextContainer: {
        flex: 1,
        marginLeft: 15,
    },
    toggleTitle: {
        color: '#333',
        fontSize: 16,
        fontFamily: 'Montserrat_600SemiBold',
        marginBottom: 4,
    },
    toggleDescription: {
        color: '#666',
        fontSize: 12,
        fontFamily: 'Montserrat_500Medium',
        lineHeight: 16,
    },
    disabledText: {
        color: '#999',
    },
    quietHoursContainer: {
        padding: 16,
        backgroundColor: '#f8f9ff',
        margin: 12,
        borderRadius: 8,
        borderLeftWidth: 3,
        borderLeftColor: '#4B0082',
    },
    quietHoursText: {
        color: '#4B0082',
        fontSize: 14,
        fontFamily: 'Montserrat_600SemiBold',
        marginBottom: 4,
    },
    quietHoursNote: {
        color: '#666',
        fontSize: 12,
        fontFamily: 'Montserrat_500Medium',
    },
    testButton: {
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'center',
        backgroundColor: '#4B0082',
        padding: 16,
        borderRadius: 12,
        margin: 16,
    },
    testButtonDisabled: {
        backgroundColor: '#ccc',
    },
    testButtonText: {
        color: '#fff',
        fontSize: 16,
        fontFamily: 'Montserrat_600SemiBold',
        marginLeft: 8,
    },
    testDescription: {
        color: '#666',
        fontSize: 12,
        fontFamily: 'Montserrat_500Medium',
        textAlign: 'center',
        marginTop: 8,
        marginHorizontal: 16,
    },
    tokenContainer: {
        padding: 16,
    },
    tokenLabel: {
        color: '#666',
        fontSize: 12,
        fontFamily: 'Montserrat_600SemiBold',
        marginBottom: 4,
    },
    tokenValue: {
        color: '#333',
        fontSize: 10,
        fontFamily: 'Montserrat_500Medium',
        backgroundColor: '#f0f0f0',
        padding: 8,
        borderRadius: 4,
    },
    spacer: {
        height: 40,
    },
});

export default NotificationSettingsScreen;