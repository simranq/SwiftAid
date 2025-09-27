import { createContext, useState, useContext, useEffect } from 'react';
import { getAuth, onAuthStateChanged, signOut } from 'firebase/auth';

const AuthContext = createContext();

export const AuthProvider = ({ children }) => {
    const [authToken, setAuthToken] = useState(null);
    const [user, setUser] = useState(null);
    const [loading, setLoading] = useState(true);

    useEffect(() => {
        const auth = getAuth();
        const unsubscribe = onAuthStateChanged(auth, async (firebaseUser) => {
            if (firebaseUser) {
                setUser(firebaseUser);
                try {
                    const token = await firebaseUser.getIdToken();
                    setAuthToken(token);
                } catch (error) {
                    console.error('Error getting token:', error);
                    setAuthToken(null);
                }
            } else {
                setUser(null);
                setAuthToken(null);
            }
            setLoading(false);
        });

        return () => unsubscribe();
    }, []);

    const logout = async () => {
        const auth = getAuth();
        try {
            await signOut(auth);
            // The onAuthStateChanged listener will update the state automatically
        } catch (error) {
            console.error('Error signing out:', error);
        }
    };

    const value = {
        authToken,
        setAuthToken,
        user,
        setUser,
        loading,
        logout
    };

    return (
        <AuthContext.Provider value={value}>
            {children}
        </AuthContext.Provider>
    );
};

export const useAuth = () => {
    const context = useContext(AuthContext);
    if (!context) {
        throw new Error('useAuth must be used within an AuthProvider');
    }
    return context;
};