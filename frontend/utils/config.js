import { Platform } from 'react-native';

// For development - replace with your actual backend URL
export const API_BASE_URL = __DEV__ 
  ? 'http://localhost:8000' 
  : 'https://your-production-url.com';

// Fallback URLs for different platforms
export const getApiBaseUrl = () => {
  return Platform.select({
    ios: 'http://localhost:8000',
    android: 'http://10.0.2.2:8000', // For Android emulator
    web: 'http://localhost:8000',
    default: 'http://localhost:8000'
  });
};