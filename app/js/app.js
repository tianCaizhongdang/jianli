/* ============================================================
   应用外壳：启动流程、隐私弹窗、舞台缩放、演示控制
   ============================================================ */
window.App = (function () {
  'use strict';

  let lastDay = null;
  let checkedDate = false;

  /* ---------- 舞台缩放（桌面浏览器居中显示手机框） ---------- */
  function fit() {
    const wrap = document.getElementById('phoneWrap');
    if (!wrap) return;
    if (window.innerWidth <= 760) { wrap.style.transform = ''; return; }
    const s = Math.min(1, (window.innerHeight - 74) / 864, (window.innerWidth - 40) / 410);
    wrap.style.transform = s < 1 ? 'scale(' + s.toFixed(3) + ')' : '';
    wrap.style.marginBottom = s < 1 ? '-' + Math.round(864 * (1 - s)) + 'px' : '';
  }

  /* ---------- 演示场景 ---------- */
  function scenario() { return Store.state.demoScenario || 'normal'; }
  function setScenario(k) { Store.state.demoScenario = k; Store.save(); }

  /* ---------- 文档阅读（在弹层内，避免打断同意流程） ---------- */
  function docBody(doc) {
    const d = DATA.DOCS[doc];
    if (!d) return '<p>文档不存在</p>';
    let html = d.version ? '<div class="tiny" style="margin-bottom:12px">' + UI.esc(d.version) + '</div>' : '';
    if (d.sections) {
      html += d.sections.map(s => '<div style="margin-bottom:14px"><div style="font-size:13.5px;font-weight:650;margin-bottom:4px">' +
        UI.esc(s[0]) + '</div><div class="small" style="color:var(--ink-2);line-height:1.7">' + UI.esc(s[1]) + '</div></div>').join('');
    }
    if (d.rows) {
      html += '<div class="list" style="box-shadow:none;border:1px solid var(--line)">' + d.rows.map(r =>
        '<div class="li no-line" style="align-items:flex-start;flex-direction:column;gap:4px;padding:12px 14px">' +
        '<div class="li-title" style="font-size:13px">' + UI.esc(r[0]) + '</div>' +
        '<div class="li-sub">' + r.slice(1).map(UI.esc).join(' · ') + '</div></div>').join('') + '</div>';
    }
    return html;
  }

  function openDoc(doc, onBack) {
    UI.sheet({
      title: UI.esc((DATA.DOCS[doc] || {}).title || '文档'),
      body: docBody(doc) +
        '<div class="btn-row" style="margin-top:18px"><button class="btn ghost" data-act="app.docBack" data-v="' +
        UI.esc(onBack || '') + '">返回</button></div>'
    });
  }

  /* ---------- 隐私政策首次弹窗 ---------- */
  function showPrivacy() {
    const body =
      '<div class="privacy-card">' +
        '<div class="privacy-icon">' + UI.icon('shield', 24) + '</div>' +
        '<h3 style="margin:0 0 6px;font-size:20px">隐私政策与用户协议</h3>' +
        '<div class="small muted" style="margin-bottom:4px">在你同意之前，我们不会收集任何信息。</div>' +
        '<div class="privacy-list">' +
          '<div class="pi"><span class="n">1</span><span><b>我们收集什么</b><br>账号信息、你填写的身体数据（性别、生日、身高、体重、目标），以及你主动拍摄的食物照片。</span></div>' +
          '<div class="pi"><span class="n">2</span><span><b>用来做什么</b><br>识别你拍的食物、给你一个大概的参考量、陪你聊聊今天吃了什么，并保存你的记录。</span></div>' +
          '<div class="pi"><span class="n">3</span><span><b>你的选择</b><br>你可以随时在「我的 - 安全合规」撤回授权，也可以在「账号与安全」注销账号。</span></div>' +
        '</div>' +
        '<div class="privacy-links">' +
          '<a href="#" data-act="app.doc" data-v="privacy">《隐私政策》</a>' +
          '<a href="#" data-act="app.doc" data-v="terms">《用户服务协议》</a>' +
        '</div>' +
        '<button class="btn primary block" data-act="app.agree">同意并继续</button>' +
        '<button class="btn ghost block" style="margin-top:10px" data-act="app.reject">暂不同意</button>' +
        '<div class="demo-note">登录后你的档案与记录会保存到服务器，用于跨设备同步；本机同时保留离线缓存。食物照片仅用于当次识别，不对外公开。</div>' +
      '</div>';
    UI.modal({ body: body, sticky: true, className: 'privacy-modal' });
  }

  function showRejectOptions() {
    UI.modal({
      sticky: true,
      body:
        '<h3>暂不同意</h3>' +
        '<p>不同意授权时，我们不会收集任何个人信息。你可以选择仅浏览示例内容，或退出演示。</p>' +
        '<div class="stack" style="margin-top:18px">' +
          '<button class="btn soft block" data-act="app.guest">仅浏览模式</button>' +
          '<button class="btn ghost block" data-act="app.exitApp">退出 App</button>' +
          '<button class="btn ghost block" data-act="app.backPrivacy">返回</button>' +
        '</div>' +
        '<div class="tiny" style="margin-top:14px">仅浏览模式下不会记录你的任何操作，示例数据仅用于演示。</div>'
    });
  }

  function showExited() {
    const layer = document.getElementById('layer');
    layer.innerHTML =
      '<div class="screen" style="align-items:center;justify-content:center;text-align:center;padding:0 30px">' +
        '<div class="logo-mark" style="background:var(--mint-soft);color:var(--accent);margin-bottom:18px">' + UI.icon('moon', 24) + '</div>' +
        '<h3 style="margin:0 0 8px">已退出演示</h3>' +
        '<p class="small muted" style="margin:0 0 22px">你关闭了演示页面。所有本机数据保持不变。</p>' +
        '<button class="btn primary" data-act="app.reenter">重新进入</button>' +
      '</div>';
    layer.style.pointerEvents = 'auto';
  }

  /* ---------- 启动 ---------- */
  function boot() {
    const S = Store.state;
    UI.closeLayer();
    document.getElementById('layer').style.pointerEvents = '';
    if (!S.privacyAgreed) { showPrivacy(); return; }
    if (!S.loggedIn && !S.guest) { UI.go('login', {}, { root: true }); return; }
    if (!S.profile) {
      // 服务端已有档案就直接进首页（避免重复建档覆盖）
      if (API.enabled && API.token && S.user && S.user.hasProfile !== false && S.budget) { UI.go('home', {}, { root: true }); return; }
      UI.go('onboarding', { step: 1 }, { root: true }); return;
    }
    UI.go('home', {}, { root: true });
  }

  function logout() {
    Store.state.loggedIn = false;
    Store.state.guest = false;
    Store.save();
    if (window.API && API.logout) API.logout();
    UI.go('login', {}, { root: true });
  }

  function resetDemo() {
    Store.reset();
    document.getElementById('layer').style.pointerEvents = '';
    boot();
  }

  /* ---------- 跨 0 点 ---------- */
  function watchDate() {
    const today = Store.dateKey();
    if (lastDay && today !== lastDay) {
      Store.touchQuota();
      Store.save();
      const cur = UI.stack[UI.stack.length - 1];
      if (cur && cur.name === 'home') UI.refresh();
    }
    lastDay = today;
  }

  /* ---------- actions ---------- */
  function actions() {
    UI.action('app.doc', function (v) { openDoc(v, 'privacy'); });
    UI.action('app.docBack', function (v) {
      if (v === 'privacy') { showPrivacy(); return; }
      UI.closeLayer();
    });
    UI.action('app.agree', function () {
      const S = Store.state;
      S.privacyAgreed = true;
      S.privacyVersion = 'V1.0';
      S.privacyAt = Date.now();
      S.guest = false;
      Store.save();
      UI.closeLayer();
      document.getElementById('layer').style.pointerEvents = '';
      boot();
    });
    UI.action('app.reject', function () { showRejectOptions(); });
    UI.action('app.backPrivacy', function () { showPrivacy(); });
    UI.action('app.guest', function () {
      const S = Store.state;
      S.privacyAgreed = true;
      S.guest = true;
      S.loggedIn = false;
      if (window.API && API.guestMode) API.guestMode();
      S.profile = Store.ensureProfileDefaults({
        gender: 'female', birth: '1995-06-12', height: 165, weight: 60,
        targetWeight: 55, speed: 0.5, activity: 1.3
      });
      S.budget = Store.calcBudget(S.profile);
      Store.seedForProfile();
      Store.save();
      UI.closeLayer();
      document.getElementById('layer').style.pointerEvents = '';
      boot();
    });
    UI.action('app.exitApp', function () {
      Store.state.privacyAgreed = false;
      Store.save();
      showExited();
    });
    UI.action('app.reenter', function () {
      document.getElementById('layer').style.pointerEvents = '';
      boot();
    });
  }

  /* ---------- 初始化 ---------- */
  function init() {
    Store.load();
    actions();
    UI.bind();
    fit();
    window.addEventListener('resize', fit);
    lastDay = Store.dateKey();
    setInterval(watchDate, 30000);

    // 后端接入：先拉服务端快照，再启动（避免先渲染旧缓存再跳转）
    if (window.API && API.enabled && API.token && !Store.state.guest) {
      const layer = document.getElementById('layer');
      layer.innerHTML = '<div class="screen" style="align-items:center;justify-content:center"><div class="small muted">正在同步数据…</div></div>';
      API.bootstrap().then(r => {
        layer.innerHTML = '';
        if (r.reason === 'unauthorized') { boot(); return; }
        if (!r.ok) UI.toast('离线模式：数据暂存在本机，联网后会同步');
        boot();
        if (!Store.state.profile) checkedDate = true;
      });
      return;
    }

    boot();
    if (!Store.state.profile) checkedDate = true;
  }

  return {
    init, boot, logout, resetDemo, scenario, setScenario,
    showPrivacy, openDoc, fit,
    get checkedDate() { return checkedDate; }
  };
})();

if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', App.init);
} else {
  App.init();
}
