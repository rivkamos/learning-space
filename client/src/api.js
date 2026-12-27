const KEY = 'learning-space-session';

export const session = {
  get() {
    try { return JSON.parse(localStorage.getItem(KEY)); } catch { return null; }
  },
  set(value) {
    try {
      if (value) localStorage.setItem(KEY, JSON.stringify(value));
      else localStorage.removeItem(KEY);
    } catch { /* storage blocked: the user will just have to sign in again */ }
  },
};

async function send(path, { method = 'GET', body } = {}) {
  const token = session.get()?.accessToken;
  const res = await fetch(`/api${path}`, {
    method,
    headers: {
      ...(body && { 'Content-Type': 'application/json' }),
      ...(token && { Authorization: `Bearer ${token}` }),
    },
    body: body && JSON.stringify(body),
  });
  const data = res.status === 204 ? null : await res.json().catch(() => null);
  return { res, data };
}

let refreshing;
function refresh() {
  if (refreshing) return refreshing;
  const used = session.get()?.refreshToken;
  refreshing = send('/auth/refresh', { method: 'POST', body: { refreshToken: used } })
    .then(({ res, data }) => {
      // A sign-in that happened meanwhile is newer than this answer.
      if (session.get()?.refreshToken !== used) return Boolean(session.get());
      session.set(res.ok ? data : null);
      if (!res.ok) window.dispatchEvent(new Event('session-ended'));
      return res.ok;
    })
    .finally(() => { refreshing = null; });
  return refreshing;
}

/** api('/subjects', { method: 'POST', body }) — throws an Error with a message to show the user. */
export async function api(path, options) {
  let { res, data } = await send(path, options);
  if (res.status === 401 && session.get()?.refreshToken && !path.startsWith('/auth/login') && (await refresh())) {
    ({ res, data } = await send(path, options));
  }
  if (!res.ok) throw Object.assign(new Error(data?.error || 'הפעולה נכשלה'), { status: res.status });
  return data;
}
