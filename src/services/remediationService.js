import API_BASE from '../config/apiConfig';

const API_URL = `${API_BASE}/api/v1/remediation`;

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

export const remediationService = {
  async getRemediation(experimentId = null) {
    const url = experimentId
      ? `${API_URL}/${encodeURIComponent(experimentId)}`
      : API_URL;
    return apiRequest(url);
  },

  async submitDeveloperReview(experimentId, { decision, notes, reviewerName }) {
    if (!experimentId) {
      throw new Error('Experiment ID is required to submit a developer review');
    }
    return apiRequest(`${API_URL}/${encodeURIComponent(experimentId)}/review`, {
      method: 'POST',
      body: JSON.stringify({
        decision,
        notes: notes || '',
        reviewerName: reviewerName || 'Anonymous Reviewer',
      }),
    });
  },
};
