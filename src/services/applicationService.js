import API_BASE from '../config/apiConfig';

// All application, service, graph, experiment, and remediation data is
// loaded from the live FastAPI backend (see the services layer below).

const API_BASE_URL = `${API_BASE}/api/v1/applications`;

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
    throw new Error(error.detail || `Request failed: ${response.status}`);
  }

  return response.json();
}

export const applicationService = {
  async getApplications() {
    return apiRequest(API_BASE_URL);
  },

  async getApplicationById(id) {
    return apiRequest(`${API_BASE_URL}/${id}`);
  },

  async getServices(appId) {
    if (!appId) return [];
    return apiRequest(`${API_BASE_URL}/${appId}/services`);
  },

  async getServiceById(appId, serviceId) {
    const services = await this.getServices(appId);
    return services.find((service) => service.id === serviceId) || null;
  },

  async getDependencies(appId) {
    if (!appId) return { nodes: [], edges: [] };
    return apiRequest(`${API_BASE_URL}/${appId}/dependencies`);
  },

  async connectApplication(appData) {
    return apiRequest(`${API_BASE_URL}/connect`, {
      method: 'POST',
      body: JSON.stringify({
        name: appData.name,
        description: appData.description || '',
        composeYaml: appData.composeYaml,
        environment: appData.environment || 'Testing',
        isolation: appData.isolation ?? true,
      }),
    });
  },
};