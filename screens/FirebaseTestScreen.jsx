import { React,useEffect } from 'react';
import { View, Text } from 'react-native';
import { initializeApp } from 'firebase/app';
import { getAuth } from 'firebase/auth';
import { firebaseConfigObject } from '../utils/firebaseConfig';

export default function FirebaseTestScreen() {
  useEffect(() => {
    try {
      const app = initializeApp(firebaseConfigObject);
      const auth = getAuth(app);
      console.log("Firebase initialized:", app.name);
      console.log("Auth object:", auth);
    } catch (error) {
      console.error("Firebase init error:", error.message);
    }
  }, []);

  return (
    <View style={{ flex: 1, justifyContent: 'center', alignItems: 'center' }}>
      <Text>Firebase Test Screen</Text>
    </View>
  );
}
