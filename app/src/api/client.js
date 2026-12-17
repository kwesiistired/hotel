const API_URL =
  import.meta.env.EXPO_PUBLIC_API_URL ||
  'https://yjvwaxojsjmxevbeblhw.supabase.co/functions/v1/api';

const ANON_KEY =
  import.meta.env.EXPO_PUBLIC_ANON_KEY ||
  'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InlqdndheG9qc2pteGV2YmVibGh3Iiwicm9sZSI6ImFub24iLCJpYXQiOjE3OTIxMzY0NDYsImV4cCI6MjEwNzcxMjQ0Nn0.Wr6VWGYCw5IHg9ZSvXlhxTyHCh1ZZ-W7CFbOu41FK3w';

const SESSION_KEY = 'maison_h_session_token';
const PUBLIC_ACTIONS = new Set(['login', 'register', 'bootstrap']);

let memoryToken = null;
let unauthorizedHandler = null;

export function setUnauthorizedHandler(handler) {
  unauthorizedHandler = handler;
}

export function getSessionToken() {
  if (memoryToken) return memoryToken;
  try {
    const stored = window.sessionStorage.getItem(SESSION_KEY);
    if (stored) {
      memoryToken = stored;
      return stored;
    }
  } catch {
    // ignore storage errors
  }
  return null;
}

export function setSessionToken(token) {
  memoryToken = token || null;
  try {
    if (token) window.sessionStorage.setItem(SESSION_KEY, token);
    else window.sessionStorage.removeItem(SESSION_KEY);
  } catch {
    // ignore storage errors
  }
}

export async function apiCall(action, body = {}) {
  const token = getSessionToken();
  const response = await fetch(API_URL, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      apikey: ANON_KEY,
      Authorization: `Bearer ${ANON_KEY}`,
      'x-user-token': token || '',
    },
    body: JSON.stringify({ action, ...body }),
  });

  let data = {};
  try {
    data = await response.json();
  } catch {
    data = {};
  }

  if (response.status === 401 && !PUBLIC_ACTIONS.has(action)) {
    setSessionToken(null);
    if (unauthorizedHandler) unauthorizedHandler();
    throw new Error(data.error || 'Session expired. Please sign in again.');
  }

  if (!response.ok) {
    throw new Error(data.error || `Request failed (${response.status})`);
  }

  return data;
}
