const API_BASE_URL = (process.env.PLAYSPOT_API_BASE_URL || '/api/v1').replace(
  /\/$/,
  '',
);
const TIMEOUT_MS = 15000;
/** Not a secret: only tells a new tab that this browser had signed in, so it knows to ask for a session. */
const SIGNED_IN_HINT = 'playspot-web.signed-in';
const AUTH_CHANNEL = 'playspot-auth';
const LEGACY_REFRESH_KEY = 'playspot-web.refresh-token.v1';

let accessToken = null;
let refreshInFlight = null;
let sessionExpiredHandler = () => {};
let authChannel = null;
const authListeners = new Set();

export class ApiError extends Error {
  constructor(
    message,
    { status = 0, code = 'NETWORK_ERROR', details = [] } = {},
  ) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.code = code;
    this.details = Array.isArray(details) ? details : [];
  }
}

function readHint() {
  try {
    return window.localStorage.getItem(SIGNED_IN_HINT) === '1';
  } catch {
    return true;
  }
}
function writeHint(signedIn) {
  try {
    if (signedIn) window.localStorage.setItem(SIGNED_IN_HINT, '1');
    else window.localStorage.removeItem(SIGNED_IN_HINT);
  } catch {
    /* Storage is optional; a refresh attempt still finds the cookie. */
  }
}

function channel() {
  if (authChannel || typeof BroadcastChannel === 'undefined')
    return authChannel;
  authChannel = new BroadcastChannel(AUTH_CHANNEL);
  authChannel.onmessage = event =>
    authListeners.forEach(listener => listener(event.data));
  return authChannel;
}

/** Other tabs of this browser hear sign-ins and sign-outs, so every tab stays in the same state. */
export function onAuthBroadcast(listener) {
  channel();
  authListeners.add(listener);
  const onStorage = event => {
    if (event.key !== SIGNED_IN_HINT) return;
    listener({ type: event.newValue === '1' ? 'signed-in' : 'signed-out' });
  };
  window.addEventListener('storage', onStorage);
  return () => {
    authListeners.delete(listener);
    window.removeEventListener('storage', onStorage);
  };
}

function broadcast(type) {
  try {
    channel()?.postMessage({ type });
  } catch {
    /* Other tabs catch up on their next request. */
  }
}

export function setSessionExpiredHandler(handler) {
  sessionExpiredHandler = typeof handler === 'function' ? handler : () => {};
}

/** The refresh token never reaches JavaScript: the server keeps it in an HttpOnly cookie for this browser. */
export function setSession(tokens, { announce = true } = {}) {
  if (!tokens?.accessToken)
    throw new ApiError('The server returned an incomplete sign-in session.', {
      code: 'INVALID_SESSION',
    });
  accessToken = tokens.accessToken;
  writeHint(true);
  try {
    window.sessionStorage.removeItem(LEGACY_REFRESH_KEY);
  } catch {
    /* Older builds kept a token here. */
  }
  if (announce) broadcast('signed-in');
  return null;
}

export function clearSession({ announce = false } = {}) {
  accessToken = null;
  writeHint(false);
  if (announce) broadcast('signed-out');
}

export function getAccessToken() {
  return accessToken;
}

/** Absolute URL for an API-relative path such as a user's `avatarPath`. */
export function apiUrl(path) {
  const value = String(path || '');
  if (!value || /^https?:\/\//i.test(value)) return value;
  return `${API_BASE_URL}${value.startsWith('/') ? value : `/${value}`}`;
}

export function getSocketUrl() {
  if (/^https?:\/\//i.test(API_BASE_URL)) return new URL(API_BASE_URL).origin;
  return window.location.origin;
}

async function readPayload(response) {
  let payload;
  try {
    payload = await response.json();
  } catch {
    payload = null;
  }
  if (!response.ok || payload?.success === false) {
    const error = payload?.error || {};
    throw new ApiError(
      error.message || `The server returned ${response.status}.`,
      {
        status: response.status,
        code: error.code || 'REQUEST_FAILED',
        details: error.details,
      },
    );
  }
  if (payload?.success !== true || !Object.hasOwn(payload, 'data')) {
    throw new ApiError('The server response was not in the expected format.', {
      status: response.status,
      code: 'INVALID_RESPONSE',
    });
  }
  return { data: payload.data, meta: payload.meta };
}

async function rawRequest(
  path,
  {
    method = 'GET',
    body,
    token,
    signal,
    headers: requestHeaders,
    withMeta = false,
    timeoutMs = TIMEOUT_MS,
  } = {},
) {
  const multipart = typeof FormData !== 'undefined' && body instanceof FormData;
  const controller =
    !signal && typeof AbortController !== 'undefined'
      ? new AbortController()
      : null;
  const timer = controller
    ? setTimeout(() => controller.abort(), timeoutMs)
    : null;
  try {
    const response = await fetch(`${API_BASE_URL}${path}`, {
      method,
      credentials: 'include',
      headers: {
        Accept: 'application/json',
        'X-PlaySpot-Client': 'web',
        ...(body === undefined || multipart
          ? {}
          : { 'Content-Type': 'application/json' }),
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
        ...(requestHeaders || {}),
      },
      ...(body === undefined
        ? {}
        : { body: multipart ? body : JSON.stringify(body) }),
      ...(signal
        ? { signal }
        : controller
        ? { signal: controller.signal }
        : {}),
    });
    const payload = await readPayload(response);
    return withMeta ? payload : payload.data;
  } catch (error) {
    if (error instanceof ApiError) throw error;
    const timedOut = error?.name === 'AbortError';
    throw new ApiError(
      timedOut
        ? 'The server took too long to respond. Check your connection and try again.'
        : 'Could not reach PlaySpot. Check that the backend is running and the API URL is correct.',
      {
        code: timedOut ? 'TIMEOUT' : 'NETWORK_ERROR',
      },
    );
  } finally {
    if (timer) clearTimeout(timer);
  }
}

/** Only one tab refreshes at a time, so tabs never race to rotate the same cookie. */
function withRefreshLock(task) {
  if (typeof navigator !== 'undefined' && navigator.locks?.request)
    return navigator.locks.request('playspot-refresh', task);
  return task();
}

async function rotateRefreshToken() {
  if (!refreshInFlight) {
    refreshInFlight = withRefreshLock(() =>
      rawRequest('/auth/refresh', { method: 'POST', body: {} }),
    )
      .then(tokens => {
        setSession(tokens, { announce: false });
        return tokens;
      })
      .catch(error => {
        if (error.status === 401) {
          clearSession();
          sessionExpiredHandler();
        }
        throw error;
      })
      .finally(() => {
        refreshInFlight = null;
      });
  }
  return refreshInFlight;
}

export async function apiRequest(path, options = {}) {
  const { auth = true, retryAuth = true, ...requestOptions } = options;
  try {
    return await rawRequest(path, {
      ...requestOptions,
      ...(auth && accessToken ? { token: accessToken } : {}),
    });
  } catch (error) {
    if (
      !(error instanceof ApiError) ||
      error.status !== 401 ||
      !auth ||
      !retryAuth ||
      path === '/auth/refresh'
    )
      throw error;
    try {
      const tokens = await rotateRefreshToken();
      return rawRequest(path, { ...requestOptions, token: tokens.accessToken });
    } catch (refreshError) {
      if (refreshError.status === 401) sessionExpiredHandler();
      throw refreshError;
    }
  }
}

/** Fetches a protected file (such as a chat attachment) and returns a Blob. */
export async function apiBlob(path) {
  const run = token =>
    fetch(apiUrl(path), {
      credentials: 'include',
      headers: {
        'X-PlaySpot-Client': 'web',
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
      },
    });
  let response = await run(accessToken);
  if (response.status === 401) {
    const tokens = await rotateRefreshToken();
    response = await run(tokens.accessToken);
  }
  if (!response.ok)
    throw new ApiError(
      response.status === 404
        ? 'This file is no longer available.'
        : 'The file could not be downloaded.',
      { status: response.status },
    );
  return response.blob();
}

/** Opens the session this browser already has (in any tab), if any. */
export async function restoreSession() {
  if (!readHint()) return null;
  try {
    const tokens = await rotateRefreshToken();
    const user = await apiRequest('/auth/me');
    return { ...tokens, user };
  } catch (error) {
    if (error.status === 401) return null;
    throw error;
  }
}
