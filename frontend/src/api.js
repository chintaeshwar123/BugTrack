const API_BASE = import.meta.env.VITE_API_URL || '/api';

export class ApiError extends Error {
  constructor(message, status) {
    super(message);
    this.status = status;
  }
}

export async function api(path, token, { method = 'GET', body, onUnauthorized } = {}) {
  let response;
  try {
    response = await fetch(`${API_BASE}${path}`, {
      method,
      headers: {
        'Content-Type': 'application/json',
        ...(token ? { Authorization: `Bearer ${token}` } : {})
      },
      ...(body !== undefined ? { body: JSON.stringify(body) } : {})
    });
  } catch {
    throw new ApiError('Unable to reach the server. Please try again.', 0);
  }

  if (response.status === 204) {
    return null;
  }

  const text = await response.text();
  let data = {};
  if (text) {
    try {
      data = JSON.parse(text);
    } catch {
      data = { message: response.ok ? 'Unexpected server response' : `Request failed (${response.status})` };
    }
  }

  if (!response.ok) {
    if (response.status === 401 && token && onUnauthorized) {
      onUnauthorized(data.message || 'Session expired. Please sign in again.');
    }
    throw new ApiError(data.message || `Request failed (${response.status})`, response.status);
  }

  return data;
}
