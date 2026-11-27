'use strict';
/* ============ State ============ */
const S = { lang:'en', theme:'dark', role:'SUPER_ADMIN', st:'data', maint:'off', contract:'design', authed:true, navOpen:false, menu:null };
let P = {};            // per-page UI state, reset on navigation
let CUR = null;        // current route record
const A = {};          // action registry (data-act)
const FA = {};         // Persian dictionary (filled in fa.js)
const NOW = new Date('2026-11-24T06:10:00Z');
const TZ = 'Asia/Tehran';

/* ============ i18n & formatting ============ */
const t = s => (S.lang === 'fa' && FA[s]) || s;
const esc = s => String(s ?? '').replace(/[&<>"]/g, c => ({ '&':'&amp;', '<':'&lt;', '>':'&gt;', '"':'&quot;' }[c]));
const L = s => `<span dir="ltr">${s}</span>`;
const loc = () => S.lang === 'fa' ? 'fa-IR' : 'en-GB';
const n = (x, d = 0) => x == null ? '—' : new Intl.NumberFormat(loc(), { maximumFractionDigits: d, minimumFractionDigits: d }).format(x);
const pct = (x, d = 1) => L(n(x, d) + '%');
const money = (a, cur) => L(new Intl.NumberFormat(loc(), { style:'currency', currency:cur, currencyDisplay: cur==='IRR'?'code':'symbol', maximumFractionDigits: cur === 'IRR' ? 0 : 2, minimumFractionDigits: cur === 'IRR' ? 0 : 2 }).format(a));
const bytes = b => { const u = ['B','KB','MB','GB','TB']; let i = 0; while (b >= 1024 && i < 4) { b /= 1024; i++; } return L(n(b, b < 10 && i ? 1 : 0) + ' ' + u[i]); };
const ago = (mins) => new Date(NOW.getTime() - mins * 60000).toISOString();
const ahead = (mins) => new Date(NOW.getTime() + mins * 60000).toISOString();
function dt(iso, mode = 'dt') {
  if (!iso) return '—';
  const d = new Date(iso);
  const o = mode === 'd' ? { dateStyle:'medium' } : mode === 't' ? { timeStyle:'short' } : { dateStyle:'medium', timeStyle:'short' };
  const s = new Intl.DateTimeFormat(S.lang === 'fa' ? 'fa-IR-u-ca-persian' : 'en-GB', Object.assign({ timeZone: TZ }, o)).format(d);
  return `<time datetime="${iso}" title="${iso.replace('.000', '')} (UTC)">${s}</time>`;
}
function rel(iso) {
  const m = Math.round((NOW - new Date(iso)) / 60000), f = Math.abs(m);
  const rtf = new Intl.RelativeTimeFormat(loc(), { numeric:'auto' });
  const v = f < 60 ? rtf.format(-m, 'minute') : f < 1440 ? rtf.format(-Math.round(m / 60), 'hour') : rtf.format(-Math.round(m / 1440), 'day');
  return `<time datetime="${iso}" title="${iso} (UTC)">${v}</time>`;
}

/* ============ Seeded synthetic data helpers ============ */
let _seed = 7;
const rnd = () => { _seed = (_seed * 16807) % 2147483647; return (_seed - 1) / 2147483646; };
const ri = (a, b) => Math.floor(a + rnd() * (b - a + 1));
const pick = a => a[Math.floor(rnd() * a.length)];
const hid = (p, len = 8) => { const c = 'abcdefghjkmnpqrstuvwxyz23456789'; let s = ''; for (let i = 0; i < len; i++) s += c[Math.floor(rnd() * c.length)]; return p + '_' + s; };
const range = k => Array.from({ length:k }, (_, i) => i);

/* ============ Primitives (Ocean Glass classes) ============ */
const ic = (name, cls = '') => `<span class="ic i-${name} ${cls}" aria-hidden="true"></span>`;
function mutBlocked(o) {
  if (S.st === 'readonly' || S.maint === 'readonly') return t('Disabled: read-only maintenance is active. Server enforcement is authoritative.');
  if (S.st === 'offline') return t('Disabled while offline. Nothing will be retried automatically.');
  if (CUR && !canW(CUR)) return t('Your operator role cannot perform this action (server returns 403).');
  if (S.contract === 'live' && (o.gap || (CUR && CUR.av !== 'impl'))) return t('Not connected yet — backend contract pending. No request will be sent.');
  return '';
}
function btn(label, o = {}) {
  const v = { p:'p', g:'g', d:'d', s:'' }[o.v || 's'];
  let dis = o.dis, title = o.title || '';
  if (o.mut) { const why = mutBlocked(o); if (why) { dis = true; title = why; } }
  const a = o.href ? 'a' : 'button';
  return `<${a} ${o.href ? `href="${o.href}"` : 'type="button"'} class="btn ${v} ${o.sm ? 'sm' : ''} ${o.lg ? 'lg' : ''} ${o.only ? 'ic-only' : ''} ${o.cls || ''}" ${o.act ? `data-act="${o.act}"` : ''} ${o.arg != null ? `data-arg="${esc(o.arg)}"` : ''} ${dis ? (o.href ? 'aria-disabled="true"' : 'disabled') : ''} ${title ? `title="${esc(title)}"` : ''} ${o.only ? `aria-label="${esc(t(label))}"` : ''}>${o.icon ? ic(o.icon, o.sm ? 's' : '') : ''}${o.only ? '' : t(label)}</${a}>`;
}
const go = (label, href, o = {}) => btn(label, Object.assign({ href }, o));
const tag = (label, tone = '', dot) => `<span class="tag ${tone}">${dot ? '<span class="dot"></span>' : ''}${t(label)}</span>`;
const TONE = {
  active:'ok', verified:'ok', healthy:'ok', operational:'ok', published:'ok', paid:'ok', completed:'ok', succeeded:'ok', resolved:'ok', approved:'ok', sent:'ok', delivered:'ok', passed:'ok', enabled:'ok', accepted:'ok', confirmed:'ok', valid:'ok', on:'ok', closed:'', 'action taken':'ok', overturned:'info', upheld:'',
  suspended:'dng', failed:'dng', critical:'dng', denied:'dng', rejected:'dng', voided:'', blocked:'dng', down:'dng', outage:'dng', high:'dng', overdue:'dng', 'kill switch':'dng', bounced:'dng', expired:'', revoked:'', canceled:'', cancelled:'', dismissed:'', archived:'', superseded:'', inactive:'', off:'', disabled:'', draft:'',
  pending:'warn', 'pending approval':'warn', degraded:'warn', waiting:'warn', 'waiting for user':'warn', 'waiting for support':'warn', investigating:'warn', processing:'info', queued:'info', running:'info', scheduled:'info', issued:'info', open:'info', new:'info', triaged:'info', reopened:'warn', appealed:'warn', medium:'warn', low:'', retrying:'warn', partial:'warn', paused:'warn', unverified:'warn', 'in review':'warn', unavailable:'', monitoring:'info', acknowledged:'info', suppressed:'', 'not run':''
};
const st = s => tag(cap(s), TONE[String(s).toLowerCase()] ?? '', true);
const MM = { off:'Off', notice:'Notice', readonly:'Read-only', full:'Full' };
const cap = s => String(s).charAt(0).toUpperCase() + String(s).slice(1);
const idc = (id, href) => `<span class="idc">${href ? `<a href="${href}">${esc(id)}</a>` : esc(id)}<button class="copy" type="button" data-act="copy" data-arg="${esc(id)}" aria-label="${t('Copy ID')}" title="${t('Copy ID')}">${ic('copy', 's')}</button></span>`;
const av = name => `<span class="avatar" role="img" aria-label="${esc(name)}">${esc(name.split(/\s+/).map(s => s[0]).join('').slice(0, 2).toUpperCase())}</span>`;
const person = (name, sub, href) => `<span class="row" style="gap:10px">${av(name)}<span class="col" style="min-width:0"><b style="font-weight:600;font-size:13px">${href ? `<a href="${href}" style="color:inherit">${esc(name)}</a>` : esc(name)}</b>${sub ? `<span class="sub" dir="ltr" style="text-align:start">${esc(sub)}</span>` : ''}</span></span>`;
function card(o) {
  const head = (o.title || o.actions) ? `<div class="row sb wrap" style="gap:8px;${o.flush ? 'padding:16px 18px 12px' : ''}"><div class="col">${o.title ? `<b class="h2" style="font-size:15px">${t(o.title)}</b>` : ''}${o.sub ? `<span class="sub">${o.sub}</span>` : ''}</div>${o.actions ? `<div class="row wrap" style="gap:6px">${o.actions}</div>` : ''}</div>` : '';
  return `<section class="card col ${o.cls || ''}" style="padding:${o.flush ? 0 : (o.pad ?? 18)}px;gap:${o.flush ? 0 : 12}px;${o.style || ''}" ${o.id ? `id="${o.id}"` : ''}>${head}${o.body || ''}${o.foot ? `<div class="pager">${o.foot}</div>` : ''}</section>`;
}
function kpi(o) {
  const tone = o.trend === 'down' ? 'dng' : o.trend === 'flat' ? '' : o.trend === 'warn' ? 'warn' : 'ok';
  const inner = `${o.icon ? `<span class="ib">${ic(o.icon)}</span>` : ''}<div class="col" style="min-width:0">
    <span class="v num">${o.na ? t('Unavailable') : o.value}</span><span class="sub">${t(o.label)}</span>
    ${o.na ? `<span class="tag" style="align-self:flex-start;margin-top:4px">${ic('info', 's')}${t(o.na === true ? 'Source not connected' : o.na)}</span>` : o.delta ? `<span class="tag ${tone}" style="align-self:flex-start;margin-top:4px" dir="ltr">${o.delta}</span>` : ''}
    ${o.def ? `<span class="def">${t(o.def)}</span>` : ''}</div>`;
  return o.href ? `<a href="${o.href}" class="card kpi ${o.na ? 'na' : ''}" style="color:inherit;text-decoration:none">${inner}</a>` : `<div class="card kpi ${o.na ? 'na' : ''}">${inner}</div>`;
}
const kpis = (arr) => `<div class="grid g4">${arr.map(kpi).join('')}</div>`;
function alertBox(tone, html, action, icon) {
  const m = { success:['okSoft','ok','checkc'], warning:['warnSoft','warn','alert'], danger:['dngSoft','dng','alert'], info:['infoSoft','info','info'] }[tone];
  return `<div class="row wrap" role="${tone === 'danger' ? 'alert' : 'status'}" style="gap:10px;padding:12px 14px;border-radius:14px;background:var(--${m[0]});color:var(--${m[1]});font-size:13px">${ic(icon || m[2], 's')}<span class="f1" style="min-width:220px">${html}</span>${action || ''}</div>`;
}
const empty = (icon, title, desc, action) => `<div class="empty">${ic(icon || 'inbox', 'l mut')}<b>${t(title)}</b>${desc ? `<span class="sub" style="max-width:440px">${t(desc)}</span>` : ''}${action || ''}</div>`;
const skel = (h = 16, w = '100%') => `<div class="skel" aria-hidden="true" style="height:${h}px;width:${typeof w === 'number' ? w + 'px' : w}"></div>`;
const kv = pairs => `<dl class="kv">${pairs.filter(Boolean).map(([k, v]) => `<dt>${t(k)}</dt><dd>${v}</dd>`).join('')}</dl>`;
const tl = items => `<ol class="tl">${items.map(i => `<li><span class="pt ${i.tone || ''}"></span><div class="tt">${t(i.t)}</div><div class="tm">${i.m || ''}</div>${i.note ? `<div class="nt ${i.int ? 'int' : ''}">${i.int ? `<b>${t('Internal note')}</b> · ` : ''}${i.note}</div>` : ''}</li>`).join('')}</ol>`;
const diff = (rows, h = ['Field', 'Current', 'Proposed']) => `<div class="tw"><table class="diff"><thead><tr>${h.map(x => `<th>${t(x)}</th>`).join('')}</tr></thead><tbody>${rows.map(r => `<tr><td>${t(r[0])}</td><td><span class="o">${r[1]}</span></td><td><span class="n">${r[2]}</span></td></tr>`).join('')}</tbody></table></div>`;
const steps = (list, cur) => `<ol class="steps" style="list-style:none;padding:0;margin:0">${list.map((s, i) => `<li class="s ${i === cur ? 'on' : i < cur ? 'done' : ''}" ${i === cur ? 'aria-current="step"' : ''}><span class="n">${i < cur ? '✓' : n(i + 1)}</span>${t(s)}</li>`).join('')}</ol>`;
const chkl = items => `<ul class="chkl">${items.map(([ok, txt]) => `<li>${ic(ok === true ? 'checkc' : ok === 'w' ? 'alert' : ok === 'x' ? 'x' : 'clock', 's ' + (ok === true ? 'ok-c' : ok === 'w' ? 'warn-c' : ok === 'x' ? 'dng-c' : 'mut'))}<span>${t(txt)}</span></li>`).join('')}</ul>`;
const bar = (v, tone) => `<span class="bar" role="progressbar" aria-valuenow="${v}" aria-valuemin="0" aria-valuemax="100" style="display:block"><i style="width:${Math.max(0, Math.min(100, v))}%;${tone ? `background:var(--${tone})` : ''}"></i></span>`;

/* ============ Form controls ============ */
const field = (label, ctl, o = {}) => `<label class="fl ${o.cls || ''}" ${o.style ? `style="${o.style}"` : ''}><span>${t(label)}${o.req ? ' <span class="dng-c" aria-hidden="true">*</span>' : ''}${o.opt ? ` <span class="help">(${t('optional')})</span>` : ''}</span>${ctl}${o.err ? `<span class="help" style="color:var(--dng)">${t(o.err)}</span>` : o.help ? `<span class="help">${t(o.help)}</span>` : ''}</label>`;
const inp = (o = {}) => `<input class="in ${o.mono ? 'mono' : ''}" type="${o.type || 'text'}" ${o.ph ? `placeholder="${esc(t(o.ph))}"` : ''} ${o.v != null ? `value="${esc(o.v)}"` : ''} ${o.mono || o.ltr ? 'dir="ltr"' : ''} ${o.dis ? 'disabled' : ''} ${o.ro ? 'readonly' : ''} ${o.req ? 'required aria-required="true"' : ''} ${o.err ? 'aria-invalid="true"' : ''} ${o.name ? `name="${o.name}"` : ''} ${o.min != null ? `min="${o.min}"` : ''} ${o.max != null ? `max="${o.max}"` : ''} ${o.act ? `data-input="${o.act}"` : ''}>`;
const sel = (opts, v, o = {}) => `<select class="in" ${o.dis ? 'disabled' : ''} ${o.act ? `data-change="${o.act}"` : ''} ${o.name ? `name="${o.name}"` : ''} ${o.label ? `aria-label="${esc(t(o.label))}"` : ''}>${opts.map(x => { const val = Array.isArray(x) ? x[0] : x, lb = Array.isArray(x) ? x[1] : x; return `<option value="${esc(val)}" ${String(val) === String(v) ? 'selected' : ''}>${t(lb)}</option>`; }).join('')}</select>`;
const ta = (v = '', o = {}) => `<textarea class="in" rows="${o.rows || 3}" ${o.ph ? `placeholder="${esc(t(o.ph))}"` : ''} ${o.req ? 'required aria-required="true"' : ''} ${o.err ? 'aria-invalid="true"' : ''} ${o.name ? `name="${o.name}"` : ''} ${o.ltr ? 'dir="ltr"' : 'dir="auto"'}>${esc(v)}</textarea>`;
const sw = (label, on, o = {}) => `<label class="row" style="gap:8px;font-size:13px;cursor:pointer"><input type="checkbox" class="sw" ${on ? 'checked' : ''} ${o.dis ? 'disabled' : ''} ${o.act ? `data-change="${o.act}"` : ''}><span>${t(label)}</span></label>`;
const chk = (label, on, o = {}) => `<label class="row" style="gap:8px;font-size:13px;cursor:pointer;align-items:flex-start"><input type="checkbox" class="chk" style="margin-top:2px" ${on ? 'checked' : ''} ${o.dis ? 'disabled' : ''} ${o.name ? `name="${o.name}"` : ''} ${o.act ? `data-change="${o.act}"` : ''} ${o.arg != null ? `data-arg="${o.arg}"` : ''}><span>${t(label)}</span></label>`;
const radio = (name, opts, v) => `<div class="col" role="radiogroup" style="gap:8px">${opts.map(([val, lb, help]) => `<label class="row" style="gap:10px;align-items:flex-start;padding:10px 12px;border:1px solid ${val === v ? 'var(--primaryLine)' : 'var(--border)'};background:${val === v ? 'var(--primarySoft)' : 'transparent'};border-radius:var(--r-md);cursor:pointer"><input type="radio" name="${name}" value="${val}" ${val === v ? 'checked' : ''} data-change="radio" data-arg="${name}" style="margin-top:3px;accent-color:var(--primary)"><span class="col"><b style="font-size:13px">${t(lb)}</b>${help ? `<span class="sub">${t(help)}</span>` : ''}</span></label>`).join('')}</div>`;
const seg = (opts, v, act, label) => `<div class="seg" role="group" aria-label="${esc(t(label || ''))}">${opts.map(o => { const val = Array.isArray(o) ? o[0] : o, lb = Array.isArray(o) ? o[1] : o; return `<button type="button" aria-pressed="${String(val) === String(v)}" data-act="${act}" data-arg="${esc(val)}">${t(lb)}</button>`; }).join('')}</div>`;
const chips = (opts, vals, act) => `<div class="row wrap" style="gap:6px">${opts.map(o => { const val = Array.isArray(o) ? o[0] : o, lb = Array.isArray(o) ? o[1] : o; return `<button type="button" class="chip" aria-pressed="${vals.includes(val)}" data-act="${act}" data-arg="${esc(val)}">${t(lb)}</button>`; }).join('')}</div>`;
const ltabs = (opts, v, act = 'ltab') => `<div class="tabs" role="tablist">${opts.map(o => { const val = Array.isArray(o) ? o[0] : o, lb = Array.isArray(o) ? o[1] : o, cnt = Array.isArray(o) ? o[2] : null; return `<button type="button" role="tab" aria-selected="${val === v}" data-act="${act}" data-arg="${esc(val)}">${t(lb)}${cnt != null ? `<span class="tag" style="padding:0 7px;margin-inline-start:6px">${cnt}</span>` : ''}</button>`; }).join('')}</div>`;
const lt = (key, def) => P[key] ?? def;

/* ============ FilterBar / DataTable / Pager ============ */
function filterBar(fields, o = {}) {
  const q = fields.filter(f => f.v && f.v !== 'all').map(f => `${f.k}=${encodeURIComponent(f.v)}`).join('&');
  return `<div class="fbar" role="search">${fields.map(f => {
    if (f.t === 'search') return field(f.l || 'Search', `<span class="rel" style="display:block">${inp({ ph: f.ph, v: f.v })}</span>`, { cls: 'grow', help: f.help });
    if (f.t === 'date') return field(f.l || 'Date range', sel([['all', 'Any time'], ['today', 'Today'], ['7d', 'Last 7 days'], ['30d', 'Last 30 days'], ['90d', 'Last 90 days'], ['custom', 'Custom range…']], f.v || 'all'));
    return field(f.l, sel([['all', 'All']].concat(f.o), f.v || 'all'));
  }).join('')}<div class="row" style="gap:6px">${btn('Apply', { v:'p', sm:true, icon:'filter', act:'applyF' })}${btn('Reset', { sm:true, v:'g', act:'resetF' })}</div>${o.extra || ''}</div>
  <div class="qs">${ic('link', 's')}<span>${t('Filters are synced to the URL')}:</span><code dir="ltr" class="mono" style="font-size:11px">#${CUR ? CUR.path : ''}${q ? '?' + q : ''}</code></div>`;
}
function pager(total, o = {}) {
  const size = o.size || 25, shown = Math.min(size, total);
  return `<span>${total == null ? t('Cursor pagination') : `${t('Showing')} ${L(n(1) + '–' + n(shown))} ${t('of')} ${L(n(total))}`}${o.exact === false ? ` <span class="tag">${t('approximate count')}</span>` : ''}</span>
  <span class="row" style="gap:8px">${field('', sel([25, 50, 100], size, { label: 'Rows per page' }), { style:'flex-direction:row;align-items:center;min-width:0' })}${btn('Previous', { sm:true, icon:'left', cls:'', dis:true })}${btn('Next', { sm:true, icon:'right', act:'nextPage' })}</span>`;
}
function table(o) {
  const cols = o.cols, rows = o.rows || [];
  const sel = o.select ? P.sel || (P.sel = new Set()) : null;
  const head = `<tr>${sel ? `<th class="ck"><input type="checkbox" class="chk" aria-label="${t('Select all on this page')}" data-change="selAll"></th>` : ''}${cols.map(c => `<th class="${c.num ? 'r' : ''} ${c.sort ? 'sortable' : ''}" ${c.sort ? `aria-sort="${P.sort === c.k ? 'descending' : 'none'}" data-act="sort" data-arg="${c.k}" tabindex="0"` : ''}>${t(c.l)}${c.sort ? ' ' + ic('sort', 's') : ''}</th>`).join('')}${o.actions ? `<th class="r"><span class="sr">${t('Actions')}</span></th>` : ''}</tr>`;
  const body = rows.map((r, i) => `<tr class="${o.selId && o.selId === r.id ? 'sel' : ''}">${sel ? `<td class="ck"><input type="checkbox" class="chk" aria-label="${t('Select row')}" data-change="selRow" data-arg="${esc(r.id)}" ${sel.has(r.id) ? 'checked' : ''} ${r._dis ? 'disabled' : ''}></td>` : ''}${cols.map(c => `<td class="${c.num ? 'r num' : ''}">${c.r ? c.r(r, i) : esc(r[c.k])}</td>`).join('')}${o.actions ? `<td class="act">${o.actions(r)}</td>` : ''}</tr>`).join('');
  const mc = `<div class="mini-cards">${rows.map(r => `<div class="mc">${cols.slice(0, 5).map((c, j) => j === 0 ? `<div>${c.r ? c.r(r) : esc(r[c.k])}</div>` : `<div class="r2"><span>${t(c.l)}</span><span>${c.r ? c.r(r) : esc(r[c.k])}</span></div>`).join('')}${o.actions ? `<div class="row wrap" style="gap:6px">${o.actions(r)}</div>` : ''}</div>`).join('')}</div>`;
  const emp = rows.length ? '' : empty(o.emptyIcon || 'inbox', o.emptyTitle || 'No results match these filters', o.emptyText || 'Try widening the date range or clearing filters. If nothing exists yet, it will appear here once created.', btn('Clear filters', { sm:true, act:'resetF' }));
  return `<div class="tw cards ${o.flush ? 'flush' : ''}">${rows.length ? `<table class="tbl">${o.caption ? `<caption class="sr">${t(o.caption)}</caption>` : ''}<thead>${head}</thead><tbody>${body}</tbody></table>${mc}` : ''}${emp}</div>`;
}
function dtable(o) { // DataTable inside a card with optional filter bar, bulk bar and pager
  const selN = P.sel ? P.sel.size : 0;
  const bulkBar = o.select && selN ? `<div class="row wrap" style="gap:8px;padding:10px 14px;background:var(--primarySoft);border-block:1px solid var(--primaryLine)"><b>${L(n(selN))} ${t('selected')}</b><span class="f1"></span>${o.bulk || ''}${btn('Clear selection', { sm:true, v:'g', act:'clearSel' })}</div>` : '';
  return card({ flush:true, title:o.title, sub:o.sub, actions:o.tactions, body:(o.filters ? filterBar(o.filters, o) : '') + bulkBar + table(Object.assign({ flush:true }, o)), foot:o.nopager ? null : pager(o.total ?? (o.rows || []).length, o) });
}

/* ============ Charts (palette c1–c4, cfill) ============ */
function lineChart(o) {
  const W = 640, H = o.h || 200, pl = 44, pr = 12, pt = 12, pb = 26;
  const all = o.series.flatMap(s => s.data.filter(v => v != null)); const max = nice(Math.max(...all, 1) * 1.05), min = o.min ?? 0;
  const X = i => pl + i * (W - pl - pr) / Math.max(1, o.labels.length - 1), Y = v => pt + (H - pt - pb) * (1 - (v - min) / (max - min));
  const grid = range(5).map(k => { const v = min + (max - min) * k / 4; return `<line class="gx" x1="${pl}" x2="${W - pr}" y1="${Y(v)}" y2="${Y(v)}"/><text x="${pl - 6}" y="${Y(v) + 3}" text-anchor="end">${o.fmt ? o.fmt(v) : compact(v)}</text>`; }).join('');
  const step = Math.ceil(o.labels.length / 8);
  const xl = o.labels.map((l, i) => i % step === 0 ? `<text x="${X(i)}" y="${H - 8}" text-anchor="middle">${l}</text>` : '').join('');
  const paths = o.series.map((s, si) => {
    const segs = []; let cur = [];
    s.data.forEach((v, i) => { if (v == null) { if (cur.length) segs.push(cur); cur = []; } else cur.push([X(i), Y(v)]); }); if (cur.length) segs.push(cur);
    return segs.map(sg => `${si === 0 && o.area !== false ? `<path d="M${sg[0][0]},${Y(min)} ${sg.map(p => 'L' + p.join(',')).join(' ')} L${sg[sg.length - 1][0]},${Y(min)}Z" fill="var(--cfill)"/>` : ''}<path d="M${sg.map(p => p.join(',')).join(' L')}" fill="none" stroke="var(--${s.c || 'c' + (si + 1)})" stroke-width="2" ${s.dash ? 'stroke-dasharray="5 4"' : ''} stroke-linejoin="round" stroke-linecap="round"/>`).join('') + (s.data.some(v => v == null) ? '' : '');
  }).join('');
  const gaps = o.series[0].data.map((v, i) => v == null ? `<rect x="${X(i) - 4}" y="${pt}" width="8" height="${H - pt - pb}" fill="var(--warnSoft)"/>` : '').join('');
  return `<div class="chart-wrap col" style="gap:8px"><svg class="chart" viewBox="0 0 ${W} ${H}" role="img" aria-label="${esc(t(o.label || 'Chart'))}">${grid}${gaps}${paths}${xl}</svg>${legend(o.series)}${o.series[0].data.some(v => v == null) ? `<span class="sub">${ic('info', 's')} ${t('Shaded gaps = no data collected (shown as a gap, not zero).')}</span>` : ''}</div>`;
}
function barChart(o) {
  const W = 640, H = o.h || 200, pl = 44, pr = 8, pt = 10, pb = 26, k = o.series.length;
  const max = nice(Math.max(...o.labels.map((_, i) => o.stack ? o.series.reduce((a, s) => a + (s.data[i] || 0), 0) : Math.max(...o.series.map(s => s.data[i] || 0))), 1) * 1.05);
  const bw = (W - pl - pr) / o.labels.length, Y = v => pt + (H - pt - pb) * (1 - v / max);
  const grid = range(5).map(j => { const v = max * j / 4; return `<line class="gx" x1="${pl}" x2="${W - pr}" y1="${Y(v)}" y2="${Y(v)}"/><text x="${pl - 6}" y="${Y(v) + 3}" text-anchor="end">${compact(v)}</text>`; }).join('');
  const step = Math.ceil(o.labels.length / 12);
  const bars = o.labels.map((l, i) => { let acc = 0; return o.series.map((s, si) => { const v = s.data[i] || 0; const x = o.stack ? pl + i * bw + bw * .18 : pl + i * bw + bw * .15 + si * (bw * .7 / k); const w = o.stack ? bw * .64 : bw * .7 / k - 2; const y0 = Y(acc + v), hgt = Y(acc) - Y(acc + v); if (o.stack) acc += v; return `<rect x="${x}" y="${o.stack ? y0 : Y(v)}" width="${Math.max(2, w)}" height="${Math.max(0, o.stack ? hgt : Y(0) - Y(v))}" rx="3" fill="var(--${s.c || 'c' + (si + 1)})"><title>${esc(l)} · ${esc(t(s.name))}: ${v}</title></rect>`; }).join('') + (i % step === 0 ? `<text x="${pl + i * bw + bw / 2}" y="${H - 8}" text-anchor="middle">${l}</text>` : ''); }).join('');
  return `<div class="chart-wrap col" style="gap:8px"><svg class="chart" viewBox="0 0 ${W} ${H}" role="img" aria-label="${esc(t(o.label || 'Chart'))}">${grid}${bars}</svg>${k > 1 || o.legend ? legend(o.series) : ''}</div>`;
}
const nice = x => { const p = Math.pow(10, Math.floor(Math.log10(x))); for (const m of [1, 1.2, 1.5, 2, 2.5, 3, 4, 5, 6, 8, 10]) if (m * p >= x) return m * p; return x; };
const legend = series => `<div class="legend">${series.map((s, i) => `<span><i style="background:var(--${s.c || 'c' + (i + 1)})"></i>${t(s.name)}</span>`).join('')}</div>`;
const compact = v => new Intl.NumberFormat(loc(), { notation:'compact', maximumFractionDigits:1 }).format(v);
const hbars = (rows, c = 'c1') => { const max = Math.max(...rows.map(r => r[1]), 1); return `<div class="hb">${rows.map(r => `<span>${t(r[0])}</span><span class="tr"><i style="width:${r[1] / max * 100}%;background:var(--${r[3] || c})"></i></span><span class="num">${r[2] ?? L(n(r[1]))}</span>`).join('')}</div>`; };
const days = (k, step = 1) => range(k).map(i => { const d = new Date(NOW.getTime() - (k - 1 - i) * step * 86400000); return new Intl.DateTimeFormat(S.lang === 'fa' ? 'fa-IR-u-ca-persian' : 'en-GB', { day:'numeric', month:'short', timeZone:TZ }).format(d); });
const months = k => range(k).map(i => { const d = new Date(Date.UTC(2026, 10 - (k - 1 - i), 15)); return new Intl.DateTimeFormat(S.lang === 'fa' ? 'fa-IR-u-ca-persian' : 'en-GB', { month:'short', year:'2-digit', timeZone:TZ }).format(d); });
const series = (k, base, drift, noise) => { let v = base; return range(k).map(() => (v = Math.max(0, v + drift + (rnd() - .5) * noise), Math.round(v))); };

/* ============ Overlays: Drawer / Modal / Toast ============ */
let lastFocus = null;
function openOv(kind, title, body, footer, o = {}) {
  lastFocus = document.activeElement;
  document.getElementById('ov').innerHTML = `<div class="ov"><button class="scrim" type="button" aria-label="${t('Close')}" data-act="closeOv"></button><aside class="${kind} ${o.wide ? 'wide' : ''}" role="dialog" aria-modal="true" aria-label="${esc(t(title))}" style="display:flex;flex-direction:column">
  <div class="row" style="padding:16px 18px;border-bottom:1px solid var(--line);gap:10px"><b class="f1">${t(title)}</b>${btn('Close', { v:'g', sm:true, only:true, icon:'x', act:'closeOv' })}</div>
  <div class="col f1" style="padding:18px;gap:14px;overflow-y:auto">${body}</div>
  ${footer ? `<div class="row wrap" style="gap:8px;padding:14px 18px;border-top:1px solid var(--line);justify-content:flex-end">${footer}</div>` : ''}</aside></div>`;
  const f = document.querySelector('#ov aside input, #ov aside select, #ov aside textarea, #ov aside button'); f && f.focus();
}
const drawer = (title, body, footer, o) => openOv('drawer', title, body, footer, o);
const modal = (title, body, footer, o) => openOv('modal', title, body, footer, o);
function closeOv() { document.getElementById('ov').innerHTML = ''; lastFocus && lastFocus.focus && lastFocus.focus(); }
function toast(msg, tone, undo) {
  const host = document.getElementById('toasts'); host.innerHTML = '';
  const el = document.createElement('div'); el.className = 'toast'; el.setAttribute('role', 'status');
  el.innerHTML = `${ic(tone === 'danger' ? 'alert' : tone === 'info' ? 'clock' : 'checkc', 's')}<span>${msg}</span>${undo ? `<button type="button" class="btn g sm" style="color:#86F3E9" data-act="closeToast">${t('Undo')}</button>` : ''}`;
  el.querySelector('.ic').style.color = tone === 'danger' ? '#F7938A' : tone === 'info' ? '#7CC3EE' : '#5DF2E6';
  host.appendChild(el); clearTimeout(toast._t); toast._t = setTimeout(() => { host.innerHTML = ''; }, 3600);
}

/* ============ ReasonDialog + SensitiveActionConfirm + AsyncActionState (§3.1) ============ */
let FLOW = null;
function flow(o) {
  FLOW = o;
  const rev = 'r' + ri(20, 90);
  const body = `
  ${o.lead ? `<p class="t2" style="margin:0;font-size:13px">${t(o.lead)}</p>` : ''}
  <div class="well" style="padding:12px 14px">${kv([['Target', o.target]].concat(o.current || []))}</div>
  ${o.impact ? alertBox('warning', `<b>${t('What will change')}</b><ul style="margin:6px 0 0;padding-inline-start:18px">${o.impact.map(x => `<li>${t(x)}</li>`).join('')}</ul>`) : ''}
  ${o.diff ? diff(o.diff) : ''}
  ${o.fields || ''}
  ${o.noReason ? '' : field(o.publicReason === false ? 'Reason (internal, audited)' : 'Public reason (visible to the affected user)', ta('', { req:true, name:'reason', ph:'Explain what happened and what the user can do next' }), { req:true })}
  ${o.internal !== false && !o.noReason ? field('Internal note (operators only)', ta('', { name:'note', rows:2 }), { opt:true }) : ''}
  ${o.confirmText ? field(`${t('Type')} ${L('<b>' + esc(o.confirmText) + '</b>')} ${t('to confirm the exact target')}`, inp({ mono:true, name:'confirm', ph:o.confirmText }), { req:true }) : ''}
  <div class="row wrap metaline" style="gap:8px">${ic('refresh', 's')}<span>${t('Preflight revision')} <code class="mono" dir="ltr">${rev}</code> · ${t('fetched from server just now')}</span><span class="f1"></span><span>${t('Idempotency key')} <code class="mono" dir="ltr">${hid('idem', 10)}</code></span></div>
  ${o.mfa ? `<div class="well col" style="padding:12px 14px;gap:8px"><b class="row" style="gap:8px">${ic('shield', 's acc-c')}${t('Recent MFA required')}</b><span class="sub">${t('The server issued a fresh challenge for this action. Enter the 6-digit code from your authenticator. The code is never stored or logged by this app.')}</span><div class="otp">${range(6).map(() => `<input class="in" inputmode="numeric" maxlength="1" aria-label="${t('Digit')}">`).join('')}</div></div>` : ''}
  ${o.approval ? alertBox('info', t('Second-operator approval required. After you submit, the action stays “Pending approval” until a different reviewer approves it. You cannot approve your own request.'), '', 'users') : ''}
  <div id="flowerr"></div>`;
  modal(o.title, body, `${btn('Cancel', { act:'closeOv' })}${btn(o.confirm || 'Confirm', { v:o.danger ? 'd' : 'p', act:'flowGo', icon:o.icon })}`);
}
A.flowGo = (arg, el) => {
  const r = document.querySelector('#ov [name=reason]'); const c = document.querySelector('#ov [name=confirm]');
  const errs = [];
  if (r && !r.value.trim()) { r.setAttribute('aria-invalid', 'true'); errs.push(t('A reason is required.')); }
  if (c && c.value.trim() !== FLOW.confirmText) { c.setAttribute('aria-invalid', 'true'); errs.push(t('Confirmation text does not match the target.')); }
  if (FLOW.mfa && [...document.querySelectorAll('#ov .otp input')].some(i => !i.value)) errs.push(t('Enter the full 6-digit MFA code.'));
  if (errs.length) { document.getElementById('flowerr').innerHTML = alertBox('danger', `${t('Fix these before submitting')}: ${errs.join(' ')}`); return; }
  el.disabled = true; el.innerHTML = ic('refresh', 's') + t('Submitting… waiting for server'); el.setAttribute('aria-busy', 'true');
  setTimeout(() => {
    closeOv();
    const ref = FLOW.approval ? 'APR-' + ri(2300, 2999) : 'AUD-' + ri(100000, 999999);
    toast(FLOW.approval ? `${t('Pending approval')} · ${L(ref)} · ${t('nothing changes until a second reviewer approves')}` : FLOW.queued ? `${t('Queued, not completed')} · ${L(ref)} · ${t('track progress in Jobs')}` : `${t(FLOW.done || 'Server confirmed')} · ${t('Audit')} ${L(ref)}`, FLOW.approval || FLOW.queued ? 'info' : '');
    FLOW.after && FLOW.after();
  }, 900);
};

/* ============ Permissions (presentation only; server is authoritative) ============ */
const ROLES = ['SUPER_ADMIN', 'SUPPORT', 'SECURITY_REVIEWER', 'BILLING_MANAGER', 'MODERATOR'];
const PERM = {
  SUPPORT:            { account:'w', dashboard:'r', users:'w', workspaces:'r', memberships:'r', support:'w', communications:'r' },
  SECURITY_REVIEWER:  { account:'w', dashboard:'r', users:'r', workspaces:'r', memberships:'r', security:'w', audit:'w', privacy:'w', health:'r', jobs:'r', storage:'r', backups:'r' },
  BILLING_MANAGER:    { account:'w', dashboard:'r', plans:'w', subscriptions:'w', billing:'w', analytics:'r', users:'r', workspaces:'r' },
  MODERATOR:          { account:'w', dashboard:'r', users:'r', moderation:'w' }
};
const canR = r => !r.only || r.only === S.role ? (S.role === 'SUPER_ADMIN' || !!(PERM[S.role] || {})[r.mod]) : false;
const canW = r => S.role === 'SUPER_ADMIN' || (PERM[S.role] || {})[r.mod] === 'w';
