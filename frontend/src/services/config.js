// Demo mode is deliberately enabled by default. Set VITE_USE_MOCK_API=false
// only after Student 2 and Student 5 have shared the final API contract.
export const USE_MOCK_API = import.meta.env.VITE_USE_MOCK_API !== 'false';
export const API_BASE_URL = (import.meta.env.VITE_API_BASE_URL || 'http://localhost:8000').replace(/\/$/, '');
