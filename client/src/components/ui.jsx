import { useCallback, useEffect, useId, useState } from 'react';
import { X } from 'lucide-react';
import { BannerArt } from './Art.jsx';

/** const { data, error, loading, reload } = useLoad(() => api('/subjects'), []) */
export function useLoad(fn, deps) {
  const [state, setState] = useState({ data: null, error: null, loading: true });
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const run = useCallback(fn, deps);
  const [version, setVersion] = useState(0);
  useEffect(() => {
    let live = true;
    run().then(
      (data) => live && setState({ data, error: null, loading: false }),
      (error) => live && setState({ data: null, error, loading: false }),
    );
    return () => { live = false; };
  }, [run, version]);
  return { ...state, reload: useCallback(() => setVersion((v) => v + 1), []) };
}

export function PageBanner({ title, subtitle, actions, art = <BannerArt /> }) {
  return (
    <header className="banner">
      <div className="banner-art" aria-hidden="true">{art}</div>
      <div className="banner-text">
        <h1>{title}</h1>
        {subtitle && <p>{subtitle}</p>}
      </div>
      {actions && <div className="banner-actions">{actions}</div>}
    </header>
  );
}

export function Card({ title, action, children, className = '' }) {
  return (
    <section className={`card ${className}`}>
      {(title || action) && <div className="card-head"><h2>{title}</h2>{action}</div>}
      {children}
    </section>
  );
}

/** variant: primary (navy) | blue | ghost | danger */
export function Button({ variant = 'primary', small, className = '', ...props }) {
  return <button type="button" className={`btn btn-${variant} ${small ? 'btn-small' : ''} ${className}`} {...props} />;
}

export function IconButton({ label, children, ...props }) {
  return <button type="button" className="icon-btn" aria-label={label} title={label} {...props}>{children}</button>;
}

/** as: 'input' (default) | 'textarea' | 'select' (pass <option>s as children) */
export function Field({ label, as: Tag = 'input', ...props }) {
  const id = useId();
  return (
    <div className="field">
      <label htmlFor={id}>{label}</label>
      <Tag id={id} {...props} />
    </div>
  );
}

export function Modal({ title, onClose, children }) {
  useEffect(() => {
    const onKey = (e) => e.key === 'Escape' && onClose();
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);
  return (
    <div className="overlay" onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
      <div className="modal" role="dialog" aria-modal="true" aria-label={title}>
        <div className="card-head">
          <h2>{title}</h2>
          <IconButton label="סגירה" onClick={onClose}><X size={18} /></IconButton>
        </div>
        {children}
      </div>
    </div>
  );
}

export function Tabs({ tabs, value, onChange }) {
  return (
    <div className="tabs" role="tablist">
      {tabs.map((t) => (
        <button key={t.value} type="button" role="tab" aria-selected={t.value === value} onClick={() => onChange(t.value)}>
          {t.label}
        </button>
      ))}
    </div>
  );
}

export function EmptyState({ title, text, action }) {
  return <div className="empty"><strong>{title}</strong>{text && <p>{text}</p>}{action}</div>;
}

export function ErrorNote({ error }) {
  if (!error) return null;
  return <p className="error" role="alert">{error.message || String(error)}</p>;
}

export function Avatar({ email }) {
  const tone = [...email].reduce((n, c) => n + c.charCodeAt(0), 0) % 4;
  return <span className={`avatar tone-${tone}`} aria-hidden="true">{email.slice(0, 2).toUpperCase()}</span>;
}
