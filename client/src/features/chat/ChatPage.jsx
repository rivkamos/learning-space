import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { Send, Trash2 } from 'lucide-react';
import { api, session } from '../../api.js';
import { useAuth } from '../../auth.jsx';
import { Avatar, Button, Card, EmptyState, ErrorNote, IconButton, PageBanner } from '../../components/ui.jsx';
import './chat.css';

const POLL_MS = 4000;
// While Realtime is connected, an occasional fetch covers anything missed and renews an expired token.
const SAFETY_MS = 30000;

const time = new Intl.DateTimeFormat('he-IL', { day: 'numeric', month: 'numeric', hour: '2-digit', minute: '2-digit' });

/** Text with http/https addresses as links. Everything else stays plain text. */
function linkify(body) {
  return body.split(/(https?:\/\/[^\s<>"]+)/gi).map((part, i) => {
    if (i % 2 === 0) return part;
    // Punctuation that ends the sentence is not part of the address.
    const url = part.replace(/[.,;:!?'")\]}]+$/, '');
    try {
      new URL(url);
    } catch {
      return part;
    }
    return (
      <span key={i}>
        <a href={url} target="_blank" rel="noopener noreferrer" dir="ltr">{url}</a>
        {part.slice(url.length)}
      </span>
    );
  });
}

function isExpired(token) {
  try {
    const payload = token.split('.')[1].replace(/-/g, '+').replace(/_/g, '/');
    return JSON.parse(atob(payload)).exp * 1000 <= Date.now();
  } catch {
    return false;
  }
}

/** The group's messages, kept current by Supabase Realtime, or by polling where it is unavailable. */
function useChat() {
  const [messages, setMessages] = useState([]);
  const [hasMore, setHasMore] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [connected, setConnected] = useState(false);
  const current = useRef([]);
  const deleted = useRef(new Set()); // so a slow response cannot bring a deleted message back
  const loaded = useRef(false);
  const syncing = useRef(false);
  const again = useRef(false);

  const update = useCallback((change) => {
    const byId = new Map(change(current.current).map((m) => [m.id, m]));
    current.current = [...byId.values()].filter((m) => !deleted.current.has(m.id)).sort((a, b) => a.id - b.id);
    setMessages(current.current);
  }, []);
  const add = useCallback((message) => update((list) => [...list, message]), [update]);
  const drop = useCallback((id) => {
    deleted.current.add(id);
    update((list) => list);
  }, [update]);

  const sync = useCallback(async () => {
    // A request made during a fetch (on subscribing, say) runs once that fetch is done.
    if (syncing.current) {
      again.current = true;
      return;
    }
    syncing.current = true;
    try {
      const from = loaded.current ? current.current[0]?.id : undefined;
      const known = new Set(current.current.map((m) => m.id));
      const data = await api(from ? `/chat/messages?from=${from}` : '/chat/messages');
      const cutoff = from && !data.hasMore ? from : data.messages[0]?.id;
      // Keep what is older than the response and what arrived while waiting for it.
      update((list) => [...list.filter((m) => !known.has(m.id) || m.id < cutoff), ...data.messages]);
      if (!from) setHasMore(data.hasMore);
      loaded.current = true;
      setLoading(false);
      setError(null);
    } catch (err) {
      setError(err);
    } finally {
      syncing.current = false;
      if (again.current) {
        again.current = false;
        sync();
      }
    }
  }, [update]);

  const loadOlder = useCallback(async () => {
    try {
      const data = await api(`/chat/messages?before=${current.current[0].id}`);
      update((list) => [...data.messages, ...list]);
      setHasMore(data.hasMore);
    } catch (err) {
      setError(err);
    }
  }, [update]);

  useEffect(() => { sync(); }, [sync]);

  useEffect(() => {
    const timer = setInterval(sync, connected ? SAFETY_MS : POLL_MS);
    return () => clearInterval(timer);
  }, [connected, sync]);

  useEffect(() => {
    let live = true;
    let supabase;
    let channel;
    let retry;

    async function start() {
      const { realtime } = await api('/chat/config');
      if (!realtime || !live) return;
      const { createClient } = await import('@supabase/supabase-js');
      if (!live) return;
      // Realtime asks for the token on connecting and on every heartbeat, so a refreshed one is picked up.
      supabase = createClient(realtime.url, realtime.anonKey, {
        accessToken: async () => {
          if (isExpired(session.get()?.accessToken)) await api('/chat/config').catch(() => {});
          return session.get()?.accessToken ?? null;
        },
      });

      async function join() {
        retry = undefined;
        const old = channel;
        channel = undefined;
        if (old) await supabase.removeChannel(old);
        await supabase.realtime.setAuth();
        if (!live) return;
        const next = supabase
          .channel(realtime.topic, { config: { private: true } })
          .on('broadcast', { event: 'message' }, ({ payload }) => add(payload))
          .on('broadcast', { event: 'delete' }, ({ payload }) => drop(payload.id));
        channel = next;
        next.subscribe((status) => {
          if (!live || next !== channel) return;
          setConnected(status === 'SUBSCRIBED');
          if (status === 'SUBSCRIBED') {
            clearTimeout(retry);
            retry = undefined;
            sync();
          } else {
            // A channel the server closed (an expired token, say) does not rejoin by itself.
            retry ??= setTimeout(join, 5000);
          }
        });
      }
      await join();
    }
    start().catch((err) => console.warn('chat realtime unavailable, polling instead:', err.message));

    return () => {
      live = false;
      clearTimeout(retry);
      supabase?.removeAllChannels();
      supabase?.realtime.disconnect();
    };
  }, [add, drop, sync]);

  return { messages, hasMore, loading, error, add, drop, loadOlder };
}

export default function ChatPage() {
  const { user } = useAuth();
  const { messages, hasMore, loading, error, add, drop, loadOlder } = useChat();
  const [draft, setDraft] = useState('');
  const [sending, setSending] = useState(false);
  const [actionError, setActionError] = useState(null);
  const box = useRef(null);
  const atBottom = useRef(true);
  const fromBottom = useRef(null); // set while older messages load, to keep the reader in place

  useLayoutEffect(() => {
    const el = box.current;
    if (fromBottom.current !== null) {
      el.scrollTop = el.scrollHeight - fromBottom.current;
      fromBottom.current = null;
    } else if (atBottom.current) {
      el.scrollTop = el.scrollHeight;
    }
  }, [messages]);

  const onScroll = () => {
    const el = box.current;
    atBottom.current = el.scrollHeight - el.scrollTop - el.clientHeight < 40;
  };

  function older() {
    fromBottom.current = box.current.scrollHeight - box.current.scrollTop;
    loadOlder();
  }

  async function send(e) {
    e.preventDefault();
    const body = draft.trim();
    if (!body || sending) return;
    setSending(true);
    setActionError(null);
    try {
      const message = await api('/chat/messages', { method: 'POST', body: { body } });
      atBottom.current = true;
      add(message);
      setDraft('');
    } catch (err) {
      setActionError(err);
    } finally {
      setSending(false);
    }
  }

  async function remove(message) {
    if (!window.confirm('למחוק את ההודעה לכל הקבוצה?')) return;
    setActionError(null);
    try {
      await api(`/chat/messages/${message.id}`, { method: 'DELETE' });
      drop(message.id);
    } catch (err) {
      if (err.status === 404) drop(message.id);
      else setActionError(err);
    }
  }

  function onKeyDown(e) {
    if (e.key === 'Enter' && !e.shiftKey && !e.nativeEvent.isComposing) send(e);
  }

  return (
    <>
      <PageBanner title="צ׳אט" subtitle="השיחה של הקבוצה" />
      <Card className="chat">
        <ErrorNote error={actionError || error} />
        <div className="chat-scroll" ref={box} onScroll={onScroll}>
          {hasMore && <Button variant="ghost" small className="chat-older" onClick={older}>הודעות קודמות</Button>}
          {loading && !error && <p className="loading">טוען…</p>}
          {!loading && !messages.length && <EmptyState title="עוד אין הודעות" text="כתבי את ההודעה הראשונה לקבוצה." />}
          <ul className="chat-list" aria-live="polite">
            {messages.map((m) => (
              <li key={m.id} className={m.authorId === user.id ? 'chat-own' : ''}>
                <Avatar email={m.author} />
                <div className="chat-bubble">
                  <div className="chat-meta">
                    <bdi>{m.author}</bdi>
                    <time dateTime={m.createdAt}>{time.format(new Date(m.createdAt))}</time>
                  </div>
                  <p dir="auto">{linkify(m.body)}</p>
                </div>
                {user.role === 'group_admin' && (
                  <IconButton label="מחיקת הודעה" onClick={() => remove(m)}><Trash2 size={15} /></IconButton>
                )}
              </li>
            ))}
          </ul>
        </div>
        <form className="chat-form" onSubmit={send}>
          <textarea
            value={draft}
            onChange={(e) => setDraft(e.target.value)}
            onKeyDown={onKeyDown}
            placeholder="כתבי הודעה…"
            aria-label="הודעה חדשה"
            maxLength={2000}
            rows={2}
            dir="auto"
          />
          <Button type="submit" variant="blue" disabled={sending || !draft.trim()}><Send size={16} />שליחה</Button>
        </form>
      </Card>
    </>
  );
}
