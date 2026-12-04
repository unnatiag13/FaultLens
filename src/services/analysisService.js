import API_BASE from '../config/apiConfig';

const API_URL = `${API_BASE}/api/v1/analysis`;

async function apiRequest(url, options = {}) {
  const response = await fetch(url, {
    ...options,
    headers: {
      'Content-Type': 'application/json',
      ...options.headers,
    },
  });

  if (!response.ok) {
    const error = await response.json().catch(() => ({}));
    throw new Error(error.detail || `Request failed with status ${response.status}`);
  }

  return response.json();
}

export const analysisService = {
  async getRootCauseAnalysis(experimentId = null) {
    const url = experimentId
      ? `${API_URL}/${encodeURIComponent(experimentId)}/root-cause`
      : `${API_URL}/root-cause`;
    return apiRequest(url);
  }
};
