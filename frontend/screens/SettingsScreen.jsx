import React, { useState } from 'react';
import { 
    View, 
    Text, 
    TouchableOpacity, 
    StyleSheet, 
    Alert, 
    ScrollView,
    Modal 
} from 'react-native';
import { useAuth } from '../utils/authContext';
import { Ionicons } from '@expo/vector-icons';

const SettingsScreen = ({ navigation }) => {
    const { user, logout } = useAuth();
    const [language, setLanguage] = useState('en');
    const [showLanguageModal, setShowLanguageModal] = useState(false);

    // Language translations
    const translations = {
        en: {
            title: 'Settings',
            language: 'Language',
            account: 'Account',
            email: 'Email',
            emergencyContacts: 'Emergency Contacts',
            privacy: 'Privacy & Security',
            notifications: 'Notifications',
            about: 'About SwiftAid',
            help: 'Help & Support',
            logout: 'Logout',
            logoutConfirm: 'Are you sure you want to logout?',
            cancel: 'Cancel',
            confirm: 'Confirm',
            version: 'Version 1.0.0'
        },
        hi: {
            title: 'सेटिंग्स',
            language: 'भाषा',
            account: 'खाता',
            email: 'ईमेल',
            emergencyContacts: 'आपातकालीन संपर्क',
            privacy: 'गोपनीयता और सुरक्षा',
            notifications: 'सूचनाएं',
            about: 'SwiftAid के बारे में',
            help: 'मदद और सहायता',
            logout: 'लॉगआउट',
            logoutConfirm: 'क्या आप वाकई लॉगआउट करना चाहते हैं?',
            cancel: 'रद्द करें',
            confirm: 'पुष्टि करें',
            version: 'संस्करण 1.0.0'
        },
        es: {
            title: 'Configuración',
            language: 'Idioma',
            account: 'Cuenta',
            email: 'Correo electrónico',
            emergencyContacts: 'Contactos de emergencia',
            privacy: 'Privacidad y seguridad',
            notifications: 'Notificaciones',
            about: 'Acerca de SwiftAid',
            help: 'Ayuda y soporte',
            logout: 'Cerrar sesión',
            logoutConfirm: '¿Estás seguro de que quieres cerrar sesión?',
            cancel: 'Cancelar',
            confirm: 'Confirmar',
            version: 'Versión 1.0.0'
        }
    };

    const t = translations[language];

    const handleLogout = () => {
        Alert.alert(
            t.logout,
            t.logoutConfirm,
            [
                { 
                    text: t.cancel, 
                    style: 'cancel' 
                },
                { 
                    text: t.confirm, 
                    onPress: () => {
                        logout();
                        navigation.reset({
                            index: 0,
                            routes: [{ name: 'Login' }],
                        });
                    }
                },
            ]
        );
    };

    const languages = [
        { code: 'en', name: 'English', native: 'English' },
        { code: 'hi', name: 'Hindi', native: 'हिन्दी' },
        { code: 'es', name: 'Spanish', native: 'Español' },
    ];

    const changeLanguage = (langCode) => {
        setLanguage(langCode);
        setShowLanguageModal(false);
    };

    const LanguageModal = () => (
        <Modal
            animationType="slide"
            transparent={true}
            visible={showLanguageModal}
            onRequestClose={() => setShowLanguageModal(false)}
        >
            <View style={styles.modalOverlay}>
                <View style={styles.modalContent}>
                    <Text style={styles.modalTitle}>{t.language}</Text>
                    <ScrollView style={styles.languageList}>
                        {languages.map((lang) => (
                            <TouchableOpacity
                                key={lang.code}
                                style={[
                                    styles.languageOption,
                                    language === lang.code && styles.selectedLanguage
                                ]}
                                onPress={() => changeLanguage(lang.code)}
                            >
                                <View style={styles.languageTextContainer}>
                                    <Text style={[
                                        styles.languageName,
                                        language === lang.code && styles.selectedLanguageText
                                    ]}>
                                        {lang.native}
                                    </Text>
                                    <Text style={styles.languageEnglish}>
                                        {lang.name}
                                    </Text>
                                </View>
                                {language === lang.code && (
                                    <Ionicons name="checkmark" size={20} color="#ff4444" />
                                )}
                            </TouchableOpacity>
                        ))}
                    </ScrollView>
                    <TouchableOpacity 
                        style={styles.modalCloseButton}
                        onPress={() => setShowLanguageModal(false)}
                    >
                        <Text style={styles.modalCloseText}>{t.cancel}</Text>
                    </TouchableOpacity>
                </View>
            </View>
        </Modal>
    );

    const SettingItem = ({ icon, title, onPress, value }) => (
        <TouchableOpacity style={styles.settingItem} onPress={onPress}>
            <View style={styles.settingLeft}>
                <Ionicons name={icon} size={22} color="#ff4444" />
                <Text style={styles.settingTitle}>{title}</Text>
            </View>
            <View style={styles.settingRight}>
                {value && <Text style={styles.settingValue}>{value}</Text>}
                <Ionicons name="chevron-forward" size={20} color="#666" />
            </View>
        </TouchableOpacity>
    );

    return (
        <View style={styles.container}>
            {/* Header */}
            <View style={styles.header}>
                <TouchableOpacity 
                    style={styles.backButton}
                    onPress={() => navigation.goBack()}
                >
                    <Ionicons name="arrow-back" size={24} color="#fff" />
                </TouchableOpacity>
                <Text style={styles.headerTitle}>{t.title}</Text>
                <View style={styles.headerRight} />
            </View>

            <ScrollView style={styles.scrollView} showsVerticalScrollIndicator={false}>
                {/* Account Section */}
                <View style={styles.section}>
                    <Text style={styles.sectionTitle}>{t.account}</Text>
                    <View style={styles.sectionContent}>
                        <SettingItem
                            icon="person-outline"
                            title={t.email}
                            value={user?.email || 'Not signed in'}
                            onPress={() => {}}
                        />
                        <SettingItem
                            icon="people-outline"
                            title={t.emergencyContacts}
                            onPress={() => navigation.navigate('EmergencyContacts')}
                        />
                    </View>
                </View>

                {/* Preferences Section */}
                <View style={styles.section}>
                    <Text style={styles.sectionTitle}>Preferences</Text>
                    <View style={styles.sectionContent}>
                        <SettingItem
                            icon="language-outline"
                            title={t.language}
                            value={languages.find(lang => lang.code === language)?.native}
                            onPress={() => setShowLanguageModal(true)}
                        />
                        <SettingItem
                            icon="notifications-outline"
                            title={t.notifications}
                            onPress={() => navigation.navigate('NotificationSettings')}
                        />
                    </View>
                </View>

                {/* Support Section */}
                <View style={styles.section}>
                    <Text style={styles.sectionTitle}>Support</Text>
                    <View style={styles.sectionContent}>
                        <SettingItem
                            icon="shield-checkmark-outline"
                            title={t.privacy}
                            onPress={() => navigation.navigate('PrivacySettings')}
                        />
                        <SettingItem
                            icon="help-circle-outline"
                            title={t.help}
                            onPress={() => navigation.navigate('HelpSupport')}
                        />
                        <SettingItem
                            icon="information-circle-outline"
                            title={t.about}
                            onPress={() => navigation.navigate('About')}
                        />
                    </View>
                </View>

                {/* App Version */}
                <View style={styles.versionContainer}>
                    <Text style={styles.versionText}>{t.version}</Text>
                </View>

                {/* Logout Button */}
                <TouchableOpacity style={styles.logoutButton} onPress={handleLogout}>
                    <Ionicons name="log-out-outline" size={20} color="#fff" />
                    <Text style={styles.logoutButtonText}>{t.logout}</Text>
                </TouchableOpacity>
            </ScrollView>

            <LanguageModal />
        </View>
    );
};

const styles = StyleSheet.create({
    container: {
        flex: 1,
        backgroundColor: '#000',
    },
    header: {
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'space-between',
        paddingHorizontal: 20,
        paddingTop: 50,
        paddingBottom: 20,
        backgroundColor: '#1a1a1a',
    },
    backButton: {
        padding: 5,
    },
    headerTitle: {
        color: '#fff',
        fontSize: 20,
        fontWeight: 'bold',
        fontFamily: 'Montserrat_600SemiBold',
    },
    headerRight: {
        width: 34, // Same as back button for balance
    },
    scrollView: {
        flex: 1,
        paddingHorizontal: 20,
    },
    section: {
        marginTop: 20,
    },
    sectionTitle: {
        color: '#ff4444',
        fontSize: 16,
        fontWeight: 'bold',
        marginBottom: 10,
        fontFamily: 'Montserrat_600SemiBold',
    },
    sectionContent: {
        backgroundColor: '#1a1a1a',
        borderRadius: 12,
        overflow: 'hidden',
    },
    settingItem: {
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'space-between',
        paddingVertical: 16,
        paddingHorizontal: 15,
        borderBottomWidth: 1,
        borderBottomColor: '#333',
    },
    settingLeft: {
        flexDirection: 'row',
        alignItems: 'center',
        flex: 1,
    },
    settingTitle: {
        color: '#fff',
        fontSize: 16,
        marginLeft: 12,
        fontFamily: 'Montserrat_400Regular',
    },
    settingRight: {
        flexDirection: 'row',
        alignItems: 'center',
    },
    settingValue: {
        color: '#666',
        fontSize: 14,
        marginRight: 8,
        fontFamily: 'Montserrat_400Regular',
    },
    logoutButton: {
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'center',
        backgroundColor: '#ff4444',
        padding: 16,
        borderRadius: 10,
        marginTop: 30,
        marginBottom: 40,
    },
    logoutButtonText: {
        color: '#fff',
        fontSize: 16,
        fontWeight: 'bold',
        marginLeft: 8,
        fontFamily: 'Montserrat_600SemiBold',
    },
    versionContainer: {
        alignItems: 'center',
        marginTop: 20,
    },
    versionText: {
        color: '#666',
        fontSize: 12,
        fontFamily: 'Montserrat_400Regular',
    },
    // Modal Styles
    modalOverlay: {
        flex: 1,
        backgroundColor: 'rgba(0, 0, 0, 0.5)',
        justifyContent: 'flex-end',
    },
    modalContent: {
        backgroundColor: '#1a1a1a',
        borderTopLeftRadius: 20,
        borderTopRightRadius: 20,
        maxHeight: '60%',
    },
    modalTitle: {
        color: '#fff',
        fontSize: 18,
        fontWeight: 'bold',
        textAlign: 'center',
        padding: 20,
        borderBottomWidth: 1,
        borderBottomColor: '#333',
        fontFamily: 'Montserrat_600SemiBold',
    },
    languageList: {
        maxHeight: 300,
    },
    languageOption: {
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'space-between',
        paddingVertical: 16,
        paddingHorizontal: 20,
        borderBottomWidth: 1,
        borderBottomColor: '#333',
    },
    selectedLanguage: {
        backgroundColor: '#2a1a1a',
    },
    languageTextContainer: {
        flex: 1,
    },
    languageName: {
        color: '#fff',
        fontSize: 16,
        fontFamily: 'Montserrat_400Regular',
    },
    selectedLanguageText: {
        color: '#ff4444',
        fontWeight: 'bold',
    },
    languageEnglish: {
        color: '#666',
        fontSize: 12,
        marginTop: 2,
        fontFamily: 'Montserrat_400Regular',
    },
    modalCloseButton: {
        padding: 16,
        alignItems: 'center',
        borderTopWidth: 1,
        borderTopColor: '#333',
    },
    modalCloseText: {
        color: '#ff4444',
        fontSize: 16,
        fontWeight: 'bold',
        fontFamily: 'Montserrat_600SemiBold',
    },
});

export default SettingsScreen;