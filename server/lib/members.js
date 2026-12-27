import { HttpError } from './errors.js';
import * as v from './validate.js';

/**
 * Puts an email into a group. Whoever adds a new member chooses her first password.
 * An account that already has a password keeps it, so adding someone never takes her account over.
 */
export async function addMember({ db, auth }, { email, password, groupId, role, allowSystemAdmin = false }) {
  const existing = (await db.query('select * from profiles where email = $1', [email])).rows[0];
  if (!existing) {
    const userId = await auth.createUser(email, v.password(password));
    await db.query('insert into profiles (id, email, role, group_id, joined_at) values ($1, $2, $3, $4, now())', [userId, email, role, groupId]);
    return { id: userId, status: 'created' };
  }
  // Only the system admin decides which group, if any, a system admin belongs to.
  if (existing.role === 'system_admin' || (existing.is_system_admin && !existing.group_id && !allowSystemAdmin)) {
    throw new HttpError(409, 'הכתובת כבר רשומה במערכת');
  }
  // Deliberately the same wording as above, so nothing is learned about other groups.
  if (existing.group_id && existing.group_id !== groupId) throw new HttpError(409, 'הכתובת כבר רשומה במערכת');
  if (existing.group_id && existing.joined_at) throw new HttpError(409, 'כבר נמצאת בקבוצה');
  // Invited by email in the past and never chose a password: she gets one now.
  if (!existing.joined_at) await setFirstPassword({ db, auth }, existing.id, password);
  await db.query('update profiles set group_id = $2, role = $3 where id = $1', [existing.id, groupId, existing.group_id ? existing.role : role]);
  return { id: existing.id, status: 'added' };
}

export async function setFirstPassword({ db, auth }, userId, password) {
  await auth.setPassword(userId, v.password(password));
  await db.query('update profiles set joined_at = coalesce(joined_at, now()) where id = $1', [userId]);
}
