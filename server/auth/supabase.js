import { createClient } from '@supabase/supabase-js';
import { HttpError } from '../lib/errors.js';

export function createSupabaseAuth({ url, anonKey, serviceRoleKey, appUrl }) {
  const options = { auth: { persistSession: false, autoRefreshToken: false } };
  const admin = createClient(url, serviceRoleKey, options);
  // A fresh client per sign-in, so one user's session is never kept for another request.
  const anon = () => createClient(url, anonKey, options);
  const redirectTo = `${appUrl}/set-password`;
  const fail = (error, message) => {
    console.error('supabase auth:', error.message);
    throw new HttpError(502, message);
  };
  const toSession = ({ data, error }, message) => {
    if (error || !data.session) throw new HttpError(401, message);
    return { accessToken: data.session.access_token, refreshToken: data.session.refresh_token };
  };
  // The token is already verified by getUser; this only reads how the session was opened.
  const method = (token) => {
    const { amr = [] } = JSON.parse(Buffer.from(token.split('.')[1], 'base64url'));
    return amr.some((a) => a.method === 'password') ? 'password' : 'invite';
  };

  return {
    async createUser(email, password) {
      const { data, error } = await admin.auth.admin.createUser({ email, password, email_confirm: true });
      if (error) fail(error, 'יצירת המשתמשת נכשלה');
      return data.user.id;
    },
    async invite(email) {
      const { data, error } = await admin.auth.admin.inviteUserByEmail(email, { redirectTo });
      if (error) fail(error, 'שליחת המייל נכשלה');
      return { userId: data.user.id };
    },
    async resend(email) {
      const { error } = await anon().auth.resetPasswordForEmail(email, { redirectTo });
      if (error) fail(error, 'שליחת המייל נכשלה');
    },
    async login(email, password) {
      return toSession(await anon().auth.signInWithPassword({ email, password }), 'מייל או סיסמה שגויים');
    },
    async refresh(refreshToken) {
      return toSession(await anon().auth.refreshSession({ refresh_token: refreshToken }), 'צריך להתחבר מחדש');
    },
    async verify(token) {
      const { data, error } = await admin.auth.getUser(token);
      return error ? null : { userId: data.user.id, email: data.user.email, method: method(token) };
    },
    async setPassword(userId, password) {
      const { error } = await admin.auth.admin.updateUserById(userId, { password, email_confirm: true });
      if (error) fail(error, 'שמירת הסיסמה נכשלה');
    },
  };
}
