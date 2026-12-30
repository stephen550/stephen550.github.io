'use strict';
// owner.js (2026-12-29): secondary tab "Decisions, tasks & notes" — decisions log, compact Morning Pulse, access list, whiteboard.
// Owner-only data loaded after sign-in from the protected owner_workspace RPC. All user text is escaped with esc().
window.OWNER_DATA = null;
window.OWNER_ERROR = null;

function owItems(kind) {
  const o = window.OWNER_DATA;
  return o && Array.isArray(o.items) ? o.items.filter(x => x.kind === kind) : [];
}
function owWhen(ts) {
  if (!ts) return '–';
  return new Date(ts).toLocaleString('en-US', {timeZone: TZ, month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit'}) + ' CT';
}

function owDecisions() {
  const ds = owItems('decision');
  if (!ds.length) return '<div class="cs">No decisions imported.</div>';
  return ds.map(x => {
    const d = x.content || {};
    const nums = Array.isArray(d.numbers) ? d.numbers : [];
    return '<details class="fold ow-dec"><summary><b>' + esc(d.title) + '</b> <span class="pm-prop">' + esc(d.status || 'needs revalidation') + '</span></summary>' +
      '<div class="ow-grid">' +
        '<div><b>Owner</b><span>' + esc(d.owner || '–') + '</span></div>' +
        '<div><b>Due</b><span>' + esc(d.due || '–') + '</span></div>' +
        '<div><b>Log date</b><span>' + esc(d.log_date || '–') + '</span></div>' +
        '<div><b>Outcome</b><span>' + esc(d.outcome || 'not recorded') + '</span></div>' +
      '</div>' +
      '<div class="ow-f"><b>What changes:</b> ' + esc(d.changes || '') + '</div>' +
      '<div class="ow-f"><b>Intended result:</b> ' + esc(d.result || '') + '</div>' +
      '<div class="ow-f"><b>Measure:</b> ' + esc(d.measure || '') + '</div>' +
      '<div class="ow-f"><b>Kill rule:</b> ' + esc(d.kill || '') + '</div>' +
      '<div class="ow-f"><b>Recommendation then:</b> ' + esc(d.rec || '') + '</div>' +
      (nums.length ? '<table class="ow-nums"><tbody>' + nums.map(n => '<tr><td>' + esc(n[0]) + '</td><td><b>' + esc(n[1]) + '</b></td><td>' + esc(n[2]) + '</td><td>' + esc(n[3]) + '</td></tr>').join('') + '</tbody></table>' : '') +
      '<div class="mini">Source: ' + esc(d.src || '') + ' · last updated ' + esc(d.last_updated || '') + '. Read-only log: no payment or approval actions here.</div>' +
    '</details>';
  }).join('');
}

function owPulse() {
  const P = (typeof PR === 'function' ? PR() : {open: [], closed: []});
  const open = P.open || [];
  const waiting = open.filter(r => r.needs_ok && !r.held);
  const blocked = open.filter(r => r.held);
  const running = open.filter(r => !r.needs_ok && !r.held);
  const done = (P.closed || []).filter(r => r.status === 'done');
  const feeds = (S && S.feeds) || [];
  const bad = feeds.filter(f => f.status !== 'OK' && f.status !== 'NOT LIVE');
  const dec = owItems('decision').length, acc = owItems('access').length;
  const li = rs => rs.length ? '<ul>' + rs.map(r => '<li>' + esc(r.title) + ' <span class="mini">· ' + esc(r.owner_bot || '') + (r.due_on ? ' · due ' + esc(r.due_on) : '') + '</span></li>').join('') + '</ul>' : '<div class="mini">None.</div>';
  return '<div class="ow-pulse">' +
    '<div><b>' + waiting.length + '</b><span>Waiting on you</span></div>' +
    '<div><b>' + running.length + '</b><span>Running</span></div>' +
    '<div><b>' + blocked.length + '</b><span>Blocked / held</span></div>' +
    '<div><b>' + done.length + '</b><span>Done recently</span></div>' +
    '<div><b>' + bad.length + '</b><span>Feeds late or failed</span></div>' +
    '<div><b>' + dec + '</b><span>Decisions to revalidate</span></div>' +
    '<div><b>' + acc + '</b><span>Access items to revalidate</span></div>' +
  '</div>' +
  '<details class="fold"><summary>Waiting on you (' + waiting.length + ')</summary>' + li(waiting) + '</details>' +
  '<details class="fold"><summary>Blocked / held (' + blocked.length + ')</summary>' + li(blocked) + '</details>' +
  (bad.length ? '<div class="mini">Feeds: ' + bad.map(f => esc(f.label) + ' (' + esc(String(f.status).toLowerCase()) + ')').join('; ') + '</div>' : '');
}

function owAccess() {
  const a = owItems('access');
  if (!a.length) return '<div class="cs">No access items.</div>';
  return '<ul class="ow-list">' + a.map(x => '<li>' + esc((x.content || {}).text) + ' <span class="pm-prop">' + esc((x.content || {}).status || 'needs revalidation') + '</span></li>').join('') + '</ul>' +
    '<div class="mini">List as of ' + esc(((a[0].content || {}).list_asof) || '') + '. Check each item before acting.</div>';
}

function owWhiteboard() {
  const notes = owItems('whiteboard');
  const edges = owItems('whiteboard_edge');
  const txt = id => { const n = notes.find(x => x.id === 'whiteboard:' + id); return n ? (n.content || {}).text : id; };
  return (notes.length ? '<div class="ow-notes">' + notes.map(n => '<div class="ow-note">' + esc((n.content || {}).text) + (n.source === 'user' ? '' : ' <span class="mini">(default)</span>') + '</div>').join('') + '</div>' : '<div class="cs">No notes.</div>') +
    (edges.length ? '<div class="mini">Links: ' + edges.map(e => esc(txt((e.content || {}).from)) + ' → ' + esc(txt((e.content || {}).to))).join('; ') + '</div>' : '') +
    '<div class="ow-wb-tools"><button type="button" class="pb" id="ow-export">Export notes (JSON)</button>' +
    '<details class="fold"><summary>Import notes copied from a browser</summary>' +
    '<div class="mini">In a browser where you used the Workspace whiteboard, copy the saved notes (keys ranger-ws-notes / ranger-ws-edges) and paste the JSON here. Imported notes are kept in the protected database.</div>' +
    '<textarea id="ow-import-text" rows="4" style="width:100%"></textarea><button type="button" class="pb" id="ow-import">Preview import</button><pre id="ow-import-out" class="mini" style="white-space:pre-wrap"></pre></details></div>';
}

function pageOwner() {
  if (window.OWNER_ERROR) return '<div class="card"><h2>Decisions, tasks &amp; notes</h2><div class="err">Owner data could not be loaded (' + esc(window.OWNER_ERROR) + ').</div></div>';
  if (!window.OWNER_DATA) return '<div class="card"><h2>Decisions, tasks &amp; notes</h2><div class="cs">Loading…</div></div>';
  return '<div class="ow-wrap">' +
    '<div class="sect"><h2>Decisions, tasks &amp; notes</h2><span>Moved from Ranger\'s Workspace. Owner only.</span></div>' +
    '<section class="chart"><h3>Decisions log (' + owItems('decision').length + ')</h3><div class="cs">Decision cards last updated Nov 28, 2026. All are marked needs revalidation; none is a current approval.</div>' + owDecisions() + '</section>' +
    '<details class="fold ow-sec"><summary>Morning Pulse</summary>' + owPulse() + '</details>' +
    '<section class="chart"><h3>Access owed (' + owItems('access').length + ')</h3>' + owAccess() + '</section>' +
    '<section class="chart"><h3>Whiteboard</h3><div class="cs">Default notes from the Workspace whiteboard. Edits made in a browser stayed in that browser; import them here if you copied them.</div>' + owWhiteboard() + '</section>' +
    '<div class="cs">Tasks are on <a href="#act" data-go="act">My priorities</a> (same list, with filters).</div>' +
  '</div>';
}

document.addEventListener('click', e => {
  if (e.target.closest('#ow-export')) {
    const data = {notes: owItems('whiteboard').map(n => n.content), edges: owItems('whiteboard_edge').map(n => n.content), exported_at: new Date().toISOString()};
    const blob = new Blob([JSON.stringify(data, null, 1)], {type: 'application/json'});
    const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = 'whiteboard-notes.json'; a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 1000);
  }
  if (e.target.closest('#ow-import')) {
    const t = document.getElementById('ow-import-text'), out = document.getElementById('ow-import-out');
    try {
      const j = JSON.parse(t.value);
      const notes = Array.isArray(j) ? j : (j.notes || []);
      out.textContent = 'Parsed ' + notes.length + ' notes:\n' + notes.map(n => '· ' + (typeof n === 'string' ? n : (n.text || ''))).join('\n') + '\nImport into the database is done by the morning agent; nothing was saved from this preview.';
    } catch (err) { out.textContent = 'Could not read that JSON: ' + err.message; }
  }
});
