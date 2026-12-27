import { HttpError } from './errors.js';

export function text(value, label, { max = 200, optional = false } = {}) {
  const v = typeof value === 'string' ? value.trim() : '';
  if (!v && !optional) throw new HttpError(400, `חסר: ${label}`);
  if (v.length > max) throw new HttpError(400, `${label}: עד ${max} תווים`);
  return v;
}

export function email(value) {
  const v = typeof value === 'string' ? value.trim().toLowerCase() : '';
  if (v.length > 254 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v)) throw new HttpError(400, 'כתובת מייל לא תקינה');
  return v;
}

export function password(value) {
  if (typeof value !== 'string' || value.length < 8 || value.length > 72) {
    throw new HttpError(400, 'הסיסמה צריכה להיות באורך 8 עד 72 תווים');
  }
  return value;
}
