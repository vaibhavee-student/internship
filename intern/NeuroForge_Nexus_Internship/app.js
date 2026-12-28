/* NeuroForge Nexus - main app (Projects, Teams, Tasks, Sprints, CI/CD, Releases)
   Data lives in the browser (localStorage) so the demo works without a backend. */
const $ = id => document.getElementById(id);
const me = JSON.parse(localStorage.getItem('nx_session') || sessionStorage.getItem('nx_session') || 'null');
if (!me) location.href = 'login.html';

const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const uid = () => Math.random().toString(36).slice(2);
const nextId = list => Math.max(0, ...list.map(x => x.id)) + 1;
const today = () => new Date().toLocaleDateString('en-GB').replace(/\//g, '-');
const sleep = ms => new Promise(r => setTimeout(r, ms));

/* ---------- Roles: who may do what ---------- */
// Everyone can ADD projects, teams and tasks. Only some roles can delete or run releases.
const CAN = {
  delete: ['Admin', 'Project Manager'],
  sprint: ['Admin', 'Project Manager'],
  pipe: ['Admin', 'DevOps Engineer'],
  run: ['Admin', 'DevOps Engineer', 'Developer'],
  rollback: ['Admin', 'DevOps Engineer'],
  release: ['Admin', 'DevOps Engineer']
};
const NOPE = {
  delete: 'Only an Admin or Project Manager can delete things. Ask one of them, or sign in as one.',
  sprint: 'Sprints are planned by an Admin or Project Manager.',
  pipe: 'Pipelines are managed by an Admin or DevOps Engineer.',
  run: 'Testers can watch pipelines but not start them.',
  rollback: 'Rollbacks are done by an Admin or DevOps Engineer.',
  release: 'Releases and incident handling are done by an Admin or DevOps Engineer. You can still explore every tab.'
};
function allow(action) {
  if (CAN[action].includes(me.role)) return true;
  toast(NOPE[action], true);
  return false;
}

/* ---------- Data ---------- */
const USERS = ['John (Developer)', 'Asha (Developer)', 'Ravi (Developer)', 'Meera (Tester)'];
const people = () => [...new Set([...USERS, ...JSON.parse(localStorage.getItem('nx_users') || '[]').map(u => u.name)])];
const mkTask = (title, status, priority, sp, user) => ({ id: uid(), sprint: 1, title, status, priority, sp, user });

function seed() {
  return {
    projects: [
      { id: 1, name: 'Payment Service', desc: 'Banking payment module', team: 1, manager: 'Project Manager Demo', status: 'Active' },
      { id: 2, name: 'User Service', desc: 'Users and login', team: 2, manager: 'Project Manager Demo', status: 'Active' }],
    teams: [
      { id: 1, name: 'Backend', members: ['John (Developer)', 'Ravi (Developer)'] },
      { id: 2, name: 'Frontend', members: ['Asha (Developer)'] },
      { id: 3, name: 'QA', members: ['Meera (Tester)'] },
      { id: 4, name: 'DevOps', members: ['DevOps Engineer Demo'] }],
    sprints: [{ id: 1, project: 1, name: 'Sprint 12', goal: 'Payment Service Development', start: '2026-12-14', end: '2026-12-28', status: 'ACTIVE' }],
    active: 1, events: [],
    tasks: [mkTask('Login page', 'DONE', 'HIGH', 5, USERS[0]), mkTask('Registration page', 'IN_PROGRESS', 'MEDIUM', 3, USERS[1]),
      mkTask('Payment API integration', 'TODO', 'CRITICAL', 8, USERS[2]), mkTask('Database connection', 'TODO', 'HIGH', 2, USERS[0]),
      mkTask('Application testing', 'TODO', 'MEDIUM', 5, USERS[3])],
    pipes: [
      { id: 1, name: 'Payment Service', repo: 'github.com/nexus/payment-service', engine: 'Jenkins', status: 'Success', stages: [2, 2, 2, 2, 2] },
      { id: 2, name: 'User Service', repo: 'github.com/nexus/user-service', engine: 'GitHub Actions', status: 'Success', stages: [2, 2, 2, 2, 2] }],
    builds: [
      { no: 101, pipe: 'Payment Service', engine: 'Jenkins', status: 'Success', dur: 2.0, at: '01-12-2026' },
      { no: 102, pipe: 'Payment Service', engine: 'Jenkins', status: 'Failed', dur: 3.0, at: '03-12-2026' },
      { no: 103, pipe: 'User Service', engine: 'GitHub Actions', status: 'Success', dur: 2.6, at: '04-12-2026' }],
    deploys: [
      { ver: 'v1.0', env: 'Production', status: 'Success', at: '01-12-2026', dur: 4.1 },
      { ver: 'v1.1', env: 'Production', status: 'Success', at: '02-12-2026', dur: 4.4 }],
    rels: [{ ver: 'v1.0', at: '01-12-2026', status: 'Success' }, { ver: 'v1.1', at: '02-12-2026', status: 'Success' }, { ver: 'v1.2', at: '03-12-2026', status: 'Failed' }],
    live: 'v1.1', buildNo: 103, minor: 2
  };
}
/* ===== Milestone 4 data: release service + monitoring ===== */
const SERVICES = ['User Service', 'Project Service', 'Sprint Service', 'CI/CD Service', 'Release Service', 'Reporting Service', 'Payment Service', 'Order Service', 'API Gateway', 'Keycloak', 'Kafka', 'PostgreSQL'];
const BASE = { 'Payment Service': 120, 'Order Service': 90, 'User Service': 70 }; // typical latency in ms
const MON = { tab: 'overview', cpu: 23, mem: 47, lat: {}, timer: null, lq: '', ll: '', ls: '' };
Object.keys(BASE).forEach(k => { MON.lat[k] = Array.from({ length: 40 }, () => Math.round(BASE[k] * (0.9 + Math.random() * 0.2))); });
function seedM4(live) {
  const L = (t, level, svc, msg) => ({ t, level, svc, msg });
  return {
    bg: { blue: live, green: null, live: 'blue', idle: 'Empty', checks: [0, 0, 0] }, replicas: 3, downMin: 3,
    svc: SERVICES.map((name, i) => ({ name, status: 'Healthy', lat: 18 + (i * 7) % 41 })),
    alerts: [{ id: 1, sev: 'Warning', svc: 'Payment Service', msg: 'Payment Service latency +12%', status: 'Auto-scaled', at: '10:42:10' },
      { id: 2, sev: 'Warning', svc: 'API Gateway', msg: 'CPU above 80%', status: 'Resolved', at: '09:15:03' }],
    incidents: [{ id: 1, svc: 'Payment Service', mins: 11 }, { id: 2, svc: 'Order Service', mins: 14 }, { id: 3, svc: 'Sprint Service', mins: 10 }],
    logs: [L('10:42:11', 'INFO', 'Payment Service', 'Auto-scaling added a replica'), L('10:42:10', 'WARN', 'Payment Service', 'Latency increased by 12%'),
      L('10:20:02', 'INFO', 'Release Service', 'Deployment finished, all health checks passed'), L('10:18:40', 'INFO', 'CI/CD Service', 'Pipeline Payment Service succeeded'),
      L('09:55:31', 'ERROR', 'Order Service', 'Timeout while calling Payment Service'), L('09:15:03', 'WARN', 'API Gateway', 'CPU above 80%'),
      L('09:02:17', 'INFO', 'Keycloak', 'Token signing keys rotated'), L('08:47:50', 'INFO', 'Kafka', 'Topic task-completed created'),
      L('08:30:12', 'WARN', 'PostgreSQL', 'Slow query: 1.2 s on tasks table'), L('08:01:05', 'INFO', 'User Service', 'Service started')]
  };
}
const idleEnv = () => db.bg.live === 'blue' ? 'green' : 'blue';
const ENV = c => c === 'blue' ? 'Blue' : 'Green';
function setLive(ver) { db.bg[db.bg.live] = ver; db.live = ver; }
function logLine(level, svc, msg) { db.logs.unshift({ t: new Date().toLocaleTimeString(), level, svc, msg }); db.logs = db.logs.slice(0, 200); }
function raise(sev, svc, msg, status = 'Firing') { const a = { id: nextId(db.alerts), sev, svc, msg, status, at: new Date().toLocaleTimeString() }; db.alerts.unshift(a); return a; }
function m4() {
  const n = new Date(), tail = `-${String(n.getMonth() + 1).padStart(2, '0')}-${n.getFullYear()}`;
  return {
    rel: db.rels.filter(r => r.at.endsWith(tail) && r.status === 'Success').length,
    healthy: db.svc.filter(s => s.status === 'Healthy').length,
    mttr: db.incidents.length ? +(db.incidents.reduce((a, i) => a + i.mins, 0) / db.incidents.length).toFixed(1) : 0,
    uptime: (100 - db.downMin / 43200 * 100).toFixed(3), // 30-day window = 43,200 minutes
    active: db.alerts.filter(a => a.status === 'Firing').length
  };
}
function sample() { // one new "Prometheus" data point
  const f = n => { const s = db.svc.find(x => x.name === n); return s.status === 'Down' ? 6 : s.status === 'Degraded' ? 1.4 : 1; };
  Object.keys(BASE).forEach(k => { MON.lat[k].push(Math.round(BASE[k] * f(k) * (0.9 + Math.random() * 0.2))); MON.lat[k].shift(); });
  const deg = db.svc.some(s => s.status === 'Degraded');
  MON.cpu = Math.round(23 + (Math.random() * 6 - 3) + (deg ? 28 : 0)); MON.mem = Math.round(47 + Math.random() * 4 - 2);
}
function startLive() {
  clearInterval(MON.timer); MON.timer = null;
  if (view === 'monitor') MON.timer = setInterval(() => { sample(); if (['overview', 'health', 'resources'].includes(MON.tab) && !document.querySelector('dialog[open]')) render(); }, 2500);
}

let db = JSON.parse(localStorage.getItem('nx_data') || 'null') || seed();
{ // upgrade data saved by older versions
  const s = seed();
  db.projects = db.projects || s.projects; db.teams = db.teams || s.teams;
  db.sprints.forEach(x => { if (!x.project) x.project = 1; });
  db.pipes.forEach(p => { if (p.status === 'Running') { p.status = 'Idle'; p.stages = [0, 0, 0, 0, 0]; } });
  if (!db.bg) Object.assign(db, seedM4(db.live));
  if (db.bg.idle === 'Checking') { db.bg[idleEnv()] = null; db.bg.idle = 'Empty'; }
  db.svc.forEach(x => { if (x.status === 'Degraded') x.status = 'Healthy'; });
  db.alerts.forEach(a => { if (a.status === 'Firing' && !a.started) a.status = 'Auto-scaled'; });
}
const save = () => localStorage.setItem('nx_data', JSON.stringify(db));
const teamName = i => (db.teams.find(t => t.id == i) || {}).name || '-';
const projName = i => (db.projects.find(p => p.id == i) || {}).name || '-';
const kafka = (topic, title) => { db.events.unshift(`${new Date().toLocaleTimeString()}  ${topic}  "${title}"`); db.events = db.events.slice(0, 30); };

/* ---------- Small UI helpers ---------- */
function toast(msg, warn) {
  const t = document.createElement('div');
  t.className = 'toast' + (warn ? ' warn' : ''); t.textContent = msg;
  document.body.appendChild(t); setTimeout(() => t.remove(), 3600);
}
// One reusable pop-up form. save() returns an error message to keep it open, or nothing to close it.
function form(title, body, onSave, btn = 'Save') {
  const d = $('dlg');
  d.innerHTML = `<h3>${title}</h3>${body}<div class="err" id="fe"></div><div class="acts"><button class="btn g" id="fx">Cancel</button><button class="btn" id="fok">${btn}</button></div>`;
  d.showModal();
  $('fx').onclick = () => d.close();
  $('fok').onclick = () => { const err = onSave(); if (err) $('fe').textContent = err; else d.close(); };
  d.onkeydown = e => { if (e.key === 'Enter' && e.target.tagName === 'INPUT') $('fok').click(); };
  const first = d.querySelector('input,select'); if (first) first.focus();
}
const opts = (list, sel) => list.map(([v, l]) => `<option value="${esc(v)}" ${v == sel ? 'selected' : ''}>${esc(l)}</option>`).join('');
const val = id => $(id).value.trim();
const card = (l, v) => `<div class="c"><small>${l}</small><b>${v}</b></div>`;
const st = s => `<span class="${s.replace(/ /g, '')}">${s}</span>`;
const empty = m => `<div class="empty">${m}</div>`;
function tbl(head, rows, emptyMsg) {
  if (!rows.length) return empty(emptyMsg || 'Nothing here yet.');
  return `<table><tr>${head.map(x => `<th>${x}</th>`).join('')}</tr>${rows.join('')}</table>`;
}
const btn = (act, id, label, cls = 'g') => `<button class="btn ${cls} sm" data-act="${act}" data-id="${esc(id)}">${label}</button>`;
const stat = a => a.filter(x => x.status === 'Success').length;

/* ---------- Numbers used by several pages ---------- */
function numbers() {
  const tk = db.tasks.filter(t => t.sprint == db.active);
  const n = s => tk.filter(t => t.status === s).length;
  const pts = s => tk.filter(t => t.status === s).reduce((a, t) => a + t.sp, 0);
  const total = tk.reduce((a, t) => a + t.sp, 0);
  return {
    sp: db.sprints.find(s => s.id == db.active), tk, n, velocity: pts('DONE'),
    burn: total ? Math.round(100 * pts('DONE') / total) : 0,
    pct: tk.length ? Math.round(100 * n('DONE') / tk.length) : 0,
    rate: db.builds.length ? (100 * stat(db.builds) / db.builds.length).toFixed(1) : 0,
    avg: db.deploys.length ? (db.deploys.reduce((a, d) => a + d.dur, 0) / db.deploys.length).toFixed(1) : 0
  };
}

/* ---------- Pages ---------- */
const tf = { q: '', s: '', u: '' }; // task filters
const STAT = [['TODO', 'To Do'], ['IN_PROGRESS', 'In Progress'], ['DONE', 'Done']];

const views = {
  dash() {
    const x = numbers(), hr = new Date().getHours();
    const hello = hr < 12 ? 'Good morning' : hr < 17 ? 'Good afternoon' : 'Good evening';
    const mine = db.tasks.filter(t => t.user === me.name && t.status !== 'DONE').length;
    const users = JSON.parse(localStorage.getItem('nx_users') || '[]').length;
    return `<div class="top"><div><h2>${hello}, ${esc(me.name.split(' ')[0])} 👋</h2>
      <div class="mu">${mine ? `You have ${mine} open task${mine > 1 ? 's' : ''} assigned to you.` : 'Nothing is assigned to you right now. Enjoy the quiet!'} Live version is <b>${db.live}</b>.</div></div></div>
      <div class="cards">${card('Projects', db.projects.length)}${card('Registered users', users)}${card('Teams', db.teams.length)}${card('Successful builds', stat(db.builds))}${card('Failed builds', db.builds.length - stat(db.builds))}${card('Uptime', m4().uptime + '%')}</div>
      <h3>How is ${esc(x.sp.name)} going?</h3>
      <div class="cards">${card('Velocity (points)', x.velocity)}${card('Burndown', x.burn + '%')}${card('To Do', x.n('TODO'))}${card('In Progress', x.n('IN_PROGRESS'))}${card('Completed', x.n('DONE'))}</div>
      <div class="panel"><h3>Sprint progress: ${x.pct}%</h3><div class="bar"><i style="width:${x.pct}%"></i></div></div>
      <h3>Build and deployment health</h3>
      <div class="cards">${card('Total builds', db.builds.length)}${card('Pipeline success rate', x.rate + '%')}${card('Avg deployment time', x.avg + ' min')}${card('Build stages', 5)}</div>
      <h3>Release and monitoring</h3>
      <div class="cards">${card('Services healthy', m4().healthy + ' / ' + db.svc.length)}${card('Releases this month', m4().rel + ' / 47')}${card('Avg recovery (MTTR)', m4().mttr + ' min')}${card('Active alerts', m4().active)}</div>`;
  },

  projects() {
    const rows = db.projects.map(p => {
      const ids = db.sprints.filter(s => s.project == p.id).map(s => s.id), ts = db.tasks.filter(t => ids.includes(t.sprint));
      const done = ts.filter(t => t.status === 'DONE').length;
      return `<tr><td><b>${esc(p.name)}</b><div class="mu">${esc(p.desc)}</div></td><td>${esc(teamName(p.team))}</td><td>${esc(p.manager)}</td><td>${st(p.status)}</td>
        <td>${ids.length}</td><td>${ts.length}</td><td>${ts.length ? Math.round(100 * done / ts.length) : 0}%</td><td>${btn('delProject', p.id, 'Delete')}</td></tr>`;
    });
    return `<div class="top"><div><h2>Projects</h2><div class="mu">Everything your teams are building, in one list.</div></div><button class="btn" data-act="newProject">+ New project</button></div>
      <div class="cards">${card('Projects', db.projects.length)}${card('Active', db.projects.filter(p => p.status === 'Active').length)}${card('Completed', db.projects.filter(p => p.status === 'Completed').length)}</div>
      <div class="panel">${tbl(['Project', 'Team', 'Manager', 'Status', 'Sprints', 'Tasks', 'Progress', ''], rows, 'No projects yet. Click "+ New project" to start your first one.')}</div>`;
  },

  teams() {
    const cards = db.teams.map(t => `<div class="panel"><div class="top" style="margin:0"><div><b>${esc(t.name)}</b> <span class="mu">${t.members.length} member${t.members.length == 1 ? '' : 's'}</span></div>
      <div>${btn('addMember', t.id, '+ Add member', 'bl')} ${btn('delTeam', t.id, 'Delete team')}</div></div>
      <div class="stages">${t.members.map((m, i) => `<span class="st">${esc(m)} <a data-act="rmMember" data-id="${t.id}:${i}" title="Remove">×</a></span>`).join('') || '<span class="mu">No one here yet. Add the first member!</span>'}</div></div>`).join('');
    return `<div class="top"><div><h2>Teams</h2><div class="mu">Group people so everyone knows who works with whom.</div></div><button class="btn" data-act="newTeam">+ New team</button></div>
      <div class="cards">${card('Teams', db.teams.length)}${card('People in teams', new Set(db.teams.flatMap(t => t.members)).size)}</div>
      ${cards || empty('No teams yet. Click "+ New team" to create one.')}`;
  },

  tasks() {
    const all = db.tasks.filter(t => (!tf.s || t.status === tf.s) && (!tf.u || t.user === tf.u) && (!tf.q || t.title.toLowerCase().includes(tf.q.toLowerCase())));
    const rows = all.map(t => { const s = db.sprints.find(x => x.id == t.sprint) || {};
      return `<tr><td>${esc(t.title)}</td><td>${esc(projName(s.project))}</td><td>${esc(s.name || '-')}</td><td>${esc(t.user)}</td><td class="${t.priority}">${t.priority}</td><td>${t.sp}</td>
        <td><select data-ts="${t.id}" style="width:auto;padding:5px">${opts(STAT, t.status)}</select></td><td>${btn('delTask', t.id, 'Delete')}</td></tr>`; });
    const cnt = s => db.tasks.filter(t => t.status === s).length;
    return `<div class="top"><div><h2>Tasks</h2><div class="mu">Every task across all sprints. Change a status right from the table.</div></div><button class="btn" data-act="newTask">+ New task</button></div>
      <div class="cards">${card('All tasks', db.tasks.length)}${card('To Do', cnt('TODO'))}${card('In Progress', cnt('IN_PROGRESS'))}${card('Done', cnt('DONE'))}</div>
      <div class="filters"><input id="fq" placeholder="Search by title, then press Enter" value="${esc(tf.q)}">
        <select id="fs">${opts([['', 'All statuses'], ...STAT], tf.s)}</select><select id="fu">${opts([['', 'Everyone'], ...people().map(p => [p, p])], tf.u)}</select></div>
      <div class="panel">${tbl(['Task', 'Project', 'Sprint', 'Assignee', 'Priority', 'SP', 'Status', ''], rows, 'No tasks match. Try clearing the filters.')}</div>`;
  },

  sprints() {
    const x = numbers();
    const col = ([k, l]) => `<div class="col" data-s="${k}"><h4>${l} (${x.n(k)})</h4>${x.tk.filter(t => t.status === k).map(t =>
      `<div class="task" draggable="true" data-id="${t.id}"><p>${esc(t.title)}</p><div class="meta"><span class="tag ${t.priority}">${t.priority}</span><span class="tag">${t.sp} SP</span><span>${esc(t.user)}</span></div></div>`).join('')}</div>`;
    return `<div class="top"><div><h2>${esc(x.sp.name)}</h2><div class="mu">Goal: ${esc(x.sp.goal)} · ${x.sp.start} to ${x.sp.end} · ${esc(projName(x.sp.project))}</div></div>
      <div><button class="btn g" data-act="newSprint">+ New sprint</button> <button class="btn" data-act="newTask">+ New task</button></div></div>
      <div class="cards">${card('Tasks', x.tk.length)}${card('To Do', x.n('TODO'))}${card('In Progress', x.n('IN_PROGRESS'))}${card('Done', x.n('DONE'))}${card('Velocity', x.velocity)}</div>
      <div class="bar"><i style="width:${x.pct}%"></i></div><div class="mu" style="margin:-8px 0 12px">Drag a card to another column when its status changes.</div>
      <div class="board">${STAT.map(col).join('')}</div>
      <div class="row" style="margin-top:16px"><div class="panel" style="flex:1"><h3>All sprints</h3>${db.sprints.map(s => `<div><a href="#" data-act="openSprint" data-id="${s.id}" style="color:var(--bl)">${esc(s.name)}</a> <span class="mu">${s.status}</span></div>`).join('')}</div>
      <div class="panel" style="flex:1"><h3>Kafka events</h3><div class="log">${db.events.map(e => `<div>${esc(e)}</div>`).join('') || '<div>No events yet. Create or move a task.</div>'}</div></div></div>`;
  },

  cicd() {
    const x = numbers(), names = ['Build', 'Test', 'Sonar', 'Docker', 'Deploy'], cls = ['skip', 'run', 'ok', 'bad'];
    const pipes = db.pipes.map(p => `<div class="panel"><div class="top" style="margin:0"><div><b>${esc(p.name)}</b> <span class="mu">${p.engine} · ${esc(p.repo)}</span></div>
      <div>${st(p.status)} <button class="btn sm" data-act="run" data-id="${p.id}" ${p.status === 'Running' ? 'disabled' : ''}>Run pipeline</button></div></div>
      <div class="stages">${names.map((s, i) => `<span class="st ${cls[p.stages[i]] || 'skip'}">${s}</span>`).join('')}</div></div>`).join('');
    return `<div class="top"><div><h2>CI/CD Pipelines</h2><div class="mu">Code goes in on the left, a running app comes out on the right.</div></div><button class="btn" data-act="newPipe">+ New pipeline</button></div>
      <div class="cards">${card('Total builds', db.builds.length)}${card('Success rate', x.rate + '%')}${card('Avg deploy time', x.avg + ' min')}${card('Stages', 5)}</div>
      ${pipes || empty('No pipelines yet.')}
      <div class="panel"><h3>Build history</h3>${tbl(['Build #', 'Pipeline', 'Engine', 'Status', 'Duration', 'Date'], [...db.builds].reverse().map(b => `<tr><td>#${b.no}</td><td>${esc(b.pipe)}</td><td>${b.engine}</td><td>${st(b.status)}</td><td>${b.dur} min</td><td>${b.at}</td></tr>`))}</div>
      <p class="mu">Jenkins and GitHub Actions runs are simulated here. A real setup sends the results to the backend (see .github/workflows/ci.yml).</p>`;
  },

  deploy() {
    return `<div class="top"><div><h2>Deployments</h2><div class="mu">Where each version went and how it turned out.</div></div></div>
      <div class="cards">${card('Live version', db.live)}${card('Successful', stat(db.deploys))}${card('Failed / rolled back', db.deploys.length - stat(db.deploys))}</div>
      <div class="panel">${tbl(['Version', 'Environment', 'Status', 'Date', 'Time'], [...db.deploys].reverse().map(d => `<tr><td>${d.ver}</td><td>${d.env}</td><td>${st(d.status)}</td><td>${d.at}</td><td>${d.dur} min</td></tr>`))}</div>`;
  },

  rel() {
    const rows = [...db.rels].reverse().map(r => `<tr><td>${r.ver}</td><td>${r.at}</td><td>${st(r.status)}</td><td>${r.ver === db.live ? '<span class="mu">Live now</span>' : r.status === 'Success' ? btn('rollback', r.ver, 'Rollback to this', 'bl') : ''}</td></tr>`);
    return `<div class="top"><div><h2>Releases &amp; Rollback</h2><div class="mu">Something broke? Go back to a version that worked. Live now: <b>${db.live}</b></div></div></div>
      <div class="panel">${tbl(['Version', 'Date', 'Status', 'Action'], rows)}</div>`;
  }
};

/* ---------- Milestone 4 pages ---------- */
const CHK = ['Start services', 'Smoke tests', 'Latency check'], CHK_CLS = ['skip', 'run', 'ok', 'bad'];
function envCard(c) {
  const b = db.bg, ver = b[c], live = b.live === c;
  const status = live ? 'Live · serving all users' : !ver ? 'Empty · ready for the next version'
    : { Checking: 'Running health checks…', Ready: 'Tested and ready to go live', Failed: 'Health check failed', Standby: 'Standby · old version kept for quick rollback' }[b.idle];
  const checks = !live && ['Checking', 'Ready', 'Failed'].includes(b.idle) ? `<div class="stages">${CHK.map((n, i) => `<span class="st ${CHK_CLS[b.checks[i]]}">${n}</span>`).join('')}</div>` : '';
  return `<div class="env ${c} ${live ? 'on' : ''}"><div class="mu"><b>${ENV(c).toUpperCase()}</b>${live ? '<span class="badge">LIVE</span>' : ''}</div><div class="ver">${ver ? esc(ver) : '-'}</div><div class="mu">${status}</div>${checks}</div>`;
}
function chart() {
  const W = 640, H = 190, P = 26, cols = { 'Payment Service': '#e5534b', 'Order Service': '#2f7fe0', 'User Service': '#2fbf71' };
  const all = Object.values(MON.lat).flat(), max = Math.max(...all) * 1.15, n = 40;
  const line = (k) => `<polyline fill="none" stroke="${cols[k]}" stroke-width="2.2" points="${MON.lat[k].map((v, i) => `${(P + i * (W - 2 * P) / (n - 1)).toFixed(1)},${(H - P - v / max * (H - 2 * P)).toFixed(1)}`).join(' ')}"/>`;
  const grid = [0, 1, 2, 3].map(i => { const y = P + i * (H - 2 * P) / 3; return `<line x1="${P}" x2="${W - P}" y1="${y}" y2="${y}" stroke="#1f2b47"/><text x="2" y="${y + 4}" fill="#8d9bb8" font-size="11">${Math.round(max * (1 - i / 3))}</text>`; }).join('');
  return `<svg viewBox="0 0 ${W} ${H}" style="width:100%;height:auto" role="img" aria-label="Service latency over time">${grid}${Object.keys(cols).map(line).join('')}</svg>
   <div class="meta" style="gap:16px">${Object.keys(cols).map(k => `<span><i style="display:inline-block;width:10px;height:10px;border-radius:2px;background:${cols[k]};margin-right:6px"></i>${k}</span>`).join('')}</div>`;
}
const latOf = x => x.status === 'Down' ? 'no response' : Math.round(x.lat * (x.status === 'Degraded' ? 1.4 : 1)) + ' ms';
const tick = ok => ok ? '<span class="Success">✓</span>' : '<span class="Failed">✗</span>';

const monTabs = {
  overview() {
    const s = m4(), a = db.alerts[0];
    return `<div class="cards"><div class="c"><small>Release Service</small><b class="Success">✓ ${esc(db.live)} deployed</b></div>${card('Services healthy', s.healthy + ' / ' + db.svc.length)}${card('CPU', MON.cpu + '%')}${card('Memory', MON.mem + '%')}</div>
    ${a ? `<div class="banner ${a.status === 'Firing' ? 'bad' : ''}">⚠ Alert: ${esc(a.msg)} &nbsp;${st(a.status)}</div>` : ''}
    <div class="panel"><h3>Service latency (ms)</h3>${chart()}</div>
    <div class="panel"><h3>Project targets</h3>${tbl(['Target', 'Goal', 'Now', ''], [
      `<tr><td>Releases per month</td><td>47</td><td>${s.rel}</td><td></td></tr>`,
      `<tr><td>Uptime (last 30 days)</td><td>99.99%</td><td>${s.uptime}%</td><td>${tick(+s.uptime >= 99.99)}</td></tr>`,
      `<tr><td>MTTR (time to restore)</td><td>12 min or less</td><td>${s.mttr} min</td><td>${tick(s.mttr <= 12)}</td></tr>`])}
    <p class="mu" style="margin-top:10px">99.99% uptime is a target, not a guarantee. Real uptime is measured over the reporting period.</p></div>`;
  },
  health() {
    const c = k => db.svc.filter(s => s.status === k).length;
    return `<div class="cards">${card('Healthy', c('Healthy'))}${card('Degraded', c('Degraded'))}${card('Down', c('Down'))}</div>
    <div class="svcs">${db.svc.map(x => `<div class="svc"><span class="dot ${x.status}"></span><b>${esc(x.name)}</b><div class="mu">${x.status} · ${latOf(x)}</div></div>`).join('')}</div>`;
  },
  resources() {
    const bar = (v, col) => `<div class="bar"><i style="width:${v}%;background:${col}"></i></div>`;
    return `<div class="cards">${card('CPU usage', MON.cpu + '%')}${card('Memory usage', MON.mem + '%')}${card('Replicas', db.replicas)}</div>
    <div class="panel"><h3>CPU</h3>${bar(MON.cpu, MON.cpu > 70 ? 'var(--am)' : 'var(--gr)')}<h3>Memory</h3>${bar(MON.mem, 'var(--bl)')}
    <p class="mu">When a service slows down, the system adds a replica automatically (auto-scaling).</p></div>
    <div class="panel"><h3>Service latency (ms)</h3>${chart()}</div>`;
  },
  deploy() {
    const cur = db.deploys.filter(x => x.ver === db.live && x.status !== 'Failed').pop();
    return `<div class="panel"><h3>Is ${esc(db.live)} deployed successfully?</h3><div style="font-size:20px">${cur ? `<span class="Success">✓ Yes</span> <span class="mu">on ${cur.at} · ${cur.strategy || 'Pipeline'}</span>` : '<span class="Failed">✗ No successful deployment found</span>'}</div></div>
    <div class="panel">${tbl(['Version', 'Strategy', 'Status', 'Date'], [...db.deploys].reverse().slice(0, 8).map(d => `<tr><td>${d.ver}</td><td>${d.strategy || 'Pipeline'}</td><td>${st(d.status)}</td><td>${d.at}</td></tr>`))}</div>`;
  },
  alerts() {
    const rows = db.alerts.map(a => `<tr><td>${a.at}</td><td class="${a.sev}">${a.sev}</td><td>${esc(a.svc)}</td><td>${esc(a.msg)}</td><td>${st(a.status)}</td>
      <td>${a.status === 'Firing' ? btn('fixAlert', a.id, db.svc.find(x => x.name === a.svc).status === 'Down' ? 'Restart service' : 'Resolve', 'bl') : ''}</td></tr>`);
    return `<div class="cards">${card('Firing now', m4().active)}${card('Total alerts', db.alerts.length)}</div><div class="panel">${tbl(['Time', 'Severity', 'Service', 'Alert', 'Status', ''], rows, 'No alerts. All quiet.')}</div>`;
  },
  logs() {
    const f = db.logs.filter(l => (!MON.ll || l.level === MON.ll) && (!MON.ls || l.svc === MON.ls) && (!MON.lq || (l.msg + l.svc).toLowerCase().includes(MON.lq.toLowerCase())));
    const n = k => db.logs.filter(l => l.level === k).length;
    return `<div class="cards">${card('Log lines', db.logs.length)}${card('Errors', n('ERROR'))}${card('Warnings', n('WARN'))}</div>
    <div class="filters"><input id="lq" placeholder="Search logs, then press Enter" value="${esc(MON.lq)}"><select id="ll">${opts([['', 'All levels'], ['INFO', 'INFO'], ['WARN', 'WARN'], ['ERROR', 'ERROR']], MON.ll)}</select><select id="ls">${opts([['', 'All services'], ...SERVICES.map(x => [x, x])], MON.ls)}</select></div>
    <div class="panel">${tbl(['Time', 'Level', 'Service', 'Message'], f.slice(0, 40).map(l => `<tr><td>${l.t}</td><td class="${l.level}">${l.level}</td><td>${esc(l.svc)}</td><td>${esc(l.msg)}</td></tr>`), 'No log lines match.')}</div>`;
  },
  rollback() {
    const b = db.bg, ready = b.idle === 'Standby', s = m4();
    const rows = [[`All services healthy now (${s.healthy} of ${db.svc.length})`, s.healthy === db.svc.length], [`The previous version is waiting in ${ENV(idleEnv())} for an instant switch-back`, ready],
      ['Older successful releases exist to redeploy', db.rels.some(r => r.status === 'Success' && r.ver !== db.live)], ['A blue-green traffic switch has completed before', db.deploys.some(d => d.strategy === 'Blue-Green' && d.status === 'Success')]];
    return `<div class="panel"><h3>Can we go back if ${esc(db.live)} has a problem?</h3>${rows.map(([t, ok]) => `<div class="chk">${tick(ok)}<span>${t}</span></div>`).join('')}
    <p style="margin-top:14px"><b>${ready ? `Yes. Rollback to ${esc(b[idleEnv()])} takes one click.` : 'Not instantly yet. Prepare a new version and switch to it, and the old one stays as your backup.'}</b></p>
    <div class="acts" style="justify-content:flex-start"><button class="btn" data-act="back" ${ready ? '' : 'disabled'}>Roll back now</button></div></div>`;
  }
};

Object.assign(views, {
  release() {
    const b = db.bg, idle = idleEnv(), s = m4(), blue = b.live === 'blue' ? 100 : 0;
    const rows = [...db.deploys].reverse().map(d => `<tr><td>${d.ver}</td><td>${d.strategy || 'Pipeline'}</td><td>${st(d.status)}</td><td>${d.at}</td><td>${d.dur} min</td></tr>`);
    return `<div class="top"><div><h2>Release Service</h2><div class="mu">Test the new version next to the old one, then switch traffic. If it misbehaves, switch back.</div></div>
      <button class="btn" data-act="prepare" ${b.idle === 'Checking' ? 'disabled' : ''}>+ Prepare new version</button></div>
      <div class="cards">${card('Live version', db.live)}${card('Releases this month', s.rel + ' / 47')}${card('Idle environment', ENV(idle))}${card('Traffic', b.live === 'blue' ? '100% Blue' : '100% Green')}</div>
      <div class="bgrid">${envCard('blue')}<div class="swap">⇄</div>${envCard('green')}</div>
      <div class="traffic"><span style="width:${blue}%;background:#2f7fe0">${blue ? 'Blue 100%' : ''}</span><span style="width:${100 - blue}%;background:#2fbf71">${blue ? '' : 'Green 100%'}</span></div>
      <div class="acts" style="justify-content:flex-start;margin:14px 0"><button class="btn" data-act="goLive" ${b.idle === 'Ready' ? '' : 'disabled'}>Switch traffic to ${ENV(idle)}</button>
        <button class="btn g" data-act="back" ${b.idle === 'Standby' ? '' : 'disabled'}>${b.idle === 'Standby' ? `Roll back to ${ENV(idle)} (${esc(b[idle])})` : 'Roll back (after a switch)'}</button></div>
      <div class="panel"><h3>Deployment history</h3>${tbl(['Version', 'Strategy', 'Status', 'Date', 'Time'], rows)}</div>`;
  },
  monitor() {
    const tabs = [['overview', 'Overview'], ['health', 'Service health'], ['resources', 'Resources'], ['deploy', 'Deployment tracking'], ['alerts', 'Alerts'], ['logs', 'Log analysis'], ['rollback', 'Rollback check']];
    return `<div class="top"><div><h2>Monitoring</h2><div class="mu">Prometheus collects the numbers, Grafana shows them, ELK helps read the logs. Demo data, updated live.</div></div><button class="btn g" data-act="incident">Simulate an incident</button></div>
      <div class="tabs2">${tabs.map(([k, l]) => `<a data-act="tab" data-id="${k}" class="${MON.tab === k ? 'on' : ''}">${l}</a>`).join('')}</div>${monTabs[MON.tab]()}`;
  }
});

let view = 'dash';
function render() {
  save();
  $('who').textContent = `${me.name} · ${me.role}`;
  $('view').innerHTML = views[view]();
}
function go(v) { view = v; document.querySelectorAll('aside a[data-v]').forEach(a => a.classList.toggle('on', a.dataset.v === v)); startLive(); render(); }

/* ---------- Actions (every button calls one of these) ---------- */
function move(id, status) {
  const t = db.tasks.find(x => x.id == id);
  if (!t || t.status === status) return;
  t.status = status; kafka(status === 'DONE' ? 'task-completed' : 'task-updated', t.title);
  if (status === 'DONE') toast(`Nice! "${t.title}" is done 🎉`);
  render();
}

async function runPipeline(p) {
  p.status = 'Running'; p.stages = [0, 0, 0, 0, 0]; render();
  const failAt = Math.random() < .25 ? Math.floor(Math.random() * 5) : -1; let ok = true;
  for (let i = 0; i < 5; i++) {
    p.stages[i] = 1; render(); await sleep(700);
    if (i === failAt) { p.stages[i] = 3; ok = false; break; }
    p.stages[i] = 2;
  }
  p.status = ok ? 'Success' : 'Failed'; db.buildNo++;
  db.builds.push({ no: db.buildNo, pipe: p.name, engine: p.engine, status: p.status, dur: +(2 + Math.random() * 3).toFixed(1), at: today() });
  db.minor++; const ver = 'v1.' + db.minor; db.rels.push({ ver, at: today(), status: p.status });
  if (ok) { db.deploys.push({ ver, env: 'Production', status: 'Success', at: today(), dur: +(3.5 + Math.random() * 1.5).toFixed(1) }); setLive(ver); logLine('INFO', 'CI/CD Service', `${p.name} deployed as ${ver}`); } else logLine('ERROR', 'CI/CD Service', `${p.name} pipeline failed`);
  toast(ok ? `${p.name} deployed as ${ver} ✅` : `${p.name} failed. Check the stages above.`, !ok);
  render();
}

const A = {
  newProject() {
    form('Start a new project', `<label>Project name</label><input id="a" placeholder="e.g. Mobile Banking App"><label>What is it about?</label><input id="b" placeholder="One short line">
      <div class="row"><div><label>Team</label><select id="c">${opts(db.teams.map(t => [t.id, t.name]))}</select></div>
      <div><label>Manager</label><select id="d">${opts(people().map(p => [p, p]), me.name)}</select></div></div>`, () => {
      const name = val('a'); if (!name) return 'Please give your project a name.';
      if (db.projects.some(p => p.name.toLowerCase() === name.toLowerCase())) return 'A project with this name already exists.';
      db.projects.push({ id: nextId(db.projects), name, desc: val('b'), team: +$('c').value || null, manager: $('d').value, status: 'Active' });
      toast(`Project "${name}" created 🚀`); render();
    }, 'Create project');
  },
  delProject(id) {
    if (!allow('delete')) return;
    const p = db.projects.find(x => x.id == id);
    if (p && confirm(`Delete "${p.name}"? This cannot be undone.`)) { db.projects = db.projects.filter(x => x.id != id); toast('Project deleted.'); render(); }
  },
  newTeam() {
    form('Create a team', `<label>Team name</label><input id="a" placeholder="e.g. Mobile">`, () => {
      const name = val('a'); if (!name) return 'Please give your team a name.';
      if (db.teams.some(t => t.name.toLowerCase() === name.toLowerCase())) return 'A team with this name already exists.';
      db.teams.push({ id: nextId(db.teams), name, members: [] }); toast(`Team "${name}" created. Add some people next!`); render();
    }, 'Create team');
  },
  addMember(id) {
    const t = db.teams.find(x => x.id == id), free = people().filter(p => !t.members.includes(p));
    if (!free.length) return toast('Everyone is already in this team.');
    form(`Add someone to ${esc(t.name)}`, `<label>Person</label><select id="a">${opts(free.map(p => [p, p]))}</select>`,
      () => { t.members.push($('a').value); toast(`${$('a').value} joined ${t.name}.`); render(); }, 'Add');
  },
  rmMember(v) { const [ti, mi] = v.split(':'); db.teams.find(x => x.id == ti).members.splice(+mi, 1); render(); },
  delTeam(id) {
    if (!allow('delete')) return;
    const t = db.teams.find(x => x.id == id);
    if (t && confirm(`Delete the ${t.name} team?`)) { db.teams = db.teams.filter(x => x.id != id); toast('Team deleted.'); render(); }
  },
  newTask() {
    form('Create a task', `<label>What needs to be done?</label><input id="a" placeholder="e.g. Build the payment form">
      <div class="row"><div><label>Assign to</label><select id="b">${opts(people().map(p => [p, p]))}</select></div>
      <div><label>Priority</label><select id="c">${opts(['LOW', 'MEDIUM', 'HIGH', 'CRITICAL'].map(x => [x, x]), 'MEDIUM')}</select></div></div>
      <label>Story points (effort)</label><select id="d">${opts([1, 2, 3, 5, 8, 13].map(x => [x, x]))}</select>`, () => {
      const title = val('a'); if (!title) return 'Please describe the task.';
      db.tasks.push({ id: uid(), sprint: db.active, title, user: $('b').value, priority: $('c').value, sp: +$('d').value, status: 'TODO' });
      kafka('task-created', title); toast('Task added to To Do.'); render();
    }, 'Add task');
  },
  delTask(id) {
    if (!allow('delete')) return;
    const t = db.tasks.find(x => x.id == id);
    if (t && confirm(`Delete task "${t.title}"?`)) { db.tasks = db.tasks.filter(x => x.id != id); render(); }
  },
  newSprint() {
    if (!allow('sprint')) return;
    if (!db.projects.length) return toast('Create a project first, then plan a sprint for it.', true);
    form('Plan a sprint', `<label>Sprint name</label><input id="a" placeholder="e.g. Sprint 13"><label>Goal</label><input id="b" placeholder="What should be true at the end?">
      <label>Project</label><select id="e">${opts(db.projects.map(p => [p.id, p.name]))}</select>
      <div class="row"><div><label>Start</label><input type="date" id="c"></div><div><label>End</label><input type="date" id="d"></div></div>`, () => {
      const name = val('a'), s = $('c').value, e = $('d').value;
      if (!name || !s || !e) return 'Please fill in the name and both dates.';
      if (e < s) return 'The end date must be after the start date.';
      db.sprints.forEach(x => { x.status = 'COMPLETED'; });
      const id = nextId(db.sprints); db.sprints.push({ id, project: +$('e').value, name, goal: val('b'), start: s, end: e, status: 'ACTIVE' });
      db.active = id; toast(`${name} is now the active sprint.`); render();
    }, 'Start sprint');
  },
  openSprint(id) { db.active = +id; render(); },
  newPipe() {
    if (!allow('pipe')) return;
    form('Add a pipeline', `<label>Name</label><input id="a" placeholder="e.g. Reporting Service"><label>Repository</label><input id="b" placeholder="github.com/org/repo">
      <label>Runs on</label><select id="c"><option>Jenkins</option><option>GitHub Actions</option></select>`, () => {
      const name = val('a'); if (!name) return 'Please name the pipeline.';
      db.pipes.push({ id: nextId(db.pipes), name, repo: val('b'), engine: $('c').value, status: 'Idle', stages: [0, 0, 0, 0, 0] });
      toast('Pipeline added. Press "Run pipeline" to try it.'); render();
    }, 'Add pipeline');
  },
  run(id) { if (allow('run')) runPipeline(db.pipes.find(p => p.id == id)); },
  rollback(ver) {
    if (!allow('rollback')) return;
    if (!confirm(`Roll production back to ${ver}?`)) return;
    setLive(ver); logLine('WARN', 'Release Service', `Rolled back to ${ver}`); db.deploys.push({ ver, env: 'Production', status: 'Rolled back', at: today(), dur: 1.2 });
    toast(`Production is back on ${ver}.`); render();
  }
};

/* ---------- Milestone 4 actions ---------- */
async function runChecks(env, ver) {
  const b = db.bg; b[env] = ver; b.idle = 'Checking'; b.checks = [0, 0, 0]; render();
  const failAt = Math.random() < .15 ? Math.floor(Math.random() * 3) : -1; let ok = true;
  for (let i = 0; i < 3; i++) {
    b.checks[i] = 1; render(); await sleep(800);
    if (i === failAt) { b.checks[i] = 3; ok = false; break; }
    b.checks[i] = 2;
  }
  b.idle = ok ? 'Ready' : 'Failed';
  const r = db.rels.find(x => x.ver === ver); if (r) r.status = ok ? 'Staged' : 'Failed';
  logLine(ok ? 'INFO' : 'ERROR', 'Release Service', ok ? `${ver} passed health checks in ${ENV(env)}` : `${ver} failed health checks in ${ENV(env)}`);
  toast(ok ? `${ver} is healthy in ${ENV(env)}. You can switch traffic now.` : `${ver} failed its health checks. Users are still safe on ${ENV(db.bg.live)}.`, !ok); render();
}
Object.assign(A, {
  prepare() {
    if (!allow('release') || db.bg.idle === 'Checking') return;
    const env = idleEnv();
    form(`Prepare a new version in ${ENV(env)}`, `<label>Version number</label><input id="a" placeholder="e.g. v2.3.0" list="vs"><datalist id="vs">${db.rels.filter(r => r.status === 'Success' && r.ver !== db.live).map(r => `<option value="${esc(r.ver)}">`).join('')}</datalist>
      <label>What changed?</label><input id="b" placeholder="One line for the release notes"><p class="mu" style="margin-top:10px">Users keep using ${ENV(db.bg.live)} (${esc(db.live)}) while we test.</p>`, () => {
      const v = val('a');
      if (!/^v\d+(\.\d+){1,2}$/.test(v)) return 'Use a version like v2.3.0';
      if (v === db.live) return 'That version is already live.';
      const r = db.rels.find(x => x.ver === v);
      if (r) r.status = 'Staged'; else db.rels.push({ ver: v, at: today(), status: 'Staged', notes: val('b') });
      logLine('INFO', 'Release Service', `Preparing ${v} in ${ENV(env)}`); runChecks(env, v);
    }, 'Start health checks');
  },
  goLive() {
    if (!allow('release') || db.bg.idle !== 'Ready') return;
    const b = db.bg, ne = idleEnv(), old = db.live;
    b.live = ne; db.live = b[ne]; b.idle = 'Standby';
    const r = db.rels.find(x => x.ver === db.live); if (r) r.status = 'Success';
    db.deploys.push({ ver: db.live, env: 'Production', strategy: 'Blue-Green', status: 'Success', at: today(), dur: 0.8 });
    logLine('INFO', 'Release Service', `Traffic switched to ${ENV(ne)} (${db.live}); ${old} kept as standby`);
    toast(`${db.live} is live on ${ENV(ne)} with no downtime. ${old} is your backup.`); render();
  },
  back() {
    if (!allow('release') || db.bg.idle !== 'Standby') return;
    const b = db.bg, ne = idleEnv(), bad = db.live;
    if (!confirm(`Switch users back to ${b[ne]}?`)) return;
    b.live = ne; db.live = b[ne]; b.idle = 'Standby';
    db.deploys.push({ ver: db.live, env: 'Production', strategy: 'Blue-Green', status: 'Rolled back', at: today(), dur: 0.5 });
    logLine('WARN', 'Release Service', `Rolled back from ${bad} to ${db.live}`);
    toast(`Rolled back. Users are on ${db.live} again.`); render();
  },
  tab(k) { MON.tab = k; render(); },
  incident() {
    if (!allow('release')) return;
    form('Simulate an incident', `<label>Which service?</label><select id="a">${opts(db.svc.map(x => [x.name, x.name]), 'Payment Service')}</select>
      <label>What happens?</label><select id="b"><option value="slow">Slow responses (latency +40%)</option><option value="down">Outage (service stops responding)</option></select>
      <p class="mu" style="margin-top:10px">A slow service is fixed by auto-scaling. An outage stays until someone restarts it (demo clock: 1 second = 1 minute).</p>`, () => {
      const sv = db.svc.find(x => x.name === $('a').value);
      if (sv.status !== 'Healthy') return 'That service already has a problem. Fix it first.';
      if ($('b').value === 'slow') {
        sv.status = 'Degraded'; const a = raise('Warning', sv.name, `${sv.name} latency +40%`); logLine('WARN', sv.name, 'Latency increased by 40%');
        setTimeout(() => { sv.status = 'Healthy'; a.status = 'Auto-scaled'; db.replicas++; logLine('INFO', sv.name, 'Auto-scaling added a replica; latency back to normal'); view === 'monitor' ? render() : save(); }, 4000);
        toast('Alert raised. Watch auto-scaling fix it in a few seconds.');
      } else {
        sv.status = 'Down'; const a = raise('Critical', sv.name, `${sv.name} is not responding`); a.started = Date.now(); logLine('ERROR', sv.name, 'Health check failed: no response');
        toast(`${sv.name} is down. Restart it from the Alerts tab.`, true);
      }
      MON.tab = 'alerts'; go('monitor');
    }, 'Start incident');
  },
  fixAlert(id) {
    if (!allow('release')) return;
    const a = db.alerts.find(x => x.id == id), sv = db.svc.find(x => x.name === a.svc);
    if (sv.status === 'Down') {
      const mins = Math.max(1, Math.round((Date.now() - a.started) / 1000));
      db.incidents.push({ id: nextId(db.incidents), svc: sv.name, mins }); db.downMin += mins; sv.status = 'Healthy';
      logLine('INFO', sv.name, `Service restarted after ${mins} min`); toast(`${sv.name} is back after ${mins} min. This counts toward MTTR and uptime.`);
    }
    a.status = 'Resolved'; render();
  }
});
$('view').addEventListener('change', e => {
  const t = e.target;
  if (t.id === 'lq') { MON.lq = t.value; render(); } if (t.id === 'll') { MON.ll = t.value; render(); } if (t.id === 'ls') { MON.ls = t.value; render(); }
});

/* ---------- Wiring ---------- */
$('view').addEventListener('click', e => {
  const b = e.target.closest('[data-act]');
  if (b && A[b.dataset.act]) { e.preventDefault(); A[b.dataset.act](b.dataset.id); }
});
$('view').addEventListener('change', e => {
  const t = e.target;
  if (t.dataset.ts) move(t.dataset.ts, t.value);
  if (t.id === 'fq') { tf.q = t.value; render(); }
  if (t.id === 'fs') { tf.s = t.value; render(); }
  if (t.id === 'fu') { tf.u = t.value; render(); }
});
$('view').addEventListener('dragstart', e => { const t = e.target.closest('.task'); if (t) e.dataTransfer.setData('id', t.dataset.id); });
$('view').addEventListener('dragover', e => { const c = e.target.closest('.col'); if (c) { e.preventDefault(); c.classList.add('over'); } });
$('view').addEventListener('dragleave', e => { const c = e.target.closest('.col'); if (c) c.classList.remove('over'); });
$('view').addEventListener('drop', e => { const c = e.target.closest('.col'); if (c) { e.preventDefault(); move(e.dataTransfer.getData('id'), c.dataset.s); } });
document.querySelectorAll('aside a[data-v]').forEach(a => a.onclick = () => go(a.dataset.v));
$('out').onclick = () => { localStorage.removeItem('nx_session'); sessionStorage.removeItem('nx_session'); location.href = 'login.html'; };
go('dash');
