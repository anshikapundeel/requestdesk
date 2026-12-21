import { db, tx, log, auth, Intake, Decision } from '../../../lib/core';
export const dynamic = 'force-dynamic';
const send = (body: unknown, status = 200) => Response.json(body, { status });
async function handle(req: Request) {
  const path = new URL(req.url).pathname.slice(5);
  if (path === 'health') { await db.query('select 1 from migrations'); return send({ ok: true }); }
  const user = auth(req.headers.get('authorization'));
  if (!user) return send({ error: 'Sign in required' }, 401);
  if (req.method === 'POST' && path === 'requests') {
    const p = Intake.safeParse(await req.json().catch(() => null));
    if (!p.success) return send({ error: 'Title needs 3+ characters, details 10+' }, 400);
    const { clientKey, title, body } = p.data;
    const id = await tx(async c => {
      const r = await c.query(`insert into requests(client_key,title,body,state) values($1,$2,$3,'submitted') on conflict do nothing returning id`, [clientKey, title, body]);
      if (!r.rowCount) return null;
      await c.query(`insert into audit(request_id,actor,action) values($1,$2,'submitted')`, [r.rows[0].id, user.name]);
      return r.rows[0].id as number;
    });
    // The request is committed as 'submitted' before triage is queued. A retry with the same key repairs a gap.
    await tx(async c => {
      const r = await c.query(`update requests set state='triage_pending' where client_key=$1 and state='submitted' returning id`, [clientKey]);
      if (r.rowCount) await c.query('insert into jobs(request_id) values($1) on conflict do nothing', [r.rows[0].id]);
    });
    return send({ id }, 201);
  }
  if (user.role !== 'reviewer') return send({ error: 'Reviewer role required' }, 403);
  if (req.method === 'GET' && path === 'requests') {
    const r = await db.query(`select r.*, j.attempts, j.status job_status, j.last_error, v.decision, v.reviewer,
      (select json_agg(a order by a.id) from audit a where a.request_id=r.id) audit
      from requests r left join jobs j on j.request_id=r.id left join reviews v on v.request_id=r.id order by r.id desc limit 100`);
    return send(r.rows);
  }
  const m = path.match(/^requests\/(\d{1,9})\/approve$/);
  if (req.method === 'POST' && m) {
    const p = Decision.safeParse(await req.json().catch(() => null));
    if (!p.success) return send({ error: 'Complete every field' }, 400);
    const ok = await tx(async c => {
      const u = await c.query(`update requests set state='approved' where id=$1 and state='needs_review'`, [m[1]]);
      if (!u.rowCount) return false;
      await c.query('insert into reviews(request_id,reviewer,decision) values($1,$2,$3)', [m[1], user.name, p.data]);
      await c.query(`insert into audit(request_id,actor,action) values($1,$2,'approved')`, [m[1], user.name]);
      return true;
    });
    return ok ? send({ ok }) : send({ error: 'Not awaiting review' }, 409);
  }
  return send({ error: 'Not found' }, 404);
}
async function safe(req: Request) {
  try { return await handle(req); } catch { log('api_error'); return send({ error: 'Server error' }, 500); }
}
export { safe as GET, safe as POST };
