import React, { useState, useEffect, useContext } from 'react';
import {
    View,
    Text,
    StyleSheet,
    FlatList,
    TouchableOpacity,
    Alert,
    ActivityIndicator
} from 'react-native';
import { collection, query, where, orderBy, getDocs } from 'firebase/firestore';
import { db } from '../config/firebase';
import { AuthContext } from '../context/AuthContext';

const EmergencyHistoryScreen = ({ navigation }) => {
    const [emergencies, setEmergencies] = useState([]);
    const [loading, setLoading] = useState(true);
    const { user } = useContext(AuthContext);

    useEffect(() => {
        if (user) {
            loadEmergencyHistory();
        }
    }, [user]);

    const loadEmergencyHistory = async () => {
        if (!user) return;

        try {
            const emergenciesRef = collection(db, 'users', user.uid, 'emergencies');
            const q = query(emergenciesRef, orderBy('timestamp', 'desc'));
            const querySnapshot = await getDocs(q);
            
            const emergenciesData = querySnapshot.docs.map(doc => ({
                id: doc.id,
                ...doc.data(),
                timestamp: doc.data().timestamp?.toDate() || new Date()
            }));
            
            setEmergencies(emergenciesData);
        } catch (error) {
            console.error('Error loading emergency history:', error);
            Alert.alert('Error', 'Failed to load emergency history');
        } finally {
            setLoading(false);
        }
    };

    const formatDate = (timestamp) => {
        return timestamp.toLocaleString('en-IN', {
            day: '2-digit',
            month: 'short',
            year: 'numeric',
            hour: '2-digit',
            minute: '2-digit'
        });
    };

    const getSeverityLevel = (symptoms) => {
        const symptomCount = symptoms ? symptoms.filter(s => s === 1).length : 0;
        const levels = ['Low', 'Moderate', 'High', 'Critical'];
        return levels[Math.min(symptomCount, levels.length - 1)];
    };

    const renderEmergencyItem = ({ item }) => (
        <View style={styles.emergencyItem}>
            <View style={styles.emergencyHeader}>
                <Text style={styles.emergencyDate}>
                    {formatDate(item.timestamp)}
                </Text>
                <Text style={[
                    styles.severityBadge,
                    { backgroundColor: getSeverityColor(item.symptoms) }
                ]}>
                    {getSeverityLevel(item.symptoms)}
                </Text>
            </View>
            
            <Text style={styles.locationText}>
                📍 Location: {item.location?.lat?.toFixed(4)}, {item.location?.lng?.toFixed(4)}
            </Text>
            
            {item.symptoms && (
                <Text style={styles.symptomsText}>
                Symptoms: {item.symptoms.map((s, i) => s === 1 ? ['Fever', 'Cough', 'Headache', 'Chest Pain', 'Breathing Difficulty'][i] : null)
                    .filter(Boolean).join(', ') || 'None'}
                </Text>
            )}
            
            <View style={styles.statsContainer}>
                <Text style={styles.statText}>
                    👥 Contacts: {item.contacts?.length || 0}
                </Text>
                <Text style={styles.statText}>
                    🏥 Hospitals: {item.hospitals_notified?.length || 0}
                </Text>
            </View>
        </View>
    );

    const getSeverityColor = (symptoms) => {
        const symptomCount = symptoms ? symptoms.filter(s => s === 1).length : 0;
        const colors = ['#4CAF50', '#FF9800', '#F44336', '#D32F2F'];
        return colors[Math.min(symptomCount, colors.length - 1)];
    };

    if (loading) {
        return (
            <View style={styles.loadingContainer}>
                <ActivityIndicator size="large" color="#ff4444" />
                <Text style={styles.loadingText}>Loading emergency history...</Text>
            </View>
        );
    }

    return (
        <View style={styles.container}>
            <View style={styles.header}>
                <Text style={styles.title}>Emergency History</Text>
                <TouchableOpacity onPress={loadEmergencyHistory} style={styles.refreshButton}>
                    <Text style={styles.refreshText}>🔄 Refresh</Text>
                </TouchableOpacity>
            </View>

            {emergencies.length === 0 ? (
                <View style={styles.emptyContainer}>
                    <Text style={styles.emptyText}>No emergency history found</Text>
                    <Text style={styles.emptySubtext}>
                        Your emergency alerts will appear here
                    </Text>
                </View>
            ) : (
                <FlatList
                    data={emergencies}
                    renderItem={renderEmergencyItem}
                    keyExtractor={item => item.id}
                    contentContainerStyle={styles.listContainer}
                    showsVerticalScrollIndicator={false}
                />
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
        marginBottom: 20,
        marginTop: 60,
    },
    title: {
        color: '#fff',
        fontSize: 24,
        fontWeight: 'bold',
        fontFamily: 'Montserrat_600SemiBold',
    },
    refreshButton: {
        backgroundColor: '#333',
        padding: 10,
        borderRadius: 6,
    },
    refreshText: {
        color: '#fff',
        fontSize: 14,
        fontFamily: 'Montserrat_600SemiBold',
    },
    loadingContainer: {
        flex: 1,
        backgroundColor: '#000',
        justifyContent: 'center',
        alignItems: 'center',
    },
    loadingText: {
        color: '#fff',
        marginTop: 10,
        fontFamily: 'Montserrat_700Regular',
    },
    emptyContainer: {
        flex: 1,
        justifyContent: 'center',
        alignItems: 'center',
    },
    emptyText: {
        color: '#fff',
        fontSize: 18,
        marginBottom: 10,
        fontFamily: 'Montserrat_600SemiBold',
    },
    emptySubtext: {
        color: '#666',
        fontSize: 14,
        fontFamily: 'Montserrat_700Regular',
    },
    listContainer: {
        paddingBottom: 20,
    },
    emergencyItem: {
        backgroundColor: '#1a1a1a',
        borderRadius: 12,
        padding: 16,
        marginBottom: 12,
    },
    emergencyHeader: {
        flexDirection: 'row',
        justifyContent: 'space-between',
        alignItems: 'center',
        marginBottom: 10,
    },
    emergencyDate: {
        color: '#fff',
        fontSize: 14,
        fontFamily: 'Montserrat_700Regular',
    },
    severityBadge: {
        color: '#fff',
        paddingHorizontal: 8,
        paddingVertical: 4,
        borderRadius: 12,
        fontSize: 12,
        fontFamily: 'Montserrat_600SemiBold',
    },
    locationText: {
        color: '#ff4444',
        fontSize: 14,
        marginBottom: 5,
        fontFamily: 'Montserrat_700Regular',
    },
    symptomsText: {
        color: '#fff',
        fontSize: 14,
        marginBottom: 10,
        fontFamily: 'Montserrat_700Regular',
    },
    statsContainer: {
        flexDirection: 'row',
        justifyContent: 'space-between',
    },
    statText: {
        color: '#888',
        fontSize: 12,
        fontFamily: 'Montserrat_700Regular',
    },
});

export default EmergencyHistoryScreen;