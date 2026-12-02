const json = (status, body) => Promise.resolve({ ok: status < 400, status, json: () => Promise.resolve(body) });

describe('web session client', () => {
  let client;
  beforeEach(() => {
    jest.resetModules();
    window.localStorage.clear();
    window.sessionStorage.clear();
    global.fetch = jest.fn();
    client = require('./apiClient');
  });

  it('marks every request as the web client and sends cookies', async () => {
    fetch.mockReturnValueOnce(json(200, { success: true, data: { ok: true } }));
    await client.apiRequest('/health', { auth: false });
    const [, options] = fetch.mock.calls[0];
    expect(options.credentials).toBe('include');
    expect(options.headers['X-PlaySpot-Client']).toBe('web');
  });

  it('keeps no refresh token in browser storage', () => {
    client.setSession({ accessToken: 'access-1' });
    expect(client.getAccessToken()).toBe('access-1');
    expect(JSON.stringify({ ...window.localStorage })).not.toMatch(/refresh/i);
    expect(JSON.stringify({ ...window.sessionStorage })).not.toMatch(/refresh/i);
    expect(window.localStorage.getItem('playspot-web.signed-in')).toBe('1');
  });

  it('refreshes through the cookie once and retries after a 401', async () => {
    client.setSession({ accessToken: 'expired' });
    fetch
      .mockReturnValueOnce(json(401, { success: false, error: { code: 'UNAUTHORIZED', message: 'Expired' } }))
      .mockReturnValueOnce(json(200, { success: true, data: { accessToken: 'fresh', tokenType: 'Bearer' } }))
      .mockReturnValueOnce(json(200, { success: true, data: { id: 'u1' } }));
    await expect(client.apiRequest('/auth/me')).resolves.toEqual({ id: 'u1' });
    expect(fetch.mock.calls[1][0]).toBe('/api/v1/auth/refresh');
    expect(fetch.mock.calls[1][1].body).toBe('{}');
    expect(fetch.mock.calls[2][1].headers.Authorization).toBe('Bearer fresh');
  });

  it('does not call the server on start-up when this browser never signed in', async () => {
    await expect(client.restoreSession()).resolves.toBeNull();
    expect(fetch).not.toHaveBeenCalled();
  });

  it('restores the session in a new tab from the shared cookie', async () => {
    window.localStorage.setItem('playspot-web.signed-in', '1');
    fetch
      .mockReturnValueOnce(json(200, { success: true, data: { accessToken: 'tab-2' } }))
      .mockReturnValueOnce(json(200, { success: true, data: { id: 'u1', role: 'PLAYER' } }));
    await expect(client.restoreSession()).resolves.toMatchObject({ accessToken: 'tab-2', user: { id: 'u1' } });
  });

  it('treats an expired cookie as signed out', async () => {
    window.localStorage.setItem('playspot-web.signed-in', '1');
    fetch.mockReturnValueOnce(json(401, { success: false, error: { code: 'INVALID_REFRESH_TOKEN', message: 'Signed out' } }));
    await expect(client.restoreSession()).resolves.toBeNull();
    expect(window.localStorage.getItem('playspot-web.signed-in')).toBeNull();
  });
});
