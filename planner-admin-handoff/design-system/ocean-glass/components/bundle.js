/* @ds-bundle: {"format":4,"namespace":"OceanGlass","components":[{"name":"Button"},{"name":"SegmentedControl"},{"name":"Tabs"},{"name":"Chip"},{"name":"Field"},{"name":"Input"},{"name":"Select"},{"name":"Switch"},{"name":"Checkbox"},{"name":"Badge"},{"name":"Card"},{"name":"StatCard"},{"name":"DataTable"},{"name":"ProgressBar"},{"name":"Avatar"},{"name":"EmptyState"},{"name":"Skeleton"},{"name":"Alert"},{"name":"Toast"},{"name":"Drawer"},{"name":"Modal"},{"name":"Sidebar"},{"name":"PageHeader"},{"name":"Icon"}]} */
(function () {
  var React = window.React;
  var h = React.createElement;
  function cx() { var o = []; for (var i = 0; i < arguments.length; i++) if (arguments[i]) o.push(arguments[i]); return o.join(' '); }
  function rest(p, omit) { var o = {}; for (var k in p) if (omit.indexOf(k) < 0) o[k] = p[k]; return o; }

  function Icon(p) {
    return h('span', Object.assign(rest(p, ['name', 'size', 'className', 'label']), {
      className: cx('ic', 'i-' + p.name, p.size === 'sm' ? 's' : p.size === 'lg' ? 'l' : '', p.className),
      role: p.label ? 'img' : undefined, 'aria-label': p.label, 'aria-hidden': p.label ? undefined : true
    }));
  }

  function Button(p) {
    var v = { primary: 'p', ghost: 'g', danger: 'd', secondary: '' }[p.variant || 'secondary'];
    var only = p.iconOnly;
    return h('button', Object.assign(rest(p, ['variant', 'size', 'icon', 'iconOnly', 'loading', 'className', 'children', 'type']), {
      type: p.type || 'button', className: cx('btn', v, p.size === 'sm' ? 'sm' : p.size === 'lg' ? 'lg' : '', only && 'ic-only', p.className),
      disabled: p.disabled || p.loading, 'aria-busy': p.loading || undefined
    }), p.icon ? h(Icon, { name: p.loading ? 'refresh' : p.icon, size: p.size === 'sm' ? 'sm' : undefined }) : null, only ? null : p.children);
  }

  function SegmentedControl(p) {
    return h('div', { className: cx('seg', p.className), role: 'group', 'aria-label': p.label },
      (p.options || []).map(function (o) {
        var val = o.value != null ? o.value : o;
        return h('button', { key: val, type: 'button', 'aria-pressed': p.value === val ? 'true' : 'false', onClick: function () { p.onChange && p.onChange(val); } }, o.label != null ? o.label : String(o));
      }));
  }

  function Tabs(p) {
    return h('div', { className: cx('tabs', p.className), role: 'tablist', 'aria-label': p.label },
      (p.tabs || []).map(function (t) {
        return h('button', { key: t.value, type: 'button', role: 'tab', 'aria-selected': p.value === t.value ? 'true' : 'false', onClick: function () { p.onChange && p.onChange(t.value); } },
          t.label, t.count != null ? h('span', { className: 'tag', style: { padding: '0 7px', marginInlineStart: 6 } }, t.count) : null);
      }));
  }

  function Chip(p) {
    return h('button', Object.assign(rest(p, ['selected', 'className', 'children']), { type: 'button', className: cx('chip', p.className), 'aria-pressed': p.selected ? 'true' : 'false' }), p.children);
  }

  var uid = 0;
  function Field(p) {
    var id = React.useMemo(function () { return p.id || 'og-f-' + (++uid); }, [p.id]);
    var child = React.Children.only(p.children);
    return h('div', { className: cx('fl', p.className) },
      h('label', { htmlFor: id }, p.label),
      React.cloneElement(child, { id: id, 'aria-invalid': p.error ? 'true' : undefined, 'aria-describedby': (p.help || p.error) ? id + '-h' : undefined }),
      (p.error || p.help) ? h('span', { id: id + '-h', className: 'help', style: p.error ? { color: 'var(--dng)' } : undefined }, p.error || p.help) : null);
  }

  function Input(p) {
    var tag = p.multiline ? 'textarea' : 'input';
    return h(tag, Object.assign(rest(p, ['className', 'mono', 'multiline']), { className: cx('in', p.mono && 'mono', p.className), dir: p.dir || (p.mono ? 'ltr' : undefined) }));
  }

  function Select(p) {
    return h('select', Object.assign(rest(p, ['className', 'options']), { className: cx('in', p.className) }),
      (p.options || []).map(function (o) { var v = o.value != null ? o.value : o; return h('option', { key: v, value: v }, o.label != null ? o.label : o); }));
  }

  function Switch(p) {
    return h('label', { className: 'row', style: { gap: 8, fontSize: 13, cursor: 'pointer' } },
      h('input', Object.assign(rest(p, ['label', 'className']), { type: 'checkbox', className: cx('sw', p.className), 'aria-label': p.showLabel ? undefined : p.label })),
      p.showLabel ? h('span', null, p.label) : null);
  }

  function Checkbox(p) {
    return h('label', { className: 'row', style: { gap: 8, fontSize: 13, cursor: 'pointer' } },
      h('input', Object.assign(rest(p, ['label', 'className']), { type: 'checkbox', className: cx('chk', p.className) })), p.label);
  }

  function Badge(p) {
    var t = { success: 'ok', warning: 'warn', danger: 'dng', info: 'info', ai: 'ai', neutral: '' }[p.tone || 'neutral'];
    return h('span', { className: cx('tag', t, p.className) }, p.dot ? h('span', { className: 'dot' }) : null, p.children);
  }

  function Card(p) {
    return h('section', Object.assign(rest(p, ['title', 'subtitle', 'actions', 'padding', 'className', 'children']), { className: cx('card', 'col', p.className), style: Object.assign({ padding: p.padding != null ? p.padding : 18, gap: 12 }, p.style) }),
      (p.title || p.actions) ? h('div', { className: 'row sb wrap', style: { gap: 8 } },
        h('div', { className: 'col' }, p.title ? h('b', { className: 'h2', style: { fontSize: 15 } }, p.title) : null, p.subtitle ? h('span', { className: 'sub' }, p.subtitle) : null),
        p.actions ? h('div', { className: 'row', style: { gap: 6 } }, p.actions) : null) : null,
      p.children);
  }

  function StatCard(p) {
    var tone = p.trend === 'down' ? 'dng' : p.trend === 'flat' ? '' : 'ok';
    return h('div', { className: cx('card kpi', p.className), style: { minWidth: 180 } },
      p.icon ? h('span', { className: 'ib' }, h(Icon, { name: p.icon })) : null,
      h('div', { className: 'col' },
        h('span', { className: 'v num' }, p.value),
        h('span', { className: 'sub' }, p.label),
        p.delta ? h('span', { className: cx('tag', tone), style: { alignSelf: 'flex-start', marginTop: 4 }, dir: 'ltr' }, p.delta) : null));
  }

  function DataTable(p) {
    var cols = p.columns || [], rows = p.rows || [];
    return h('div', { className: cx('card tw', p.className) },
      h('table', { className: 'tbl' },
        h('thead', null, h('tr', null, cols.map(function (c) { return h('th', { key: c.key, className: c.numeric ? 'r' : undefined }, c.label); }))),
        h('tbody', null, rows.map(function (r, i) {
          return h('tr', { key: r.id != null ? r.id : i, className: p.selectedId != null && p.selectedId === r.id ? 'sel' : undefined, onClick: p.onRowClick ? function () { p.onRowClick(r); } : undefined, style: p.onRowClick ? { cursor: 'pointer' } : undefined },
            cols.map(function (c) { return h('td', { key: c.key, className: c.numeric ? 'r num' : undefined }, c.render ? c.render(r) : r[c.key]); }));
        }))),
      rows.length === 0 ? h(EmptyState, { icon: 'inbox', title: p.emptyTitle || 'Nothing here yet', description: p.emptyText }) : null);
  }

  function ProgressBar(p) {
    var v = Math.max(0, Math.min(100, p.value || 0));
    var col = p.tone === 'danger' ? 'var(--dng)' : p.tone === 'warning' ? 'var(--warn)' : undefined;
    return h('span', { className: cx('bar', p.className), role: 'progressbar', 'aria-valuenow': v, 'aria-valuemin': 0, 'aria-valuemax': 100, 'aria-label': p.label, style: Object.assign({ display: 'block' }, p.style) },
      h('i', { style: { width: v + '%', background: col } }));
  }

  function Avatar(p) {
    var ini = (p.name || '?').split(/\s+/).map(function (s) { return s.charAt(0); }).join('').slice(0, 2).toUpperCase();
    return h('span', { className: cx('avatar', p.className), title: p.name, 'aria-label': p.name, role: 'img' }, ini);
  }

  function EmptyState(p) {
    return h('div', { className: cx('empty', p.className) },
      h(Icon, { name: p.icon || 'inbox', size: 'lg', className: 'mut' }),
      h('b', null, p.title), p.description ? h('span', { className: 'sub', style: { maxWidth: 420 } }, p.description) : null, p.action || null);
  }

  function Skeleton(p) {
    return h('div', { className: cx('skel', p.className), 'aria-hidden': true, style: { height: p.height || 16, width: p.width || '100%' } });
  }

  function Alert(p) {
    var t = { success: ['okSoft', 'ok', 'checkc'], warning: ['warnSoft', 'warn', 'alert'], danger: ['dngSoft', 'dng', 'alert'], info: ['infoSoft', 'info', 'info'] }[p.tone || 'info'];
    return h('div', { className: cx('row wrap', p.className), role: p.tone === 'danger' ? 'alert' : 'status', style: { gap: 10, padding: '12px 14px', borderRadius: 14, background: 'var(--' + t[0] + ')', color: 'var(--' + t[1] + ')', fontSize: 13 } },
      h(Icon, { name: p.icon || t[2], size: 'sm' }), h('span', { className: 'f1', style: { minWidth: 220 } }, p.children), p.action || null);
  }

  function Toast(p) {
    return h('div', { className: cx('toast', p.className), role: 'status', style: Object.assign({ position: p.inline ? 'static' : undefined, transform: p.inline ? 'none' : undefined }, p.style) },
      h(Icon, { name: p.tone === 'danger' ? 'alert' : 'checkc', size: 'sm', style: { color: p.tone === 'danger' ? '#F7938A' : '#5DF2E6' } }), p.children,
      p.onUndo ? h('button', { type: 'button', className: 'btn g sm', onClick: p.onUndo, style: { color: '#86F3E9' } }, 'Undo') : null);
  }

  function Overlay(kind, p) {
    if (!p.open) return null;
    return h(React.Fragment, null,
      h('button', { className: 'scrim', type: 'button', 'aria-label': 'Close', onClick: p.onClose }),
      h('aside', { className: kind, role: 'dialog', 'aria-modal': 'true', 'aria-label': p.title, style: { display: 'flex', flexDirection: 'column' } },
        h('div', { className: 'row', style: { padding: '16px 18px', borderBottom: '1px solid var(--line)', gap: 10 } },
          h('b', { className: 'f1' }, p.title), h(Button, { variant: 'ghost', size: 'sm', iconOnly: true, icon: 'x', 'aria-label': 'Close', onClick: p.onClose })),
        h('div', { className: 'col f1', style: { padding: 18, gap: 14, overflowY: 'auto' } }, p.children),
        p.footer ? h('div', { className: 'row', style: { gap: 8, padding: '14px 18px', borderTop: '1px solid var(--line)', justifyContent: 'flex-end' } }, p.footer) : null));
  }
  function Drawer(p) { return Overlay('drawer', p); }
  function Modal(p) { return Overlay('modal', p); }

  function Sidebar(p) {
    return h('nav', { className: cx('side', p.collapsed && 'mini', p.className), 'aria-label': p.label || 'Main' },
      p.header || null,
      (p.groups || []).map(function (g) {
        return h(React.Fragment, { key: g.label },
          g.label && !p.collapsed ? h('span', { className: 'gl' }, g.label) : null,
          g.items.map(function (it) {
            var on = p.active === it.value;
            return h('button', { key: it.value, type: 'button', className: cx('nav', on && 'on'), 'aria-current': on ? 'page' : undefined, title: p.collapsed ? it.label : undefined, onClick: function () { p.onNavigate && p.onNavigate(it.value); } },
              h(Icon, { name: it.icon || 'doc' }), p.collapsed ? null : h('span', { className: 'f1' }, it.label),
              it.badge && !p.collapsed ? h('span', { className: 'tag warn', style: { padding: '0 7px' } }, it.badge) : null);
          }));
      }),
      p.footer || null);
  }

  function PageHeader(p) {
    return h('header', { className: cx('row wrap', p.className), style: { gap: 10 } },
      h('div', { className: 'col f1', style: { minWidth: 220, gap: 2 } }, p.breadcrumb ? h('span', { className: 'sub' }, p.breadcrumb) : null, h('h1', { className: 'h1' }, p.title)),
      p.actions || null);
  }

  window.OceanGlass = { Button: Button, SegmentedControl: SegmentedControl, Tabs: Tabs, Chip: Chip, Field: Field, Input: Input, Select: Select, Switch: Switch, Checkbox: Checkbox, Badge: Badge, Card: Card, StatCard: StatCard, DataTable: DataTable, ProgressBar: ProgressBar, Avatar: Avatar, EmptyState: EmptyState, Skeleton: Skeleton, Alert: Alert, Toast: Toast, Drawer: Drawer, Modal: Modal, Sidebar: Sidebar, PageHeader: PageHeader, Icon: Icon };
})();
