'use client';
import { useEffect, useState, FormEvent } from 'react';
type Row = { id: number; title: string; body: string; state: string; suggestion: Record<string, string> | null; decision: Record<string, string> | null;
  reviewer?: string; attempts?: number; job_status?: string; last_error?: string; audit: { id: number; actor: string; action: string; at: string }[] };
const options: Record<string, string[]> = { category: ['access', 'hardware', 'billing', 'general'], urgency: ['low', 'medium', 'high'], queue: ['it', 'finance', 'operations'] };
export default function Page() {
  const [login, setLogin] = useState('reviewer:demo-review');
  const [rows, setRows] = useState<Row[]>([]);
  const [msg, setMsg] = useState('');
  const [key, setKey] = useState('');
  const [problems, setProblems] = useState(false);
  const api = (path: string, data?: unknown) => fetch('/api/' + path, { method: data ? 'POST' : 'GET',
    headers: { authorization: 'Basic ' + btoa(login), 'content-type': 'application/json' }, body: data ? JSON.stringify(data) : undefined });
  async function load() {
    const r = await api('requests');
    setRows(r.ok ? await r.json() : []);
  }
  useEffect(() => { load(); const t = setInterval(load, 2000); return () => clearInterval(t); }, [login]);
  async function send(e: FormEvent<HTMLFormElement>, path: string) {
    e.preventDefault();
    const form = e.currentTarget;
    const data: Record<string, unknown> = Object.fromEntries(new FormData(form));
    if (path === 'requests') { const k = key || crypto.randomUUID(); setKey(k); data.clientKey = k; }
    const r = await api(path, data);
    setMsg(r.ok ? 'Saved' : (await r.json()).error);
    if (r.ok && path === 'requests') { form.reset(); setKey(''); }
    load();
  }
  const shown = rows.filter(r => !problems || r.last_error || (r.attempts ?? 0) > 1);
  return <main>
    <h1>RequestDesk</h1>
    <select aria-label="Demo user" value={login} onChange={e => setLogin(e.target.value)}>
      <option value="reviewer:demo-review">Reviewer</option><option value="requester:demo-request">Requester</option>
    </select>
    <form onSubmit={e => send(e, 'requests')}>
      <input name="title" placeholder="Title" required minLength={3} maxLength={120} />
      <textarea name="body" placeholder="What do you need?" required minLength={10} maxLength={4000} />
      <button>Submit request</button>
    </form>
    <p role="status">{msg}</p>
    <label><input type="checkbox" style={{ width: 'auto' }} onChange={e => setProblems(e.target.checked)} /> Failed or retried only</label>
    {!shown.length && <p>Nothing to show. Submit a request, or sign in as reviewer to see the queue.</p>}
    {shown.map(r => <article key={r.id}>
      <h2>#{r.id} {r.title}</h2><b>{r.state}</b>
      {r.last_error && <p>{r.job_status}: {r.last_error} (attempt {r.attempts})</p>}
      <div className="cols">
        <p style={{ whiteSpace: 'pre-wrap' }}>{r.body}</p>
        {r.state === 'needs_review' ? <form onSubmit={e => send(e, `requests/${r.id}/approve`)}>
          {Object.entries(options).map(([n, list]) => <label key={n}>{n}<select name={n} defaultValue={r.suggestion?.[n]}>{list.map(o => <option key={o}>{o}</option>)}</select></label>)}
          <label>summary<textarea name="summary" required maxLength={300} defaultValue={r.suggestion?.summary} /></label>
          <label>next action<input name="nextAction" required maxLength={300} defaultValue={r.suggestion?.nextAction} /></label>
          <button>Approve and assign</button>
        </form> : r.decision && <p>Queue: {r.decision.queue} · {r.decision.urgency}<br />{r.decision.summary}<br />Next: {r.decision.nextAction}<br />By {r.reviewer}</p>}
      </div>
      <ul>{r.audit.map(a => <li key={a.id}>{a.action} by {a.actor}, {new Date(a.at).toLocaleString()}</li>)}</ul>
    </article>)}
  </main>;
}
