// ILLUSTRATIVE PROTOTYPE, deliberately flawed. Created for this portfolio. Run: node prototype/server.mjs
import http from 'node:http';
const rows = [], audit = [];
const fakeAI = t => ({ category: 'general', urgency: t.includes('urgent') ? 'high' : 'low' });
const page = `<h1>Prototype</h1><input id=t placeholder=Request><button onclick="go('/api/submit',t.value)">Submit</button><div id=o></div>
<script>async function go(u,b){const d=await(await fetch(u,{method:'POST',body:b||''})).json();
o.innerHTML=d.rows.map((r,i)=>'<p>'+r.text+' | '+r.ai.urgency+' <button onclick="go(\\'/api/approve\\',\\''+i+'\\')">Approve</button>').join('')+'<pre>'+d.audit.join('\\n')+'</pre>'}</script>`;
http.createServer((req, res) => {
  let b = ''; req.on('data', c => b += c); req.on('end', () => {
    if (req.method === 'GET') return res.end(page);
    if (req.url === '/api/submit') { console.log('request', b); rows.push({ text: b, ai: fakeAI(b) }); }
    if (req.url === '/api/approve') audit.push('approved #' + b);
    res.end(JSON.stringify({ rows, audit }));
  });
}).listen(4000, '127.0.0.1', () => console.log('http://localhost:4000'));
