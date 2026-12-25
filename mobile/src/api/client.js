import axios from 'axios';
import AsyncStorage from '@react-native-async-storage/async-storage';

/**
 * Client HTTP pour l'API NestJS.
 *
 * Différences avec l'ancienne API Django :
 *  - Champs en camelCase (collectedAmount, publicUrl) au lieu de snake_case
 *  - Pagination { items, total, page, pageSize } au lieu de { results, count }
 *  - Auth retourne { accessToken, refreshToken, user } (les tokens sont dans le body)
 *  - Format des erreurs : { statusCode, error, message } (voir HttpExceptionFilter)
 */

// Adapter selon votre environnement :
// - Expo Go sur téléphone physique : http://IP_DE_VOTRE_PC:3000/api/v1
// - Émulateur Android : http://10.0.2.2:3000/api/v1
// - Simulateur iOS : http://localhost:3000/api/v1
// - Prod : https://taimako-api.onrender.com/api/v1
// La variable EXPO_PUBLIC_API_URL (ex. sur Render) est prioritaire.
export const API_BASE = process.env.EXPO_PUBLIC_API_URL || 'http://10.0.2.2:3000/api/v1';

const client = axios.create({ baseURL: API_BASE, timeout: 15000 });

let onSessionExpired = () => {};
export const setOnSessionExpired = (fn) => { onSessionExpired = fn; };

const ACCESS_KEY = 'taimako_access';
const REFRESH_KEY = 'taimako_refresh';

// Attache automatiquement le token à chaque requête
client.interceptors.request.use(async (config) => {
  const token = await AsyncStorage.getItem(ACCESS_KEY);
  if (token) config.headers.Authorization = `Bearer ${token}`;
  return config;
});

// Refresh silencieux sur 401
client.interceptors.response.use(
  (r) => r,
  async (error) => {
    const original = error.config;
    if (error.response?.status === 401 && !original._retry) {
      original._retry = true;
      const refreshToken = await AsyncStorage.getItem(REFRESH_KEY);
      if (refreshToken) {
        try {
          const r = await axios.post(`${API_BASE}/auth/refresh`, { refreshToken });
          await AsyncStorage.setItem(ACCESS_KEY, r.data.accessToken);
          if (r.data.refreshToken) {
            await AsyncStorage.setItem(REFRESH_KEY, r.data.refreshToken);
          }
          original.headers.Authorization = `Bearer ${r.data.accessToken}`;
          return client(original);
        } catch {
          await logout();
          onSessionExpired();
        }
      }
    }
    return Promise.reject(error);
  }
);

/** Extrait un message d'erreur lisible depuis une réponse d'API NestJS. */
export function errorMessage(e) {
  const data = e?.response?.data;
  if (!data) return e?.message || 'Erreur réseau';
  const msg = data.message;
  if (Array.isArray(msg)) return msg.join(', ');   // erreurs class-validator
  return msg || data.error || 'Erreur inconnue';
}

// ============ Auth ============

export const login = async (phone, password) => {
  const { data } = await client.post('/auth/login', { phone, password });
  await AsyncStorage.setItem(ACCESS_KEY, data.accessToken);
  await AsyncStorage.setItem(REFRESH_KEY, data.refreshToken);
  return data;
};

export const register = async (phone, password, fullName) => {
  const { data } = await client.post('/auth/register', { phone, password, fullName });
  await AsyncStorage.setItem(ACCESS_KEY, data.accessToken);
  await AsyncStorage.setItem(REFRESH_KEY, data.refreshToken);
  return data;
};

export const logout = async () => {
  await AsyncStorage.multiRemove([ACCESS_KEY, REFRESH_KEY]);
};

export const isLoggedIn = async () => !!(await AsyncStorage.getItem(ACCESS_KEY));

export const getMe = () => client.get('/auth/me');

// ============ Public ============

export const listCampaigns = (page = 1) => client.get(`/campaigns?page=${page}`);
export const getCampaign = (shortId) => client.get(`/campaigns/${shortId}`);
export const listCampaignUpdates = (shortId) => client.get(`/campaigns/${shortId}/updates`);
export const listProviders = () => client.get('/payments/providers');
export const createDonation = (payload) => client.post('/donations', payload);
export const campaignDonations = (shortId) => client.get(`/donations/campaign/${shortId}`);

// ============ Dashboard (auth) ============

export const myCampaigns = () => client.get('/campaigns/mine');
export const createCampaign = (formData) =>
  client.post('/campaigns', formData, {
    headers: { 'Content-Type': 'multipart/form-data' },
    timeout: 60000,          // l'envoi d'une photo peut être long
  });
export const postCampaignUpdate = (shortId, formData) =>
  client.post(`/campaigns/${shortId}/updates`, formData, {
    headers: { 'Content-Type': 'multipart/form-data' },
  });
export const campaignBalance = (shortId) => client.get(`/campaigns/${shortId}/balance`);

// ============ Retraits ============

export const campaignPayouts = (shortId) => client.get(`/payouts/campaign/${shortId}`);
export const requestPayout = (shortId, payload) =>
  client.post(`/payouts/campaign/${shortId}`, payload);
export const payoutQuote = (amount) => client.get(`/payouts/quote?amount=${amount}`);

// ============ KYC ============

export const kycStatus = () => client.get('/kyc/status');
export const kycMine = () => client.get('/kyc/me');
export const submitKyc = (formData) =>
  client.post('/kyc/submit', formData, {
    headers: { 'Content-Type': 'multipart/form-data' },
  });

export default client;
