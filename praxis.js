'use strict';
// praxis.js (2026-12-29): Praxis Management page = this week's recommendations, all 16 KPIs vs Praxis target, per-manager initiatives.
// MANDATORY RULE: POSITIONAL ONLY — NO HUMAN NAMES ANYWHERE. Accountability is by Position Description (PD).
// All content below is rendered from the protected praxis_snapshot RPC after sign-in; nothing is stored in this file.
window.PRAXIS_DATA = null;
window.PRAXIS_ERROR = null;

const PX_POSITIONS = ['Contact Center Manager', 'Service Manager', 'Operations / Install Manager', 'Operations Support', 'Owner / Executive'];
const PX_COLOR_LABEL = {green: 'Meets Praxis target', amber: 'Below Praxis target', red: 'Praxis score 1–3', gray: 'Not scored'};

function pxStripN(v) { return String(v ?? '').replace(/\s*\(n=\d+\)/g, '').trim(); }
function pxDate(d) {
  if (!d) return '–';
  const x = new Date(String(d).length === 10 ? d + 'T12:00:00-06:00' : d);
  return x.toLocaleDateString('en-US', {timeZone: TZ, weekday: 'short', month: 'short', day: 'numeric', year: 'numeric'});
}
function pxTime(ts) {
  if (!ts) return '–';
  return new Date(ts).toLocaleString('en-US', {timeZone: TZ, weekday: 'short', month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit'}) + ' CT';
}
function pxCount(n, d, unit) {
  if (n === null || n === undefined || d === null || d === undefined) return '';
  return n + ' of ' + d + (unit ? ' ' + unit : '');
}

function pxRecCard(r, i) {
  const cites = (r.citations || []).map(c => '<li><b>' + esc(c.title) + ':</b> ' + esc(c.cite) + '</li>').join('');
  return '<article class="pm-rec">' +
    '<div class="pm-rec-n">' + (i + 1) + '</div>' +
    '<div class="pm-rec-b">' +
      '<p class="pm-action">' + esc(r.action) + '</p>' +
      '<dl class="pm-kv">' +
        '<div><dt>Owner</dt><dd>' + esc(r.owner) + (r.owner_status === 'proposed' ? ' <span class="pm-prop">owner proposed</span>' : '') + '</dd></div>' +
        '<div><dt>KPI it moves</dt><dd>' + esc(r.kpi) + '</dd></div>' +
        '<div><dt>Current vs target</dt><dd>' + esc(r.current) + '<br><span class="pm-target">Target: ' + esc(r.target) + '</span>' + (r.window ? '<br><span class="pm-win">Window: ' + esc(r.window) + '</span>' : '') + '</dd></div>' +
      '</dl>' +
      '<div class="pm-cites"><div class="pm-clab">Praxis program source</div><ul>' + cites + '</ul>' +
        (r.call_citation ? '<div class="pm-call">Coaching call: ' + esc(r.call_citation) + '</div>' : '') + '</div>' +
    '</div></article>';
}

function pxDetail(k, d) {
  const courses = (Array.isArray(k.course_refs) ? k.course_refs : []).map(c =>
    '<span class="px-course">Course ' + esc(c.id) + ' · ' + esc(c.title) + '</span>').join('');
  const counts = d ? [pxCount(d.num_7d, d.den_7d) ? '7-day: ' + pxCount(d.num_7d, d.den_7d) : '', pxCount(d.num_30d, d.den_30d) ? '30-day: ' + pxCount(d.num_30d, d.den_30d) : ''].filter(Boolean).join(' · ') : '';
  const coh = d && d.counts && d.counts.cohort_90d ? d.counts.cohort_90d : null;
  return '<details class="pm-det"><summary>Detail</summary><div class="pm-det-b">' +
    (k.plain_question ? '<div>' + esc(k.plain_question) + '</div>' : '') +
    (counts ? '<div>Counts — ' + esc(counts) + '</div>' : '') +
    (d && d.judged_window ? '<div>Judged on: ' + esc(d.judged_window) + '</div>' : '') +
    (coh ? '<div>90-day cohort: ' + esc(coh.sold) + ' of ' + esc(coh.opps) + ' opportunities sold' + (coh.rev_per_opp != null ? ', $' + Math.round(coh.rev_per_opp) + ' replacement revenue per opportunity' : '') + '</div>' : '') +
    (d && d.selling_tech ? '<div>' + esc(d.selling_tech.note) + '</div>' : '') +
    (d && d.proxy && d.proxy_label ? '<div>Proxy: ' + esc(d.proxy_label) + '</div>' : '') +
    '<div>Sheet status (vs This Month\'s Goal): ' + esc(k.status_label || '–') + (k.month_goal_label ? ' · This Month\'s Goal: ' + esc(k.month_goal_label) : '') + '</div>' +
    (k.plain_summary ? '<div>' + esc(pxStripN(k.plain_summary)) + '</div>' : '') +
    (courses ? '<div class="px-courses"><div class="px-clab">Praxis module to review:</div>' + courses + '</div>' : '') +
  '</div></details>';
}

function pxKpiRows(pd) {
  const det = {};
  (pd.kpi_detail || []).forEach(d => { det[d.kpi_key] = d; });
  return pd.kpis.map(k => {
    const d = det[k.kpi_key] || null;
    const color = d ? d.color : 'gray';
    const reason = d ? d.color_reason : 'no detail';
    const statusTxt = color === 'gray' ? 'Gray · ' + reason : PX_COLOR_LABEL[color] + (k.score_10 != null ? ' · ' + k.score_10 + '/10' : '');
    const wk = d && d.weekly_target_label ? '<div class="pm-weekly">' + esc(d.weekly_target_label) + (d.weekly_compare ? '<br>' + esc(d.weekly_compare) : '') + '</div>' : '';
    const proxy = d && d.proxy ? ' <span class="pm-proxy">proxy</span>' : '';
    return {k, d, color, statusTxt, wk, proxy};
  });
}

function pxKpis(pd) {
  const rows = pxKpiRows(pd);
  const table = '<div class="pm-tablewrap"><table class="pm-table"><thead><tr>' +
    '<th>KPI</th><th>Owner position</th><th>Current (7-day)</th><th>30-day</th><th>Praxis target</th><th>Status vs Praxis target</th><th>Trend</th></tr></thead><tbody>' +
    rows.map(r => '<tr class="pm-' + r.color + '">' +
      '<td><b>' + esc(r.k.kpi_name) + '</b>' + r.proxy + pxDetail(r.k, r.d) + '</td>' +
      '<td>' + esc(r.k.owner_pd) + '</td>' +
      '<td class="pm-v">' + esc(pxStripN(r.k.val_7d) || '–') + '</td>' +
      '<td class="pm-v">' + esc(pxStripN(r.k.val_30d) || '–') + '</td>' +
      '<td>' + esc(r.k.praxis_goal_label || '–') + (r.k.month_goal_label ? '<div class="pm-month">This month\'s goal: ' + esc(r.k.month_goal_label) + '</div>' : '') + r.wk + '</td>' +
      '<td><span class="pm-pill pm-' + r.color + '">' + esc(r.statusTxt) + '</span></td>' +
      '<td>' + esc(r.k.trend || '–') + '</td></tr>').join('') +
    '</tbody></table></div>';
  const cards = '<div class="pm-cards">' + rows.map(r => '<div class="pm-kcard pm-' + r.color + '">' +
      '<div class="pm-khead"><b>' + esc(r.k.kpi_name) + '</b>' + r.proxy + '<span class="pm-pill pm-' + r.color + '">' + esc(r.statusTxt) + '</span></div>' +
      '<div class="pm-kpd">' + esc(r.k.owner_pd) + '</div>' +
      '<div class="pm-knums"><div><span>7-day</span><b>' + esc(pxStripN(r.k.val_7d) || '–') + '</b></div><div><span>30-day</span><b>' + esc(pxStripN(r.k.val_30d) || '–') + '</b></div><div><span>Trend</span><b>' + esc(r.k.trend || '–') + '</b></div></div>' +
      '<div class="pm-ktarget">Praxis target: ' + esc(r.k.praxis_goal_label || '–') + (r.k.month_goal_label ? '<div class="pm-month">This month\'s goal: ' + esc(r.k.month_goal_label) + '</div>' : '') + r.wk + '</div>' +
      pxDetail(r.k, r.d) + '</div>').join('') + '</div>';
  return table + cards;
}

function pxBaseline(m) {
  const b = m && m.baseline_note;
  if (!b) return '';
  return '<details class="pm-det pm-base"><summary>Background baseline (labeled by definition)</summary><div class="pm-det-b"><div>' + esc(b.label) + '</div><ul>' +
    (b.items || []).map(x => '<li><b>' + esc(x.label) + ':</b> ' + esc(x.value) + ' <span class="pm-win">(' + esc(x.definition) + ')</span></li>').join('') +
    '</ul><div class="pm-win">Source: ' + esc(b.source || '') + '</div></div></details>';
}

function pxInitiatives(pd) {
  const inits = (pd.initiatives || []).slice();
  const today = new Date().toLocaleDateString('en-CA', {timeZone: TZ});
  const overdue = i => i.completion_date && i.completion_date < today && i.status !== 'done';
  const groups = PX_POSITIONS.concat(inits.map(i => i.owner_pd).filter(p => !PX_POSITIONS.includes(p)).filter((p, i, a) => a.indexOf(p) === i));
  const kpiName = key => ((pd.kpis || []).find(k => k.kpi_key === key) || {}).kpi_name || key;
  return groups.map(pos => {
    const list = inits.filter(i => i.owner_pd === pos).sort((a, b) => (overdue(b) ? 1 : 0) - (overdue(a) ? 1 : 0) || String(a.completion_date || '9999').localeCompare(String(b.completion_date || '9999')));
    return '<div class="pm-igroup"><h3>' + esc(pos) + '</h3>' + (list.length ? list.map(i =>
      '<div class="pm-init' + (overdue(i) ? ' pm-overdue' : '') + '">' +
        '<div class="pm-ititle">' + esc(i.title) + '</div>' +
        '<div class="pm-imeta">' +
          '<span>Owner: ' + esc(i.owner_pd) + (i.owner_status === 'proposed' ? ' <span class="pm-prop">proposed</span>' : '') + '</span>' +
          '<span>Status: ' + esc(i.status) + (overdue(i) ? ' · overdue' : '') + '</span>' +
          '<span>Completion: ' + esc(i.completion_date ? pxDate(i.completion_date) : 'not set') + ' <span class="' + (i.date_status === 'agreed' ? 'pm-agreed' : 'pm-prop') + '">' + esc(i.date_status === 'agreed' ? 'agreed' : 'proposed') + '</span></span>' +
          (i.kpi_keys && i.kpi_keys.length ? '<span>KPI: ' + esc(i.kpi_keys.map(kpiName).join('; ')) + '</span>' : '') +
        '</div>' +
        (i.completion_note ? '<div class="pm-win">' + esc(i.completion_note) + '</div>' : '') +
        (i.source_citation ? '<div class="pm-win">Source: ' + esc(i.source_citation) + '</div>' : '') +
      '</div>').join('') : '<div class="cs">No initiatives yet.</div>') + '</div>';
  }).join('');
}

function pagePraxis() {
  const pd = window.PRAXIS_DATA;
  if (window.PRAXIS_ERROR) {
    return '<div class="card"><h2>Praxis Management</h2><div class="err">Praxis data could not be loaded (' + esc(window.PRAXIS_ERROR) + '). It will retry in 5 minutes.</div></div>';
  }
  if (!pd || !Array.isArray(pd.kpis) || !pd.kpis.length) {
    return '<div class="card"><h2>Praxis Management</h2><div class="cs">Loading Praxis management data…</div></div>';
  }
  const m = pd.management || null;
  const recs = m && Array.isArray(m.recommendations) ? m.recommendations : [];
  const stale = m && (m.status === 'stale' || (m.as_of_date && pd.as_of && String(m.as_of_date) !== String(pd.as_of)));
  return '<div class="px-wrap pm-wrap">' +
    '<div class="px-hero pm-hero"><div><h2>Praxis Management <span class="pm-conf">Confidential</span></h2>' +
      '<p>Data as of <b>' + esc(pxDate(pd.as_of)) + '</b> · KPI refresh ' + esc(pxTime(pd.refreshed_at)) +
      ' · Recommendations ' + (m ? esc(pxTime(m.generated_at)) : 'not generated yet') + '</p>' +
      '<p class="pm-sub">What to manage this week, according to the Praxis program. Accountability by position. Suggestions only: nothing here is sent or changed in ServiceTitan.</p></div></div>' +

    '<section class="pm-sec" id="pm-recs"><h2 class="pm-h">1. This week\'s Praxis management recommendations</h2>' +
      (stale ? '<div class="banner warn">⚠ These recommendations are from an earlier run (' + esc(pxTime(m.generated_at)) + ')' + (m.stale_reason ? ': ' + esc(m.stale_reason) : '') + '. They were kept because today\'s check did not pass.</div>' : '') +
      (recs.length ? '<div class="pm-recs">' + recs.map(pxRecCard).join('') + '</div>' : '<div class="cs">No recommendations published yet.</div>') +
    '</section>' +

    '<section class="pm-sec" id="pm-kpis"><h2 class="pm-h">2. All ' + pd.kpis.length + ' KPIs <span class="pm-vs">colors vs Praxis target</span></h2>' +
      '<div class="pm-legend"><span class="pm-pill pm-green">Green = meets the Praxis target (10/10)</span><span class="pm-pill pm-amber">Amber = below target, score 4–9</span><span class="pm-pill pm-red">Red = score 1–3</span><span class="pm-pill pm-gray">Gray = proxy, missing or no Praxis scale</span></div>' +
      '<div class="cs">The team scorecard colors judge against This Month\'s Goal instead, so a KPI can be green there and amber here. Open Detail to see the sheet status.</div>' +
      pxKpis(pd) + pxBaseline(m) +
    '</section>' +

    '<section class="pm-sec" id="pm-init"><h2 class="pm-h">3. Per-manager initiatives with completion dates</h2>' +
      '<div class="cs">Dates not yet agreed with the manager are labeled <span class="pm-prop">proposed</span>. Overdue items sort first.</div>' +
      pxInitiatives(pd) +
    '</section>' +
  '</div>';
}

// ---------- Human-in-the-loop Fleet / P-Card CSV Uploader (Pinnacle Apex L2/L3 Fleet)
const APEX_COLS = [
  'tran_id','ref_number','auth_number','company_id','data_date','tran_date','post_date','purchase_time','tran_ts_local',
  'cardholder_name','card_last4','unit_code','card_kind','driver_id','driver_name','account_code1','merchant_name',
  'merchant_city','merchant_state','merchant_zip','merchant_addr','mcc','mcc_description','product_code',
  'product_description','price_per_gal','gallons','amount','merch_amount','discount_amount','net_fuel_amount','odometer'
];

function parseCsvText(text) {
  const rows = []; let row = [], cur = '', inQ = false;
  for (let i = 0; i < text.length; i++) {
    const ch = text[i], nx = text[i + 1];
    if (inQ) {
      if (ch === '"' && nx === '"') { cur += '"'; i++; }
      else if (ch === '"') inQ = false;
      else cur += ch;
    } else {
      if (ch === '"') inQ = true;
      else if (ch === ',') { row.push(cur); cur = ''; }
      else if (ch === '\n' || ch === '\r') {
        if (ch === '\r' && nx === '\n') i++;
        row.push(cur); cur = '';
        if (row.some(c => c.trim() !== '')) rows.push(row);
        row = [];
      } else cur += ch;
    }
  }
  if (cur !== '' || row.length) { row.push(cur); if (row.some(c => c.trim() !== '')) rows.push(row); }
  return rows;
}

function apexStr(v) { const x = String(v ?? '').trim(); return x ? x : null; }
function apexMoney(v) {
  const x = apexStr(v); if (!x) return null;
  const neg = x.startsWith('(') || x.startsWith('-');
  const num = x.replace(/[^0-9.]/g, '');
  if (!num) return null;
  return neg ? -parseFloat(num) : parseFloat(num);
}
function apexNum(v) { const x = apexStr(v); if (!x) return null; const n = Number(x); return isNaN(n) ? null : n; }
function apexDate(v) {
  const x = apexStr(v); if (!x) return null;
  const m = x.match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})$/);
  if (m) return m[3] + '-' + m[1].padStart(2, '0') + '-' + m[2].padStart(2, '0');
  if (/^\d{4}-\d{2}-\d{2}$/.test(x)) return x;
  return null;
}
function apexOdo(v) {
  const x = apexStr(v); if (!x || !/^\d+$/.test(x)) return null;
  const n = parseInt(x, 10); return n > 0 ? n : null;
}

function parseApexCsv(text) {
  const grid = parseCsvText(text.replace(/^\uFEFF/, ''));
  if (grid.length < 2) throw new Error('CSV has no data rows.');
  const hdr = grid[0].map(h => h.trim());
  const idx = name => hdr.indexOf(name);
  const g = (r, name) => { const i = idx(name); return i >= 0 ? r[i] : ''; };
  const out = [];
  for (let i = 1; i < grid.length; i++) {
    const r = grid[i];
    // Privacy: full "Account ID" column is NEVER read; only "Card Last 4" is kept.
    const ch = apexStr(g(r, 'Cardholder Name')) || '';
    const um = ch.toUpperCase().match(/\b([A-Z]{2}\d{2}-\d{2})\b/);
    const pt = apexStr(g(r, 'Purchase Time'));
    const td = apexDate(g(r, 'Tran Date'));
    let ts = null;
    if (td && pt && /^\d+$/.test(pt)) { const p = pt.padStart(4, '0'); ts = td + 'T' + p.slice(0, 2) + ':' + p.slice(2, 4) + ':00'; }
    const sign = (apexStr(g(r, 'Amount Sign Indicator')) || 'D').toUpperCase() === 'C' ? -1 : 1;
    const amt = apexMoney(g(r, 'Amount'));
    const tid = apexStr(g(r, 'Tran ID'));
    if (!tid || !td) continue;
    out.push({
      tran_id: tid, ref_number: apexStr(g(r, 'REF Number')), auth_number: apexStr(g(r, 'Auth Number')),
      company_id: apexStr(g(r, 'Company ID')), data_date: apexDate(g(r, 'Data Date')), tran_date: td,
      post_date: apexDate(g(r, 'Post Date')), purchase_time: pt, tran_ts_local: ts,
      cardholder_name: ch || null, card_last4: apexStr(g(r, 'Card Last 4')),
      unit_code: um ? um[1] : null, card_kind: um ? 'truck' : 'person',
      driver_id: apexStr(g(r, 'Driver ID')), driver_name: apexStr(g(r, 'Driver Name')),
      account_code1: apexStr(g(r, 'Account Code 1')), merchant_name: apexStr(g(r, 'Merchant Name')),
      merchant_city: apexStr(g(r, 'Merchant City')), merchant_state: apexStr(g(r, 'Merchant State')),
      merchant_zip: apexStr(g(r, 'Merchant ZIP')), merchant_addr: apexStr(g(r, 'Addr TX')),
      mcc: apexStr(g(r, 'MCC')), mcc_description: apexStr(g(r, 'MCC Description')),
      product_code: apexStr(g(r, 'Product Code')), product_description: apexStr(g(r, 'Product Description')),
      price_per_gal: apexNum(g(r, 'Price/Gal')), gallons: apexNum(g(r, 'Quantity')),
      amount: amt === null ? null : sign * amt, merch_amount: apexMoney(g(r, 'Mdse AM')),
      discount_amount: apexMoney(g(r, 'Dscn AM')), net_fuel_amount: apexMoney(g(r, 'NET Fuel AM')),
      odometer: apexOdo(g(r, 'Odometer'))
    });
  }
  return out;
}

function fleetUploadCard() {
  const f = feed('fleet_fuel');
  const note = (f && f.detail) ? f.detail : 'Manual CSV upload (Pinnacle Apex L2/L3 Fleet)';
  return '<div class="card fl-up">' +
    '<h3>📤 Upload Fleet / P-Card CSV (Manual Entry Point)</h3>' +
    '<div class="cs">' + esc(note) + ' · Idempotent on Tran ID · Full Account ID is stripped in-browser (only Card Last 4 is sent).</div>' +
    '<div class="fl-up-row">' +
      '<input type="file" id="fleet-csv-file" accept=".csv,text/csv">' +
      '<button type="button" class="pb" id="fleet-csv-btn">Upload to Fleet DB</button>' +
      '<span id="fleet-csv-msg" class="mini"></span>' +
    '</div>' +
  '</div>';
}

document.addEventListener('click', async e => {
  const btn = e.target.closest('#fleet-csv-btn');
  if (!btn) return;
  const inp = document.getElementById('fleet-csv-file');
  const msg = document.getElementById('fleet-csv-msg');
  if (!inp || !inp.files || !inp.files[0]) { if (msg) msg.textContent = 'Select a Pinnacle Apex CSV file first.'; return; }
  const file = inp.files[0];
  btn.disabled = true;
  if (msg) msg.textContent = 'Parsing CSV…';
  try {
    const text = await file.text();
    const recs = parseApexCsv(text);
    if (!recs.length) throw new Error('No valid Tran ID / Tran Date rows found in CSV.');
    let inserted = 0, lastRes = null;
    const CHUNK = 150;
    for (let i = 0; i < recs.length; i += CHUNK) {
      if (msg) msg.textContent = 'Uploading rows ' + (i + 1) + '–' + Math.min(i + CHUNK, recs.length) + ' of ' + recs.length + '…';
      lastRes = await rpc('fleet_ingest_fuel', { p_src: file.name, p_cols: APEX_COLS, p_rows: recs.slice(i, i + CHUNK) });
      inserted += Number((lastRes && lastRes.inserted) || 0);
    }
    if (msg) msg.textContent = 'Done ✓ ' + inserted + ' new rows added (' + ((lastRes && lastRes.total_rows) || '?') + ' total, through ' + ((lastRes && lastRes.max_tran_date) || 'latest') + ').';
    if (typeof load === 'function') setTimeout(load, 800);
  } catch (err) {
    if (msg) msg.textContent = 'Upload failed: ' + err.message;
  } finally {
    btn.disabled = false;
  }
});
