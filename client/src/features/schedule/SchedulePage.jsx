import { useState } from 'react';
import { ChevronLeft, ChevronRight, Copy, Pencil, Plus, Trash2 } from 'lucide-react';
import { api } from '../../api.js';
import { useAuth } from '../../auth.jsx';
import { Button, EmptyState, ErrorNote, Field, IconButton, Modal, PageBanner, useLoad } from '../../components/ui.jsx';
import './schedule.css';

// Index = the lesson's day. 0 is motzaei shabbat, the evening that opens the week.
const DAYS = ['מוצ״ש', 'ראשון', 'שני', 'שלישי', 'רביעי', 'חמישי', 'שישי'];

function addDays(date, days) {
  const d = new Date(`${date}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString().slice(0, 10);
}
const shortDate = (date) => `${Number(date.slice(8))}.${Number(date.slice(5, 7))}`;
// Column 1 (Sunday) is the week's own date, so motzaei shabbat is the day before it.
const dateOfDay = (week, day) => addDays(week, day - 1);

export default function SchedulePage() {
  const { user } = useAuth();
  const isAdmin = user.role === 'group_admin';
  const [chosen, setChosen] = useState(null); // null = the current week, as the server sees it
  const { data, error, reload } = useLoad(() => api(chosen ? `/schedule?week=${chosen}` : '/schedule'), [chosen]);
  const subjects = useLoad(() => api('/subjects'), []);
  const [editing, setEditing] = useState(null);
  const [formError, setFormError] = useState(null);
  const [actionError, setActionError] = useState(null);
  const [busy, setBusy] = useState(false);

  // While another week is loading, `data` still holds the previous one.
  const view = data && (chosen ?? data.currentWeek) === data.week ? data : null;
  const close = () => { setEditing(null); setFormError(null); };
  const go = (week) => { setActionError(null); setChosen(week === data.currentWeek ? null : week); };

  async function save(e) {
    e.preventDefault();
    const fields = Object.fromEntries(new FormData(e.target));
    const body = { ...fields, day: Number(fields.day), week: view.week };
    try {
      await api(editing.id ? `/schedule/${editing.id}` : '/schedule', { method: editing.id ? 'PATCH' : 'POST', body });
      close();
      reload();
    } catch (err) {
      setFormError(err);
    }
  }

  async function act(path, options) {
    setActionError(null);
    setBusy(true);
    try {
      await api(path, options);
    } catch (err) {
      setActionError(err);
    } finally {
      setBusy(false);
      reload();
    }
  }

  const remove = (lesson) => {
    if (window.confirm(`למחוק את השיעור "${lesson.subjectName}" ביום ${DAYS[lesson.day]}?`)) {
      act(`/schedule/${lesson.id}`, { method: 'DELETE' });
    }
  };

  return (
    <>
      <PageBanner
        title="מערכת שעות"
        subtitle="שבוע חדש מתחיל במוצאי שבת, בצאת הכוכבים"
        actions={isAdmin && view && (
          <>
            <Button
              variant="ghost"
              className="sched-on-dark"
              disabled={busy || view.lessons.length > 0}
              title={view.lessons.length ? 'בשבוע הזה כבר יש שיעורים' : undefined}
              onClick={() => act('/schedule/duplicate', { method: 'POST', body: { week: view.week } })}
            >
              <Copy size={16} />שכפלי את השבוע הקודם
            </Button>
            <Button variant="blue" onClick={() => setEditing({ day: 1 })}><Plus size={16} />שיעור חדש</Button>
          </>
        )}
      />
      <ErrorNote error={error || actionError} />
      {view && (
        <>
          <div className="sched-nav">
            <IconButton label="השבוע הקודם" onClick={() => go(addDays(view.week, -7))}><ChevronRight size={18} /></IconButton>
            <strong>{shortDate(dateOfDay(view.week, 0))} – {shortDate(addDays(view.week, 5))}.{addDays(view.week, 5).slice(0, 4)}</strong>
            <IconButton label="השבוע הבא" onClick={() => go(addDays(view.week, 7))}><ChevronLeft size={18} /></IconButton>
            {view.week === view.currentWeek
              ? <span className="tag">השבוע הנוכחי</span>
              : <Button variant="ghost" small onClick={() => go(view.currentWeek)}>לשבוע הנוכחי</Button>}
          </div>
          {!view.lessons.length && <EmptyState title="אין שיעורים בשבוע הזה" />}
          {view.lessons.length > 0 && (
            <div className="sched-grid">
              {DAYS.map((name, day) => (
                <section key={name} className={`sched-day ${view.week === view.currentWeek && view.today === day ? 'sched-today' : ''}`}>
                  <h2>{name}<span className="muted">{shortDate(dateOfDay(view.week, day))}</span></h2>
                  {view.lessons.filter((l) => l.day === day).map((l) => (
                    <article key={l.id} className="sched-lesson">
                      <strong>{l.subjectName}</strong>
                      <span className="sched-time">{l.start}–{l.end}</span>
                      {isAdmin && (
                        <div className="sched-actions">
                          <IconButton label={`עריכה: ${l.subjectName}`} onClick={() => setEditing(l)}><Pencil size={14} /></IconButton>
                          <IconButton label={`מחיקה: ${l.subjectName}`} onClick={() => remove(l)}><Trash2 size={14} /></IconButton>
                        </div>
                      )}
                    </article>
                  ))}
                </section>
              ))}
            </div>
          )}
        </>
      )}
      {editing && view && (
        <Modal title={editing.id ? 'עריכת שיעור' : 'שיעור חדש'} onClose={close}>
          {subjects.data?.length ? (
            <form onSubmit={save}>
              <Field label="מקצוע" name="subjectId" as="select" defaultValue={editing.subjectId}>
                {subjects.data.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
              </Field>
              <Field label="יום" name="day" as="select" defaultValue={editing.day}>
                {DAYS.map((name, day) => <option key={name} value={day}>{name}</option>)}
              </Field>
              <Field label="שעת התחלה" name="start" type="time" defaultValue={editing.start} required />
              <Field label="שעת סיום" name="end" type="time" defaultValue={editing.end} required />
              <ErrorNote error={formError} />
              <Button type="submit">שמירה</Button>
            </form>
          ) : (
            <>
              <ErrorNote error={subjects.error} />
              <p>{subjects.loading ? 'טוען…' : 'כדי להוסיף שיעור צריך קודם להוסיף מקצוע בעמוד המקצועות.'}</p>
            </>
          )}
        </Modal>
      )}
    </>
  );
}
