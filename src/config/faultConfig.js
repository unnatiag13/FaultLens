/**
 * FaultLens shared fault/experiment configuration.
 *
 * Mirrors backend/app/config.py — keep both files in sync when changing a
 * limit. Values must match the backend Pydantic validators exactly so the
 * frontend rejects invalid input before it ever reaches the API.
 */

export const CUSTOM_FAULT_LIMITS = {
  nameMinLength: 3,
  nameMaxLength: 60,
  customDurationMinSeconds: 1,
  customDurationMaxSeconds: 600,
  minHypothesisLength: 15,
  networkLatencyMinMs: 50,
  networkLatencyMaxMs: 10000,
  packetLossMinPercent: 1,
  packetLossMaxPercent: 100,
  httpErrorRateMinPercent: 1,
  httpErrorRateMaxPercent: 100,
  resourceIntensityMinPercent: 10,
  resourceIntensityMaxPercent: 100,
};

export const CUSTOM_CATEGORIES = [
  { value: 'process_termination', label: 'Process Termination (SIGTERM/SIGKILL)' },
  { value: 'network_latency', label: `Network Latency (${CUSTOM_FAULT_LIMITS.networkLatencyMinMs}-${CUSTOM_FAULT_LIMITS.networkLatencyMaxMs.toLocaleString()} ms)` },
  { value: 'packet_loss', label: `Packet Loss (${CUSTOM_FAULT_LIMITS.packetLossMinPercent}-${CUSTOM_FAULT_LIMITS.packetLossMaxPercent} %)` },
  { value: 'http_error', label: 'HTTP Error (400, 404, 429, 500, 502, 503, 504)' },
  { value: 'resource_exhaustion', label: 'Resource Exhaustion (CPU/Memory Pressure)' },
  { value: 'database_issues', label: 'Database Issues (Connection Pool / Timeout)' },
];

export const TERMINATION_SIGNALS = [
  { value: 'SIGTERM', label: 'SIGTERM (Graceful Process Termination Request)' },
  { value: 'SIGKILL', label: 'SIGKILL (Immediate Process Kill)' },
];

export const HTTP_ERROR_CODES = [
  { value: '400', label: '400 Bad Request' },
  { value: '404', label: '404 Not Found' },
  { value: '429', label: '429 Too Many Requests (Rate Limit)' },
  { value: '500', label: '500 Internal Server Error' },
  { value: '502', label: '502 Bad Gateway' },
  { value: '503', label: '503 Service Unavailable' },
  { value: '504', label: '504 Gateway Timeout' },
];

export const RESOURCE_TYPES = [
  { value: 'CPU', label: 'CPU Core Utilization' },
  { value: 'Memory', label: 'RAM / Heap Pressure' },
];

export const DB_ISSUE_MODES = [
  { value: 'Connection Pool Saturation', label: 'Connection Pool Saturation (Exhaust Max Connections)' },
  { value: 'Query Timeout', label: 'Query Execution Timeout (>3000ms Lock)' },
  { value: 'Table Lock Contention', label: 'Exclusive Table Lock Contention' },
];

export const BUILTIN_FAULT_TYPES = [
  { value: 'Service Failure', label: 'Service Failure (SIGTERM Process Termination)' },
  { value: 'High Latency', label: 'High Latency (1500ms Synthetic TCP Delay)' },
  { value: 'HTTP/API Failure', label: 'HTTP/API Failure (503 Service Unavailable Intermittent)' },
  { value: 'Database Failure', label: 'Database Failure (Connection Pool Saturation)' },
];

export const SEVERITY_LEVELS = [
  { value: 'Low', label: 'Low (Mild perturbation)' },
  { value: 'Medium', label: 'Medium (Intermittent degradation)' },
  { value: 'High', label: 'High (Total process outage)' },
  { value: 'Critical', label: 'Critical (Multi-node cascade)' },
];

export const DURATION_PRESETS = [
  { value: '30', label: '30 seconds' },
  { value: '60', label: '60 seconds (Standard)' },
  { value: '90', label: '90 seconds' },
  { value: '120', label: '120 seconds' },
];

/** Client-side mirror of the backend custom-name regex. */
export const CUSTOM_NAME_REGEX = /^[A-Za-z0-9 _-]{3,60}$/;
