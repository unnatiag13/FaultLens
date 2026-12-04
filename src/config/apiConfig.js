/**
 * Central API base URL.
 *
 * - Locally:      empty string  → Vite proxy forwards /api → localhost:8000
 * - Production:   VITE_API_URL  → https://faultlens-api.onrender.com
 *
 * Every service file imports API_BASE from here instead of hardcoding ''.
 */
const API_BASE = (typeof __API_BASE__ !== 'undefined' && __API_BASE__)
  ? __API_BASE__
  : '';

export default API_BASE;
