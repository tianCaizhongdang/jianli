/* ============================================================
   后端接入层（食相 V2 · API 适配）
   ------------------------------------------------------------
   设计原则（对应 BACKEND_HANDOFF.md 方式 A）：
   1. 页面层仍然同步读 Store.state，不改任何页面代码；
   2. 所有写操作在 Store.save() 之后由本文件防抖同步到服务端；
   3. 网络失败时保留本地数据，只 Toast 提示，绝不静默覆盖服务端；
   4. localStorage 继续作为离线缓存。

   接口前缀：window.SHIXIANG_API_BASE
     - 线上（nginx 同源反代）：'/api'
     - 本地联调：'http://127.0.0.1:8901/api'
     - 占位值 '__API_BASE__' 表示由服务端注入或降级为纯本地演示
   ============================================================ */
window.API = (function () {
  'use strict';

  const RAW_BASE = (window.SHIXIANG_API_BASE || '/api');
  const ENABLED = !!(RAW_BASE && RAW_BASE.indexOf('__') !== 0);
  const BASE = RAW_BASE.replace(/\/+$/, '');

  const TOKEN_KEY = 'shixiang_token';
  let token = null;
  try { token = localStorage.getItem(TOKEN_KEY) || null; } catch (e) {}

  let online = ENABLED;
  let syncing = false;
  let queued = false;
  let failCount = 0;
  let lastErrorAt = 0;

  function setToken(t) {
    token = t || null;
    try {
      if (t) localStorage.setItem(TOKEN_KEY, t);
      else localStorage.removeItem(TOKEN_KEY);
    } catch (e) {}
  }
  function getToken() { return token; }

  /** 底层请求：超时 15s，返回 {ok,status,data} 不抛异常 */
  async function request(method, path, body, opts) {
    const o = opts || {};
    const url = /^https?:/.test(path) ? path : BASE + path;
    const headers = { Accept: 'application/json' };
    if (body !== undefined && !(body instanceof FormData)) headers['Content-Type'] = 'application/json';
    if (token) headers.Authorization = 'Bearer ' + token;

    const ctrl = new AbortController();
    const timer = setTimeout(() => ctrl.abort(), o.timeout || 15000);
    let resp, text;
    try {
      resp = await fetch(url, {
        method, headers, signal: ctrl.signal,
        credentials: 'omit',
        body: body === undefined ? undefined : (body instanceof FormData ? body : JSON.stringify(body))
      });
      text = await resp.text();
    } catch (e) {
      clearTimeout(timer);
      return { ok: false, status: 0, data: null, error: e.name === 'AbortError' ? '请求超时' : '网络不可用' };
    }
    clearTimeout(timer);

    let payload = null;
    try { payload = text ? JSON.parse(text) : null; } catch (e) { payload = null; }
    // 服务端统一回包格式 { ok, data } 或 { ok:false, message }：在这里剥掉信封，
    // 调用方直接拿业务数据（ payload.data ），不用关心外层包装
    const envelope = payload && typeof payload === 'object' && 'ok' in payload;
    const bizOk = envelope ? payload.ok !== false : resp.ok;
    const data = envelope ? (payload.data !== undefined ? payload.data : null) : payload;
    const errMsg = envelope ? (payload.message || payload.error) : null;
    if (resp.status === 401) { setToken(null); if (window.Store) window.Store.state.loggedIn = false; }
    return {
      ok: resp.ok && bizOk, status: resp.status, data,
      error: (resp.ok && bizOk) ? null : (errMsg || ('HTTP ' + resp.status))
    };
  }

  function toast(msg) {
    try { if (window.UI && UI.toast) UI.toast(msg); } catch (e) {}
  }

  /* ---------------- 服务端 → Store.state ---------------- */
  /** 把服务端快照合并进本地 state（只覆盖服务端权威字段） */
  function applySnapshot(snap) {
    if (!snap || !window.Store) return;
    const S = window.Store.state;
    if (snap.user) {
      S.user = Object.assign({}, S.user, snap.user);
      S.loggedIn = true;
      S.guest = false;
      S.privacyAgreed = true;
    }
    if (snap.profile) S.profile = Object.assign({}, S.profile || {}, snap.profile);
    if (Array.isArray(snap.weights)) S.weights = snap.weights;
    if (Array.isArray(snap.records)) S.records = snap.records;
    if (Array.isArray(snap.bodyFats)) S.bodyFats = snap.bodyFats;
    if (Array.isArray(snap.goals)) S.goals = snap.goals;
    if (snap.activeGoalId !== undefined) S.activeGoalId = snap.activeGoalId;
    if (snap.settings) S.settings = Object.assign({}, S.settings, snap.settings);
    if (snap.membership) S.membership = Object.assign({}, S.membership, snap.membership);
    // 预算：服务端返回就用，没返回就按档案本地重算（公式与后端一致）
    if (snap.budget) S.budget = snap.budget;
    else if (S.profile && window.Store.calcBudget) S.budget = window.Store.calcBudget(S.profile);
    window.Store.save();
  }

  /** 本地 → 服务端的方向：构造推送载荷 */
  function payloadOf() {
    const S = window.Store.state;
    return {
      user: { phone: S.user.phone, nickname: S.user.nickname, email: S.user.email, avatar: S.user.avatar || '' },
      profile: S.profile,
      settings: S.settings,
      activeGoalId: S.activeGoalId
    };
  }

  /**
   * 同步本地的体重/饮食记录到服务端（只补服务端没有的，不删不覆盖）。
   * 用于：首次登录后把本地历史接上，以及建档时生成的初始记忆。
   */
  /** 已同步到服务端的记录 ID，避免重复推送 */
  const syncedW = new Set();
  const syncedR = new Set();
  let baselineLoaded = false;

  /**
   * 同步本地的体重/饮食记录到服务端（只补服务端没有的，不删不覆盖）。
   * 首次先拉一遍服务端已有 ID 做基线，之后只推新增的。
   */
  async function pushLocalData() {
    if (!ENABLED || !token) return { ok: false, reason: 'no_token' };
    const S = window.Store.state;
    let pushedW = 0, pushedR = 0;
    try {
      // 先写档案，保证服务端有基准数据
      if (S.profile) await request('PUT', '/me/profile', S.profile);

      if (!baselineLoaded) {
        const rw = await request('GET', '/weights');
        (rw.data || []).forEach(w => syncedW.add(w.id));
        const rr = await request('GET', '/records');
        (rr.data || []).forEach(r => syncedR.add(r.id));
        baselineLoaded = true;
      }

      const localW = (S.weights || []).filter(w => w.id && !syncedW.has(w.id));
      for (const w of localW) {
        const r = await request('POST', '/weights', { id: w.id, ts: w.ts, kg: w.kg, state: w.state, note: w.note });
        if (r.ok) { syncedW.add(w.id); pushedW++; }
      }
      const localR = (S.records || []).filter(x => x.id && !syncedR.has(x.id));
      for (const rec of localR) {
        const r = await request('POST', '/records', {
          id: rec.id, ts: rec.ts, meal: rec.meal, foodId: rec.foodId, name: rec.name,
          emoji: rec.emoji, amount: rec.amount, unit: rec.unit, kcal: rec.kcal,
          p: rec.p, c: rec.c, f: rec.f, fiber: rec.fiber, sodium: rec.sodium,
          source: rec.source, note: rec.note
        });
        if (r.ok) { syncedR.add(rec.id); pushedR++; }
      }
    } catch (e) {
      return { ok: false, reason: String(e && e.message || e), pushedW, pushedR };
    }
    return { ok: true, pushedW, pushedR };
  }

  /* ---------------- 启动引导 ---------------- */
  /**
   * 启动时尝试拉取服务端数据。
   * - 未登录(无 token) 或已选择游客：什么都不做，走纯本地演示
   * - 成功：灌入 state 并标记 online
   * - 失败：保持本地缓存，标记 offline
   */
  async function bootstrap() {
    if (!ENABLED) return { ok: false, reason: 'disabled' };
    const S = window.Store.state;
    if (S.guest) return { ok: false, reason: 'guest' };
    if (!token) return { ok: false, reason: 'no_token' };

    const r = await request('GET', '/bootstrap');
    if (r.ok && r.data && r.data.user) {
      online = true;
      failCount = 0;
      applySnapshot(r.data);
      return { ok: true, data: r.data };
    }
    if (r.status === 401) {
      // token 失效：回到登录页，本地数据保留
      online = true;
      try { if (window.App && App.logout) App.logout(); } catch (e) {}
      return { ok: false, reason: 'unauthorized' };
    }
    online = false;
    lastErrorAt = Date.now();
    return { ok: false, reason: r.error || 'offline' };
  }

  /* ---------------- 写操作同步（防抖） ---------------- */
  let timer = null;
  function syncNow() {
    if (!ENABLED || !token || window.Store.state.guest) return Promise.resolve(false);
    if (syncing) { queued = true; return Promise.resolve(false); }
    syncing = true;
    return request('PUT', '/me/state', payloadOf())
      .then(async (r) => {
        if (r.ok) {
          online = true; failCount = 0;
          // 每次都把本地新增的体重/饮食记录补上去（只增不减）
          try { await pushLocalData(); } catch (e) {}
          return true;
        }
        if (r.status === 0) {
          online = false;
          failCount++;
          const now = Date.now();
          if (failCount === 1 || now - lastErrorAt > 30000) { lastErrorAt = now; toast('同步失败，稍后重试'); }
        } else if (r.status >= 500) {
          failCount++;
          toast('服务器繁忙，稍后重试');
        }
        return false;
      })
      .finally(() => {
        syncing = false;
        if (queued) { queued = false; syncNow(); }
      });
  }
  /** Store.save() 调用：1.2s 防抖合并连续改动 */
  function scheduleSync() {
    if (!ENABLED || !token || window.Store.state.guest) return;
    if (timer) clearTimeout(timer);
    timer = setTimeout(() => { timer = null; syncNow(); }, 1200);
  }

  // 退出/关闭前尽力把待同步数据推上去
  window.addEventListener('pagehide', () => {
    if (timer) { clearTimeout(timer); timer = null; syncNow(); }
  });

  /* ---------------- 认证 ---------------- */
  /** 请求验证码：服务器按开发模式直接返回验证码，或对接短信 */
  async function sendCode(phone) {
    const r = await request('POST', '/auth/send-code', { phone });
    if (!r.ok) return { ok: false, message: r.error || '发送失败' };
    return { ok: true, devCode: r.data && r.data.devCode, cooldown: (r.data && r.data.cooldown) || 60 };
  }

  /** 登录：账号（手机号）+ 密码 */
  async function loginWithPassword(phone, password) {
    const r = await request('POST', '/auth/login', { phone, password, mode: 'password' });
    return finishAuth(r, '登录失败');
  }

  /** 注册：手机号 + 密码 + 验证码 */
  async function register(phone, password, code) {
    const r = await request('POST', '/auth/register', { phone, password, code });
    return finishAuth(r, '注册失败');
  }

  /** 登录：手机号 + 验证码（兼容旧账号） */
  async function login(phone, code) {
    const r = await request('POST', '/auth/login', { phone, code, mode: 'code' });
    return finishAuth(r, '登录失败');
  }

  function finishAuth(r, failText) {
    if (!r.ok) return { ok: false, message: r.error || failText };
    const d = r.data || {};
    setToken(d.token);
    online = true;
    if (!d.token) { setToken(null); return { ok: false, message: '服务器未返回凭证' }; }
    if (d.data) applySnapshot(d.data);
    if (d.isNew) syncNow();
    return { ok: true, isNew: !!d.isNew };
  }

  async function logout() {
    if (ENABLED && token) await request('POST', '/auth/logout');
    setToken(null);
  }

  /** 游客模式：本地运行，不产生任何网络写入 */
  function guestMode() { setToken(null); }

  /* ---------------- 业务接口 ---------------- */
  const api = {
    // 体重
    listWeights: (q) => request('GET', '/weights' + (q ? '?' + new URLSearchParams(q) : '')),
    addWeight: (w) => request('POST', '/weights', w),
    updateWeight: (id, w) => request('PATCH', '/weights/' + encodeURIComponent(id), w),
    removeWeight: (id) => request('DELETE', '/weights/' + encodeURIComponent(id)),

    // 饮食记录
    listRecords: (q) => request('GET', '/records' + (q ? '?' + new URLSearchParams(q) : '')),
    addRecord: (r) => request('POST', '/records', r),
    updateRecord: (id, r) => request('PATCH', '/records/' + encodeURIComponent(id), r),
    removeRecord: (id) => request('DELETE', '/records/' + encodeURIComponent(id)),

    // 汇总
    dailySummary: (date) => request('GET', '/summary/daily' + (date ? '?date=' + date : '')),
    weeklySummary: (date) => request('GET', '/summary/weekly' + (date ? '?date=' + date : '')),

    // 档案 / 用户
    me: () => request('GET', '/me'),
    updateMe: (p) => request('PUT', '/me', p),
    updateProfile: (p) => request('PUT', '/me/profile', p),

    // AI 识别（转发到已有豆包代理）
    recognize: async (imageDataUrl) => {
      // 返回业务数据本身：{ isFood, items:[...], note, model, latencyMs, usedToday, dailyLimit }
      // 失败时返回 { ok:false, message }
      const r = await request('POST', '/ai/recognize', { image: imageDataUrl }, { timeout: 60000 });
      if (!r.ok) return { ok: false, message: r.error || '识别失败' };
      return Object.assign({ ok: true }, r.data || {});
    },

    // 组队（真实后端）
    teamGet: () => request('GET', '/team').then(r => ({ ok: r.ok, team: r.data && r.data.team, message: r.error })),
    teamCreate: (name) => request('POST', '/team', { name }).then(r => ({ ok: r.ok, team: r.data && r.data.team, message: r.error })),
    teamRename: (name) => request('PATCH', '/team', { name }).then(r => ({ ok: r.ok, team: r.data && r.data.team, message: r.error })),
    teamRenewCode: () => request('POST', '/team/code', {}).then(r => ({ ok: r.ok, team: r.data && r.data.team, message: r.error })),
    teamPreview: (code) => request('GET', '/team/preview?code=' + encodeURIComponent(code)).then(r => ({ ok: r.ok, data: r.data, message: r.error })),
    teamJoin: (code) => request('POST', '/team/join', { code }).then(r => ({ ok: r.ok, team: r.data && r.data.team, message: r.error })),
    teamLeave: () => request('POST', '/team/leave', {}).then(r => ({ ok: r.ok, team: r.data && r.data.team, message: r.error })),
    teamKick: (userId) => request('DELETE', '/team/member/' + encodeURIComponent(userId)).then(r => ({ ok: r.ok, team: r.data && r.data.team, message: r.error })),

    leaderboardGet: () => request('GET', '/leaderboard').then(r => ({ ok: r.ok, data: r.data, message: r.error })),

    // 陪伴角色对话（情绪价值层）
    // 请求：{ text, context:{role,gapDays,hasRecordsToday,recordsToday,journeyLine,hour}, history:[{r,t,ts}] }
    // 响应：{ ok:true, reply:'…' } —— 后端不返回时前端用本地句子库兜底
    companionReply: async (payload) => {
      const r = await request('POST', '/companion/reply', payload, { timeout: 30000 });
      if (!r.ok) return { ok: false, message: r.error };
      const d = r.data || {};
      return { ok: true, reply: d.reply || d.text || '' };
    },

    // 原始请求，供调试
    _request: request
  };

  // 注意：Object.assign 会把 getter 当值求值，所以 online / token 必须用
  // defineProperty 定义，否则会永远停在初始化时的快照值
  Object.assign(api, {
    enabled: ENABLED,
    base: BASE,
    setToken, bootstrap, applySnapshot, payloadOf, pushLocalData,
    scheduleSync, syncNow,
    sendCode, login, loginWithPassword, register, logout, guestMode,
    getToken
  });
  Object.defineProperties(api, {
    online: { get: () => online, enumerable: true },
    token: { get: () => token, enumerable: true }
  });
  return api;
})();
