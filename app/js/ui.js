/* ============================================================
   UI 基础能力：图标、路由、弹层、Toast、通用组件
   ============================================================ */
window.UI = (function () {
  const ICONS = {
    home: '<path d="M3.2 10.4 12 3l8.8 7.4"/><path d="M5.4 9.2V20h13.2V9.2"/><path d="M9.6 20v-5.6h4.8V20"/>',
    camera: '<path d="M4 8.6h3l1.4-2h7.2L17 8.6h3a1 1 0 0 1 1 1V19a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1V9.6a1 1 0 0 1 1-1Z"/><circle cx="12" cy="13.6" r="4.1"/>',
    user: '<circle cx="12" cy="8.2" r="3.7"/><path d="M4.8 20.4c.6-3.6 3.6-5.6 7.2-5.6s6.6 2 7.2 5.6"/>',
    back: '<path d="M15 18l-6-6 6-6"/>',
    chevron: '<path d="M9 6l6 6-6 6"/>',
    down: '<path d="M6 9l6 6 6-6"/>',
    more: '<circle cx="5" cy="12" r="1.4" fill="currentColor" stroke="none"/><circle cx="12" cy="12" r="1.4" fill="currentColor" stroke="none"/><circle cx="19" cy="12" r="1.4" fill="currentColor" stroke="none"/>',
    plus: '<path d="M12 5v14M5 12h14"/>',
    minus: '<path d="M5 12h14"/>',
    close: '<path d="M6 6l12 12M18 6L6 18"/>',
    check: '<path d="M4.5 12.5l5 5 10-11"/>',
    search: '<circle cx="11" cy="11" r="6.3"/><path d="M16 16l4.4 4.4"/>',
    scale: '<rect x="3.5" y="4.5" width="17" height="15" rx="3.4"/><path d="M8.4 4.5V3.2h7.2v1.3"/><path d="M8.5 15.2a3.5 3.5 0 1 0 7 0 3.5 3.5 0 0 0-7 0Z"/><path d="M12 15.2l1.5-2"/>',
    flame: '<path d="M12 3.2s5.6 4.2 5.6 9.2a5.6 5.6 0 1 1-11.2 0c0-2.2 1.1-4.1 2.4-5.5.4 1.6 1.3 2.4 2.2 2.6.2-2.2.6-4.5 1-6.3Z"/>',
    sparkle: '<path d="M12 3l1.7 5.3L19 10l-5.3 1.7L12 17l-1.7-5.3L5 10l5.3-1.7L12 3Z" fill="currentColor" stroke="none"/><path d="M18.5 15.5l.8 2.2 2.2.8-2.2.8-.8 2.2-.8-2.2-2.2-.8 2.2-.8.8-2.2Z" fill="currentColor" stroke="none"/>',
    crown: '<path d="M3.5 8.6l4 3.2L12 5l4.5 6.8 4-3.2-2 9.8H5.5l-2-9.8Z" fill="currentColor" stroke="none"/>',
    lock: '<rect x="5" y="10.5" width="14" height="10" rx="2.6"/><path d="M8.2 10.5V8a3.8 3.8 0 1 1 7.6 0v2.5"/>',
    share: '<circle cx="18" cy="5.6" r="2.6"/><circle cx="6" cy="12" r="2.6"/><circle cx="18" cy="18.4" r="2.6"/><path d="M8.4 10.8l7.2-3.8M8.4 13.2l7.2 3.8"/>',
    download: '<path d="M12 4v11"/><path d="M7.5 10.5 12 15l4.5-4.5"/><path d="M4.5 19.5h15"/>',
    upload: '<path d="M12 20V9"/><path d="M7.5 13.5 12 9l4.5 4.5"/><path d="M4.5 4.5h15"/>',
    chart: '<path d="M4 20V4"/><path d="M4 20h16"/><path d="M7.5 16.5v-4M12 16.5V8M16.5 16.5v-6"/>',
    star: '<path d="M12 3.6l2.6 5.3 5.9.8-4.3 4.1 1 5.8-5.2-2.8-5.2 2.8 1-5.8-4.3-4.1 5.9-.8L12 3.6Z"/>',
    edit: '<path d="M4 20h4.2L19.4 8.8a2.4 2.4 0 0 0-3.4-3.4L4.8 16.6 4 20Z"/><path d="M13.8 6.8l3.4 3.4"/>',
    trash: '<path d="M4.5 7h15"/><path d="M9.5 7V4.5h5V7"/><path d="M6.5 7l.8 12.5h9.4L17.5 7"/><path d="M10 11v5M14 11v5"/>',
    calendar: '<rect x="3.8" y="5.2" width="16.4" height="15" rx="3"/><path d="M3.8 9.6h16.4M8 3.4v3.4M16 3.4v3.4"/>',
    clock: '<circle cx="12" cy="12" r="8.4"/><path d="M12 7.4V12l3 1.8"/>',
    mail: '<rect x="3.4" y="5.4" width="17.2" height="13.2" rx="2.6"/><path d="M4.4 7l7.6 5.6L19.6 7"/>',
    shield: '<path d="M12 3.4l7.2 2.8v5.4c0 4.3-3 7.4-7.2 9-4.2-1.6-7.2-4.7-7.2-9V6.2l7.2-2.8Z"/><path d="M9 12l2.2 2.2L15.4 10"/>',
    logout: '<path d="M14.5 4.5H6.2a1.6 1.6 0 0 0-1.6 1.6v11.8a1.6 1.6 0 0 0 1.6 1.6h8.3"/><path d="M10.5 12h9.4"/><path d="M17 8.7l3.3 3.3-3.3 3.3"/>',
    moon: '<path d="M20 14.4A8.4 8.4 0 0 1 9.6 4a8.6 8.6 0 1 0 10.4 10.4Z"/>',
    info: '<circle cx="12" cy="12" r="8.6"/><path d="M12 11v5.4"/><circle cx="12" cy="7.9" r=".9" fill="currentColor" stroke="none"/>',
    refresh: '<path d="M20 11.4a8.2 8.2 0 1 0-2.4 5.8"/><path d="M20 4.6v6.8h-6.8"/>',
    image: '<rect x="3.4" y="4.6" width="17.2" height="14.8" rx="3"/><circle cx="8.6" cy="9.4" r="1.5"/><path d="M4.5 17.4l5-5 3.4 3.4 2.6-2.6 4 4.2"/>',
    arrowUp: '<path d="M12 19V5"/><path d="M6.5 10.5 12 5l5.5 5.5"/>',
    arrowDown: '<path d="M12 5v14"/><path d="M6.5 13.5 12 19l5.5-5.5"/>',
    filter: '<path d="M4 5.5h16l-6 7.2V19l-4 1.4v-7.7L4 5.5Z"/>',
    settings: '<circle cx="12" cy="12" r="3.1"/><path d="M19.2 13.5a7.6 7.6 0 0 0 0-3l2-1.5-2-3.4-2.3.9a7.6 7.6 0 0 0-2.6-1.5L14 2.5h-4l-.3 2.5A7.6 7.6 0 0 0 7.1 6.5L4.8 5.6 2.8 9l2 1.5a7.6 7.6 0 0 0 0 3l-2 1.5 2 3.4 2.3-.9a7.6 7.6 0 0 0 2.6 1.5l.3 2.5h4l.3-2.5a7.6 7.6 0 0 0 2.6-1.5l2.3.9 2-3.4-2-1.5Z"/>',
    heart: '<path d="M12 20s-7.6-4.6-7.6-9.4A4.4 4.4 0 0 1 12 7.4a4.4 4.4 0 0 1 7.6 3.2C19.6 15.4 12 20 12 20Z"/>',
    wallet: '<rect x="3.2" y="6" width="17.6" height="13" rx="3.2"/><path d="M3.2 9.4h17.6"/><circle cx="16.8" cy="14.6" r="1.2" fill="currentColor" stroke="none"/>',
    chat: '<path d="M20 11.4a7.6 7.6 0 0 1-8 7.5 8.6 8.6 0 0 1-2.6-.4L5 20l1.1-3.5a7.2 7.2 0 0 1-1.9-4.9 7.6 7.6 0 0 1 8-7.5 7.6 7.6 0 0 1 7.8 7.3Z"/><circle cx="9" cy="11.6" r=".9" fill="currentColor" stroke="none"/><circle cx="12.4" cy="11.6" r=".9" fill="currentColor" stroke="none"/><circle cx="15.8" cy="11.6" r=".9" fill="currentColor" stroke="none"/>',
    apple: '<path d="M15.6 8.2c-1.7 0-2.4.9-3.6.9s-2.1-.9-3.6-.9C6.3 8.2 4 10.4 4 13.6c0 3.9 2.7 7.2 4.4 7.2 1 0 1.5-.7 2.9-.7s1.9.7 2.9.7c1.7 0 4.2-3.2 4.4-6.4-1.5-.7-2.5-1.9-2.5-3.5 0-1.2.6-2.2 1.5-2.7-.5-.6-1.3 0-2 0Z" fill="currentColor" stroke="none"/><path d="M13.4 4.2c.9-1.1 2.2-1.5 3-1.4.1.9-.3 2-1.1 2.8-.8.8-2 1.3-2.9 1.2-.1-1 .3-1.9 1-2.6Z" fill="currentColor" stroke="none"/>',
    wechat: '<path d="M10 4.2c-3.7 0-6.6 2.4-6.6 5.4 0 1.7.9 3.2 2.3 4.2l-.6 2 2.2-1.1c.9.2 1.8.4 2.7.4 3.7 0 6.6-2.4 6.6-5.5S13.7 4.2 10 4.2Z"/><path d="M14.6 10.3c.8-.1 1.5-.3 2.2-.6l1.9.9-.5-1.7c1.2-.8 2-2 2-3.4 0-2.5-2.5-4.5-5.5-4.5-.4 0-.8 0-1.2.1"/>',
    wifi: '<path d="M2.5 9.5a14 14 0 0 1 19 0"/><path d="M6 13a9 9 0 0 1 12 0"/><path d="M9.3 16.4a4.4 4.4 0 0 1 5.4 0"/><circle cx="12" cy="19.4" r="1" fill="currentColor" stroke="none"/>',
    eye: '<path d="M2.6 12S6 6.4 12 6.4 21.4 12 21.4 12 18 17.6 12 17.6 2.6 12 2.6 12Z"/><circle cx="12" cy="12" r="2.8"/>',
    cart: '<circle cx="9.5" cy="19" r="1.4"/><circle cx="17.5" cy="19" r="1.4"/><path d="M3 4h2.4l2 11.2h11.2L21 7.4H6.2"/>'
  };

  function icon(name, size, cls) {
    const s = size || 20;
    return '<svg class="ico ' + (cls || '') + '" viewBox="0 0 24 24" width="' + s + '" height="' + s +
      '" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' +
      (ICONS[name] || ICONS.info) + '</svg>';
  }

  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  }
  function fmtInt(n) { return Math.round(Number(n) || 0).toLocaleString('zh-CN'); }

  function ring(pct, opts) {
    const o = opts || {};
    const size = o.size || 100;
    const sw = o.stroke || 9;
    const color = o.color || 'var(--teal-3)';
    const track = o.track || 'rgba(23,90,107,.12)';
    const r = (size - sw) / 2;
    const c = 2 * Math.PI * r;
    const p = Math.max(0, Math.min(100, Number(pct) || 0));
    const off = c * (1 - p / 100);
    return '<svg class="ring-svg" width="' + size + '" height="' + size + '" viewBox="0 0 ' + size + ' ' + size + '">' +
      '<circle class="track" cx="' + size / 2 + '" cy="' + size / 2 + '" r="' + r + '" fill="none" stroke="' + track + '" stroke-width="' + sw + '"/>' +
      '<circle class="val" cx="' + size / 2 + '" cy="' + size / 2 + '" r="' + r + '" fill="none" stroke="' + color + '" stroke-width="' + sw +
      '" stroke-dasharray="' + c + '" stroke-dashoffset="' + off + '"/></svg>';
  }

  function spark(vals, opts) {
    const o = opts || {};
    const w = o.w || 300, h = o.h || 44, pad = 3;
    const arr = vals && vals.length ? vals : [1, 1];
    const min = Math.min.apply(null, arr), max = Math.max.apply(null, arr);
    const span = (max - min) || 1;
    const step = (w - pad * 2) / Math.max(1, arr.length - 1);
    const pts = arr.map((v, i) => [pad + i * step, h - pad - ((v - min) / span) * (h - pad * 2)]);
    const line = pts.map(p => p[0].toFixed(1) + ',' + p[1].toFixed(1)).join(' ');
    const area = 'M' + pts[0][0].toFixed(1) + ',' + h + ' L' + line.replace(/ /g, ' L') + ' L' + pts[pts.length - 1][0].toFixed(1) + ',' + h + ' Z';
    const color = o.color || '#1c6b78';
    return '<svg width="' + w + '" height="' + h + '" viewBox="0 0 ' + w + ' ' + h + '" preserveAspectRatio="none">' +
      '<path d="' + area + '" fill="' + color + '" opacity=".08"/>' +
      '<polyline points="' + line + '" fill="none" stroke="' + color + '" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>' +
      pts.map((p, i) => '<circle cx="' + p[0].toFixed(1) + '" cy="' + p[1].toFixed(1) + '" r="' + (i === pts.length - 1 ? 3.4 : 2) + '" fill="' + color + '"/>').join('') +
      '</svg>';
  }

  function qr() {
    let cells = '';
    const seed = [1, 1, 1, 0, 1, 1, 1,
      1, 0, 1, 0, 0, 0, 1,
      1, 0, 1, 1, 1, 0, 1,
      0, 1, 0, 1, 0, 1, 0,
      1, 0, 1, 1, 0, 1, 1,
      1, 0, 1, 0, 1, 0, 1,
      1, 1, 1, 0, 1, 1, 1];
    for (let i = 0; i < 49; i++) cells += '<i class="' + (seed[i] ? '' : 'w') + '"></i>';
    return '<div class="qr" aria-hidden="true">' + cells + '</div>';
  }

  function header(title, opts) {
    const o = opts || {};
    const left = o.back === false
      ? '<span></span>'
      : '<button class="icon-btn" data-act="back" aria-label="返回">' + icon('back', 22) + '</button>';
    const right = o.right || '<span></span>';
    return '<div class="appbar ' + (o.solid ? 'solid ' : '') + (o.dark ? 'dark' : '') + '">' + left +
      '<div class="title">' + esc(title) + '</div><div class="right">' + right + '</div></div>';
  }

  /* ---------- 弹层 ---------- */
  let toastTimer = null;
  function toast(msg, ms) {
    const el = document.getElementById('toast');
    el.textContent = msg;
    el.classList.add('show');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => el.classList.remove('show'), ms || 1900);
  }
  function closeLayer() {
    const layer = document.getElementById('layer');
    layer.innerHTML = '';
  }
  function sheet(cfg) {
    const layer = document.getElementById('layer');
    layer.innerHTML = '<div class="sheet-wrap"><div class="sheet-backdrop" data-act="closeLayer"></div>' +
      '<div class="sheet ' + (cfg.className || '') + '" role="dialog" aria-modal="true">' +
      '<div class="grabber"></div>' +
      (cfg.title ? '<div class="sheet-head"><div><div class="sheet-title">' + cfg.title + '</div>' +
        (cfg.sub ? '<div class="sheet-sub">' + cfg.sub + '</div>' : '') + '</div>' +
        (cfg.noClose ? '' : '<button class="icon-btn" data-act="closeLayer" aria-label="关闭">' + icon('close', 19) + '</button>') + '</div>' : '') +
      cfg.body + '</div></div>';
    return layer.firstElementChild;
  }
  function modal(cfg) {
    const layer = document.getElementById('layer');
    layer.innerHTML = '<div class="modal-wrap"><div class="sheet-backdrop" data-act="' + (cfg.sticky ? '' : 'closeLayer') + '"></div>' +
      '<div class="modal ' + (cfg.className || '') + '" role="dialog" aria-modal="true">' + cfg.body + '</div></div>';
    return layer.firstElementChild;
  }
  function confirm(cfg) {
    return new Promise(resolve => {
      const c = cfg || {};
      const layer = document.getElementById('layer');
      layer.innerHTML = '<div class="modal-wrap"><div class="sheet-backdrop"></div><div class="modal">' +
        (c.icon ? '<div class="modal-icon">' + icon(c.icon, 24) + '</div>' : '') +
        '<h3>' + esc(c.title || '确认') + '</h3><p>' + (c.text || '') + '</p>' +
        '<div class="btn-row" style="margin-top:20px">' +
        '<button class="btn ghost" data-cf="0">' + esc(c.cancel || '取消') + '</button>' +
        '<button class="btn ' + (c.danger ? 'danger' : 'primary') + '" data-cf="1">' + esc(c.ok || '确定') + '</button>' +
        '</div></div></div>';
      layer.querySelectorAll('[data-cf]').forEach(b => {
        b.addEventListener('click', () => {
          const yes = b.getAttribute('data-cf') === '1';
          closeLayer();
          resolve(yes);
        });
      });
    });
  }

  /* ---------- 路由 ---------- */
  const screens = {};
  const handlers = {};
  let stack = [];
  let current = null;

  function action(name, fn) { handlers[name] = fn; }
  function register(name, fn) { screens[name] = fn; }

  function go(name, params, opts) {
    const o = opts || {};
    if (!screens[name]) { console.warn('missing screen', name); return; }
    if (o.root) stack = [{ name, params: params || {} }];
    else {
      // 同屏同参时只刷新
      if (current && stack.length && stack[stack.length - 1].name === name &&
        JSON.stringify(stack[stack.length - 1].params) === JSON.stringify(params || {})) {
        render({ preserveScroll: true });
        return;
      }
      stack.push({ name, params: params || {} });
    }
    closeLayer();
    render({ resetScroll: !o.keepScroll });
  }
  function back() {
    if (stack.length > 1) { stack.pop(); closeLayer(); render({ resetScroll: true }); }
    else go('home', {}, { root: true });
  }
  function refresh(opts) { render(Object.assign({ preserveScroll: true }, opts || {})); }

  function activeTabFor(name) {
    if (name === 'home' || name === 'report' || name === 'quickWeight' || name === 'noteEdit' ||
      name === 'goal' || name === 'goalDetail' || name === 'goalEdit' || name === 'compare' ||
      name === 'share' || name === 'diet' || name === 'recordDetail' || name === 'timeline') return 'home';
    if (name === 'companion') return 'companion';
    if (name === 'ledger') return 'ledger';
    if (name === 'camera') return 'camera';
    if (name === 'dailyReport') return 'dailyReport';
    if (name === 'team') return 'team';
    if (name === 'achievements') return 'me';
    if (name === 'me' || name.startsWith('me') || name === 'account' || name === 'safety' ||
      name === 'orders') return 'me';
    return '';
  }

  function renderTabbar(show, active) {
    const host = document.getElementById('tabbar');
    if (!show) { host.innerHTML = ''; return; }
    const tabs = [
      { k: 'home', label: '今天', ic: 'home' },
      { k: 'ledger', label: '台账', ic: 'chart' },
      { k: 'camera', label: '拍一张', ic: 'camera', cam: true },
      { k: 'companion', label: '唠两句', ic: 'heart' },
      { k: 'me', label: '我的', ic: 'user' }
    ];
    host.innerHTML = '<nav class="tabbar">' + tabs.map(t => {
      if (t.cam) {
        return '<button class="tab tab-cam ' + (active === t.k ? 'on' : '') + '" data-tab="camera">' +
          '<span class="cam-ring">' + icon('camera', 24) + '</span><span>' + t.label + '</span></button>';
      }
      return '<button class="tab ' + (active === t.k ? 'on' : '') + '" data-tab="' + t.k + '">' +
        icon(t.ic, 21) + '<span>' + t.label + '</span></button>';
    }).join('') + '</nav>';
  }

  function render(opts) {
    const o = opts || {};
    const entry = stack[stack.length - 1];
    if (!entry) return;
    const app = document.getElementById('app');
    const oldScroll = app.querySelector('.scroll');
    const oldTop = oldScroll ? oldScroll.scrollTop : 0;
    const result = screens[entry.name](entry.params || {}) || {};
    // 离开上一页时通知它做清理（如关闭摄像头）
    if (current && current.unmount && current !== result) {
      try { current.unmount(); } catch (e) {}
    }
    current = result;
    app.innerHTML = result.html || '';
    const showTabs = result.tabs !== false && !!result.tab;
    document.getElementById('tabbar').style.display = showTabs ? '' : 'none';
    renderTabbar(showTabs, result.tab || '');
    const phone = document.getElementById('phone');
    phone.classList.toggle('sb-light', !!result.dark);
    if (result.mount) result.mount();
    const sc = app.querySelector('.scroll');
    if (sc) {
      if (o.preserveScroll) sc.scrollTop = oldTop;
      else if (o.resetScroll) sc.scrollTop = 0;
    }
    // 底部安全区
    document.getElementById('app').scrollTop = 0;
  }

  function switchTab(tab) {
    const active = document.querySelector('.tab.on');
    go(tab, {}, { root: true });
  }

  /* ---------- 全局事件 ---------- */
  function bind() {
    document.addEventListener('click', ev => {
      const tabEl = ev.target.closest('[data-tab]');
      if (tabEl) {
        ev.preventDefault();
        switchTab(tabEl.getAttribute('data-tab'));
        return;
      }
      const el = ev.target.closest('[data-act]');
      if (!el) return;
      const name = el.getAttribute('data-act');
      if (!name) return;
      const fn = handlers[name];
      if (fn) {
        ev.preventDefault();
        fn(el.getAttribute('data-v'), el, ev);
      } else if (name === 'closeLayer') {
        closeLayer();
      }
    });
    // 弹层内的返回/关闭
    document.addEventListener('keydown', ev => {
      if (ev.key === 'Escape') closeLayer();
    });
  }

  action('back', () => back());
  action('closeLayer', () => closeLayer());
  action('noop', () => {});

  return {
    icon, esc, fmtInt, ring, spark, qr, header,
    toast, sheet, modal, confirm, closeLayer,
    register, action, handlers, go, back, refresh, render, switchTab, bind,
    get current() { return current; },
    get stack() { return stack; },
    /* 调试/自检用：已注册的页面与交互处理器 */
    get screens() { return screens; }
  };
})();
