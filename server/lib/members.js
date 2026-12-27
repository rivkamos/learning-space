import { HttpError } from './errors.js';

/** Invites an email into a group. An invited member who has not joined yet gets the link again. */
export async function inviteMember({ db, auth }, { email, groupId, role, allowSystemAdmin = false }) {
  const existing = (await db.query('select * from profiles where email = $1', [email])).rows[0];
  // Only the system admin decides which group, if any, a system admin belongs to.
  if (existing?.role === 'system_admin' || (existing?.is_system_admin && !existing.group_id && !allowSystemAdmin)) {
    throw new HttpError(409, 'הכתובת כבר רשומה במערכת');
  }
  if (existing && !existing.group_id) {
    // Removed from a previous group (or that group was deleted): the account is reused.
    await db.query('update profiles set group_id = $2, role = $3 where id = $1', [existing.id, groupId, role]);
    if (existing.joined_at) return { id: existing.id, status: 'added' };
    await auth.resend(email);
    return { id: existing.id, status: 'resent' };
  }
  if (existing) {
    if (existing.group_id !== groupId) {
      // Deliberately the same wording for every other case, so nothing is learned about other groups.
      throw new HttpError(409, 'הכתובת כבר רשומה במערכת');
    }
    if (existing.joined_at) throw new HttpError(409, 'כבר הצטרפה לקבוצה');
    await auth.resend(email);
    return { id: existing.id, status: 'resent' };
  }
  const { userId } = await auth.invite(email);
  await db.query('insert into profiles (id, email, role, group_id) values ($1, $2, $3, $4)', [userId, email, role, groupId]);
  return { id: userId, status: 'invited' };
}
