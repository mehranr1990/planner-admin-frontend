/* ============ Modules, routes, navigation ============ */
const MODS = {
  dashboard:{ n:'02', l:'Dashboard', ic:'home', g:'Home', p:'P1', home:'/dashboard' },
  users:{ n:'03', l:'Users', ic:'users', g:'Identity', p:'P1', home:'/users', tabs:[['Directory', '/users'], ['Bulk operations', '/users/bulk']] },
  workspaces:{ n:'04', l:'Workspaces', ic:'layers', g:'Identity', p:'P1', home:'/workspaces', tabs:[['Directory', '/workspaces'], ['Create Team or Company', '/workspaces/new']] },
  memberships:{ n:'05', l:'Memberships', ic:'branch', g:'Identity', p:'P1', home:'/memberships', tabs:[['Memberships', '/memberships'], ['Invitations', '/memberships/invitations']] },
  security:{ n:'06', l:'Security', ic:'shield', g:'Security', p:'P2', home:'/security', badge:'3', tabs:[['Overview', '/security'], ['User sessions', '/security/sessions'], ['Approvals', '/security/approvals'], ['Admin recovery', '/security/admin-recovery'], ['Alert rules', '/security/alerts']] },
  audit:{ n:'07', l:'Audit', ic:'list', g:'Security', p:'P2', home:'/audit', tabs:[['Events', '/audit'], ['Retention policy', '/audit/retention']] },
  privacy:{ n:'08', l:'Privacy & Retention', ic:'lock', g:'Security', p:'P2', home:'/privacy', tabs:[['Overview', '/privacy'], ['Requests', '/privacy/requests'], ['Exports', '/privacy/exports'], ['Deletions', '/privacy/deletions'], ['Policies', '/privacy/policies']] },
  health:{ n:'09', l:'System Health', ic:'server', g:'Operations', p:'P3', home:'/operations/health', tabs:[['Service health', '/operations/health'], ['Incidents', '/operations/health/incidents'], ['Alert policies', '/operations/health/alerts']] },
  jobs:{ n:'10', l:'Jobs', ic:'cpu', g:'Operations', p:'P3', home:'/operations/jobs', tabs:[['Queue', '/operations/jobs'], ['Schedules', '/operations/jobs/schedules'], ['History retention', '/operations/jobs/retention']] },
  storage:{ n:'11', l:'Storage', ic:'grid', g:'Operations', p:'P3', home:'/operations/storage', tabs:[['Overview', '/operations/storage'], ['Quotas', '/operations/storage/quotas'], ['Cleanup', '/operations/storage/cleanup'], ['Private-file access', '/operations/storage/files']] },
  backups:{ n:'12', l:'Backup & Restore', ic:'download', g:'Operations', p:'P3', home:'/operations/backups', tabs:[['Inventory', '/operations/backups'], ['Schedules & retention', '/operations/backups/schedules'], ['Restore control', '/operations/backups/restore']] },
  communications:{ n:'13', l:'Email & Push', ic:'mail', g:'Communication', p:'P4', home:'/communications', tabs:[['Overview', '/communications'], ['Compose', '/communications/compose'], ['Templates', '/communications/templates'], ['Deliveries', '/communications/deliveries'], ['Preferences', '/communications/preferences']] },
  support:{ n:'14', l:'Support', ic:'chat', g:'Communication', p:'P4', home:'/support', badge:'12', tabs:[['Ticket queue', '/support'], ['Queues & SLAs', '/support/queues'], ['Reports', '/support/reports']] },
  moderation:{ n:'15', l:'Moderation', ic:'flag', g:'Communication', p:'P4', home:'/moderation', badge:'7', tabs:[['Case queue', '/moderation'], ['Appeals', '/moderation/appeals'], ['Policies', '/moderation/policies']] },
  plans:{ n:'16', l:'Plans', ic:'tag', g:'Commerce', p:'P5', home:'/plans', tabs:[['Catalog', '/plans'], ['Add-ons', '/plans/add-ons'], ['Features & quotas', '/plans/features'], ['Audiences', '/plans/eligibility']] },
  subscriptions:{ n:'17', l:'Subscriptions', ic:'card', g:'Commerce', p:'P5', home:'/subscriptions', tabs:[['Directory', '/subscriptions'], ['Manual grant', '/subscriptions/grant'], ['Renewal & grace policies', '/subscriptions/policies']] },
  billing:{ n:'18', l:'Billing', ic:'dollar', g:'Commerce', p:'P5', home:'/billing', tabs:[['Overview', '/billing'], ['Invoices', '/billing/invoices'], ['Payments', '/billing/payments'], ['Refunds', '/billing/refunds'], ['Credits', '/billing/credits'], ['Promotions', '/billing/promotions'], ['Prices', '/billing/prices'], ['Reports', '/billing/reports'], ['Settings', '/billing/settings']] },
  flags:{ n:'19', l:'Feature Flags', ic:'toggle', g:'Configuration', p:'P6', home:'/feature-flags', tabs:[['Flags', '/feature-flags'], ['Evaluator', '/feature-flags/evaluator'], ['Rollouts', '/feature-flags/rollouts']] },
  config:{ n:'20', l:'Product Configuration', ic:'code', g:'Configuration', p:'P6', home:'/configuration', tabs:[['Catalog', '/configuration'], ['Change queue', '/configuration/changes']] },
  settings:{ n:'21', l:'Platform Settings', ic:'gear', g:'Configuration', p:'P6', home:'/settings', tabs:[['Categories', '/settings'], ['General', '/settings/general'], ['Maintenance', '/settings/maintenance'], ['Maintenance history', '/settings/maintenance/history'], ['Versions & approvals', '/settings/changes']] },
  analytics:{ n:'22', l:'Product Analytics', ic:'chart', g:'Insights', p:'P7', home:'/analytics', tabs:[['Overview', '/analytics'], ['Activity', '/analytics/activity'], ['Retention', '/analytics/retention'], ['Funnels', '/analytics/funnels'], ['Features', '/analytics/features'], ['Events & KPIs', '/analytics/events'], ['Revenue', '/analytics/revenue'], ['Reports', '/analytics/reports']] },
  operators:{ n:'01', l:'Admin operators', ic:'key', g:'Account', p:'P0', home:'/admin-operators' },
  account:{ n:'01', l:'My account', ic:'users', g:'Account', p:'P0', home:'/account/profile', tabs:[['Profile', '/account/profile'], ['Sessions', '/account/sessions'], ['Security', '/account/security']] }
};
const GROUPS = ['Home', 'Identity', 'Security', 'Operations', 'Communication', 'Commerce', 'Configuration', 'Insights'];
const ROUTES = [];
function route(path, def) { def.path = path; def.re = new RegExp('^' + path.replace(/\[(\w+)\]/g, '([^/]+)') + '$'); def.keys = (path.match(/\[(\w+)\]/g) || []).map(k => k.slice(1, -1)); ROUTES.push(def); }
const AV = { impl:['API implemented', 'ok'], partial:['Partially implemented', 'warn'], contract:['Contract only', 'info'], na:['UI ready · backend pending', ''], blocked:['Blocked', 'dng'] };

function parseHash() {
  const h = CURPATH; const [p, q] = h.split('?');
  const query = Object.fromEntries(new URLSearchParams(q || ''));
  for (const r of ROUTES) { const m = p.match(r.re); if (m) { const params = {}; r.keys.forEach((k, i) => params[k] = decodeURIComponent(m[i + 1])); return { r, params, query, path:p }; } }
  return { r:null, params:{}, query, path:p };
}

/* ============ Shell ============ */
function sidebar(active) {
  const items = GROUPS.map(g => `<span class="gl">${t(g)}</span>` + Object.entries(MODS).filter(([, m]) => m.g === g).map(([k, m]) => {
    const ok = canR({ mod:k }); const on = active === k;
    return `<a class="nav ${on ? 'on' : ''}" href="#${m.home}" ${on ? 'aria-current="page"' : ''} title="${esc(t(m.l))}${ok ? '' : ' — ' + esc(t('No permission'))}">${ic(m.ic)}<span class="f1">${t(m.l)}</span>${!ok ? ic('lock', 's lk') : m.badge ? `<span class="tag warn" style="padding:0 7px">${L(n(+m.badge))}</span>` : ''}</a>`;
  }).join('')).join('');
  return `<nav class="side ${S.navOpen ? 'open' : ''}" aria-label="${t('Platform Admin')}" id="side">
    <div class="brand"><span class="mk">${ic('cal')}</span><b>Mehran Planner<br><span class="sub" style="font-family:var(--f-ui);font-weight:500">${t('Platform Admin')}</span></b></div>
    ${items}
    <span class="gl">${t('Account')}</span>
    <a class="nav ${active === 'account' ? 'on' : ''}" href="#/account/profile">${ic('users')}<span class="f1">${t('My account')}</span></a>
    <a class="nav ${active === 'operators' ? 'on' : ''}" href="#/admin-operators">${ic('key')}<span class="f1">${t('Admin operators')}</span>${S.role !== 'SUPER_ADMIN' ? ic('lock', 's lk') : ''}</a>
    <a class="nav ${active === 'coverage' ? 'on' : ''}" href="#/_coverage">${ic('checkc')}<span class="f1">${t('Page coverage')}</span></a>
    <div class="who">${av('Mehran Raeeszade')}<div class="col" style="min-width:0"><b style="font-size:13px">Mehran R.</b><span class="sub">${t(S.role)}</span></div></div>
  </nav>`;
}
function topbar() {
  return `<div class="topbar">
    ${btn('Menu', { only:true, icon:'menu', v:'g', act:'navToggle', cls:'mtoggle' })}
    <div class="srch" role="search">${ic('search', 's')}<input class="in" type="search" placeholder="${t('Search users, workspaces, tickets, invoices by ID or name')}" aria-label="${t('Global scoped search')}" data-input="gsearch" value="${esc(P.gq || '')}">${P.gq ? searchResults() : ''}</div>
    <span class="f1"></span>
    <span class="tag info hide-sm" title="${t('Current environment')}">${ic('server', 's')}${t('Staging')}</span>
    <a class="tag ok hide-sm" href="#/operations/health" title="${t('API status — open System Health')}"><span class="dot"></span>${t('API operational')}</a>
    <span class="tag hide-sm" title="${t('Display timezone. API timestamps stay UTC.')}">${ic('clock', 's')}<span dir="ltr">Asia/Tehran · UTC+03:30</span></span>
    <span class="rel">${btn('Notifications', { only:true, icon:'bell', v:'g', act:'notifs' })}<span class="pill-n" style="position:absolute;top:-4px;inset-inline-end:-4px">${n(4)}</span></span>
    <span class="rel">${btn('Mehran R.', { sm:true, act:'umenu', icon:'users', cls:'ltrb' })}${P.umenu ? `<div class="menu" role="menu">
      <div style="padding:8px 10px" class="col"><b style="font-size:13px">Mehran Raeeszade</b><span class="sub">${t(S.role)} · ${t('session expires')} ${dt(ahead(410), 't')}</span></div><hr class="hr">
      <a class="mi" href="#/account/profile" role="menuitem">${ic('users', 's')}${t('Profile')}</a>
      <a class="mi" href="#/account/sessions" role="menuitem">${ic('mobile', 's')}${t('My sessions')}</a>
      <a class="mi" href="#/account/security" role="menuitem">${ic('shield', 's')}${t('MFA & security')}</a>
      <a class="mi" href="#/_support" role="menuitem">${ic('help', 's')}${t('Admin help & support')}</a><hr class="hr">
      <button class="mi" type="button" data-act="signout" role="menuitem">${ic('logout', 's flip')}${t('Sign out')}</button></div>` : ''}</span>
  </div>`;
}
function searchResults() {
  const q = P.gq.toLowerCase();
  const res = [].concat(DB.users.filter(u => (u.name + u.email + u.id).toLowerCase().includes(q)).slice(0, 4).map(u => ['users', u.name, u.id, '#/users/' + u.id]),
    DB.workspaces.filter(w => (w.name + w.id).toLowerCase().includes(q)).slice(0, 3).map(w => ['layers', w.name, w.type + ' · ' + w.id, '#/workspaces/' + w.id]),
    DB.tickets.filter(x => (x.subject + x.id).toLowerCase().includes(q)).slice(0, 2).map(x => ['chat', x.subject, x.id, '#/support/' + x.id]),
    DB.invoices.filter(x => x.id.toLowerCase().includes(q)).slice(0, 2).map(x => ['dollar', x.id, x.customer, '#/billing/invoices/' + x.id]));
  return `<div class="menu" style="inset-inline-start:0;inset-inline-end:auto;width:100%" role="listbox"><span class="sub" style="padding:6px 10px">${t('Metadata only · results limited to modules your role can open')}</span>${res.length ? res.map(r => `<a class="mi" href="${r[3]}">${ic(r[0], 's')}<span class="col"><b style="font-size:13px">${esc(r[1])}</b><span class="sub" dir="ltr" style="text-align:start">${esc(r[2])}</span></span></a>`).join('') : `<span class="sub" style="padding:10px">${t('No matching entities')}</span>`}</div>`;
}
const STATES = [['data', 'Data (default)'], ['loading', 'Loading'], ['empty', 'Empty'], ['partial', 'Partial / missing metric'], ['error', 'Server error 500'], ['401', 'Session expired 401'], ['403', 'Permission denied 403'], ['validation', 'Validation 422'], ['conflict', 'Revision conflict 409/412'], ['ratelimit', 'Rate-limited 429'], ['offline', 'Offline / network'], ['readonly', 'Read-only (maintenance)'], ['maint503', 'Maintenance 503 / restore'], ['pending', 'Pending approval'], ['scheduled', 'Scheduled'], ['na', 'Not connected (contract missing)']];
function reviewBar() {
  return `<div class="review" aria-label="${t('Design review controls')}"><span class="eyebrow">${t('Design review')}</span>
    ${seg([['en', 'EN'], ['fa', 'فا']], S.lang, 'setLang', 'Language')}
    ${seg([['dark', 'Dark'], ['light', 'Light']], S.theme, 'setTheme', 'Theme')}
    <label class="row" style="gap:6px">${t('Role')} ${sel(ROLES.map(r => [r, r]), S.role, { act:'setRole', label:'Operator role' })}</label>
    <label class="row" style="gap:6px">${t('State')} ${sel(STATES, S.st, { act:'setState', label:'Page state' })}</label>
    <label class="row" style="gap:6px">${t('Contracts')} ${sel([['design', 'Design: all actions'], ['live', 'Live snapshot: honest gaps']], S.contract, { act:'setContract', label:'Contract mode' })}</label>
    <span class="f1"></span><span class="tag demo">${ic('info', 's')}${t('Synthetic data · no requests are sent')}</span>
  </div>`;
}
function maintBanner() {
  if (S.maint === 'off') return '';
  const m = { notice:['info', 'Scheduled maintenance (Notice): 26 Nov, 02:00–04:00 Asia/Tehran (estimated). The client app will switch to Read-only at start.'],
    readonly:['warn', 'Read-only maintenance is active for the client app and admin mutations. Reads continue where the backend allows. Estimated completion 04:00 — advisory only.'],
    full:['dng', 'Full maintenance is active for the client app. Users see the localized holding page. Reopening requires a passing health check — it never happens automatically at the ETA.'] }[S.maint];
  return `<div class="banner ${m[0]}" role="status">${ic('alert', 's')}<span class="f1">${t(m[1])}</span>${go('Open control center', '#/settings/maintenance', { sm:true })}</div>`;
}
function bottomTabs(active) {
  return `<nav class="bt" aria-label="${t('Quick navigation')}">${[['dashboard', 'home', '/dashboard', 'Dashboard'], ['users', 'users', '/users', 'Users'], ['support', 'chat', '/support', 'Support'], ['billing', 'dollar', '/billing', 'Billing']].map(x => `<a href="#${x[2]}" class="${active === x[0] ? 'on' : ''}">${ic(x[1])}${t(x[3])}</a>`).join('')}<a href="javascript:void 0" data-act="navToggle">${ic('menu')}${t('More')}</a></nav>`;
}

/* ============ Page frame + state matrix ============ */
function crumbs(r, params) {
  const m = MODS[r.mod]; const parts = (m.g === m.l ? [] : [[t(m.g), null]]).concat([[t(m.l), '#' + m.home]]);
  (r.crumbs ? r.crumbs(params) : []).forEach(c => parts.push(c));
  if (r.path !== m.home) parts.push([r.title instanceof Function ? r.title(params) : t(r.title), null]);
  return `<nav class="crumbs" aria-label="${t('Breadcrumb')}">${parts.map((p, i) => (i ? ic('right', 's flip') : '') + (p[1] ? `<a href="${p[1]}">${p[0]}</a>` : `<span>${p[0]}</span>`)).join('')}</nav>`;
}
function frame(r, params, query) {
  const m = MODS[r.mod]; const title = r.title instanceof Function ? r.title(params) : t(r.title);
  const av = AV[r.av || 'na'];
  const head = `<header class="col" style="gap:6px">${crumbs(r, params)}
    <div class="row wrap" style="gap:10px;align-items:flex-start"><div class="col f1" style="min-width:260px;gap:4px">
      <div class="row wrap" style="gap:8px"><h1 class="h1">${title}</h1>${r.status ? r.status(params) : ''}</div>
      <p class="ph-purpose" style="margin:0">${t(r.purpose)}</p>
      <div class="metaline">${tag(`${t('Module')} ${m.n} · ${m.p}`, '')}<span class="tag ${av[1]}" title="${t('Server-contract availability for this page')}">${ic('hook', 's')}${t(av[0])}</span>${r.scope ? `<span>${t('Scope')}: ${t(r.scope)}</span>` : ''}${r.noUpdated ? '' : `<span>${ic('clock', 's')} ${t('Last updated')} ${dt(ago(3), 't')}</span>`}</div>
    </div><div class="row wrap" style="gap:8px">${r.noRefresh ? '' : btn('Refresh', { icon:'refresh', act:'refresh', sm:true })}${r.actions && S.st === 'data' || r.actions && ['partial', 'readonly', 'offline', 'pending', 'scheduled', 'validation', 'conflict'].includes(S.st) ? r.actions(params, query) : ''}</div></div></header>`;
  const tabs = m.tabs ? `<nav class="tabs" aria-label="${t(m.l)}">${m.tabs.map(([l, h]) => `<a href="#${h}" role="tab" aria-selected="${h === r.tabOf || h === r.path}" style="display:inline-block">${t(l)}</a>`).join('')}</nav>` : '';
  const perm = `<div class="metaline">${ic('lock', 's')}<span>${t('Required capability')}: <code class="mono" dir="ltr">${r.perm || 'admin.' + r.mod + '.read'}</code> · ${canW(r) ? t('you can view and act') : t('read-only for your role — actions are hidden or disabled')} · ${t('server enforcement is authoritative')}</span></div>`;
  return head + tabs + perm + stateBody(r, params, query);
}
function stateBody(r, params, query) {
  const content = () => r.render(params, query);
  const req = `<code class="mono" dir="ltr">${hid('req', 12)}</code>`;
  switch (S.st) {
    case 'loading': return `<div class="col" style="gap:16px" aria-busy="true" aria-live="polite"><span class="sr">${t('Loading')}</span><div class="grid g4">${range(4).map(() => `<div class="card kpi"><div class="col f1" style="gap:8px">${skel(24, '50%')}${skel(12, '80%')}</div></div>`).join('')}</div><div class="card" style="padding:18px;display:flex;flex-direction:column;gap:12px">${skel(18, 220)}${range(7).map(() => `<div class="row" style="gap:12px">${skel(14, 32)}${skel(14)}${skel(14, '30%')}${skel(14, 90)}</div>`).join('')}</div></div>`;
    case 'empty': return card({ body: empty(r.emptyIcon || 'inbox', r.emptyTitle || 'Nothing here yet', r.emptyText || 'No records exist for this scope yet, or the current filters match nothing. Clear filters to check which one applies.', `<div class="row" style="gap:8px">${btn('Clear filters', { act:'resetF' })}${r.emptyAction || ''}</div>`) });
    case 'error': return alertBox('danger', `<b>${t('The server could not load this page (500).')}</b> ${t('Nothing was changed. Request ID')} ${req}. ${t('Retry, or share the request ID with engineering.')}`, btn('Retry', { sm:true, act:'refresh', icon:'refresh' })) + `<div style="opacity:.35;pointer-events:none" aria-hidden="true">${skelGrid()}</div>`;
    case '401': return card({ body:`<div class="lockbox"><span class="ib" style="background:var(--infoSoft);color:var(--info)">${ic('clock', 'l')}</span><b class="h2">${t('Your admin session expired')}</b><span class="sub" style="max-width:460px">${t('We cleared the cached view. Sign in again with MFA to continue — you will return to this page. Unsaved changes were not submitted and nothing will be retried automatically.')}</span>${go('Sign in again', '#/auth/sign-in', { v:'p' })}</div>` });
    case '403': return deny(r);
    case 'validation': return alertBox('danger', `<b>${t('Validation failed (422).')}</b> ${t('2 fields need attention: “Expiry” must be in the future; “Reason” is required. Your input is kept.')}`) + content();
    case 'conflict': return alertBox('warning', `<b>${t('Someone else changed this record (409 revision conflict).')}</b> ${t('Your changes were not saved. Compare the current server state, then reapply.')}`, `${btn('Compare', { sm:true, act:'conflict' })}${btn('Refresh & reapply', { sm:true, v:'p', act:'refresh' })}`) + content();
    case 'ratelimit': return alertBox('warning', `<b>${t('Too many requests (429).')}</b> ${t('Try again in')} ${L('38s')}. ${t('Nothing was submitted twice.')}`, btn('Retry in 38s', { sm:true, dis:true })) + `<div style="opacity:.5">${content()}</div>`;
    case 'offline': return `<div class="banner dng" role="alert">${ic('alert', 's')}<span class="f1">${t('You are offline. Showing data cached at')} ${dt(ago(6), 't')}. ${t('Actions are paused and will not be retried automatically.')}</span>${btn('Check connection', { sm:true, act:'refresh' })}</div>` + content();
    case 'readonly': return `<div class="banner warn" role="status">${ic('lock', 's')}<span class="f1">${t('Read-only maintenance is active. You can view data; changes are disabled here and blocked by the server.')}</span>${go('Open control center', '#/settings/maintenance', { sm:true })}</div>` + content();
    case 'maint503': return maint503();
    case 'partial': return alertBox('warning', `<b>${t('Partial data.')}</b> ${t('3 of 5 sources responded. Metrics from missing sources are shown as Unavailable, never as zero.')}`, btn('Retry missing', { sm:true, act:'refresh' })) + content();
    case 'pending': return alertBox('info', `<b>${t('Waiting for second approval')}</b> · ${L('APR-2291')} · ${t('expires in')} ${L('3h 12m')} · ${t('Reviewer: not yet assigned. The related action is locked until a different operator approves.')}`, go('Open approvals', '#/security/approvals', { sm:true }), 'users') + content();
    case 'scheduled': return alertBox('info', `<b>${t('Scheduled change')}</b> · ${t('publishes')} ${dt(ahead(60 * 44))} · ${t('by')} Sara Ahmadi. ${t('Cancel or edit before it runs.')}`, btn('Cancel schedule', { sm:true, mut:true, act:'ok' }), 'clock') + content();
    case 'na': return naBlock(r);
    default: return content();
  }
}
const skelGrid = () => `<div class="grid g4">${range(4).map(() => `<div class="card kpi">${skel(40, '100%')}</div>`).join('')}</div>`;
function deny(r) {
  return card({ body:`<div class="lockbox"><span class="ib">${ic('lock', 'l')}</span><b class="h2">${t('You don’t have permission to open this page')}</b><span class="sub" style="max-width:480px">${t('The server returned 403 for capability')} <code class="mono" dir="ltr">${r ? (r.perm || 'admin.' + r.mod + '.read') : 'admin.*'}</code>. ${t('A Super Admin can grant it through the operator provisioning process. No data from this page was loaded.')}</span><div class="row" style="gap:8px">${go('Back to dashboard', '#/dashboard')}${go('Request access', '#/_support', { v:'g' })}</div></div>` });
}
function naBlock(r) {
  return card({ body:`<div class="lockbox"><span class="ib" style="background:var(--surface2);color:var(--muted)">${ic('hook', 'l')}</span><b class="h2">${t('Not connected yet')}</b><span class="sub" style="max-width:520px">${t('The backend contract for this page is not available in the current OpenAPI. The layout below is the approved design; no data is shown and no action can be submitted. The gap is logged for the backend handoff.')}</span><div class="code" style="max-width:520px;width:100%">${esc(`route: ${r.path}\nmodule: ${MODS[r.mod].n} ${MODS[r.mod].l} (${MODS[r.mod].p})\nrequired: ${r.perm || 'admin.' + r.mod + '.read'}\nstatus: not-available`)}</div>${go('View coverage matrix', '#/_coverage', { v:'g' })}</div>` });
}
function maint503() {
  return `<div class="card col" style="padding:32px;gap:14px;align-items:center;text-align:center"><span class="tag warn">${ic('alert', 's')}${t('Static fallback · served without the database')}</span><b class="h1">${t('Platform restore in progress')}</b><span class="t2" style="max-width:560px">${t('The admin API returned 503 because a controlled restore is running. Protected data is not accessible. This status page is served independently and refreshes every 60 seconds.')}</span>
  ${kv([['Mode', tag('Full', 'dng')], ['Started', dt(ago(48))], ['Estimated completion', `${dt(ahead(35), 't')} ${tag('advisory, not guaranteed', '')}`], ['Last status update', dt(ago(4), 't')], ['Health gate', tag('Waiting for DB integrity check', 'warn', true)]])}
  <div style="width:min(420px,100%)">${bar(62)}</div><div class="row" style="gap:8px">${btn('Check status now', { act:'refresh', icon:'refresh' })}${go('External status page', '#/_support', { v:'g', icon:'ext' })}</div></div>`;
}

/* ============ Render ============ */
function render() {
  const de = document.documentElement; de.setAttribute('data-theme', S.theme); de.dir = S.lang === 'fa' ? 'rtl' : 'ltr'; de.lang = S.lang;
  const { r, params, query, path } = parseHash();
  CUR = r ? Object.assign({}, r, { path }) : null;
  const root = document.getElementById('root');
  if (r && r.auth) { root.innerHTML = `<div class="authwrap"><div class="col" style="gap:12px;align-items:center;width:100%">${reviewBar()}${r.render(params, query)}</div></div>`; document.title = `${t(r.title)} · Mehran Planner Admin`; return; }
  let body;
  if (!r) body = notFound(path);
  else if (!canR(r)) body = `${crumbs(r, params)}<h1 class="h1">${r.title instanceof Function ? r.title(params) : t(r.title)}</h1>${deny(r)}`;
  else body = frame(r, params, query);
  root.innerHTML = `<a class="sr" href="#main" style="position:absolute">${t('Skip to content')}</a><div class="app">${sidebar(r ? r.mod : path === '/_coverage' ? 'coverage' : '')}<main class="main" id="main" tabindex="-1">${topbar()}${reviewBar()}${maintBanner()}${body}</main></div>${bottomTabs(r && r.mod)}`;
  document.title = `${r ? (r.title instanceof Function ? r.title(params).replace(/<[^>]+>/g, '') : t(r.title)) : '404'} · Mehran Planner Admin`;
}
function notFound(path) {
  return card({ body:`<div class="lockbox"><span class="ib" style="background:var(--surface2);color:var(--muted)">${ic('compass', 'l')}</span><b class="h1">404</b><b class="h2">${t('This admin page does not exist')}</b><span class="sub">${t('No route matches')} <code class="mono" dir="ltr">${esc(path)}</code>. ${t('It may have moved, or the link is mistyped.')}</span><div class="row" style="gap:8px">${go('Go to dashboard', '#/dashboard', { v:'p' })}${go('Open page coverage', '#/_coverage')}</div></div>` });
}

/* ============ Event delegation ============ */
document.addEventListener('click', e => {
  const tgo = e.target.closest('[data-act]');
  if (!e.target.closest('.rel') && P.umenu) { P.umenu = false; render(); }
  if (!tgo || tgo.disabled) return;
  const a = tgo.getAttribute('data-act'); if (!A[a]) { console.warn('no action', a); return; }
  if (tgo.tagName === 'A') e.preventDefault();
  A[a](tgo.getAttribute('data-arg'), tgo, e);
});
document.addEventListener('change', e => { const x = e.target.closest('[data-change]'); if (x && A[x.dataset.change]) A[x.dataset.change](x.dataset.arg ?? x.value, x, e); });
document.addEventListener('input', e => { const x = e.target.closest('[data-input]'); if (x && A[x.dataset.input]) A[x.dataset.input](x.value, x, e); });
document.addEventListener('keydown', e => {
  if (e.key === 'Escape' && document.querySelector('#ov .ov')) closeOv();
  if ((e.key === 'Enter' || e.key === ' ') && e.target.matches('th[data-act]')) { e.preventDefault(); e.target.click(); }
  if (e.key === 'Tab' && document.querySelector('#ov aside')) { const f = [...document.querySelectorAll('#ov aside button,#ov aside input,#ov aside select,#ov aside textarea,#ov aside a[href]')].filter(x => !x.disabled); if (!f.length) return; const first = f[0], last = f[f.length - 1]; if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); } else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); } }
});
let CURPATH = (location.hash.startsWith('#/') ? location.hash.slice(1) : '') || '/dashboard';
function nav(h) { CURPATH = String(h).replace(/^#/, '') || '/dashboard'; P = {}; S.navOpen = false; closeOv(); render(); window.scrollTo(0, 0); const m = document.getElementById('main'); m && m.focus({ preventScroll:true }); }
window.addEventListener('hashchange', () => { if (location.hash.startsWith('#/')) nav(location.hash); });
document.addEventListener('click', e => { const a = e.target.closest('a[href^="#/"]'); if (!a || a.getAttribute('data-act') || a.getAttribute('aria-disabled') === 'true') return; e.preventDefault(); nav(a.getAttribute('href')); }, true);

/* ============ Global actions ============ */
Object.assign(A, {
  closeOv, closeToast: () => { document.getElementById('toasts').innerHTML = ''; toast(t('Undone')); },
  setLang: v => { S.lang = v; render(); }, setTheme: v => { S.theme = v; render(); },
  setRole: v => { S.role = v; render(); }, setState: v => { S.st = v; render(); }, setContract: v => { S.contract = v; render(); },
  navToggle: () => { S.navOpen = !S.navOpen; render(); },
  umenu: () => { P.umenu = !P.umenu; render(); },
  gsearch: v => { P.gq = v; render(); const i = document.querySelector('[data-input=gsearch]'); i.focus(); i.setSelectionRange(v.length, v.length); },
  refresh: () => { const s = S.st; S.st = 'loading'; render(); setTimeout(() => { S.st = s === 'loading' || s === 'error' || s === 'offline' ? 'data' : s; render(); toast(t('Refreshed from server')); }, 650); },
  copy: v => { try { navigator.clipboard.writeText(v); } catch (e) {} toast(`${t('Copied')} ${L(esc(v))}`); },
  ok: (v) => toast(t(v || 'Saved as draft')),
  applyF: () => toast(t('Filters applied · URL updated · previous request canceled')),
  resetF: () => { if (S.st === 'empty') S.st = 'data'; P = {}; render(); toast(t('Filters cleared')); },
  nextPage: () => toast(t('Loaded next page with server cursor')),
  sort: k => { P.sort = k; render(); toast(t('Sorted on the server')); },
  ltab: v => { P.tab = v; render(); },
  selRow: (id, el) => { P.sel = P.sel || new Set(); el.checked ? P.sel.add(id) : P.sel.delete(id); render(); },
  selAll: (v, el) => { P.sel = new Set(el.checked ? [...document.querySelectorAll('[data-change=selRow]:not(:disabled)')].map(x => x.dataset.arg) : []); render(); },
  clearSel: () => { P.sel = new Set(); render(); },
  radio: (name, el) => { P[name] = el.value; render(); },
  pset: (arg) => { const [k, v] = arg.split(':'); P[k] = v; render(); },
  ptoggle: (k) => { P[k] = !P[k]; render(); },
  signout: () => { modal('Sign out', `<p style="margin:0">${t('End this admin session on this device? Your Planner (client) session is separate and is not affected.')}</p>`, `${btn('Cancel', { act:'closeOv' })}${btn('Sign out', { v:'p', act:'doSignout' })}`); },
  doSignout: () => { closeOv(); nav('#/auth/sign-in'); },
  conflict: () => drawer('Compare with current server state', `${alertBox('warning', t('Revision r47 on the server is newer than your r45.'))}${diff([['Display name', 'Atlas Studio', 'Atlas Studio GmbH'], ['Status', 'Active', 'Suspended'], ['Updated by', 'you (draft)', 'Reza Karimi · 2 min ago']], ['Field', 'Your version', 'Server now'])}`, `${btn('Discard mine', { act:'closeOv' })}${btn('Reapply on latest', { v:'p', act:'closeOv' })}`),
  notifs: () => drawer('Notifications', DB.notifs.map(x => `<a class="msg" href="${x[3]}" style="display:block;color:inherit;text-decoration:none"><div class="mh">${tag(x[0], x[1])}<span class="f1"></span>${rel(x[4])}</div>${t(x[2])}</a>`).join(''), btn('Mark all as read', { act:'closeOv' }))
});
