import API_BASE from '../config/apiConfig';

const API_URL = `${API_BASE}/api/v1/ai`;

async function apiRequest(url, options = {}) {
  const response = await fetch(url, {
    ...options,
    headers: {
      'Content-Type': 'application/json',
      ...options.headers,
    },
  });

  if (!response.ok) {
    throw new Error(`Request failed with status ${response.status}`);
  }

  return response.json();
}

export const aiService = {
  /**
   * Reports whether Gemini AI enrichment is active on the backend.
   * Falls back to a disabled status if the backend is unreachable so the
   * UI can render the deterministic engine gracefully.
   */
  async getAiStatus() {
    try {
      return await apiRequest(`${API_URL}/status`);
    } catch (e) {
      return { enabled: false, keyConfigured: false, model: null, provider: 'google' };
    }
  },
};
