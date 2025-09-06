import { initializeApp } from "firebase/app";
import { getAuth } from "firebase/auth";
import { getFirestore } from "firebase/firestore";

// Your web app's Firebase configuration
const firebaseConfig = {
  apiKey: "AIzaSyBLgxfNcUNwrNj2NiZmitfD83qqda_gWSI",
  authDomain: "swiftaid-8c46e.firebaseapp.com",
  projectId: "swiftaid-8c46e",
  storageBucket: "swiftaid-8c46e.firebasestorage.app",
  messagingSenderId: "443842767009",
  appId: "1:443842767009:web:42405b10e90702a171a8e0"
};

// Initialize Firebase
const app = initializeApp(firebaseConfig);
export const auth = getAuth(app);
export const db = getFirestore(app);