// ops.js (2026-10-21, v4): Overview = current ops, ServiceTitan data only. Old Overview (profit goals, EBITDA, GM, TTM) moved to Finance.
// Loaded before app.js; uses app.js helpers at call time. Rollback: remove the <script src="ops.js"> line and restore PAGES in app.js (backups/20261021-1015).
const OPS = {
  wd(a, b) { let n = 0; for (let d = new Date(a); d <= b; d.setDate(d.getDate() + 1)) { const w = d.getDay(); if (w > 0 && w < 6) n++; } return n; },
  ctD() { return new Date(new Date().toLocaleString('en-US', {timeZone:TZ})); },
  iso(d) { return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; },
  r(n, d) { return d ? n / d : null; },
  p(v) { return v == null ? '–' : pct(v); },
  tag: k => `<span class="lab ${k === 'F' ? 'FACT' : 'ESTIMATE'}">${k}</span>`,
};
function opsPacing() {
  const n = OPS.ctD(), today = OPS.iso(n), rpd = kpi(1) || 21335, rd = S.rev_day || [];
  const m0 = new Date(n.getFullYear(), n.getMonth(), 1), mEnd = new Date(n.getFullYear(), n.getMonth() + 1, 0);
  const w0 = new Date(n); w0.setDate(n.getDate() - ((n.getDay() + 6) % 7));
  const yest = new Date(n); yest.setDate(n.getDate() - 1);
  const done = rd.filter(r => r.day < today);  // job costing loads once a day, so today is not in yet
  const sumFrom = s => sum(done.filter(r => r.day >= OPS.iso(s)), r => r.rev);
  const mtd = sumFrom(m0), wtd = sumFrom(w0);
  const mDays = OPS.wd(m0, yest), mAll = OPS.wd(m0, mEnd), wDays = w0 < n ? OPS.wd(w0, yest) : 0;
  const lastDay = last(done.filter(r => { const w = new Date(r.day + 'T12:00:00').getDay(); return w > 0 && w < 6; })) || {};
  return {rpd, mtd, wtd, mDays, mAll, wDays, mGoal:rpd * mAll, mGoalToDate:rpd * mDays, wGoalToDate:rpd * wDays, proj:mDays ? mtd / mDays * mAll : null, lastDay, asof:(last(rd) || {}).as_of};
}
function pageOvOps() {
  const P = opsPacing(), rd = (S.rev_day || []), cw = S.conv_wk || {}, tw30 = S.tech_window.find(r => r.window_days === 30) || {}, tw90 = S.tech_window.find(r => r.window_days === 90) || {};
  const cm = curMonth(), call = S.calls.find(r => r.month === cm) || {}, csr = S.csr.find(r => r.month === cm) || {}, tk = S.ticket30 || {}, eo = S.est_old || {};
  const callP = S.calls.filter(r => r.month < cm).slice(-1)[0] || {}, csrP = S.csr.filter(r => r.month < cm).slice(-1)[0] || {};
  const bw = (cw.by_week || []), lastFull = bw.filter(w => w.week < curWeek()).slice(-1)[0] || {};
  const st = (v, g, lo) => v == null ? 'n' : v >= g ? 'g' : v >= (lo ?? g * .9) ? 'y' : 'r';
  const tiles = [
    tile({cf:CF.st('ST 2469 job costing'), title:'Revenue per day (last full weekday)', val:P.lastDay.rev != null ? usd(P.lastDay.rev) : '–', st:st(P.lastDay.rev, P.rpd), label:'FACT', feed:'dash_job_costing', asof:P.asof,
      sub:`${P.lastDay.day ? md(P.lastDay.day) : ''} · ${P.lastDay.jobs || 0} invoiced jobs · goal ${usd(P.rpd)}/day (under review) · job revenue by invoice date`, src:'ST 2469', spark:rd.slice(-30).map(r => r.rev), goal:P.rpd}),
    tile({cf:CF.st('ST 2469 job costing'), title:'Month pacing', val:usd(P.mtd), st:st(P.mtd, P.mGoalToDate), label:'FACT', feed:'dash_job_costing', asof:P.asof,
      sub:`MTD through yesterday vs ${usd(P.mGoalToDate)} goal-to-date (${P.mDays} of ${P.mAll} weekdays) · run-rate <b>${P.proj ? usd(P.proj) : '–'}</b> ${OPS.tag('E')} vs ${usd(P.mGoal)} month goal`, src:'ST 2469'}),
    tile({cf:CF.st('ST 2469 job costing'), title:'Week pacing', val:usd(P.wtd), st:P.wDays ? st(P.wtd, P.wGoalToDate) : 'n', label:'FACT', feed:'dash_job_costing', asof:P.asof,
      sub:`Week to date (Mon–yesterday, ${P.wDays} weekday${P.wDays === 1 ? '' : 's'}) vs ${usd(P.wGoalToDate)} goal-to-date · ${usd(P.rpd * 5)}/week goal`, src:'ST 2469'}),
    (() => { const ts = (S.today && S.today.st) || {}, iv = ts.invoiced || {}, so = ts.sold || {}, py = ts.payments || {}, frac = Math.min(1, Math.max(0, (OPS.ctD().getHours() + OPS.ctD().getMinutes() / 60 - 7) / 10));
      return tile({cf:CF.st('ST invoices / estimates / payments APIs, pulled every 15 min'), title:'Day pacing (today so far)', val:iv.amt != null ? usd(iv.amt) : '–', st:iv.amt == null ? 'n' : st(iv.amt, P.rpd * frac, P.rpd * frac * .75), label:'FACT', feed:null, asof:ts.as_of,
      sub:`Invoiced today (${iv.n || 0} invoices, pre-tax) vs ${usd(P.rpd)}/day goal (${pct(iv.amt / P.rpd)}) · same weekday avg ${usd(iv.same_wd || 0)} · sold today ${usd(so.amt || 0)} (${so.n || 0}) · collected ${usd(py.amt || 0)} (${py.n || 0}) · jobs done ${(ts.jobs_completed || {}).n ?? '–'}, booked ${(ts.jobs_booked || {}).n ?? '–'}`, src:'ST API (live feed)'}); })(),
    tile({cf:CF.st('ST tech sales (report 325)'), title:'Close rate (30 days)', val:OPS.p(tw30.close_rate), st:st(tw30.close_rate, (kpi(10) || 35) / 100, .28), label:'FACT', feed:'dash_sales', asof:tw30.as_of,
      sub:`${tw30.opps || 0} sales opportunities · ${usd(tw30.sales || 0)} sold · 90-day ${OPS.p(tw90.close_rate)} · goal ${kpi(10) || 35}% · ${tw30.pf ? md(tw30.pf) + '–' + md(tw30.pt) : ''}`, src:'ST 325 tech sales'}),
    tile({cf:[85, 'Agent proxy, not ST report logic: completed real-opportunity jobs (Service BUs, excl. maintenance/install/recall) with a sold estimate ÷ all real opps.'], title:'Overall conversion (last full week)', val:OPS.p(OPS.r(lastFull.sold_jobs, lastFull.opps)), st:'n', label:'ESTIMATE', feed:null, asof:cw.as_of,
      sub:`${lastFull.sold_jobs || 0} of ${lastFull.opps || 0} real opps sold an estimate · week of ${lastFull.week ? md(lastFull.week) : '–'}`, src:'ST API jobs + estimates', spark:bw.map(w => OPS.r(w.sold_jobs, w.opps) * 100)}),
    tile({cf:CF.st('ST 2469 job costing'), title:'Service avg ticket (30 days)', val:tk.opp_avg ? usd(tk.opp_avg) : '–', st:!tk.opp_avg ? 'n' : tk.opp_avg >= (tk.opp_avg_p90 || 0) ? 'g' : 'y', label:'FACT', feed:'dash_job_costing', asof:tk.as_of,
      sub:`Nexstar opportunity avg · ${tk.opp_n || 0} jobs (completed service/maint/repair incl. $0; excl. recalls, estimates/walkthroughs, installs) · conv ${tk.conv != null ? pct(tk.conv) : '–'} · prior 90d ${tk.opp_avg_p90 ? usd(tk.opp_avg_p90) : '–'} (conv ${tk.conv_p90 != null ? pct(tk.conv_p90) : '–'})`, src:'ST 2469'}),
    tile({cf:CF.st('ST 2469 job costing'), title:'Average sale (walkthroughs/installs, 30 days)', val:tk.sale_avg ? usd(tk.sale_avg) : '–', st:!tk.sale_avg ? 'n' : tk.sale_avg >= (tk.sale_avg_p90 || 0) ? 'g' : 'y', label:'FACT', feed:'dash_job_costing', asof:tk.as_of,
      sub:`${tk.sale_n || 0} install jobs + estimate/walkthrough jobs billed > $0 (excl. recalls) · prior 90d ${tk.sale_avg_p90 ? usd(tk.sale_avg_p90) : '–'} (${tk.sale_n_p90 || 0})`, src:'ST 2469'}),
    tile({cf:CF.st('ST campaign calls (2246)'), title:'Calls this month', val:String(call.calls ?? '–'), st:call.calls ? (call.abandoned / call.calls > .15 ? 'r' : 'g') : 'n', label:'FACT', feed:'dash_marketing', asof:call.as_of,
      sub:`${call.booked ?? '–'} booked · ${call.calls ? pct(call.abandoned / call.calls) : '–'} abandoned (${call.abandoned ?? '–'}) · last month ${callP.calls ?? '–'} calls, ${callP.calls ? pct(callP.abandoned / callP.calls) : '–'} abandoned`, src:'ST 2246'}),
    tile({cf:CF.st('ST CSR report 2409'), title:'CSR booking rate (MTD)', val:csr.lead_calls ? pct(csr.booked / csr.lead_calls) : '–', st:csr.lead_calls ? st(csr.booked / csr.lead_calls, (kpi(9) || 40) / 100) : 'n', label:'FACT', feed:'dash_marketing', asof:csr.as_of,
      sub:`${csr.booked ?? '–'} booked of ${csr.lead_calls ?? '–'} lead calls · goal ${kpi(9) || 40}% · last month ${csrP.lead_calls ? pct(csrP.booked / csrP.lead_calls) : '–'}`, src:'ST 2409'}),
  ];
  const c30 = rd.filter(r => r.day < OPS.iso(OPS.ctD())).slice(-30);
  const ch = barChart({labels:c30.map(r => md(r.day)), vals:c30.map(r => r.rev), colors:c30.map(r => r.rev >= P.rpd ? C.teal : C.red), goal:P.rpd, goalLabel:'Goal ' + usdK(P.rpd) + '/day'});
  return `<div class="cols"><div class="left">
   ${section('Current ops (ServiceTitan only)', 'Revenue, pacing, sales and calls. Money trends from QuickBooks and the bank are on the Finance tab. F = straight from ServiceTitan · E = agent-derived.')}
   <div class="grid">${tiles.join('')}</div>
   ${chartBox('Revenue per day, last 30 days', `Job revenue by invoice date · teal = at/above ${usd(P.rpd)} goal · ${L('FACT')} ST 2469 · as of ${esc(ct(P.asof))}`, ch)}
   ${opsWeekly()}
   ${opsTechs()}
  </div>${right()}</div>`;
}
function opsWeekly() {
  const cw = S.conv_wk || {}, eo = S.est_old || {};
  if (cw.error) return `<div class="err">Weekly conversion measures unavailable (${esc(cw.error)}). Loader: /workspace/dash-loaders/load_conv_weekly.py</div>`;
  const wks = [...new Set((cw.by_trade || []).map(r => r.week))].sort(), cur = curWeek();
  const g = (w, t) => (cw.by_trade || []).find(r => r.week === w && r.trade === t) || {};
  const cell = (n, d) => d ? `${pct(n / d)}<span class="cs"> ${n}/${d}</span>` : '–';
  const hb = cw.hvac_big || [];
  const hdr = w => `${md(w)}${w === cur ? '*' : ''}`;
  const rows = [
    ['<b>HVAC $2.5K+ close rate</b> (estimates created that week; sold ÷ all) · goal 25%', w => { const x = hb.find(r => r.week === w) || {}; return cell(x.sold || 0, x.n || 0); }],
    ...['HVAC', 'Plumbing', 'Electrical'].map((t, i) => [`<b>${t}: jobs with estimate showing 3+ options</b> · goal ${[70, 50, 40][i]}%`, w => { const x = g(w, t); return cell(x.opt3 || 0, x.with_est || 0); }]),
    ...['HVAC', 'Plumbing', 'Electrical'].map((t, i) => [`<b>${t}: fee-only / $0 visits</b> (no sold est., ≤$219) · goal ≤${[20, 22, 25][i]}%`, w => { const x = g(w, t); return cell(x.fee || 0, x.opps || 0); }]),
    ...['HVAC', 'Plumbing', 'Electrical'].map((t, i) => [`<b>${t}: membership offer rate</b> (non-member real opps) · goal ${[90, 70, 70][i]}%`, w => { const x = g(w, t); return cell(x.offered || 0, x.nonmem || 0); }]),
  ];
  const tbl = `<div class="tw"><table><tr><th>Measure ${OPS.tag('E')}</th>${wks.map(w => `<th class="n">${hdr(w)}</th>`).join('')}</tr>${rows.map(([h, f]) => `<tr><td>${h}</td>${wks.map(w => `<td class="n">${f(w)}</td>`).join('')}</tr>`).join('')}</table></div>`;
  return `<div class="chart"><h3>Weekly conversion measures (from the Oct conversion research)</h3>
   <div class="cs">Weeks Mon–Sun CT; * = this week so far. ${OPS.tag('E')} agent proxies on ServiceTitan API data (GET only), not ST's own report logic. Recent $2.5K+ cohorts are still open, so their close rate will rise. Pulled ${esc(ct(cw.as_of))}.</div>${tbl}
   <div class="grid" style="margin-top:10px">${tile({cf:CF.st('ST open estimates (dash.open_estimates)'), title:'Open estimates older than 30 days', val:usd(eo.amt30 || 0), st:(eo.amt30_big || 0) > 600000 ? 'r' : 'g', label:'FACT', feed:'dash_sales', asof:eo.as_of,
      sub:`${eo.n30 || 0} estimates · $2.5K+: ${eo.n30_big || 0} / ${usd(eo.amt30_big || 0)} · goal: $2.5K+ under 100 and under $0.6M (E) · 31–90 days only: ${usd((S.est_age.find(b => b.bucket === '31-90') || {}).amt || 0)}`, src:'ST estimates'})}</div>
   <details class="fold"><summary>Definitions</summary><div class="cs" style="white-space:pre-wrap">${esc(cw.definitions || '')}</div></details></div>`;
}
function opsTechs() {
  const tc = (S.tech_card || []).filter(r => (r.sales_opportunities || 0) >= 5), tw = S.tech_window.find(r => r.window_days === 30) || {};
  const co = tw.close_rate || 0, avgSale = sum(tc, r => r.total_sales) / Math.max(1, sum(tc, r => (r.close_rate || 0) * (r.sales_opportunities || 0)));
  const arrow = (v, ref) => v == null || !ref ? '' : v >= ref * 1.1 ? ' <b style="color:#1f8a4c">▲</b>' : v <= ref * .9 ? ' <b style="color:#BE3A34">▼</b>' : '';
  const cv = S.conv_wk || {}, bt = cv.by_tech || [], tr = {};
  ['HVAC', 'Plumbing', 'Electrical'].forEach(t => { const rs = bt.filter(r => r.trade === t); tr[t] = {fee:OPS.r(sum(rs, r => r.fee), sum(rs, r => r.opps)), opt:OPS.r(sum(rs, r => r.opt3), sum(rs, r => r.with_est))}; });
  const t1 = table([{h:'Technician', f:r => `<b>${esc(r.technician)}</b>`}, {h:'Sold $ (30d) ' + L('FACT'), n:1, f:r => usd(r.total_sales || 0)}, {h:'Opps', n:1, f:r => r.sales_opportunities},
    {h:'Close rate', n:1, f:r => OPS.p(r.close_rate) + arrow(r.close_rate, co)}, {h:'Avg closed sale', n:1, f:r => (r.closed_avg_sale ? usd(r.closed_avg_sale) : '–') + arrow(r.closed_avg_sale, avgSale)}], tc);
  const t2 = table([{h:'Tech · trade', f:r => `<b>${esc(r.tech)}</b> <span class="cs">${r.trade}</span>`}, {h:'Real opps ' + L('ESTIMATE'), n:1, f:r => r.opps},
    {h:'Fee-only/$0', n:1, f:r => { const v = OPS.r(r.fee, r.opps), ref = tr[r.trade].fee; return OPS.p(v) + (v == null || ref == null ? '' : v <= ref * .9 ? ' <b style="color:#1f8a4c">▲</b>' : v >= ref * 1.1 ? ' <b style="color:#BE3A34">▼</b>' : ''); }},
    {h:'3+ options', n:1, f:r => OPS.p(OPS.r(r.opt3, r.with_est)) + arrow(OPS.r(r.opt3, r.with_est), tr[r.trade].opt)}, {h:'Memb. offer', n:1, f:r => OPS.p(OPS.r(r.offered, r.nonmem))}], bt);
  return `<div class="charts two">${chartBox('Technician scorecard: sales (30 days)', `▲/▼ = 10%+ above/below the company close rate ${OPS.p(co)} or the group's average closed sale · techs with 5+ opps · ${L('FACT')} ST 325 · ${esc(ct(tw.as_of))}`, t1)}
   ${chartBox('Technician scorecard: visit quality (last 28 days)', `▲ = better than the trade average, ▼ = worse (fee-only: lower is better) · techs with 5+ real opps · first-assigned tech · ${L('ESTIMATE')} ST API · ${esc(ct(cv.as_of))}`, t2)}</div>`;
}
// Finance v4: QBO profit trends + bank feed + AR + unsent
function finBank() {
  const b = S.bank_feed || {};
  if (b.error) return `<div class="err">Bank feed snapshot unavailable (${esc(b.error)}).</div>`;
  const cash = (b.accounts || []).filter(a => a.kind === 'cash'), loans = (b.accounts || []).filter(a => a.kind === 'loan');
  const t1 = table([{h:'Account', f:a => `<b>${esc(a.name)}</b> ··${esc(a.mask)}`}, {h:'Balance ' + L('FACT'), n:1, f:a => usd(a.balance)}], cash.concat(loans));
  const miss = (b.missing || []).map(m => `<div class="look" style="border-left-color:${C.amber}"><div class="lic" style="background:${C.amber}">?</div><div class="ltxt"><b>${esc(m.name)}: not linked in the bank feed</b><span>${esc(m.note)}</span></div></div>`).join('');
  return `<div class="charts two">${chartBox('Bank feed balances', `Plaid via Finance connector · bank as of ${esc(ct(b.as_of))} · ${esc(b.source || '')}`, t1)}<div class="chart"><h3>Accounts missing from the bank feed</h3>${miss || '<div class="cs">None.</div>'}</div></div>`;
}
function pageFinV4() {
  const r = right(), strip = h => h.replace('<div class="cols"><div class="left">', '').replace(`</div>${r}</div>`, '');
  return `<div class="cols"><div class="left">${section('Profit & financial trends', 'P&L / EBITDA from QuickBooks Online (closed months = F; later months are CFO Desk ESTIMATES until the books close). Revenue trends from ServiceTitan.')}
   ${strip(pageOv())}
   ${section('Bank feed', 'Live bank data (Plaid). Monthly bank in/out history comes from the CFO Desk 13-week cash file.')}${typeof cashFloorCard === 'function' ? cashFloorCard() : ''}${finBank()}
   ${section('Collections / AR', 'Money customers owe us, oldest first.')}${strip(pageAR())}
   ${section('Unsent invoices', 'Finished jobs with a balance that have not been emailed.')}${strip(pageUnsent())}</div>${r}</div>`;
}
