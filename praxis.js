'use strict';
// praxis.js (2026-12-24): Praxis S-10 Executive Scorecard + Fleet / P-Card CSV Uploader.
// MANDATORY RULE: POSITIONAL ONLY — NO HUMAN NAMES ANYWHERE. Accountability is by Position Description (PD).
window.PRAXIS_DATA = null;

const ROLE_LABELS = {
  executive: 'Owner / Executive',
  contact_center_mgr: 'Contact Center Manager',
  service_mgr: 'Service Manager',
  ops_mgr: 'Operations / Install Manager',
  tech: 'Field Technician',
};

function pxCard(k) {
  const bCls = k.bucket === 'fix_now' ? 'r' : (k.bucket === 'pat_on_back' ? 'g' : 'y');
  const scoreBadge = k.score_10 != null
    ? '<span class="px-score ' + bCls + '">Score ' + k.score_10 + '/10' + (k.month_goal_score ? ' · Goal ' + k.month_goal_score + '/10' : '') + '</span>'
    : '<span class="px-score n">' + esc(k.bucket === 'work_on' ? 'Watch / Proxy' : 'Live') + '</span>';
  const courses = (Array.isArray(k.course_refs) ? k.course_refs : []).map(c =>
    '<span class="px-course" title="Praxis S-10 TalentLMS Module">🎓 Course ' + esc(c.id) + ' · ' + esc(c.title) + '</span>'
  ).join('');
  return '<div class="px-card ' + bCls + '">' +
    '<div class="px-top">' +
      '<span class="px-pillar">' + esc(k.pillar) + '</span>' +
      '<span class="px-pd">PD: ' + esc(k.owner_pd) + '</span>' +
    '</div>' +
    '<div class="px-head">' +
      '<div><h3>' + esc(k.kpi_name) + '</h3><div class="px-q">' + esc(k.plain_question) + '</div></div>' +
      scoreBadge +
    '</div>' +
    '<div class="px-nums">' +
      '<div><span>7-Day</span><b>' + esc(k.val_7d || '–') + '</b></div>' +
      '<div><span>30-Day</span><b>' + esc(k.val_30d || '–') + '</b></div>' +
      '<div><span>This Month Goal</span><b>' + esc(k.month_goal_label || 'Track trend') + '</b></div>' +
      '<div><span>Praxis 10/10</span><b>' + esc(k.praxis_goal_label || '–') + '</b></div>' +
    '</div>' +
    '<div class="px-sum">' + esc(k.plain_summary) + '</div>' +
    (courses ? '<div class="px-courses"><div class="px-clab">Praxis Module to Review / Assign:</div>' + courses + '</div>' : '') +
  '</div>';
}

function pagePraxis() {
  const pd = window.PRAXIS_DATA;
  if (!pd || !Array.isArray(pd.kpis) || !pd.kpis.length) {
    return '<div class="card"><h2>🎯 Praxis S-10 Executive Scorecard</h2><div class="cs">Loading daily Praxis KPIs from Supabase…</div></div>';
  }
  const roleName = ROLE_LABELS[pd.role] || pd.role || 'Owner / Executive';
  const fix = pd.kpis.filter(k => k.bucket === 'fix_now');
  const work = pd.kpis.filter(k => k.bucket === 'work_on');
  const pat = pd.kpis.filter(k => k.bucket === 'pat_on_back');
  const top3 = fix.slice(0, 3);
  const restFix = fix.slice(3);

  return '<div class="px-wrap">' +
    '<div class="px-hero">' +
      '<div><h2>🎯 Praxis S-10 Daily Management Scorecard</h2>' +
      '<p>Systems &amp; processes only · Accountability by Position Description (PD) · As of <b>' + esc(pd.as_of || 'today') + '</b> · Refreshed ' + esc(ct(pd.refreshed_at)) + '</p></div>' +
      '<div class="px-meta"><span class="px-role">' + esc(roleName) + '</span>' +
      '<span class="px-cnt r">' + fix.length + ' Fix Now</span>' +
      '<span class="px-cnt y">' + work.length + ' Work On</span>' +
      '<span class="px-cnt g">' + pat.length + ' Pat on Back</span></div>' +
    '</div>' +

    '<div class="px-bucket">' +
      '<div class="px-bhead r"><h2>🔴 Fix This Now</h2><span>Top ' + top3.length + ' immediate process leaks (more than 1 notch below This Month\'s Stepping-Stone Goal)</span></div>' +
      '<div class="px-grid">' + top3.map(pxCard).join('') + '</div>' +
      (restFix.length ? '<details class="fold px-more"><summary>Show remaining ' + restFix.length + ' Fix-Now KPIs</summary><div class="px-grid" style="margin-top:10px">' + restFix.map(pxCard).join('') + '</div></details>' : '') +
    '</div>' +

    '<div class="px-bucket">' +
      '<div class="px-bhead y"><h2>🟡 Work On This</h2><span>One notch from goal, active proxies, and trend metrics</span></div>' +
      '<div class="px-grid">' + work.map(pxCard).join('') + '</div>' +
    '</div>' +

    '<div class="px-bucket">' +
      '<div class="px-bhead g"><h2>🟢 Pat the Team on the Back</h2><span>At or above Praxis goal — recognize the Position Descriptions &amp; Crews hitting 10/10</span></div>' +
      '<div class="px-grid">' + (pat.length ? pat.map(pxCard).join('') : '<div class="cs">No KPIs at Green yet — push one Work-On metric over the line this week.</div>') + '</div>' +
    '</div>' +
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
