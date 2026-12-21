import { test, after } from 'node:test';
import assert from 'node:assert/strict';
import { db } from '../lib/core';
const h = (u: string) => ({ authorization: 'Basic ' + Buffer.from(u).toString('base64'), 'content-type': 'application/json' });
const reviewer = h('reviewer:demo-review'), url = 'http://localhost:3000/api/requests';
const wait = (ms: number) => new Promise(r => setTimeout(r, ms));
const find = async (id: number) => (await (await fetch(url, { headers: reviewer })).json()).find((r: { id: number }) => r.id === id);
after(() => db.end());
test('submit, triage, edit, approve, audit, redelivery', async () => {
  const res = await fetch(url, { method: 'POST', headers: h('requester:demo-request'), body: JSON.stringify({ clientKey: crypto.randomUUID(), title: 'Laptop broken', body: 'Synthetic: laptop screen is dark' }) });
  const { id } = await res.json();
  let row;
  for (let i = 0; i < 20 && row?.state !== 'needs_review'; i++) { await wait(500); row = await find(id); }
  assert.equal(row.state, 'needs_review');
  const body = JSON.stringify({ ...row.suggestion, urgency: 'high', queue: 'it' });
  const approve = (headers: Record<string, string>) => fetch(`${url}/${id}/approve`, { method: 'POST', headers, body });
  assert.equal((await approve(h('requester:demo-request'))).status, 403);
  assert.equal((await approve(reviewer)).status, 200);
  assert.equal((await approve(reviewer)).status, 409);
  await db.query(`update jobs set status='queued', run_at=now() where request_id=$1`, [id]);
  await wait(3000);
  row = await find(id);
  assert.equal(row.decision.urgency, 'high');
  assert.deepEqual(row.audit.map((a: { action: string }) => a.action), ['submitted', 'suggested', 'approved']);
});
