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

    const translations = {
        en: {
            title: 'Settings',
            language: 'Language',
            account: 'Account',
            email: 'Email',
            emergencyContacts: 'Emergency Contacts',
            privacy: 'Privacy & Security',
            help: 'Help & Support',
            about: 'About',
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
            help: 'मदद और सहायता',
            about: 'के बारे में',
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
            help: 'Ayuda y soporte',
            about: 'Acerca de',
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
                    <View style={styles.languageList}>
                        {languages.map((lang) => (
                            <TouchableOpacity
                                key={lang.code}
                                style={[
                                    styles.languageOption,
                                    language === lang.code && styles.selectedLanguage
                                ]}
                                onPress={() => changeLanguage(lang.code)}
                            >
                                <Text style={[
                                    styles.languageName,
                                    language === lang.code && styles.selectedLanguageText
                                ]}>
                                    {lang.native}
                                </Text>
                                {language === lang.code && (
                                    <Ionicons name="checkmark" size={20} color="#4B0082" />
                                )}
                            </TouchableOpacity>
                        ))}
                    </View>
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

    const SettingItem = ({ icon, title, onPress, value, color = "#4B0082" }) => (
        <TouchableOpacity style={styles.settingItem} onPress={onPress}>
            <View style={styles.settingLeft}>
                <Ionicons name={icon} size={22} color={color} />
                <Text style={styles.settingTitle}>{title}</Text>
            </View>
            <View style={styles.settingRight}>
                {value && <Text style={styles.settingValue}>{value}</Text>}
                <Ionicons name="chevron-forward" size={18} color="#999" />
            </View>
        </TouchableOpacity>
    );

    return (
        <View style={styles.container}>
            {/* Simple Header */}
            <View style={styles.header}>
                <TouchableOpacity
                    style={styles.backButton}
                    onPress={() => navigation.goBack()}
                >
                    <Ionicons name="arrow-back" size={24} color="#4B0082" />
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
                            value={user?.email ? user.email.substring(0, 20) + (user.email.length > 20 ? '...' : '') : 'Not signed in'}
                            onPress={() => { }}
                        />
                        <SettingItem
                            icon="language-outline"
                            title={t.language}
                            value={languages.find(lang => lang.code === language)?.native}
                            onPress={() => setShowLanguageModal(true)}
                        />
                        <SettingItem
                            icon="people-outline"
                            title={t.emergencyContacts}
                            onPress={() => navigation.navigate('EmergencyContacts')}
                        />
                        <SettingItem
                            icon="notifications-outline"
                            title="Notifications"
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
        fontFamily: 'Montserrat_700Regular',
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
    section: {
        marginTop: 25,
    },
    sectionTitle: {
        color: '#4B0082',
        fontSize: 16,
        fontFamily: 'Montserrat_700Regular',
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
    settingItem: {
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'space-between',
        paddingVertical: 18,
        paddingHorizontal: 20,
        borderBottomWidth: 1,
        borderBottomColor: '#f0f0f0',
    },
    settingLeft: {
        flexDirection: 'row',
        alignItems: 'center',
        flex: 1,
    },
    settingTitle: {
        color: '#333',
        fontSize: 16,
        marginLeft: 15,
        fontFamily: 'Montserrat_600SemiBold',
    },
    settingRight: {
        flexDirection: 'row',
        alignItems: 'center',
    },
    settingValue: {
        color: '#666',
        fontSize: 14,
        marginRight: 10,
        fontFamily: 'Montserrat_500Medium',
    },
    logoutButton: {
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'center',
        backgroundColor: '#FF3366',
        padding: 18,
        borderRadius: 12,
        marginTop: 40,
        marginBottom: 30,
        shadowColor: '#FF3366',
        shadowOffset: { width: 0, height: 2 },
        shadowOpacity: 0.3,
        shadowRadius: 4,
        elevation: 3,
    },
    logoutButtonText: {
        color: '#fff',
        fontSize: 16,
        fontFamily: 'Montserrat_700Regular',
        marginLeft: 8,
    },
    versionContainer: {
        alignItems: 'center',
        marginTop: 25,
    },
    versionText: {
        color: '#999',
        fontSize: 12,
        fontFamily: 'Montserrat_500Medium',
    },
    // Modal Styles
    modalOverlay: {
        flex: 1,
        backgroundColor: 'rgba(0, 0, 0, 0.5)',
        justifyContent: 'center',
        alignItems: 'center',
        padding: 20,
    },
    modalContent: {
        backgroundColor: '#fff',
        borderRadius: 20,
        width: '100%',
        maxWidth: 400,
        shadowColor: '#000',
        shadowOffset: { width: 0, height: 10 },
        shadowOpacity: 0.3,
        shadowRadius: 20,
        elevation: 10,
    },
    modalTitle: {
        color: '#4B0082',
        fontSize: 18,
        fontFamily: 'Montserrat_700Regular',
        textAlign: 'center',
        padding: 25,
        borderBottomWidth: 1,
        borderBottomColor: '#f0f0f0',
    },
    languageList: {
        maxHeight: 300,
    },
    languageOption: {
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'space-between',
        paddingVertical: 18,
        paddingHorizontal: 25,
        borderBottomWidth: 1,
        borderBottomColor: '#f0f0f0',
    },
    selectedLanguage: {
        backgroundColor: '#F0F4FF',
    },
    languageName: {
        color: '#333',
        fontSize: 16,
        fontFamily: 'Montserrat_600SemiBold',
    },
    selectedLanguageText: {
        color: '#4B0082',
    },
    modalCloseButton: {
        padding: 18,
        alignItems: 'center',
        borderTopWidth: 1,
        borderTopColor: '#f0f0f0',
    },
    modalCloseText: {
        color: '#4B0082',
        fontSize: 16,
        fontFamily: 'Montserrat_700Regular',
    },
});

export default SettingsScreen;