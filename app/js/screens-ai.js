/* ============================================================
   AI 拍照识别模块
   路由：camera / recognizing / results / foodDetail / correctFood /
        foodElement / advice / exception / recordDetail
   依赖：window.DATA、window.Store、window.UI、window.App
   说明：本次识别的会话（selected / photo / meal / mode）只保存在本文件的
        模块级变量里，不写入 Store.state，页面重渲染时自动保留。
   ============================================================ */
(function () {
  'use strict';

  var DISCLAIM = '仅供参考，不构成医疗或营养诊断建议';
  var MEAL_KEYS = ['breakfast', 'lunch', 'dinner', 'snack'];

  /* ---------- 模块内状态 ---------- */
  var SESSION = null;          // { photo, meal, mode, time, recognized, selected:[{foodId,amount,unit,conf,checked,recorded,recId,customName}] }
  var VIEW = { mode: 'photo', meal: null, busy: false, charged: false };
  var RECOG = { meal: null, mode: null };
  var PICK = { charge: true, meal: null };
  var PREFS = { kj: false };   // 千焦 / 千卡偏好（本次演示内记住）
  var CF = null;               // 修正食物页草稿
  var DETAIL = { idx: -1 };    // 当前查看的食物详情下标
  var FB = {};                 // 建议反馈
  var EXCTX = { type: 'fail', meal: null, streak: 0 };
  var EX = { last: null, streak: 0 };
  var TIMERS = [];
  var SHOT = null;         // 本次待识别的真实图片 dataURL
  var AI_INFO = null;      // { note, model, latencyMs, usedToday, dailyLimit }

  /* ---------- 基础工具 ---------- */
  function esc(v) { return UI.esc(v); }
  function int(v) { var n = parseInt(v, 10); return isNaN(n) ? -1 : n; }
  function pair(v) {
    var s = String(v == null ? '' : v).split(':');
    return [s[0], s[1]];
  }
  function clearTimers() {
    for (var i = 0; i < TIMERS.length; i++) clearTimeout(TIMERS[i]);
    TIMERS = [];
  }
  function routeIs(name) {
    var st = UI.stack;
    return st.length > 0 && st[st.length - 1].name === name;
  }
  function aiBadge() {
    return '<span class="badge-ai" style="flex:0 0 auto;white-space:nowrap">✦ AI 生成</span>';
  }
  // 右上角需要放文字按钮时，把 appbar 的右侧列加宽，避免文字换行
  function headerWide(title, rightHtml) {
    return UI.header(title, { right: rightHtml }).replace(
      '<div class="appbar ',
      '<div style="grid-template-columns:96px 1fr 96px" class="appbar '
    );
  }

  /* ---------- 演示异常场景 ---------- */
  var SCENE_LABELS = {
    normal: '正常', fail: '识别失败', notfood: '不是食物', blurry: '照片模糊',
    network: '网络断开', permission: '相机权限', quota: '次数用尽'
  };
  var SCENE_ORDER = ['normal', 'fail', 'notfood', 'blurry', 'network', 'permission'];

  function scenario() {
    try {
      if (window.App && typeof window.App.scenario === 'function') return window.App.scenario();
    } catch (e) { /* ignore */ }
    return Store.state.demoScenario || 'normal';
  }
  function setScenario(k) {
    try {
      if (window.App && typeof window.App.setScenario === 'function') { window.App.setScenario(k); return; }
    } catch (e) { /* ignore */ }
    Store.state.demoScenario = k;
    Store.save();
  }
  function scenarioLabel(k) { return SCENE_LABELS[k] || k; }

  /* ---------- 食物与份量 ---------- */
  function foodOf(id) {
    return Store.foodById(id) || {
      id: 'custom', name: '未知食物', emoji: '🍽️', kcal: 0, p: 0, c: 0, f: 0,
      fiber: 0, sodium: 0, unit: '克', units: { '克': 1 }, amount: 100, cat: '其他', aliases: []
    };
  }
  function factorOf(food, unit) {
    var u = food.units || {};
    var f = Number(u[unit]);
    return f > 0 ? f : 1;
  }
  function qtyText(food, grams, unit) {
    var f = factorOf(food, unit);
    if (!unit || f === 1) return Math.round(grams) + ' 克';
    return Store.round(grams / f, 1) + ' ' + unit + ' · 约 ' + Math.round(grams) + ' 克';
  }
  /**
   * 份量的生活化说法：不再报克数和百分比，改成"一碗""差不多半盘"这种
   * 依赖：qtyText 的克数与 food.units 里的一单位克数
   */
  function portionWord(food, grams, unit) {
    var f = factorOf(food, unit);
    var unitGrams = (!unit || f === 1) ? 0 : f;
    var g = Number(grams) || 0;
    if (unitGrams > 0) {
      var n = g / unitGrams;
      var label = unit || '份';
      if (n < 0.4) return '一点点' + label;
      if (n < 0.8) return '小半' + label;
      if (n < 1.2) return '一' + label;
      if (n < 1.8) return '一' + label + '多';
      if (n < 2.5) return '两' + label;
      return '不少' + label;
    }
    // 只给了克重：按量级说
    if (g < 50) return '一点点';
    if (g < 120) return '一小份';
    if (g < 200) return '一份';
    if (g < 320) return '一份多';
    return '挺一大份';
  }

  /**
   * 热量的生活化说法：不报千卡数，只说「算多的还是算少的」。
   * 参照：一餐中等量大约按预算的三分之一估。
   */
  function amountWord(kcal, mealTarget) {
    var k = Number(kcal) || 0;
    var t = Number(mealTarget) || 600;
    var r = k / t;
    // 说的是一道菜"是什么样子"，不是给它下结论
    if (r < 0.45) return '清清淡淡';
    if (r < 0.8) return '不占肚子';
    if (r < 1.15) return '刚刚好';
    if (r < 1.5) return '挺顶饱';
    if (r < 2) return '很实在';
    return '管饱';
  }

  /** 可信度的说法：不报百分比，只分「很肯定 / 有点像 / 猜的」 */
  function sureWord(conf) {
    var c = Number(conf) || 0;
    if (c >= 85) return '';
    if (c >= 65) return '看着像';
    return '我猜的';
  }

  function budgetInfo() {
    var b = Store.state.budget;
    if (b && b.budget) return b;
    return { budget: 1800, protein: 90, fat: 60, carb: 225, bmr: 1500, tdee: 2100, deficit: 300 };
  }
  function mealTargetKcal() { return Math.max(200, Math.round(budgetInfo().budget / 3)); }

  /* ---------- 会话 ---------- */
  function newSession() {
    return { photo: null, meal: null, mode: VIEW.mode || 'photo', time: sessionTs(), recognized: false, selected: [] };
  }
  /** 目标记录日期的时间戳：当天用真实时间，历史日期用那一天 + 当前时分 */
  function sessionTs(dateKey) {
    var key = dateKey || VIEW.date || '';
    var today = Store.dateKey();
    var now = Date.now();
    if (!key || key === today) return now;
    var d = new Date(now);
    var t = new Date(key + 'T' + ('0' + d.getHours()).slice(-2) + ':' + ('0' + d.getMinutes()).slice(-2) + ':00');
    return t.getTime();
  }
  function isPastDate(dateKey) {
    var key = dateKey || VIEW.date || '';
    return !!key && key !== Store.dateKey();
  }

  /** 回到首页时，补记模式下保持停留在目标日期 */
  function goHomeKeepingDate() {
    if (isPastDate()) { Store.state.homeDate = VIEW.date; Store.save(); }
    UI.go('home', {}, { root: true });
  }

  function ensureSession() { if (!SESSION) SESSION = newSession(); return SESSION; }
  function itemAt(v) {
    var i = int(v);
    if (!SESSION || !SESSION.selected[i]) return null;
    return SESSION.selected[i];
  }
  function displayName(it) { return it.customName || foodOf(it.foodId).name; }
  function nutriOf(it) {
    // 食物库里没有的菜品（AI 认出来的新菜）：用模型给的每百克营养自行换算
    if (it && (!it.foodId || it.foodId === 'custom') && it.kcalPer100 != null) {
      var k = (Number(it.amount) || 0) / 100;
      return {
        kcal: Store.round((it.kcalPer100 || 0) * k, 1),
        p: Store.round((it.pPer100 || 0) * k, 1),
        c: Store.round((it.cPer100 || 0) * k, 1),
        f: Store.round((it.fPer100 || 0) * k, 1),
        fiber: Store.round((it.fiberPer100 || 0) * k, 1),
        sodium: 0
      };
    }
    return Store.nutritionOf(foodOf(it.foodId), it.amount);
  }
  function kcalOf(it) { return Math.round(nutriOf(it).kcal); }
  function checkedItems() {
    var list = SESSION ? SESSION.selected : [];
    return list.filter(function (it) { return it.checked; });
  }
  function backToCamera() {
    UI.go('camera', { meal: (SESSION && SESSION.meal) || VIEW.meal || Store.mealByHour() }, { root: true });
  }
  function backToResults() {
    var st = UI.stack;
    var prev = st[st.length - 2];
    if (prev && prev.name === 'results') { UI.back(); return; }
    UI.go('results', {}, { root: true });
  }
  function recordById(id) {
    var list = Store.state.records || [];
    for (var i = 0; i < list.length; i++) if (list[i].id === id) return list[i];
    return null;
  }

  /* ---------- 识别不再限额（原免费次数 + 会员付费已移除） ---------- */
  function quotaBlock() { return false; }
  function refundQuota() {}

  /* ---------- 取景页 ---------- */
  function modeLabel(m) {
    return m === 'scan' ? '扫码' : m === 'gallery' ? '识图' : '拍照';
  }
  function modeTabs(active) {
    var arr = [['photo', '拍照'], ['scan', '扫码'], ['gallery', '识图']];
    return '<div class="mode-tabs">' + arr.map(function (m) {
      return '<button class="mode-tab ' + (m[0] === active ? 'on' : '') + '" data-act="ai.camMode" data-v="' + m[0] + '">' + m[1] + '</button>';
    }).join('') + '</div>';
  }

  function openAlbum(charge, meal) {
    PICK.charge = charge !== false;
    PICK.meal = meal || VIEW.meal || (SESSION && SESSION.meal) || Store.mealByHour();
    var v = PICK.charge ? '1' : '0';
    function tile(label, sub) {
      return '<button style="text-align:left;width:100%;border-radius:14px;overflow:hidden;border:1px solid var(--line);margin-bottom:10px" data-act="ai.pickPhoto" data-v="' + v + '">' +
        '<img src="assets/meal.svg?v=20261202" alt="示例餐食照片" style="width:100%;height:118px;object-fit:cover">' +
        '<div style="padding:9px 11px"><div style="font-size:13px;font-weight:600">' + label + '</div>' +
        '<div class="tiny">' + sub + '</div></div></button>';
    }
    UI.sheet({
      title: '选择照片识别',
      sub: '支持拍照或从相册选图，真实调用 AI 识别',
      body: '<div style="margin-top:2px">' +
        '<button class="btn primary block" data-act="ai.realShot" style="margin-bottom:10px">' +
          UI.icon('camera', 16) + ' 拍照识别</button>' +
        '<button class="btn soft block" data-act="ai.realPick" style="margin-bottom:14px">' +
          UI.icon('image', 16) + ' 从相册选择</button>' +
        '<div class="tiny" style="margin:12px 0 8px">或使用演示图片：</div>' +
        tile('示例照片 · 四菜一汤', '内置图片 · 用于快速体验') +
        '</div>' +
        '<div class="info-note">' + UI.icon('info', 14) + '<span>照片上传前会压缩，并移除地理位置信息。</span></div>'
    });
  }

  /* ---------- 真实拍照 / 选图 ---------- */
  function pickRealImage(capture) {
    var inp = document.createElement('input');
    inp.type = 'file';
    inp.accept = 'image/*';
    if (capture) inp.setAttribute('capture', 'environment');
    inp.style.cssText = 'position:fixed;left:-9999px;top:0';
    document.body.appendChild(inp);
    inp.addEventListener('change', function () {
      var f = inp.files && inp.files[0];
      document.body.removeChild(inp);
      if (!f) return;
      if (!/^image\//.test(f.type)) { UI.toast('请选择图片文件'); return; }
      if (f.size > 12 * 1024 * 1024) { UI.toast('图片过大，请选 12MB 以内的'); return; }
      compressImage(f, 1024, 0.82).then(function (dataUrl) {
        UI.closeLayer();
        SHOT = dataUrl;
        SESSION = { photo: dataUrl, meal: PICK.meal || VIEW.meal || Store.mealByHour(), mode: 'photo', time: sessionTs() };
        UI.go('recognizing', { meal: SESSION.meal, mode: 'photo' });
      }).catch(function () { UI.toast('图片读取失败，请重试'); });
    });
    inp.click();
  }

  /** 压缩图片：最长边 maxSide，输出 jpeg dataURL（同时去掉 EXIF 里的地理位置） */
  function compressImage(file, maxSide, quality) {
    return new Promise(function (resolve, reject) {
      var reader = new FileReader();
      reader.onerror = reject;
      reader.onload = function () {
        var img = new Image();
        img.onerror = reject;
        img.onload = function () {
          var w = img.naturalWidth, h = img.naturalHeight;
          var scale = Math.min(1, maxSide / Math.max(w, h));
          var cw = Math.max(1, Math.round(w * scale));
          var ch = Math.max(1, Math.round(h * scale));
          var cv = document.createElement('canvas');
          cv.width = cw; cv.height = ch;
          var cx = cv.getContext('2d');
          cx.fillStyle = '#fff';
          cx.fillRect(0, 0, cw, ch);
          cx.drawImage(img, 0, 0, cw, ch);
          // canvas 重新编码后不再包含 EXIF，地理位置自然被去除
          resolve(cv.toDataURL('image/jpeg', quality || 0.82));
        };
        img.src = reader.result;
      };
      reader.readAsDataURL(file);
    });
  }

  UI.action('ai.realShot', function () { pickRealImage(true); });
  UI.action('ai.realPick', function () { pickRealImage(false); });

  UI.register('camera', function (params) {
    var p = params || {};
    if (p.meal) VIEW.meal = p.meal;
    if (!VIEW.meal) VIEW.meal = Store.mealByHour();
    // 目标日期优先级：页面参数 > 首页当前选中日期（底部标签栏进来时没有参数）
    VIEW.date = p.date || (Store.state && Store.state.homeDate) || Store.dateKey();
    VIEW.busy = false;
    var mode = VIEW.mode;
    var scKey = scenario();
    // http 下浏览器根本不允许调摄像头，直接在顶部说清楚
    var insecBanner = (!window.isSecureContext) ?
      '<div style="margin:0 0 12px;padding:11px 13px;border-radius:12px;background:#FFF4E5;color:#8A5A00;font-size:12.5px;line-height:1.6">' +
      '<b>当前是 http 地址，无法拍照。</b><br>' +
      '请改用 https 地址打开“' + esc(location.host) + '”的同站 https 版本（联系管理员获取），或点左下角相册按钮选图识别。' +
      '</div>' : '';
    var hint = '对准这顿饭，拍一张就好';
    var quotaTxt = '照片只用来认这一顿，不会存下来';

    var cpName = (typeof Companion !== 'undefined') ? Companion.role().name : '豆芽';
    var cpAvatar = (typeof Companion !== 'undefined') ? Companion.role().avatar : '🌱';

    var html = '' +
      '<div class="screen camera-screen">' +
        '<div class="cam-head">' +
          '<div class="cam-head-left">' +
            '<button class="cam-back" data-act="ai.camBack" aria-label="返回首页">' +
              UI.icon('back', 22) +
            '</button>' +
            '<div>' +
              '<div class="cam-title">拍一张</div>' +
              '<div class="cam-sub">' +
              (isPastDate()
                ? '记到 ' + esc(Store.isoToCn ? Store.isoToCn(VIEW.date) : VIEW.date) + ' · 补记'
                : esc(quotaTxt)) +
              '</div>' +
            '</div>' +
          '</div>' +
        '</div>' +
        insecBanner +
        '<div class="cam-stage">' +
          '<div class="viewfinder">' +
            '<video id="camVideo" autoplay muted playsinline class="cam-video"></video>' +
            '<img src="assets/meal.svg?v=20261202" alt="食物取景画面" class="meal-photo" id="camPlaceholder">' +
            '<div class="vf-gradient"></div>' +
            '<i class="vf-corner tl"></i><i class="vf-corner tr"></i><i class="vf-corner bl"></i><i class="vf-corner br"></i>' +
            '<div class="vf-hint">' + esc(hint) + '</div>' +
            '<div class="scan-flash" id="camFlash"></div>' +
            '<div id="camScan"></div>' +
          '</div>' +
        '</div>' +
        '<div id="camErr" class="cam-err-slot" style="display:none"></div>' +
        '<div class="cam-bottom">' +
          '<div class="cam-talk">' +
            '<span class="ct-avatar">' + esc(cpAvatar) + '</span>' +
            '<span class="ct-text" id="camTalk">' + esc(camTalkLine()) + '</span>' +
          '</div>' +
          '<div class="cam-controls">' +
            '<button class="cam-side" data-act="ai.camAlbum" aria-label="从相册选">' +
              UI.icon('image', 21) +
            '</button>' +
            '<button class="shutter" data-act="ai.shutter" aria-label="拍照"></button>' +
            '<button class="cam-side" data-act="ai.camMeal" aria-label="换一餐">' +
              '<span class="cam-meal-emoji">' + esc(Store.mealEmoji(VIEW.meal)) + '</span>' +
            '</button>' +
          '</div>' +
          '<div class="cam-meal-label" data-act="ai.camMeal">' +
            '这一顿算' + esc(Store.mealLabel(VIEW.meal)) + ' · 点一下换' +
          '</div>' +
        '</div>' +
      '</div>';

    return {
      html: html,
      // 相机页全屏沉浸：隐藏底部标签栏
      tabs: false,
      dark: true,
      mount: function () { startCamera(); },
      unmount: function () { stopCamera(); }
    };
  });

  function camTalkLine() {
    var hour = new Date().getHours();
    var lines;
    if (hour < 10) lines = ['早饭拍一张，我看看吃了啥', '早，先吃点东西'];
    else if (hour < 15) lines = ['中午吃的什么？', '拍一张，不用摆好看'];
    else if (hour < 21) lines = ['晚饭拍一张吧', '今天吃了什么好东西'];
    else lines = ['这么晚才吃？拍一张我看看', '夜宵也拍，我不念叨'];
    return lines[Math.floor(Math.random() * lines.length)];
  }

  UI.action('ai.camBack', function () {
    stopCamera();
    goHomeKeepingDate();
  });

  UI.action('ai.camMode', function (v) {
    VIEW.mode = v === 'scan' || v === 'gallery' ? v : 'photo';
    UI.refresh();
  });

  UI.action('ai.camMeal', function () {
    var i = MEAL_KEYS.indexOf(VIEW.meal);
    VIEW.meal = MEAL_KEYS[(i + 1) % MEAL_KEYS.length];
    UI.refresh();
  });

  UI.action('ai.flipCam', function () { UI.toast('已切换到前置摄像头（模拟）'); });

  UI.action('ai.camAlbum', function () { openAlbum(true, VIEW.meal); });

  UI.action('ai.cycleScenario', function () {
    var i = SCENE_ORDER.indexOf(scenario());
    var next = SCENE_ORDER[(i + 1) % SCENE_ORDER.length];
    setScenario(next);
    UI.toast('演示场景：' + scenarioLabel(next));
    UI.refresh();
  });

  /* ---------- 真实摄像头 ---------- */
  var STREAM = null;       // 当前 MediaStream
  var CAM_ERR = null;      // 摄像头错误信息
  var CAM_READY = false;   // 画面是否真的可以抽帧
  var PENDING_SHOT = false; // 用户在相机就绪前点了快门，就绪后自动拍

  function stopCamera() {
    CAM_READY = false;
    PENDING_SHOT = false;
    if (STREAM) {
      try { STREAM.getTracks().forEach(function (t) { t.stop(); }); } catch (e) {}
      STREAM = null;
    }
    var v = document.getElementById('camVideo');
    if (v) { try { v.srcObject = null; } catch (e) {} }
  }

  function camSupported() {
    return !!(navigator.mediaDevices && navigator.mediaDevices.getUserMedia);
  }

  /** 打开后置摄像头，绑定到取景框里的 video */
  function startCamera() {
    CAM_ERR = null;
    if (!window.isSecureContext) {
      // 非安全上下文（http 开头的 IP 地址）：浏览器根本不给调摄像头
      CAM_ERR = 'unsupported';
      renderCamFallback();
      return;
    }
    if (!camSupported()) {
      CAM_ERR = 'unsupported';
      renderCamFallback();
      return;
    }
    if (STREAM) { stopCamera(); }
    navigator.mediaDevices.getUserMedia({
      video: { facingMode: { ideal: 'environment' }, width: { ideal: 1280 }, height: { ideal: 960 } },
      audio: false
    }).then(function (stream) {
      STREAM = stream;
      var v = document.getElementById('camVideo');
      if (!v) { stopCamera(); return; }
      v.srcObject = stream;
      v.setAttribute('playsinline', '');
      v.muted = true;
      // 等真正出帧后才算就绪，避免第一下快门拍到黑屏
      var onReady = function () {
        if (!STREAM) return;
        CAM_READY = true;
        v.classList.add('on');
        var ph = document.getElementById('camPlaceholder');
        if (ph) ph.classList.add('hide');
        var tip = document.getElementById('camErr');
        if (tip) { tip.style.display = 'none'; tip.innerHTML = ''; }
        var sh = document.querySelector('[data-act="ai.shutter"]');
        if (sh) sh.disabled = false;
        // 用户在就绪前点过快门 → 自动补拍一次
        if (PENDING_SHOT) {
          PENDING_SHOT = false;
          doShoot();
        }
      };
      if (v.readyState >= 2 && v.videoWidth > 0) onReady();
      else {
        v.addEventListener('loadeddata', onReady, { once: true });
        v.addEventListener('playing', onReady, { once: true });
      }
      var p = v.play();
      if (p && p.catch) p.catch(function () {});
    }).catch(function (err) {
      var name = err && err.name || '';
      if (name === 'NotAllowedError' || name === 'SecurityError') CAM_ERR = 'denied';
      else if (name === 'NotFoundError' || name === 'OverconstrainedError') CAM_ERR = 'nocamera';
      else if (name === 'NotReadableError') CAM_ERR = 'busy';
      else CAM_ERR = 'error';
      renderCamFallback();
    });
  }

  /** 摄像头不可用时，在取景框上显示原因和替代入口 */
  function renderCamFallback() {
    var box = document.getElementById('camLive');
    if (box) box.classList.remove('on');
    var msg = {
      denied: '摄像头被拒绝。点浏览器地址栏的锁图标 → 允许「摄像头」，再点下面的重试；或直接从相册选图。',
      nocamera: '没检测到摄像头。可以从相册选一张照片识别。',
      busy: '摄像头被其他应用占用，关掉占用的应用后重试。',
      unsupported: '你正在用 http 开头的地址访问，浏览器不允许调摄像头。请换 https 地址打开本页，或直接从相册选图。',
      error: '摄像头打开失败，可以从相册选图识别。'
    }[CAM_ERR] || '摄像头不可用。';

    var tip = document.getElementById('camErr');
    if (tip) {
      tip.innerHTML =
        '<div class="cam-err-box">' +
          '<div class="cam-err-main">' +
            '<div class="cam-err-title">' + UI.icon('info', 14) + '无法打开摄像头</div>' +
            '<div class="cam-err-text">' + esc(msg) + '</div>' +
          '</div>' +
          '<div class="cam-err-acts">' +
            '<button class="cam-err-btn ghost" data-act="ai.camRetry">重试</button>' +
            '<button class="cam-err-btn primary" data-act="ai.realPick">从相册选图</button>' +
          '</div>' +
        '</div>';
      tip.style.display = 'block';
    }
    // 同时 Toast 一份，免得用户没注意到取景框底部
    try { UI.toast('摄像头打不开，可从相册选图'); } catch (e) {}
    var sh = document.querySelector('[data-act="ai.shutter"]');
    if (sh) sh.disabled = true;
  }

  /** 从 video 抓一帧存成 dataURL */
  function grabFrame(video) {
    var w = video.videoWidth || 1280;
    var h = video.videoHeight || 960;
    var maxSide = 1024;
    var scale = Math.min(1, maxSide / Math.max(w, h));
    var cv = document.createElement('canvas');
    cv.width = Math.max(1, Math.round(w * scale));
    cv.height = Math.max(1, Math.round(h * scale));
    var cx = cv.getContext('2d');
    cx.drawImage(video, 0, 0, cv.width, cv.height);
    return cv.toDataURL('image/jpeg', 0.82);
  }

  UI.action('ai.camRetry', function () {
    CAM_ERR = null;
    var tip = document.getElementById('camErr');
    if (tip) { tip.style.display = 'none'; tip.innerHTML = ''; }
    var sh = document.querySelector('[data-act="ai.shutter"]');
    if (sh) sh.disabled = false;
    startCamera();
  });

  function doShoot() {
    if (VIEW.busy) return;
    var mode = VIEW.mode;
    if (mode === 'gallery') { openAlbum(true, VIEW.meal); return; }

    // 真实摄像头：有画面就抓帧去识别
    var video = document.getElementById('camVideo');
    var live = !!(STREAM && video && video.videoWidth > 0);
    if (!live) {
      if (CAM_ERR) { renderCamFallback(); return; }
      // 相机还在启动（权限弹窗 / 刚进页）：记下这次点击，就绪后自动拍
      PENDING_SHOT = true;
      var sh0 = document.querySelector('[data-act="ai.shutter"]');
      if (sh0) sh0.classList.add('arming');
      if (!STREAM) startCamera();
      return;
    }

    var flash = document.getElementById('camFlash');
    if (flash) {
      flash.classList.remove('go');
      void flash.offsetWidth;
      flash.classList.add('go');
    }
    // 快门反馈：回弹一下
    var shFire = document.querySelector('[data-act="ai.shutter"]');
    if (shFire) {
      shFire.classList.remove('fired');
      void shFire.offsetWidth;
      shFire.classList.add('fired');
    }
    if (navigator.vibrate) { try { navigator.vibrate(12); } catch (e) {} }
    var shot;
    try { shot = grabFrame(video); } catch (e) { UI.toast('拍照失败，请重试'); return; }

    VIEW.busy = true;
    PENDING_SHOT = false;
    var shBtn = document.querySelector('[data-act="ai.shutter"]');
    if (shBtn) shBtn.classList.remove('arming');
    SHOT = shot;
    SESSION = { photo: shot, meal: VIEW.meal, mode: mode, time: sessionTs() };

    var scan = document.getElementById('camScan');
    if (scan) {
      scan.innerHTML = '<div class="scan-line"></div>' +
        '<div class="scan-modal"><b>正在识别</b>' +
        '<div class="bar"><i></i></div><small>请稍候</small></div>';
    }
    TIMERS.push(setTimeout(function () {
      if (!routeIs('camera')) return;
      VIEW.busy = false;
      stopCamera();
      UI.go('recognizing', { meal: VIEW.meal, mode: mode });
    }, 350));
  }

  UI.action('ai.shutter', function () { doShoot(); });

  UI.action('ai.pickPhoto', function () {
    UI.closeLayer();
    UI.go('recognizing', { meal: PICK.meal || VIEW.meal || Store.mealByHour(), mode: 'gallery' });
  });

  /* ---------- 识别中 ---------- */
  function stepState(i, state) {
    var el = document.getElementById('rs-' + i);
    if (!el) return;
    el.className = 'recog-step' + (state ? ' ' + state : '');
    var dot = el.querySelector('.dot');
    if (dot) dot.innerHTML = state === 'done' ? UI.icon('check', 11) : '';
  }

  function finishRecog() {
    var meal = RECOG.meal || Store.mealByHour();
    var mode = RECOG.mode || 'photo';
    var sc = scenario();
    var failed = sc !== 'normal';
    SESSION = {
      photo: (SESSION && SESSION.photo) || 'assets/meal.svg?v=20261202',
      meal: meal,
      mode: mode,
      time: sessionTs(),
      recognized: !failed,
      selected: failed ? [] : DATA.DETECT.map(function (d) {
        return { foodId: d.foodId, amount: d.amount, unit: d.unit, conf: d.conf, checked: true, recorded: false };
      })
    };
    if (failed) {
      if (EX.last === sc) EX.streak++; else { EX.last = sc; EX.streak = 1; }
      UI.go('exception', { type: sc, meal: meal });
      return;
    }
    EX.last = null;
    EX.streak = 0;
    UI.go('results', {});
  }

  /** 把服务端返回的识别结果转成 SESSION.selected 结构 */
  function buildSelected(items) {
    return (items || []).map(function (it) {
      var fid = it.foodId || '';
      var known = fid && DATA.FOODS.some(function (f) { return f.id === fid; });
      var o = {
        foodId: known ? fid : 'custom',
        amount: Number(it.amount) || 100,
        unit: it.unit || '克',
        conf: Math.round((Number(it.confidence) || 0.5) * 100),
        checked: true,
        recorded: false
      };
      if (!known) {
        // 食物库没有的菜：保留模型给的名称与营养，按自定义项处理
        o.customName = it.name || '未知食物';
        o.customEmoji = it.emoji || '🍽️';
        o.kcalPer100 = Number(it.amount) ? Math.round(Number(it.kcal) / Number(it.amount) * 100) : 0;
        o.pPer100 = Number(it.amount) ? Store.round(Number(it.p) / Number(it.amount) * 100, 1) : 0;
        o.cPer100 = Number(it.amount) ? Store.round(Number(it.c) / Number(it.amount) * 100, 1) : 0;
        o.fPer100 = Number(it.amount) ? Store.round(Number(it.f) / Number(it.amount) * 100, 1) : 0;
        o.fiberPer100 = Number(it.amount) ? Store.round(Number(it.fiber || 0) / Number(it.amount) * 100, 1) : 0;
      }
      return o;
    });
  }

  /** 真实调用后端识别；失败时回退到演示数据不影响页面流程仅限无网 */
  function cpFace() {
    return (typeof Companion !== 'undefined') ? Companion.role().avatar : '🌱';
  }

  function sayLine(i) {
    var lines = ['我看看啊…', '咦，这有点香', '让我记一下这是什么'];
    var t = document.getElementById('rtText');
    if (t) {
      t.style.opacity = '0';
      setTimeout(function () {
        t.textContent = lines[i] || '';
        t.style.opacity = '1';
      }, 120);
    }
    document.querySelectorAll('.recog-dots .rd').forEach(function (d, k) {
      d.className = 'rd' + (k === i ? ' on' : (k < i ? ' done' : ''));
    });
  }

  function runRealRecognize() {
    var image = SHOT || (SESSION && SESSION.photo) || '';
    var meal = RECOG.meal || Store.mealByHour();
    var sc = scenario();

    // 演示异常分支保持原样（方便路演）
    if (sc !== 'normal') { finishRecog(); return; }

    // 没图或非 dataURL（内置示例 svg）或后端未开：保持原演示行为
    var canReal = window.API && API.enabled && API.token && /^data:image\//.test(image);
    if (!canReal) {
      TIMERS.push(setTimeout(finishRecog, 2400));
      return;
    }

    API.recognize(image).then(function (r) {
      if (!routeIs('recognizing')) return;
      if (!r || r.ok === false) {
        UI.toast((r && r.message) || '识别失败，请重试');
        refundQuota();
        backToCamera();
        return;
      }
      var d = r;
      AI_INFO = { note: d.note || '', model: d.model || '', latencyMs: d.latencyMs || 0, usedToday: d.usedToday, dailyLimit: d.dailyLimit };
      if (!d.isFood || !(d.items && d.items.length)) {
        SESSION = { photo: image, meal: meal, mode: RECOG.mode, time: sessionTs(), recognized: false, selected: [] };
        UI.go('exception', { type: 'nofood', meal: meal });
        return;
      }
      SESSION = {
        photo: image,
        meal: meal,
        mode: RECOG.mode || 'photo',
        time: sessionTs(),
        recognized: true,
        aiNote: d.note || '',
        selected: buildSelected(d.items)
      };
      EX.last = null;
      EX.streak = 0;
      UI.go('results', {});
    }).catch(function () {
      if (!routeIs('recognizing')) return;
      UI.toast('网络异常，识别失败');
      refundQuota();
      backToCamera();
    });
  }

  UI.register('recognizing', function (params) {
    clearTimers();
    var p = params || {};
    RECOG.meal = p.meal || (SESSION && SESSION.meal) || Store.mealByHour();
    RECOG.mode = p.mode || (SESSION && SESSION.mode) || 'photo';
    var photo = (SESSION && SESSION.photo) || 'assets/meal.svg?v=20261202';
    // 角色边看边念叨，而不是列技术步骤
    var lines = [
      '我看看啊…',
      '咦，这有点香',
      '让我记一下这是什么'
    ];
    var head = UI.header('识别中', {
      back: false,
      solid: true,
      right: '<button class="icon-btn" data-act="ai.recogCancel" aria-label="取消">' + UI.icon('close', 20) + '</button>'
    });
    var html = '' +
      '<div class="screen recog-screen">' +
        head +
        '<div class="scroll no-tab">' +
          '<div class="recog-stage">' +
            '<div class="recog-photo">' +
              '<img src="' + photo + '" alt="待识别的食物照片">' +
              '<div class="grid-overlay"></div>' +
              '<div class="scan-bar"></div>' +
            '</div>' +
          '</div>' +
          '<div class="recog-talk" id="recogTalk">' +
            '<span class="rt-avatar">' + esc(cpFace()) + '</span>' +
            '<span class="rt-text" id="rtText">' + esc(lines[0]) + '</span>' +
          '</div>' +
          '<div class="recog-dots">' +
            lines.map(function (_, i) {
              return '<i class="rd' + (i === 0 ? ' on' : '') + '" id="rs-' + i + '"></i>';
            }).join('') +
          '</div>' +
          '<div class="card tight">' +
            '<div class="between"><span class="small">' + esc(Store.mealLabel(RECOG.meal)) + ' · ' + esc(Store.fmtTime(Date.now())) + '</span>' +
            '<span class="tiny">通常 2–3 秒</span></div>' +
            '<div class="tiny" style="margin-top:6px">' + esc('识别结果由 AI 生成，需要你确认后才会记录；' + DISCLAIM + '。') + '</div>' +
          '</div>' +
        '</div>' +
      '</div>';

    return {
      html: html,
      mount: function () {
        stepState(0, 'active');
        TIMERS.push(setTimeout(function () {
          if (!routeIs('recognizing')) return;
          sayLine(1);
        }, 700));
        TIMERS.push(setTimeout(function () {
          if (!routeIs('recognizing')) return;
          sayLine(2);
        }, 1450));
        // 最后一步时照片上闪一下，像真的「找到了什么」
        TIMERS.push(setTimeout(function () {
          if (!routeIs('recognizing')) return;
          var o = document.querySelector('.recog-photo');
          if (o) o.classList.add('found');
        }, 1950));
        // 真识别：调用后端豆包视觉模型（无图/无网时回退到演示数据）
        runRealRecognize();
      }
    };
  });

  UI.action('ai.recogCancel', function () {
    clearTimers();
    refundQuota();
    backToCamera();
  });

  /* ---------- 份量面板（结果页 / 详情页共用） ---------- */
  function openPortionSheet(idx) {
    var it = itemAt(idx);
    if (!it) return;
    var food = foodOf(it.foodId);
    var units = Object.keys(food.units || { '克': 1 });
    var kcal = Math.round(Store.nutritionOf(food, it.amount).kcal);
    var unitHtml = units.map(function (u) {
      return '<button class="chip ' + (u === it.unit ? 'on' : '') + '" data-act="ai.pUnit" data-v="' + idx + ':' + esc(u) + '">' + esc(u) + '</button>';
    }).join('');
    var base = Number(food.amount) || Number(it.amount) || 100;
    var quick = [0.5, 1, 1.5].map(function (k) {
      var g = Math.round(base * k);
      var label = k === 0.5 ? '半份' : (k === 1 ? '一份' : '一份半');
      return '<button class="chip ghost" data-act="ai.pApply" data-v="' + idx + ':' + g + '">' + label + ' · ' + g + ' 克</button>';
    }).join('');
    var body =
      '<div style="text-align:center;margin:2px 0 14px">' +
        '<div class="small muted">' + esc(displayName(it)) + '</div>' +
        '<div style="font-size:24px;font-weight:700;margin-top:4px">' + esc(qtyText(food, it.amount, it.unit)) + '</div>' +
        '<div class="tiny" style="margin-top:4px">约 ' + UI.fmtInt(kcal) + ' 千卡（kcal）</div>' +
      '</div>' +
      '<div class="num-stepper" style="margin-bottom:14px">' +
        '<button class="step-btn" data-act="ai.pStep" data-v="' + idx + ':-1">' + UI.icon('minus', 18) + '</button>' +
        '<div class="input" style="text-align:center;display:flex;align-items:center;justify-content:center;gap:6px">' +
          '<b style="font-size:20px">' + Store.round(it.amount / factorOf(food, it.unit), 1) + '</b>' +
          '<span class="input-unit">' + esc(it.unit) + '</span>' +
        '</div>' +
        '<button class="step-btn" data-act="ai.pStep" data-v="' + idx + ':1">' + UI.icon('plus', 18) + '</button>' +
      '</div>' +
      '<div class="form-label">单位</div><div class="chips">' + unitHtml + '</div>' +
      '<div class="form-label" style="margin-top:14px">常见份量</div><div class="chips">' + quick + '</div>' +
      '<div class="btn-row" style="margin-top:18px">' +
        '<button class="btn ghost" data-act="ai.pClose">取消</button>' +
        '<button class="btn primary" data-act="ai.pDone">完成</button>' +
      '</div>';
    UI.sheet({ title: '调整份量', sub: '份量是影响热量最大的变量，可随时修改', body: body });
  }

  UI.action('ai.itemPortion', function (v) { openPortionSheet(v); });

  UI.action('ai.pUnit', function (v) {
    var pr = pair(v);
    var it = itemAt(pr[0]);
    if (!it) return;
    it.unit = pr[1];
    UI.refresh();
    openPortionSheet(pr[0]);
  });

  UI.action('ai.pStep', function (v) {
    var pr = pair(v);
    var it = itemAt(pr[0]);
    if (!it) return;
    var food = foodOf(it.foodId);
    var factor = factorOf(food, it.unit);
    var stepGrams = factor === 1 ? 10 : Math.max(1, Math.round(factor / 2));
    var grams = Math.round(it.amount) + stepGrams * (int(pr[1]) >= 0 ? 1 : -1);
    it.amount = Math.max(factor === 1 ? 10 : factor * 0.5, grams);
    UI.refresh();
    openPortionSheet(pr[0]);
  });

  UI.action('ai.pApply', function (v) {
    var pr = pair(v);
    var it = itemAt(pr[0]);
    if (!it) return;
    it.amount = Math.max(1, int(pr[1]));
    UI.closeLayer();
    UI.refresh();
  });

  UI.action('ai.pDone', function () { UI.closeLayer(); UI.refresh(); });
  UI.action('ai.pClose', function () { UI.closeLayer(); UI.refresh(); });

  /* ---------- 多食物结果页 ---------- */
  function resultHeader() {
    var t = (typeof Companion !== 'undefined') ? Companion.role().name + '帮你看了看' : '看看这顿饭';
    return headerWide(t, '<button class="text-btn" style="white-space:nowrap" data-act="ai.recordAll">就这样记下</button>');
  }

  UI.register('results', function () {
    var ses = ensureSession();
    var list = ses.selected;
    var meal = ses.meal || Store.mealByHour();
    var head = resultHeader();

    if (!list.length) {
      return {
        html: '<div class="screen">' + head +
          '<div class="scroll no-tab"><div class="empty">' +
          '<div class="emoji">🍽️</div><h4>还没有识别结果</h4><p>拍一张照片，或手动搜索食物添加</p>' +
          '<div class="btn-row" style="justify-content:center">' +
          '<button class="btn primary" data-act="ai.toCamera">去拍一张</button>' +
          '<button class="btn ghost" data-act="ai.addFood">手动添加</button>' +
          '</div></div></div></div>'
      };
    }

    var checked = checkedItems();
    var sumKcal = 0;
    for (var i = 0; i < checked.length; i++) sumKcal += kcalOf(checked[i]);

    var photoBlock = ses.photo && ses.recognized ? '' +
      '<div class="result-photo">' +
        '<img src="' + ses.photo + '" alt="本次识别的照片">' +
        '<div class="rp-tag">' + esc(Store.fmtDate(ses.time || Date.now()) + ' ' + Store.fmtTime(ses.time || Date.now()) + ' · ' + Store.mealLabel(meal)) + '</div>' +
        '<div class="rp-count">' + list.length + ' 种</div>' +
      '</div>' : '';

    // 先听见角色说话，再看数据：识别结果不再一上来就是热量表
    var cpLine = '';
    if (typeof Companion !== 'undefined' && !ses.cpSaid) {
      ses.cpSaid = Companion.afterMeal(list);
    }
    if (typeof Companion !== 'undefined' && ses.cpSaid) {
      var cpRole = Companion.role();
      cpLine = '<div class="cp-result">' +
        '<div class="cp-avatar">' + esc(cpRole.avatar) + '</div>' +
        '<div class="cp-b">' + esc(ses.cpSaid) + '</div>' +
        '</div>';
    }

    var title = cpLine +
      '<div class="between" style="margin:14px 2px 10px">' +
      '<div>' +
        '<div style="font-size:17px;font-weight:700">' + (ses.recognized ? '拍到了 ' : '加了 ') + list.length + ' 样' +
        '<span class="pill" style="margin-left:8px">' + esc(Store.mealLabel(meal)) + '</span></div>' +
        '<div class="tiny" style="margin-top:4px;display:flex;align-items:center;gap:8px">已选 ' + checked.length + ' 项' +
          '<button class="link-btn" data-act="ai.toggleDetail">' +
          (ses.showDetail ? '收起' : '看看这顿的分量') + '</button></div>' +
      '</div>' +
      '</div>';

    var cards = list.map(function (it, idx) {
      var food = foodOf(it.foodId);
      var low = Number(it.conf) < 80;
      return '<div class="food-card ' + (it.checked ? 'on' : 'off') + '" data-act="ai.itemOpen" data-v="' + idx + '">' +
        '<div class="f-thumb">' + esc(it.customEmoji || food.emoji) + '</div>' +
        '<div class="f-main">' +
          '<div class="f-name">' + '<span style="white-space:nowrap">' + esc(displayName(it)) + '</span>' +
            (low ? '<span class="pill amber" style="height:20px;font-size:10px;padding:0 7px;white-space:nowrap">拿不准，你确认下</span>' : '') +
            (it.recorded ? '<span class="pill gray" style="height:20px;font-size:10px;padding:0 7px;white-space:nowrap">已记录</span>' : '') +
          '</div>' +
          '<div class="f-sub">' +
            '<button data-act="ai.itemPortion" data-v="' + idx + '" style="white-space:nowrap">' + esc(portionWord(food, it.amount, it.unit)) + '</button>' +
            (sureWord(it.conf) ? ' · ' + esc(sureWord(it.conf)) : '') +
          '</div>' +
        '</div>' +
        '<div class="f-kcal' + (ses.showDetail ? '' : ' hide') + '">' + esc(amountWord(kcalOf(it), mealTargetKcal())) + '</div>' +
        '<button class="f-check ' + (it.checked ? 'on' : '') + '" data-act="ai.itemCheck" data-v="' + idx + '" aria-label="勾选">' +
          (it.checked ? UI.icon('check', 13) : '') + '</button>' +
      '</div>';
    }).join('');

    var body = '' +
      '<div class="scroll no-tab" style="padding-bottom:96px">' +
        '<div style="padding-top:4px">' +
          photoBlock + title + cards +
          '<button class="btn ghost block" style="margin:10px 0 4px" data-act="ai.addFood">' + UI.icon('plus', 16) + ' 添加食物</button>' +
          '<div class="info-strip" style="margin-top:10px">' + aiBadge() +
            '<span>未勾选的项不会入账；识别结果为估算值，' + DISCLAIM + '。</span></div>' +
        '</div>' +
      '</div>' +
      '<div class="sticky-foot">' +
        '<button class="btn primary" data-act="ai.recordAll">就这样记下</button>' +
        '<button class="btn ghost" data-act="ai.confirmOne">一条条看看</button>' +
      '</div>';

    return {
      html: '<div class="screen">' + head + body + '</div>',
      mount: function () {
        if (typeof Stickers === 'undefined') return;
        if (!ses.stickerShown) {
          ses.stickerShown = true;
          Stickers.pop(Stickers.pick({ kind: 'meal', count: list.length }), 2000);
        }
      }
    };
  });

  UI.action('ai.toggleDetail', function () {
    var ses = ensureSession();
    ses.showDetail = !ses.showDetail;
    UI.refresh();
  });

  UI.action('ai.itemCheck', function (v) {
    var it = itemAt(v);
    if (!it) return;
    it.checked = !it.checked;
    UI.refresh();
  });

  UI.action('ai.itemOpen', function (v) {
    UI.go('foodDetail', { idx: int(v) });
  });

  UI.action('ai.addFood', function () {
    UI.go('correctFood', { idx: 'new' });
  });

  UI.action('ai.confirmOne', function () {
    var ses = ensureSession();
    for (var i = 0; i < ses.selected.length; i++) {
      var it = ses.selected[i];
      if (it.checked && !it.recorded) { UI.go('foodDetail', { idx: i }); return; }
    }
    var anyChecked = checkedItems().length > 0;
    UI.toast(anyChecked ? '这些食物都已经记录过了' : '至少选择一种食物');
  });

  function recordOne(idx, silent) {
    var ses = ensureSession();
    var it = ses.selected[int(idx)];
    if (!it) return null;
    if (it.recorded) {
      if (!silent) UI.toast('这条食物已经记录过了');
      return null;
    }
    var food = foodOf(it.foodId);
    var recUnit = it.unit;
    if (factorOf(food, it.unit) !== 1 && it.unit !== '毫升') recUnit = '克';
    var nut = nutriOf(it);
    var rec = Store.addFoodRecord({
      foodId: it.foodId,
      name: displayName(it),
      emoji: it.customEmoji || food.emoji,
      amount: it.amount,
      unit: recUnit,
      meal: ses.meal || Store.mealByHour(),
      ts: ses.time || Date.now(),
      source: ses.recognized ? 'ai' : 'manual',
      // 显式传入营养值：食物库里没有的菜（AI 认出的新菜）也能正确入账
      kcal: nut.kcal,
      p: nut.p,
      c: nut.c,
      f: nut.f,
      fiber: nut.fiber,
      sodium: nut.sodium
    });
    it.recorded = true;
    it.recId = rec.id;
    return rec;
  }

  UI.action('ai.recordAll', function () {
    var ses = ensureSession();
    var list = ses.selected;
    if (!list.length) { UI.toast('至少选择一种食物'); return; }
    var n = 0;
    for (var i = 0; i < list.length; i++) {
      if (!list[i].checked || list[i].recorded) continue;
      if (recordOne(i, true)) n++;
    }
    if (!n) {
      UI.toast(checkedItems().length ? '这些食物都已经记录过了' : '至少选择一种食物');
      return;
    }
    SESSION = null;
    goHomeKeepingDate();
    UI.toast('记下了 ' + n + ' 样，今天这一天有着落了', 2400);
  });

  UI.action('ai.toCamera', function () {
    UI.go('camera', { meal: VIEW.meal }, { root: true });
  });

  UI.action('ai.backResults', function () { backToResults(); });

  /* ---------- 食物详情 ---------- */
  function nutriRow(label, value, warn) {
    return '<div class="nutri-row' + (warn ? ' warn' : '') + '">' +
      '<span>' + esc(label) + '</span><b>' + esc(value) + '</b></div>';
  }
  function nutWarn(value, target) { return target > 0 && Number(value) > Number(target) * 1.25; }

  UI.register('foodDetail', function (params) {
    var ses = ensureSession();
    var idx = int(params && params.idx);
    DETAIL.idx = idx;
    var it = ses.selected[idx];
    var food = it ? foodOf(it.foodId) : null;
    var head = UI.header('食物信息', {
      back: true,
      right: '<button class="icon-btn" data-act="ai.fdMore" aria-label="更多">' + UI.icon('more', 20) + '</button>'
    });

    if (!it) {
      return {
        html: '<div class="screen">' + head +
          '<div class="scroll no-tab"><div class="empty">' +
          '<div class="emoji">🍽️</div><h4>没有找到这项食物</h4><p>可能已经在结果页删除</p>' +
          '<button class="btn primary" data-act="ai.backResults">回到结果页</button>' +
          '</div></div></div>'
      };
    }

    var nut = nutriOf(it);
    var meal = ses.meal || Store.mealByHour();
    var b = budgetInfo();
    var mt = { p: (b.protein || 0) / 3, c: (b.carb || 0) / 3, f: (b.fat || 0) / 3 };
    var target = mealTargetKcal();
    var rawPct = Math.round(nut.kcal / target * 100);
    var pct = Math.min(100, rawPct);
    var showKj = PREFS.kj;
    var mainVal = showKj ? Math.round(nut.kcal * 4.184) : Math.round(nut.kcal);
    var mainUnit = showKj ? '千焦' : '千卡';
    var altVal = showKj ? (Math.round(nut.kcal) + ' 千卡（kcal）') : (Math.round(nut.kcal * 4.184) + ' 千焦');

    var hero = '' +
      '<div class="card">' +
        '<div class="fd-hero">' +
          '<div class="fd-thumb">' + esc(it.customEmoji || food.emoji) + '</div>' +
          '<div style="flex:1;min-width:0">' +
            '<button class="fd-name" style="text-align:left;padding:0" data-act="ai.fdName">' +
              esc(displayName(it)) +
              '<span class="chev">' + UI.icon('edit', 15) + '</span>' +
            '</button>' +
            '<div class="fd-meta">' +
              '<button class="fd-port" data-act="ai.itemPortion" data-v="' + idx + '">' + esc(qtyText(food, it.amount, it.unit)) + '</button>' +
              '<span>' + esc(Store.mealLabel(meal)) + '</span>' +
            '</div>' +
            '<div class="fd-meta">' +
              '<span class="tag">' + (ses.recognized ? '示例识别结果' : '手动添加') + '</span>' +
              (Number(it.conf) ? '<span class="tag">置信度 ' + Number(it.conf) + '%</span>' : '') +
            '</div>' +
          '</div>' +
        '</div>' +
        '<div class="hr"></div>' +
        '<div class="kcal-ring-card">' +
          '<div class="kcal-ring" style="color:var(--teal-3)">' +
            UI.ring(pct, { size: 116, stroke: 10, color: 'currentColor' }) +
            '<div class="center"><b>' + UI.fmtInt(mainVal) + '</b><span>' + mainUnit + '</span></div>' +
          '</div>' +
          '<div class="nutri-grid">' +
            nutriRow('蛋白质', nut.p + ' 克', nutWarn(nut.p, mt.p)) +
            nutriRow('碳水', nut.c + ' 克', nutWarn(nut.c, mt.c)) +
            nutriRow('脂肪', nut.f + ' 克', nutWarn(nut.f, mt.f)) +
          '</div>' +
        '</div>' +
        '<div class="between" style="margin-top:12px">' +
          '<span class="tiny">' + esc(altVal + ' · 占当餐 ' + rawPct + '%') + '</span>' +
          '<button class="text-btn" style="padding:0;font-size:12px;white-space:nowrap" data-act="ai.toggleKj">' +
            (showKj ? '切换千卡' : '切换千焦') + '</button>' +
        '</div>' +
      '</div>';

    var elementEntry = '' +
      '<div class="list" style="margin-top:14px">' +
        '<button class="li" style="text-align:left;width:100%" data-act="ai.fdElement">' +
          '<div class="li-icon">' + UI.icon('chart', 18) + '</div>' +
          '<div class="li-body"><div class="li-title">元素分析</div>' +
          '<div class="li-sub">三大营养素供能占比与目标对照</div></div>' +
          '<span class="chev">' + UI.icon('chevron', 18) + '</span>' +
        '</button>' +
      '</div>';

    var meta = '' +
      '<div class="meta-chips">' +
        '<button class="meta-chip" data-act="ai.fdTime">' +
          UI.icon('clock', 14) +
          '<b>' + esc(Store.fmtDate(ses.time || Date.now()) + ' ' + Store.fmtTime(ses.time || Date.now())) + '</b>' +
          UI.icon('chevron', 14) +
        '</button>' +
      '</div>' +
      '<div class="chips" style="margin-top:8px">' +
        DATA.MEALS.map(function (m) {
          return '<button class="chip ' + (m.key === meal ? 'on' : '') + '" data-act="ai.fdMeal" data-v="' + m.key + '">' +
            m.emoji + ' ' + m.label + '</button>';
        }).join('') +
      '</div>';

    var note = '' +
      '<div class="info-strip" style="margin-top:14px">' + aiBadge() +
        '<span>识别结果为估算值，' + DISCLAIM + '。</span></div>' +
      '<div class="tiny" style="padding:10px 2px 0">记录前可校对食物名称与份量，修改后会立即重算热量与营养素。</div>';

    var html = '<div class="screen">' + head +
      '<div class="scroll no-tab" style="padding-bottom:96px">' + hero + elementEntry + meta + note + '</div>' +
      '<div class="sticky-foot">' +
        '<button class="btn ghost" data-act="ai.fdCorrect">修正食物</button>' +
        '<button class="btn primary" data-act="ai.fdRecord">记录食物</button>' +
      '</div></div>';

    return { html: html };
  });

  UI.action('ai.toggleKj', function () {
    PREFS.kj = !PREFS.kj;
    UI.refresh();
  });

  UI.action('ai.fdElement', function () {
    UI.go('foodElement', { idx: DETAIL.idx });
  });

  UI.action('ai.fdCorrect', function () {
    UI.go('correctFood', { idx: DETAIL.idx });
  });

  UI.action('ai.fdRecord', function () {
    var ses = ensureSession();
    var rec = recordOne(DETAIL.idx);
    if (!rec) return;
    UI.toast('已加入今日饮食；今日摄入结构已同步至小队战力，队友们都在看着你哦 👀', 2600);
    var settings = Store.state.settings || {};
    if (settings.showAdvice === false) {
      goHomeKeepingDate();
      return;
    }
    UI.go('advice', { meal: ses.meal || Store.mealByHour() });
  });

  UI.action('ai.fdMeal', function (v) {
    var ses = ensureSession();
    ses.meal = v;
    UI.refresh();
  });

  UI.action('ai.fdTime', function () {
    var ses = ensureSession();
    function opt(label, ts) {
      return '<button class="li" style="text-align:left;width:100%" data-act="ai.fdTimePick" data-v="' + ts + '">' +
        '<div class="li-body"><div class="li-title">' + esc(label) + '</div>' +
        '<div class="li-sub">' + esc(Store.fmtDate(ts) + ' ' + Store.fmtTime(ts)) + '</div></div>' +
        '<span class="chev">' + UI.icon('chevron', 18) + '</span></button>';
    }
    var now = Date.now();
    UI.sheet({
      title: '记录时间',
      sub: '演示环境只提供几个常用时间点',
      body: '<div class="list" style="box-shadow:none;border:1px solid var(--line)">' +
        opt('现在', now) +
        opt('今天早餐时间', Store.dayAt(0, 8, 10)) +
        opt('今天午餐时间', Store.dayAt(0, 12, 30)) +
        opt('今天晚上', Store.dayAt(0, 19, 5)) +
        '</div>'
    });
  });

  UI.action('ai.fdTimePick', function (v) {
    var ses = ensureSession();
    ses.time = int(v) > 0 ? int(v) : Date.now();
    UI.closeLayer();
    UI.refresh();
  });

  UI.action('ai.fdName', function () {
    var it = itemAt(DETAIL.idx);
    if (!it) return;
    UI.sheet({
      title: '修改名称',
      sub: '名称只影响这条记录，不会修改食物库',
      body: '<div class="field"><label>食物名称</label>' +
        '<input class="input" id="fdNameInput" maxlength="20" value="' + esc(displayName(it)) + '" placeholder="请输入食物名称"></div>' +
        '<div class="btn-row" style="margin-top:14px">' +
        '<button class="btn ghost" data-act="ai.pClose">取消</button>' +
        '<button class="btn primary" data-act="ai.fdNameSave" data-v="' + DETAIL.idx + '">保存</button>' +
        '</div>'
    });
  });

  UI.action('ai.fdNameSave', function (v) {
    var it = itemAt(v);
    var input = document.getElementById('fdNameInput');
    if (!it || !input) return;
    var name = String(input.value || '').replace(/^\s+|\s+$/g, '').slice(0, 20);
    if (!name) { UI.toast('请输入食物名称'); return; }
    it.customName = name;
    UI.closeLayer();
    UI.refresh();
  });

  UI.action('ai.fdMore', function () {
    var idx = DETAIL.idx;
    UI.sheet({
      title: '更多操作',
      body: '<div class="list" style="box-shadow:none;border:1px solid var(--line)">' +
        '<button class="li" style="text-align:left;width:100%" data-act="ai.fdRetry">' +
          '<div class="li-icon">' + UI.icon('refresh', 18) + '</div>' +
          '<div class="li-body"><div class="li-title">重新识别</div>' +
          '<div class="li-sub">回到扫描页，再识别一次这张照片</div></div></button>' +
        '<button class="li" style="text-align:left;width:100%" data-act="ai.fdDelete" data-v="' + idx + '">' +
          '<div class="li-icon amber">' + UI.icon('trash', 18) + '</div>' +
          '<div class="li-body"><div class="li-title">删除这一项</div>' +
          '<div class="li-sub">只从本次识别结果里移除，不影响已保存记录</div></div></button>' +
        '</div>'
    });
  });

  UI.action('ai.fdDelete', function (v) {
    var ses = ensureSession();
    var idx = int(v);
    UI.confirm({
      title: '删除这一项？',
      text: '删除后本次识别结果里不再包含它，可以回到结果页重新添加。',
      ok: '删除',
      cancel: '取消',
      danger: true
    }).then(function (yes) {
      if (!yes) return;
      ses.selected.splice(idx, 1);
      backToResults();
    });
  });

  UI.action('ai.fdRetry', function () {
    var ses = ensureSession();
    UI.closeLayer();
    UI.go('recognizing', { meal: ses.meal || Store.mealByHour(), mode: ses.mode || 'photo' });
  });

  /* ---------- 修正食物 ---------- */
  function cfKeyOf(params) {
    if (params && params.id) return 'r:' + params.id;
    if (!params || params.idx == null || params.idx === 'new') return 'n:' + (params.foodId || '') + ':' + (params.pick || '') + ':' + (SESSION ? SESSION.selected.length : 0);
    return 's:' + int(params.idx);
  }

  function cfInit(params) {
    var key = cfKeyOf(params);
    if (CF && CF.key === key) return;
    var draft = { key: key, mode: 'new', idx: -1, recId: null, foodId: DATA.FOODS[0].id, grams: DATA.FOODS[0].amount, unit: DATA.FOODS[0].unit || '克', query: '' };
    // 从「常吃库」进入时预选对应食物（可选增强）
    if (params && params.foodId && !params.id && (params.idx == null || params.idx === 'new')) {
      var f0 = foodOf(params.foodId);
      draft.foodId = f0.id;
      draft.grams = Number(f0.amount) || 100;
      draft.unit = f0.unit || '克';
    }
    if (params && params.id) {
      var rec = recordById(params.id);
      if (rec) {
        draft.mode = 'record';
        draft.recId = rec.id;
        draft.foodId = rec.foodId;
        draft.grams = Number(rec.amount) || 100;
        draft.unit = rec.unit || foodOf(rec.foodId).unit || '克';
      }
    } else if (params && params.idx != null && params.idx !== 'new') {
      var it = itemAt(params.idx);
      if (it) {
        draft.mode = 'session';
        draft.idx = int(params.idx);
        draft.foodId = it.foodId;
        draft.grams = Number(it.amount) || 100;
        draft.unit = it.unit || foodOf(it.foodId).unit || '克';
      }
    }
    var food = foodOf(draft.foodId);
    if (!food.units || !food.units[draft.unit]) draft.unit = food.unit || '克';
    CF = draft;
  }

  function cfMatches() {
    var q = String(CF.query || '').replace(/^\s+|\s+$/g, '');
    return DATA.FOODS.filter(function (f) {
      if (!q) return true;
      if (f.name.indexOf(q) >= 0) return true;
      if (f.cat && f.cat.indexOf(q) >= 0) return true;
      var al = f.aliases || [];
      for (var i = 0; i < al.length; i++) if (al[i].indexOf(q) >= 0) return true;
      return false;
    });
  }

  function cfListHtml() {
    var list = cfMatches();
    if (!list.length) {
      return '<div class="empty" style="padding:26px 16px"><div class="emoji">🔍</div>' +
        '<h4>没有找到相关食物</h4><p>试试食物名称或常见别名，如「鲈鱼」「西红柿」</p></div>';
    }
    return list.map(function (f) {
      var on = f.id === CF.foodId;
      return '<button class="li no-line" style="text-align:left;width:100%" data-act="ai.cfPick" data-v="' + esc(f.id) + '">' +
        '<div class="f-thumb" style="width:40px;height:40px;font-size:20px">' + f.emoji + '</div>' +
        '<div class="li-body"><div class="li-title">' + esc(f.name) + '</div>' +
        '<div class="li-sub">每 100 克 ' + f.kcal + ' 千卡 · 常见 ' + qtyText(f, f.amount, f.unit) + '</div></div>' +
        (on ? '<span class="pill">已选</span>' : '<span class="chev">' + UI.icon('chevron', 18) + '</span>') +
        '</button>';
    }).join('');
  }

  function cfPaint() {
    var food = foodOf(CF.foodId);
    var factor = factorOf(food, CF.unit);
    var qtyEl = document.getElementById('cfQty');
    if (qtyEl) qtyEl.value = String(Store.round(CF.grams / factor, 1));
    var unitEl = document.getElementById('cfUnit');
    if (unitEl) unitEl.textContent = CF.unit;
    var gramsEl = document.getElementById('cfGrams');
    if (gramsEl) gramsEl.textContent = String(Math.round(CF.grams));
    var kcalEl = document.getElementById('cfKcal');
    if (kcalEl) kcalEl.textContent = String(Math.round(Store.nutritionOf(food, CF.grams).kcal));
    var perEl = document.getElementById('cfPer100');
    if (perEl) perEl.textContent = '每 100 克 ' + food.kcal + ' 千卡';
  }

  function cfApplyQty(value) {
    var food = foodOf(CF.foodId);
    var factor = factorOf(food, CF.unit);
    var qty = Number(value);
    if (isNaN(qty) || qty <= 0) qty = Store.round(CF.grams / factor, 1) || 1;
    CF.grams = Math.max(factor === 1 ? 5 : factor * 0.25, Store.round(qty * factor, 1));
    var gramsEl = document.getElementById('cfGrams');
    if (gramsEl) gramsEl.textContent = String(Math.round(CF.grams));
    var kcalEl = document.getElementById('cfKcal');
    if (kcalEl) kcalEl.textContent = String(Math.round(Store.nutritionOf(food, CF.grams).kcal));
  }

  UI.register('correctFood', function (params) {
    cfInit(params || {});
    var food = foodOf(CF.foodId);
    var factor = factorOf(food, CF.unit);
    var units = Object.keys(food.units || { '克': 1 });
    var unitsHtml = units.map(function (u) {
      return '<button class="chip ' + (u === CF.unit ? 'on' : '') + '" data-act="ai.cfUnit" data-v="' + esc(u) + '">' + esc(u) + '</button>';
    }).join('');
    var quickHtml = [0.5, 1, 1.5].map(function (k) {
      var g = Math.round(food.amount * k);
      var label = k === 0.5 ? '半份' : (k === 1 ? '一份' : '一份半');
      return '<button class="chip ghost" data-act="ai.cfQuick" data-v="' + g + '">' + label + ' · ' + g + ' 克</button>';
    }).join('');
    var head = headerWide('修正食物', '<button class="text-btn" style="white-space:nowrap" data-act="ai.cfSave">保存</button>');

    var html = '' +
      '<div class="screen">' + head +
        '<div class="scroll no-tab">' +
          '<div class="field" style="margin-top:2px">' +
            '<input class="input" id="cfSearch" autocomplete="off" value="' + esc(CF.query) + '" placeholder="搜索食物名称或别名，如 鲈鱼、西兰花">' +
            '<div class="form-hint">支持名称、别名与分类，如「土豆」「西红柿」「轻食」。</div>' +
          '</div>' +
          '<div class="card tight">' +
            '<div class="between">' +
              '<div class="row" style="gap:10px">' +
                '<div class="f-thumb" style="width:44px;height:44px;font-size:22px">' + food.emoji + '</div>' +
                '<div><div style="font-size:15px;font-weight:650">' + esc(food.name) + '</div>' +
                '<div class="tiny" id="cfPer100">每 100 克 ' + food.kcal + ' 千卡</div></div>' +
              '</div>' +
              '<div class="f-kcal"><b id="cfKcal">' + Math.round(Store.nutritionOf(food, CF.grams).kcal) + '</b><span>千卡 / kcal</span></div>' +
            '</div>' +
            '<div class="hr"></div>' +
            '<div class="num-stepper">' +
              '<button class="step-btn" data-act="ai.cfStep" data-v="-1">' + UI.icon('minus', 18) + '</button>' +
              '<input class="input" id="cfQty" type="number" inputmode="decimal" min="0.1" step="0.5" value="' + Store.round(CF.grams / factor, 1) + '">' +
              '<span class="input-unit" id="cfUnit">' + esc(CF.unit) + '</span>' +
              '<button class="step-btn" data-act="ai.cfStep" data-v="1">' + UI.icon('plus', 18) + '</button>' +
            '</div>' +
            '<div class="chips" style="margin-top:12px">' + unitsHtml + '</div>' +
            '<div class="form-label" style="margin-top:14px">常见份量</div>' +
            '<div class="chips">' + quickHtml + '</div>' +
            '<div class="tiny" style="margin-top:10px">当前约 <b id="cfGrams">' + Math.round(CF.grams) + '</b> 克 · 换单位时按食物库系数换算。</div>' +
          '</div>' +
          '<div class="section-title" style="margin-top:8px">食物库<span class="link" id="cfCount">共 ' + cfMatches().length + ' 项</span></div>' +
          '<div class="list" id="cfList">' + cfListHtml() + '</div>' +
          '<div class="info-note">' + UI.icon('info', 14) +
            '<span>修改只影响这条待记录内容，不会改动历史记录。</span></div>' +
        '</div>' +
      '</div>';

    return {
      html: html,
      mount: function () {
        var search = document.getElementById('cfSearch');
        if (search) {
          search.addEventListener('input', function () {
            CF.query = search.value;
            var box = document.getElementById('cfList');
            if (box) box.innerHTML = cfListHtml();
            var count = document.getElementById('cfCount');
            if (count) count.textContent = '共 ' + cfMatches().length + ' 项';
          });
        }
        var qty = document.getElementById('cfQty');
        if (qty) {
          qty.addEventListener('input', function () { cfApplyQty(qty.value); });
        }
      }
    };
  });

  UI.action('ai.cfPick', function (v) {
    CF.foodId = v;
    var food = foodOf(v);
    CF.grams = Number(food.amount) || 100;
    var units = food.units || { '克': 1 };
    if (!units[CF.unit]) CF.unit = food.unit || Object.keys(units)[0] || '克';
    UI.refresh();
  });

  UI.action('ai.cfUnit', function (v) {
    var food = foodOf(CF.foodId);
    var units = food.units || { '克': 1 };
    if (!units[v]) return;
    CF.unit = v;
    UI.refresh();
    cfPaint();
  });

  UI.action('ai.cfStep', function (v) {
    var food = foodOf(CF.foodId);
    var factor = factorOf(food, CF.unit);
    var stepGrams = factor === 1 ? 10 : Math.max(1, Math.round(factor / 2));
    var grams = Math.round(CF.grams) + stepGrams * (int(v) >= 0 ? 1 : -1);
    CF.grams = Math.max(factor === 1 ? 10 : factor * 0.5, grams);
    UI.refresh();
    cfPaint();
  });

  UI.action('ai.cfQuick', function (v) {
    CF.grams = Math.max(5, int(v));
    UI.refresh();
    cfPaint();
  });

  UI.action('ai.cfSave', function () {
    var food = foodOf(CF.foodId);
    var grams = Math.max(1, Math.round(CF.grams));
    var unit = CF.unit || food.unit || '克';
    if (CF.mode === 'record') {
      var rec = recordById(CF.recId);
      if (!rec) { UI.toast('该记录已不存在'); backToResults(); return; }
      var nut = Store.nutritionOf(food, grams);
      rec.foodId = food.id;
      rec.name = food.name;
      rec.emoji = food.emoji;
      rec.amount = grams;
      rec.unit = unit;
      rec.kcal = Math.round(nut.kcal);
      rec.p = nut.p; rec.c = nut.c; rec.f = nut.f;
      rec.fiber = nut.fiber; rec.sodium = nut.sodium;
      Store.save();
      UI.toast('已更新记录');
      UI.back();
      return;
    }
    if (CF.mode === 'session') {
      var it = itemAt(CF.idx);
      if (it) {
        it.foodId = food.id;
        it.amount = grams;
        it.unit = unit;
        it.customName = '';
      }
      UI.back();
      return;
    }
    var ses = ensureSession();
    ses.selected.push({ foodId: food.id, amount: grams, unit: unit, conf: 100, checked: true, recorded: false });
    var st = UI.stack;
    var prev = st[st.length - 2];
    if (prev && prev.name === 'results') { UI.back(); return; }
    UI.go('results', {}, { root: true });
  });

  /* ---------- 元素分析 ---------- */
  function elementTarget(params) {
    if (params && params.id) {
      var rec = recordById(params.id);
      if (rec) return { foodId: rec.foodId, amount: rec.amount, unit: rec.unit, meal: rec.meal, name: rec.name, emoji: rec.emoji };
    }
    var it = SESSION && int(params && params.idx) >= 0 ? SESSION.selected[int(params.idx)] : null;
    if (it) {
      return { foodId: it.foodId, amount: it.amount, unit: it.unit, meal: SESSION.meal, name: displayName(it), emoji: it.customEmoji || foodOf(it.foodId).emoji };
    }
    return null;
  }

  function shareRing(label, pct, colorVar, grams) {
    return '<div style="flex:1;text-align:center;color:' + colorVar + '">' +
      '<div style="position:relative;width:82px;height:82px;margin:0 auto">' +
        UI.ring(pct, { size: 82, stroke: 8, color: 'currentColor' }) +
        '<div style="position:absolute;inset:0;display:flex;flex-direction:column;align-items:center;justify-content:center">' +
          '<b style="font-size:15px;color:var(--ink)">' + pct + '%</b>' +
          '<span class="tiny" style="font-size:9px;line-height:1.2">' + esc(label) + '</span>' +
        '</div>' +
      '</div>' +
      '<div class="tiny" style="margin-top:6px">' + grams + ' 克</div>' +
      '</div>';
  }

  function barBlock(title, raw, pct, valueText) {
    return '<div class="between"><b style="font-size:13px">' + esc(title) + '</b>' +
      '<span class="tiny">' + esc(valueText) + '</span></div>' +
      '<div class="bar' + (raw > 100 ? ' warn' : '') + '" style="margin-top:8px">' +
        '<i style="width:' + Math.min(100, pct) + '%"></i></div>';
  }

  UI.register('foodElement', function (params) {
    var t = elementTarget(params || {});
    var head = UI.header('元素分析');
    if (!t) {
      return {
        html: '<div class="screen">' + head +
          '<div class="scroll no-tab"><div class="empty"><div class="emoji">🥗</div>' +
          '<h4>没有可分析的食物</h4><p>回到结果页选择一项食物再试</p>' +
          '<button class="btn primary" data-act="ai.backResults">回到结果页</button></div></div></div>'
      };
    }
    var food = foodOf(t.foodId);
    var nut = Store.nutritionOf(food, t.amount);
    var pe = nut.p * 4, ce = nut.c * 4, fe = nut.f * 9;
    var totalE = pe + ce + fe;
    var share = totalE > 0
      ? { p: Math.round(pe / totalE * 100), c: Math.round(ce / totalE * 100), f: Math.round(fe / totalE * 100) }
      : { p: 0, c: 0, f: 0 };

    var b = budgetInfo();
    var mealTarget = mealTargetKcal();
    var rawMeal = Math.round(nut.kcal / mealTarget * 100);
    var rawDay = Math.round(nut.kcal / b.budget * 100);

    var rows = [
      ['热量', UI.fmtInt(Math.round(nut.kcal)) + ' 千卡（kcal）'],
      ['蛋白质', nut.p + ' 克'],
      ['脂肪', nut.f + ' 克'],
      ['碳水化合物', nut.c + ' 克'],
      ['膳食纤维', (nut.fiber == null ? '—' : nut.fiber + ' 克')],
      ['糖', '—'],
      ['钠', (nut.sodium == null ? '—' : Math.round(nut.sodium) + ' 毫克')]
    ];
    var tableHtml = rows.map(function (r) {
      return '<div class="nutri-row"><span>' + esc(r[0]) + '</span><b>' + esc(r[1]) + '</b></div>';
    }).join('');

    var sum = Store.todayMealSummary();
    var tips = [];
    if (rawMeal <= 100) {
      tips.push('这份食物约占当餐目标的 ' + rawMeal + '%，还可以配一份蔬菜或一份蛋白质把这一餐补完整。');
    } else {
      tips.push('这份食物约占当餐目标的 ' + rawMeal + '%，其余餐次可以选得清淡一些。');
    }
    if (nut.p >= 10) tips.push('蛋白质供给比较充足，和蔬菜一起吃更容易有饱腹感。');
    if (sum.sodium >= 1500) tips.push('今日钠摄入已接近建议上限，接下来可以少放一点酱料。');
    tips.push('缺数据的字段统一显示「—」，我们不会用估算值填充。');

    var heroCard = '' +
      '<div class="card">' +
        '<div><b style="font-size:14px">三大营养素供能占比</b>' +
          '<div class="tiny" style="margin-top:3px">' + esc(t.name + ' · ' + qtyText(food, t.amount, t.unit)) + '</div>' +
          '<div class="tiny" style="margin-top:2px">蛋白 4 · 碳水 4 · 脂肪 9 千卡/克</div>' +
        '</div>' +
        '<div class="row" style="margin-top:16px;gap:8px;align-items:flex-start">' +
          shareRing('蛋白质', share.p, 'var(--teal-3)', nut.p) +
          shareRing('碳水', share.c, 'var(--amber)', nut.c) +
          shareRing('脂肪', share.f, 'var(--blue)', nut.f) +
        '</div>' +
        '<div class="tiny" style="margin-top:14px">' +
          esc('供能占比按蛋白质 ' + nut.p + ' 克、碳水 ' + nut.c + ' 克、脂肪 ' + nut.f + ' 克换算，合计约 ' + Math.round(totalE) + ' 千卡。') +
        '</div>' +
      '</div>';

    var tableCard = '' +
      '<div class="card">' +
        '<div class="between"><b style="font-size:14px">营养明细</b><span class="tiny">按当前份量折算</span></div>' +
        '<div class="nutri-grid" style="margin-top:12px">' + tableHtml + '</div>' +
        '<div class="tiny" style="margin-top:12px">糖、部分维生素在数据源中未收录，统一显示「—」。</div>' +
      '</div>';

    var compareCard = '' +
      '<div class="card">' +
        '<div class="between"><b style="font-size:14px">目标对照</b><span class="tiny">按今日预算 ' + UI.fmtInt(b.budget) + ' 千卡</span></div>' +
        '<div style="margin-top:14px">' +
          barBlock('当餐目标', rawMeal, rawMeal, Math.round(nut.kcal) + ' / ' + mealTarget + ' 千卡') +
        '</div>' +
        '<div style="margin-top:16px">' +
          barBlock('当日目标', rawDay, rawDay, Math.round(nut.kcal) + ' / ' + UI.fmtInt(b.budget) + ' 千卡') +
        '</div>' +
      '</div>';

    var tipCard = '' +
      '<div class="card">' +
        '<div class="between"><b style="font-size:14px">分析提示</b>' + aiBadge() + '</div>' +
        '<div class="stack" style="margin-top:10px">' +
          tips.map(function (x) {
            return '<div class="small" style="line-height:1.7;color:var(--ink-2)">· ' + esc(x) + '</div>';
          }).join('') +
        '</div>' +
        '<div class="tiny" style="margin-top:12px">' + esc(DISCLAIM) + '。</div>' +
      '</div>';

    return {
      html: '<div class="screen">' + head +
        '<div class="scroll no-tab">' + heroCard + tableCard + compareCard + tipCard + '</div></div>'
    };
  });

  /* ---------- AI 饮食建议 ---------- */
  function adviceFeedback(i) {
    var v = FB[i];
    return '<div class="feedback">' +
      '<button class="' + (v === 1 ? 'on' : '') + '" data-act="ai.adviceFb" data-v="' + i + ':1">有用</button>' +
      '<button class="' + (v === 0 ? 'on' : '') + '" data-act="ai.adviceFb" data-v="' + i + ':0">没用</button>' +
      '</div>';
  }

  // 会员锁已移除：所有建议直接完整展示
  function adviceCard(i, iconName, title, text) {
    var inner = '<h4>' + UI.icon(iconName, 16) + esc(title) + '</h4>' +
      '<p class="quote">' + text + '</p>' +
      adviceFeedback(i);
    return '<div class="advice-card">' + inner + '</div>';
  }

  UI.register('advice', function (params) {
    var p = params || {};
    var sum = Store.todayMealSummary();
    var meal = p.meal || Store.mealByHour();
    var head = UI.header('AI 饮食建议');

    if (!sum.rows.length) {
      return {
        html: '<div class="screen">' + head +
          '<div class="scroll no-tab"><div class="empty"><div class="emoji">🥗</div>' +
          '<h4>今天还没有饮食记录</h4><p>先记录一餐，AI 就能帮你看这一餐的结构</p>' +
          '<button class="btn primary" data-act="ai.toCamera">去拍一张</button>' +
          '</div></div></div>'
      };
    }

    var m = { kcal: 0, p: 0, c: 0, f: 0 };
    for (var i = 0; i < sum.rows.length; i++) {
      var r = sum.rows[i];
      if (r.meal !== meal) continue;
      m.kcal += Number(r.kcal) || 0;
      m.p += Number(r.p) || 0;
      m.c += Number(r.c) || 0;
      m.f += Number(r.f) || 0;
    }
    m.kcal = Math.round(m.kcal);
    m.p = Store.round(m.p, 1);
    m.c = Store.round(m.c, 1);
    m.f = Store.round(m.f, 1);

    var mealName = Store.mealLabel(meal);
    var c1 = '这餐' + (m.kcal ? '约 ' + m.kcal + ' 千卡' : '的结构') + '，蛋白质 ' + m.p + ' 克、碳水 ' + m.c + ' 克、脂肪 ' + m.f + ' 克。';
    if (m.p < 15) {
      c1 += '蛋白质偏少，下午可能会有点饿。下次可以先吃菜和蛋白质，再吃主食。';
    } else {
      c1 += '蛋白质的量还不错，主食和菜的比例也比较均衡，保持这个搭配就好。';
    }
    if (m.c > 60 && m.c > m.p * 3) c1 += '碳水主要来自主食，可以留一小碗到下一餐。';

    var remain = sum.remain;
    var c2;
    if (remain >= 400) {
      c2 = '今天还剩 ' + UI.fmtInt(remain) + ' 千卡。' + mealName + '之后如果还有一餐，可以是一份清蒸鱼 + 一碗杂粮饭 + 一份炒青菜，大约 300 千卡，蛋白质和蔬菜都比较够。';
    } else if (remain >= 200) {
      c2 = '今天还剩 ' + UI.fmtInt(remain) + ' 千卡。下一餐可以是一碗杂粮饭 + 一份炒青菜 + 一个水煮蛋，大约 250 千卡，吃完不会太撑。';
    } else if (remain > 0) {
      c2 = '今天还剩 ' + UI.fmtInt(remain) + ' 千卡。晚一点可以选一份凉拌蔬菜或一杯无糖豆浆，大约 100 千卡，把剩余空间留给蛋白质。';
    } else {
      c2 = '今天的预算已经接近建议上限，晚一些可以选一杯无糖豆浆或一份凉拌蔬菜，明天再按正常节奏记录就好。';
    }

    var names = sum.rows.map(function (x) { return x.name || ''; }).join('|');
    var swaps = [];
    if (names.indexOf('红烧肉') >= 0) swaps.push('把红烧肉换成清蒸鱼，同样一份约少 180 千卡，蛋白质还更充足。');
    if (names.indexOf('奶茶') >= 0) swaps.push('把珍珠奶茶换成无糖茶，一杯约少 200 千卡。');
    if (names.indexOf('米饭') >= 0) swaps.push('把白米饭换成杂粮饭，同样一碗约少 10 千卡，膳食纤维更多。');
    if (swaps.length < 3) swaps.push('炒菜少放一勺油，一道菜约少 60 千卡。');
    if (swaps.length < 3) swaps.push('把下午的饼干换成一小把坚果或一个苹果，饱腹感更久。');
    swaps = swaps.slice(0, 3);
    var c3 = swaps.join(' ');

    var allergens = (Store.state.profile && Store.state.profile.allergens) || [];
    var allergenNote = allergens.length
      ? '<div class="info-note" style="margin:2px 0 12px">' + UI.icon('shield', 14) +
        '<span>已按你的过敏原设置（' + esc(allergens.join('、')) + '）避开相关食材。</span></div>'
      : '';

    var hero = '' +
      '<div class="advice-hero">' +
        '<div class="ah-top">' + aiBadge() + '</div>' +
        '<h2>今天这餐，AI 帮你看过</h2>' +
        '<p>' + esc(DISCLAIM) + '</p>' +
        '<div class="ah-stats">' +
          '<div><b>' + UI.fmtInt(sum.intake) + '</b>今日摄入（千卡）</div>' +
          '<div><b>' + (sum.remain > 0 ? UI.fmtInt(sum.remain) : 0) + '</b>今日剩余（千卡）</div>' +
        '</div>' +
      '</div>';

    var cards = adviceCard(0, 'sparkle', '单餐点评', c1) +
      adviceCard(1, 'clock', '当日剩余建议', c2) +
      adviceCard(2, 'refresh', '健康替换建议', c3);

    var freeCta = '';

    var foot = '<div class="disclaimer"><b>说明：</b>以上内容由 AI 依据记录的食物与份量生成，' +
      esc(DISCLAIM) + '。若与身体感受或医嘱不一致，请以医嘱为准。</div>';

    return {
      html: '<div class="screen">' + head +
        '<div class="scroll no-tab" style="padding-bottom:96px">' + hero + allergenNote + cards + freeCta + foot + '</div>' +
        '<div class="sticky-foot">' +
          '<button class="btn ghost" data-act="ai.goDiet">查看今日饮食</button>' +
          '<button class="btn primary" data-act="ai.goHome">回首页</button>' +
        '</div></div>'
    };
  });

  UI.action('ai.adviceFb', function (v) {
    var pr = pair(v);
    var i = int(pr[0]);
    var val = int(pr[1]);
    FB[i] = val;
    UI.toast(val === 1 ? '已记录：这条建议有用' : '已记录：这条建议没用');
    UI.refresh();
  });

  UI.action('ai.goHome', function () {
    goHomeKeepingDate();
  });

  UI.action('ai.goDiet', function () {
    UI.go('diet', {});
  });

  /* ---------- 异常页（六类共用版式） ---------- */
  function exDef(type) {
    return DATA.EXCEPTIONS[type] || DATA.EXCEPTIONS.fail;
  }

  function exActions(type, streak) {
    var manualFirst = streak >= 3 && (type === 'fail' || type === 'notfood');
    if (type === 'network') {
      return { p: { act: 'retry', text: '重试', cls: 'primary' }, s: { act: 'home', text: '稍后再说', cls: 'ghost' } };
    }
    if (type === 'permission') {
      return { p: { act: 'grant', text: '去开启权限', cls: 'primary' }, s: { act: 'album', text: '从相册选择', cls: 'ghost' } };
    }
    if (type === 'blurry') {
      return manualFirst
        ? { p: { act: 'manual', text: '手动搜索食物', cls: 'primary' }, s: { act: 'retake', text: '重新拍摄', cls: 'ghost' } }
        : { p: { act: 'retake', text: '重新拍摄', cls: 'primary' }, s: { act: 'album', text: '换图上传', cls: 'ghost' } };
    }
    return manualFirst
      ? { p: { act: 'manual', text: '手动搜索食物', cls: 'primary' }, s: { act: 'retake', text: '重新拍摄', cls: 'ghost' } }
      : { p: { act: 'retake', text: '重新拍摄', cls: 'primary' }, s: { act: 'manual', text: '手动搜索食物', cls: 'ghost' } };
  }

  function exArt(art) {
    var head = '<svg class="ex-art" viewBox="0 0 150 150" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">';
    var body;
    if (art === 'notfood') {
      body = '<circle cx="75" cy="78" r="40" fill="currentColor" opacity=".07"/>' +
        '<circle cx="75" cy="78" r="40"/>' +
        '<circle cx="75" cy="78" r="24" opacity=".5"/>' +
        '<path d="M32 34v20M26 34v12a6 6 0 0 0 12 0V34" opacity=".7"/>' +
        '<path d="M118 34v44M112 34c6 6 6 14 0 18" opacity=".7"/>' +
        '<path d="M44 112l60-66" stroke-width="5"/>';
    } else if (art === 'blurry') {
      body = '<rect x="24" y="46" width="86" height="62" rx="12" fill="currentColor" opacity=".07"/>' +
        '<rect x="24" y="46" width="86" height="62" rx="12"/>' +
        '<circle cx="46" cy="66" r="7" opacity=".7"/>' +
        '<path d="M32 96l20-20 14 13 12-10 20 20" opacity=".85"/>' +
        '<path d="M118 58c6 6 6 14 0 20M126 50c9 9 9 22 0 31" opacity=".55"/>';
    } else if (art === 'network') {
      body = '<path d="M30 66a58 58 0 0 1 90 0" opacity=".9"/>' +
        '<path d="M46 82a36 36 0 0 1 58 0" opacity=".9"/>' +
        '<path d="M62 98a18 18 0 0 1 26 0" opacity=".9"/>' +
        '<circle cx="75" cy="116" r="4" fill="currentColor"/>' +
        '<path d="M34 40l82 82" stroke-width="5"/>';
    } else if (art === 'permission') {
      body = '<rect x="26" y="52" width="88" height="62" rx="14" fill="currentColor" opacity=".07"/>' +
        '<rect x="26" y="52" width="88" height="62" rx="14"/>' +
        '<path d="M60 52l8-10h16l8 10" opacity=".8"/>' +
        '<circle cx="70" cy="82" r="18"/>' +
        '<circle cx="70" cy="82" r="8" opacity=".55"/>' +
        '<path d="M128 40l-104 74" stroke-width="5"/>';
    } else {
      body = '<circle cx="66" cy="66" r="34" fill="currentColor" opacity=".07"/>' +
        '<circle cx="66" cy="66" r="34"/>' +
        '<path d="M92 92l24 24" stroke-width="5"/>' +
        '<path d="M55 57l22 18M77 57L55 75" opacity=".9"/>';
    }
    return head + body + '</svg>';
  }

  function runEx(which) {
    var type = EXCTX.type;
    var cfg = exActions(type, EXCTX.streak)[which];
    var meal = EXCTX.meal || (SESSION && SESSION.meal) || Store.mealByHour();
    if (!cfg) return;
    if (cfg.act === 'retake') { UI.go('camera', { meal: meal }, { root: true }); return; }
    if (cfg.act === 'manual') { UI.go('correctFood', { idx: 'new' }); return; }
    if (cfg.act === 'album') { openAlbum(false, meal); return; }
    if (cfg.act === 'retry') { UI.go('recognizing', { meal: meal, mode: (SESSION && SESSION.mode) || 'photo' }); return; }
    if (cfg.act === 'grant') {
      setScenario('normal');
      UI.toast('已开启相机权限（模拟）');
      UI.go('camera', { meal: meal }, { root: true });
      return;
    }
    UI.go('home', {}, { root: true });
  }

  UI.register('exception', function (params) {
    var p = params || {};
    var type = p.type && DATA.EXCEPTIONS[p.type] ? p.type : 'fail';
    var def = exDef(type);
    EXCTX = {
      type: type,
      meal: p.meal || (SESSION && SESSION.meal) || Store.mealByHour(),
      streak: EX.last === type ? EX.streak : 0
    };
    var acts = exActions(type, EXCTX.streak);
    var photo = (SESSION && SESSION.photo) || null;
    var hint = EXCTX.streak >= 3
      ? '<div class="info-note" style="width:100%;margin-bottom:12px">' + UI.icon('info', 14) +
        '<span>一直识别不出来？手动记录会更快。</span></div>'
      : '';

    var html = '' +
      '<div class="screen exception">' +
        '<div class="ex-head">' +
          '<button class="icon-btn" data-act="ai.exClose" aria-label="关闭">' + UI.icon('close', 20) + '</button>' +
        '</div>' +
        '<div class="ex-body">' +
          exArt(def.art) +
          '<h2>' + esc(def.title) + '</h2>' +
          '<p>' + esc(def.desc) + '</p>' +
          (photo ? '<div class="ex-thumb"><img src="' + photo + '" alt="已拍的照片" style="width:100%;height:100%;object-fit:cover"></div>' : '') +
          hint +
          '<div class="ex-actions">' +
            '<button class="btn ' + acts.p.cls + ' block" data-act="ai.exPrimary">' + esc(acts.p.text) + '</button>' +
            '<button class="btn ' + acts.s.cls + ' block" data-act="ai.exSecondary">' + esc(acts.s.text) + '</button>' +
          '</div>' +
        '</div>' +
      '</div>';

    return { html: html };
  });

  UI.action('ai.exPrimary', function () { runEx('p'); });
  UI.action('ai.exSecondary', function () { runEx('s'); });
  UI.action('ai.exClose', function () { backToCamera(); });

  /* ---------- 饮食记录详情 ---------- */
  var SOURCE_LABEL = { ai: 'AI 识别', scan: '扫码识别', manual: '手动录入' };

  UI.register('recordDetail', function (params) {
    var rec = recordById(params && params.id);
    var head = UI.header('饮食记录', {
      back: true,
      right: rec
        ? '<button class="icon-btn" data-act="ai.recDelete" data-v="' + esc(rec.id) + '" aria-label="删除">' + UI.icon('trash', 20) + '</button>'
        : '<span></span>'
    });
    if (!rec) {
      return {
        html: '<div class="screen">' + head +
          '<div class="scroll no-tab"><div class="empty"><div class="emoji">🍽️</div>' +
          '<h4>该记录已不存在</h4><p>可能已经在其他端删除，回到今日饮食看看</p>' +
          '<button class="btn primary" data-act="ai.goDiet">回到今日饮食</button></div></div></div>'
      };
    }
    var food = foodOf(rec.foodId);
    var source = SOURCE_LABEL[rec.source] || 'AI 识别';
    var nut = { kcal: rec.kcal, p: rec.p, c: rec.c, f: rec.f, fiber: rec.fiber, sodium: rec.sodium };
    var target = mealTargetKcal();
    var pct = Math.min(100, Math.round(rec.kcal / target * 100));

    var hero = '' +
      '<div class="card">' +
        '<div class="fd-hero">' +
          '<div class="fd-thumb">' + (rec.emoji || food.emoji) + '</div>' +
          '<div style="flex:1;min-width:0">' +
            '<div class="fd-name">' + esc(rec.name) + '</div>' +
            '<div class="fd-meta"><span>' + esc(Store.fmtDate(rec.ts) + ' ' + Store.fmtTime(rec.ts)) + '</span>' +
            '<span>·</span><span>' + esc(Store.mealLabel(rec.meal)) + '</span></div>' +
            '<div class="fd-meta"><span class="tag">' + esc(source) + '</span>' +
            '<span class="tag">' + esc(qtyText(food, rec.amount, rec.unit)) + '</span></div>' +
          '</div>' +
        '</div>' +
        '<div class="hr"></div>' +
        '<div class="kcal-ring-card">' +
          '<div class="kcal-ring" style="color:var(--teal-3)">' +
            UI.ring(pct, { size: 116, stroke: 10, color: 'currentColor' }) +
            '<div class="center"><b>' + UI.fmtInt(rec.kcal) + '</b><span>千卡</span></div>' +
          '</div>' +
          '<div class="nutri-grid">' +
            nutriRow('蛋白质', nut.p + ' 克', false) +
            nutriRow('碳水', nut.c + ' 克', false) +
            nutriRow('脂肪', nut.f + ' 克', false) +
          '</div>' +
        '</div>' +
        '<div class="tiny" style="margin-top:12px">' +
          esc('约 ' + UI.fmtInt(Math.round(rec.kcal * 4.184)) + ' 千焦 · 占当餐 ' + pct + '%') +
        '</div>' +
      '</div>';

    var elementEntry = '' +
      '<div class="list" style="margin-top:2px">' +
        '<button class="li" style="text-align:left;width:100%" data-act="ai.recElement" data-v="' + esc(rec.id) + '">' +
          '<div class="li-icon">' + UI.icon('chart', 18) + '</div>' +
          '<div class="li-body"><div class="li-title">元素分析</div>' +
          '<div class="li-sub">三大营养素供能占比与目标对照</div></div>' +
          '<span class="chev">' + UI.icon('chevron', 18) + '</span>' +
        '</button>' +
      '</div>';

    var noteCard = '' +
      '<div class="card">' +
        '<div class="between"><b style="font-size:14px">备注</b><span class="tiny">最多 200 字</span></div>' +
        '<textarea class="textarea" id="recNote" maxlength="200" placeholder="这一餐的场合、感受，或者想提醒自己的事">' + esc(rec.note || '') + '</textarea>' +
        '<div class="between" style="margin-top:10px">' +
          '<span class="tiny" id="recCount">' + String((rec.note || '').length) + '/200</span>' +
          '<button class="btn xs soft" data-act="ai.recNoteSave" data-v="' + esc(rec.id) + '">保存备注</button>' +
        '</div>' +
      '</div>';

    var aiNote = rec.source === 'ai'
      ? '<div class="info-strip" style="margin-top:12px">' + aiBadge() +
        '<span>本记录来自 AI 识别，' + DISCLAIM + '。</span></div>'
      : '';

    var ops = '' +
      '<div class="btn-row" style="margin-top:6px">' +
        '<button class="btn ghost" data-act="ai.recEdit" data-v="' + esc(rec.id) + '">' + UI.icon('edit', 16) + ' 编辑</button>' +
        '<button class="btn danger-ghost" data-act="ai.recDelete" data-v="' + esc(rec.id) + '">' + UI.icon('trash', 16) + ' 删除</button>' +
      '</div>' +
      '<div class="tiny" style="padding:12px 2px 0">编辑会更新这条记录的名称、份量与餐次，并重新计算今日汇总。</div>';

    return {
      html: '<div class="screen">' + head +
        '<div class="scroll no-tab">' + hero + elementEntry + noteCard + aiNote + ops + '</div></div>',
      mount: function () {
        var ta = document.getElementById('recNote');
        if (!ta) return;
        ta.addEventListener('input', function () {
          var c = document.getElementById('recCount');
          if (c) c.textContent = String(ta.value.length) + '/200';
        });
      }
    };
  });

  UI.action('ai.recElement', function (v) {
    UI.go('foodElement', { id: v });
  });

  UI.action('ai.recEdit', function (v) {
    var rec = recordById(v);
    if (!rec) { UI.toast('该记录已不存在'); return; }
    UI.go('correctFood', { id: rec.id });
  });

  UI.action('ai.recNoteSave', function (v) {
    var rec = recordById(v);
    var ta = document.getElementById('recNote');
    if (!rec || !ta) return;
    rec.note = String(ta.value || '').slice(0, 200);
    Store.save();
    var c = document.getElementById('recCount');
    if (c) c.textContent = String(rec.note.length) + '/200';
    UI.toast('备注已保存');
  });

  function askDeleteRecord(id) {
    var rec = recordById(id);
    if (!rec) { UI.toast('该记录已不存在'); return; }
    UI.confirm({
      title: '删除这条记录？',
      text: '删除后，今日热量会重新计算。',
      ok: '删除',
      cancel: '取消',
      danger: true
    }).then(function (yes) {
      if (!yes) return;
      var list = Store.state.records || [];
      for (var i = 0; i < list.length; i++) {
        if (list[i].id === id) { list.splice(i, 1); break; }
      }
      Store.save();
      UI.toast('已删除，今日汇总已更新');
      UI.go('diet', {}, { root: true });
    });
  }

  UI.action('ai.recDelete', function (v) { askDeleteRecord(v); });

})();
