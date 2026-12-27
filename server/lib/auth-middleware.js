import { HttpError } from './errors.js';

export function createGuards({ db, auth }) {
  const requireUser = async (req, res, next) => {
    const token = req.headers.authorization?.match(/^Bearer (.+)$/)?.[1];
    const session = token && (await auth.verify(token));
    if (!session) throw new HttpError(401, 'צריך להתחבר');
    const { rows } = await db.query('select * from profiles where id = $1', [session.userId]);
    const p = rows[0];
    if (!p) throw new HttpError(401, 'החשבון לא מוכר במערכת');
    // The role check covers a database on which migration 007 has not run yet.
    const isSystemAdmin = p.is_system_admin === true || p.role === 'system_admin';
    req.user = { id: p.id, email: p.email, role: p.role, groupId: p.group_id, isSystemAdmin };
    next();
  };
  const requireSystemAdmin = [requireUser, (req, res, next) => {
    if (!req.user.isSystemAdmin) throw new HttpError(403, 'רק למנהלת המערכת');
    next();
  }];
  const requireMember = [requireUser, (req, res, next) => {
    if (!req.user.groupId) throw new HttpError(403, 'רק לחברות קבוצה');
    next();
  }];
  const requireGroupAdmin = [...requireMember, (req, res, next) => {
    if (req.user.role !== 'group_admin') throw new HttpError(403, 'רק למנהלת הקבוצה');
    next();
  }];
  return { requireUser, requireSystemAdmin, requireMember, requireGroupAdmin };
}
