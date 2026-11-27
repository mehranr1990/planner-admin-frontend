/* ============ Synthetic data (clearly fictional; deterministic seed) ============ */
const FIRST = ['Sara', 'Reza', 'Niloufar', 'Daniel', 'Amir', 'Leila', 'Jonas', 'Maryam', 'Omid', 'Elena', 'Kaveh', 'Hannah', 'Parisa', 'Lukas', 'Arash', 'Mina', 'Sofia', 'Babak', 'Yasmin', 'Tomas', 'Shirin', 'Marco', 'Golnaz', 'Felix', 'Darya', 'Nima', 'Clara', 'Farhad', 'Ava', 'Pedram'];
const LAST = ['Ahmadi', 'Karimi', 'Rahimi', 'Weber', 'Hosseini', 'Moradi', 'Berg', 'Tehrani', 'Farahani', 'Rossi', 'Jafari', 'Schmidt', 'Navabi', 'Novak', 'Kazemi', 'Sadeghi', 'Lindqvist', 'Rostami', 'Bauer', 'Ebrahimi'];
const DOMAINS = ['example.com', 'example.org', 'mail.example.net', 'studio.example', 'example.ir'];
const DB = { users:[], workspaces:[], members:[], invites:[], tickets:[], invoices:[], payments:[], subs:[] };
(function seed() {
  for (let i = 0; i < 48; i++) {
    const f = FIRST[i % FIRST.length], l = LAST[(i * 7) % LAST.length];
    const status = i % 13 === 4 ? 'suspended' : i % 9 === 2 ? 'inactive' : 'active';
    DB.users.push({ id:hid('usr'), name:`${f} ${l}`, email:`${f.toLowerCase()}.${l.toLowerCase()}${i > 29 ? i : ''}@${DOMAINS[i % 5]}`, status, verified:i % 7 !== 3, created:ago(ri(60, 60 * 24 * 400)), last:ago(ri(5, 60 * 24 * 20)), sessions:status === 'active' ? ri(1, 4) : 0, ws:ri(1, 4), locale:i % 3 ? 'fa-IR' : 'en-GB' });
  }
  const WN = ['Atlas Studio', 'Nikan Logistics', 'Parvaz Design Co.', 'Green Leaf Bakery', 'Kian Health', 'Orbit Labs', 'Sepid Architecture', 'Blue Harbor Media', 'Darya Analytics', 'Tabriz Textiles', 'Nordlicht GmbH', 'Mehr School', 'Pars Robotics', 'Lumen Events', 'Shahr Legal', 'Alborz Outdoor', 'Cedar Finance', 'Golden Gate Tours', 'Zagros Mining', 'Rumi Books'];
  WN.forEach((nm, i) => {
    const type = i % 4 === 0 ? 'Company' : i % 4 === 1 ? 'Team' : i % 4 === 2 ? 'Personal' : 'Team';
    const own = DB.users[(i * 5) % 48];
    DB.workspaces.push({ id:hid(type === 'Company' ? 'cmp' : type === 'Team' ? 'tm' : 'prs'), name:type === 'Personal' ? `${own.name} (Personal)` : nm, type, owner:own, status:i === 6 ? 'suspended' : 'active', members:type === 'Personal' ? 1 : ri(3, 140), invites:type === 'Personal' ? 0 : ri(0, 9), created:ago(ri(1000, 60 * 24 * 500)), storage:ri(80, 9000) * 1048576 * 3 });
    if (type === 'Company') ['Marketing', 'Engineering', 'Operations'].slice(0, ri(2, 3)).forEach(tn => DB.workspaces.push({ id:hid('tm'), name:`${tn} · ${nm}`, type:'Team', parent:nm, logical:true, owner:own, status:'active', members:ri(3, 30), invites:ri(0, 4), created:ago(ri(1000, 60 * 24 * 300)), storage:ri(40, 2000) * 1048576 }));
  });
  DB.workspaces.forEach(w => { const k = Math.min(w.members, 6); for (let j = 0; j < k; j++) { const u = j === 0 ? w.owner : DB.users[ri(0, 47)]; DB.members.push({ id:hid('mbr'), user:u, ws:w, role:j === 0 ? 'Owner' : pick(['Admin', 'Member', 'Member', 'Member']), state:j === 5 ? 'suspended' : 'active', joined:ago(ri(500, 60 * 24 * 300)) }); } });
  for (let i = 0; i < 26; i++) { const w = DB.workspaces.filter(x => x.type !== 'Personal')[i % 20]; DB.invites.push({ id:hid('inv'), email:`${pick(FIRST).toLowerCase()}.${pick(LAST).toLowerCase()}@${pick(DOMAINS)}`, ws:w, issuer:w.owner, role:pick(['Member', 'Member', 'Admin']), gen:ri(1, 3), status:pick(['pending', 'pending', 'pending', 'expired', 'canceled', 'accepted']), sent:ago(ri(100, 60 * 24 * 20)), expires:ahead(ri(-3000, 60 * 24 * 7)), delivery:pick(['delivered', 'delivered', 'queued', 'bounced', 'unavailable']) }); }
  const SUBJ = ['Cannot invite new member to Team', 'Calendar sync stopped after update', 'Request invoice in company name', 'Account locked after password reset', 'How do I move tasks between Workspaces?', 'Duplicate charge on bank transfer', 'Persian date shows wrong month', 'Need data export for audit', 'Workspace owner left the company', 'Push notifications not arriving', 'Reminder emails go to spam', 'Want to upgrade Team plan', 'Shared board is read-only', 'Recurring task created twice', 'Cannot attach PDF to task', 'Delete my account please', 'Company sub-team missing', 'Wrong timezone in reports', 'Feature request: Gantt view', 'Invitation link expired'];
  const TST = ['New', 'Open', 'Waiting for user', 'Waiting for support', 'Resolved', 'Closed', 'Reopened'];
  SUBJ.forEach((s, i) => DB.tickets.push({ id:'TCK-' + (4810 + i), subject:s, user:DB.users[(i * 3) % 48], ws:i % 3 ? DB.workspaces[i % 20] : null, status:TST[i % 7], prio:pick(['Low', 'Normal', 'Normal', 'High', 'Urgent']), cat:pick(['Account', 'Billing', 'Workspaces', 'Notifications', 'Data & privacy', 'Bug']), assignee:i % 4 ? pick(['Sara Ahmadi', 'Jonas Berg', 'Leila Moradi']) : null, created:ago(ri(30, 60 * 24 * 12)), sla:ri(-180, 900) }));
  const CUR = ['EUR', 'USD', 'IRR'];
  for (let i = 0; i < 24; i++) {
    const c = CUR[i % 3], w = DB.workspaces.filter(x => x.type !== 'Personal')[i % 20];
    const amt = c === 'IRR' ? ri(40, 900) * 100000 : ri(9, 480) * 10 - .01 * ri(0, 1);
    const status = ['draft', 'issued', 'paid', 'paid', 'voided', 'issued', 'paid'][i % 7];
    DB.invoices.push({ id:`INV-2026-${String(1180 + i).padStart(5, '0')}`, customer:w.name, ws:w, cur:c, amount:amt, balance:status === 'paid' || status === 'voided' ? 0 : amt, status, created:ago(ri(600, 60 * 24 * 90)), issued:status === 'draft' ? null : ago(ri(500, 60 * 24 * 80)), due:status === 'draft' ? null : ahead(ri(-60 * 24 * 10, 60 * 24 * 25)), ver:i % 5 === 2 ? 2 : 1 });
  }
  DB.invoices.forEach((v, i) => { if (v.status === 'paid' || i % 5 === 1) DB.payments.push({ id:hid('pay'), inv:v, method:pick(['Bank transfer', 'Manual (cash)', 'External provider', 'Crypto (manual)']), ref:'TRX-' + ri(100000, 999999), amount:v.amount, cur:v.cur, evidence:pick(['verified', 'pending', 'pending', 'missing']), status:v.status === 'paid' ? 'confirmed' : pick(['pending', 'pending', 'rejected']), by:v.status === 'paid' ? 'Cedric Novak' : null, at:ago(ri(300, 60 * 24 * 60)) }); });
  DB.notifs = [['Security', 'dng', '3 sensitive actions are waiting for your approval.', '#/security/approvals', ago(12)], ['Operations', 'warn', 'Job “invoice.reminder” failed 3 times. Retry is allowlisted.', '#/operations/jobs', ago(40)], ['Support', 'info', '2 tickets breached first-response SLA.', '#/support', ago(95)], ['Backup', 'ok', 'Nightly backup completed and checksum verified.', '#/operations/backups', ago(300)]];
})();
const U = i => DB.users[i % DB.users.length];
const W = i => DB.workspaces[i % DB.workspaces.length];
const OPS = ['Sara Ahmadi', 'Jonas Berg', 'Leila Moradi', 'Cedric Novak', 'Reza Karimi', 'Mehran Raeeszade'];
const wsType = w => tag(w.logical ? 'Team (Company-owned)' : w.type, w.type === 'Company' ? 'info' : w.logical ? 'ai' : '');
const userCell = u => person(u.name, u.email, '#/users/' + u.id);
const wsCell = w => `<span class="col"><a href="#/workspaces/${w.id}"><b>${esc(w.name)}</b></a><span class="sub">${w.logical ? `${t('Logical Team of')} ${esc(w.parent)}` : t(w.type)}</span></span>`;
const roleTag = r => tag(r, r === 'Owner' ? 'ai' : r === 'Admin' ? 'info' : '');
