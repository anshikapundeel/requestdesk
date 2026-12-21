import { db, tx, log, triage } from './lib/core';
async function runOne() {
  // The 60s lease lets another delivery recover a job if this worker dies.
  const job = (await db.query(`update jobs set status='running', attempts=attempts+1, run_at=now()+interval '60 seconds'
    where request_id=(select request_id from jobs where status in('queued','running') and run_at<=now() order by run_at for update skip locked limit 1) returning *`)).rows[0];
  if (!job) return;
  const id: number = job.request_id;
  const r = (await db.query('select * from requests where id=$1', [id])).rows[0];
  let suggestion: unknown = null, error: string | null = null;
  try { if (r.state === 'triage_pending') suggestion = await triage(`${r.title}\n${r.body}`); }
  catch (e) { const m = (e as Error).message; error = ['provider_timeout', 'malformed_output'].includes(m) ? m : 'provider_error'; }
  const retry = error !== null && job.attempts < 3;
  await tx(async c => {
    if (!retry) {
      const u = await c.query(`update requests set state='needs_review', suggestion=$2 where id=$1 and state='triage_pending'`, [id, suggestion]);
      if (u.rowCount) await c.query(`insert into audit(request_id,actor,action) values($1,'system',$2) on conflict do nothing`, [id, error ? 'manual_review_required' : 'suggested']);
    }
    await c.query(`update jobs set status=$2, last_error=$3, run_at=now()+interval '5 seconds' where request_id=$1`, [id, retry ? 'queued' : error ? 'failed' : 'done', error]);
  });
  log('triage', { requestId: id, attempt: job.attempts, result: error ?? 'ok' });
}
for (;;) {
  try { await runOne(); } catch { log('worker_error'); }
  await new Promise(r => setTimeout(r, 1000));
}
