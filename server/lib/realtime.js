/**
 * Sends to private Supabase Realtime channels through the broadcast REST API.
 * Without Supabase (local development) nothing is sent and clientConfig is null, so browsers poll.
 */
export function createRealtime(env = {}) {
  const { SUPABASE_URL, SUPABASE_ANON_KEY: anonKey, SUPABASE_SERVICE_ROLE_KEY: serviceKey } = env;
  if (env.AUTH_PROVIDER === 'local' || !SUPABASE_URL || !anonKey || !serviceKey) {
    return { clientConfig: null, async broadcast() {} };
  }
  const url = SUPABASE_URL.replace(/\/+$/, '');
  const headers = {
    apikey: serviceKey,
    'Content-Type': 'application/json',
    // Legacy keys are JWTs and also go in Authorization; the newer sb_secret_ keys are not.
    ...(serviceKey.startsWith('eyJ') && { Authorization: `Bearer ${serviceKey}` }),
  };

  return {
    // Only public values: the service key stays here.
    clientConfig: { url, anonKey },
    async broadcast(topic, event, payload) {
      const res = await fetch(
        `${url}/realtime/v1/api/broadcast/${encodeURIComponent(topic)}/events/${encodeURIComponent(event)}?private=true`,
        { method: 'POST', headers, body: JSON.stringify(payload), signal: AbortSignal.timeout(3000) },
      );
      if (!res.ok) throw new Error(`realtime broadcast failed with status ${res.status}`);
    },
  };
}
