// Production - Your deployed backend
export const API_BASE_URL = 'https://swiftaid-backend.onrender.com';

// Development - Local backend  
// export const API_BASE_URL = 'http://localhost:8000';

// API Endpoints for reference
export const API_ENDPOINTS = {
  SOS: `${API_BASE_URL}/sos`,
  PROFILE: `${API_BASE_URL}/profile`,
  CONTACTS: `${API_BASE_URL}/contacts`,
  NEARBY_HELP: `${API_BASE_URL}/nearby-help`,
  HEALTH: `${API_BASE_URL}/health`
};