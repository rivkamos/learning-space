import { HttpError } from './errors.js';

/** Own content, or the group admin. The row must already belong to the user's group. */
export function assertCanEdit(user, row) {
  if (row.created_by !== user.id && user.role !== 'group_admin') {
    throw new HttpError(403, 'אפשר לשנות רק את מה שהוספת');
  }
}

/** A subject of the user's own group; anything else is "not found", so other groups stay invisible. */
export async function getGroupSubject(db, user, subjectId) {
  const { rows } = await db.query('select * from subjects where id = $1 and group_id = $2', [subjectId, user.groupId]);
  if (!rows[0]) throw new HttpError(404, 'המקצוע לא נמצא');
  return rows[0];
}
