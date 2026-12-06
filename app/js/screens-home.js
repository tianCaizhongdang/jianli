/* ============================================================
   首页 · 体重 · 饮食 · 目标 · 对比 · 分享
   路由：home / quickWeight / report / noteEdit / diet /
        goal / goalDetail / goalEdit / compare / share
   ============================================================ */
(function () {
  'use strict';

  var DAY = 86400000;

  /* ============================================================
     一、通用小工具
     ============================================================ */

  function st() { return Store.state; }
  function esc(v) { return UI.esc(v); }
  function ic(n, s, c) { return UI.icon(n, s, c); }
  function dec() { return st().settings.decimals || 1; }
  function unitLabel() { return Store.unitInfo().label; }
  function wNum(kg) { return Store.weightNum(kg); }
  function wText(kg) { return Store.weightLabel(kg); }
  function dnum(v) { return Number(v || 0).toFixed(dec()); }
  function kcal(n) { return UI.fmtInt(n) + ' 千卡'; }
  function kcalBoth(n) { return UI.fmtInt(n) + ' 千卡（kcal）'; }
  function aiBadge() {
    return '<span class="badge-ai" style="flex:0 0 auto;white-space:nowrap">✦ AI 生成</span>';
  }
  function disclaimer() {
    return '<div class="disclaimer">仅供参考，不构成医疗或营养诊断建议</div>';
  }
  function parseIso(iso) {
    if (!iso) return null;
    var t = new Date(iso + 'T12:00:00').getTime();
    return isNaN(t) ? null : t;
  }
  function dateTitle(key) {
    var t = parseIso(key);
    if (!t) return key;
    return Store.isoToCn(key) + ' ' + Store.weekday(t);
  }
  function srcLabel(k) {
    if (k === 'scan') return '扫码';
    if (k === 'manual') return '手动录入';
    return 'AI 识别';
  }
  function emptyBox(emoji, title, desc, btn) {
    return '<div class="empty"><div class="emoji">' + emoji + '</div>' +
      '<h4>' + esc(title) + '</h4><p>' + desc + '</p>' + (btn || '') + '</div>';
  }

  /* 体重 / 体脂读取（Store.latestWeight 在无记录时返回数字，这里统一取记录对象） */
  function latestRec() {
    var l = Store.latestWeight();
    return (l && typeof l === 'object') ? l : null;
  }
  function latestKg() {
    var l = Store.latestWeight();
    if (l == null) return null;
    if (typeof l === 'object') return Number(l.kg);
    return Number(l);
  }
  function bfLatest() {
    var list = (st().bodyFats || []).slice().sort(function (a, b) { return b.ts - a.ts; });
    return list.length ? list[0] : null;
  }
  /* 体脂兼容 0–1 与 0–100 两种存法，统一按百分比展示 */
  function bfPct(rec) {
    if (!rec) return null;
    var v = Number(rec.pct);
    if (!isFinite(v)) return null;
    if (v > 0 && v <= 1) v = v * 100;
    return v;
  }
  function bfAt(ts) {
    var list = (st().bodyFats || []).filter(function (b) { return b.ts <= ts; })
      .sort(function (a, b) { return b.ts - a.ts; });
    return list.length ? bfPct(list[0]) : null;
  }
  function budOf() {
    var s = st();
    if (s.budget) return s.budget;
    return s.profile ? Store.calcBudget(s.profile) : null;
  }
  function activeGoal() {
    var s = st();
    var goals = s.goals || [];
    var g = null;
    for (var i = 0; i < goals.length; i++) {
      if (goals[i].id === s.activeGoalId) { g = goals[i]; break; }
    }
    if (!g) {
      for (var j = 0; j < goals.length; j++) {
        if (goals[j].status === 'active') { g = goals[j]; break; }
      }
    }
    return g;
  }
  function dayN(g) {
    var start = parseIso(g.startDate);
    if (!start) return 1;
    var end = parseIso(g.endDate);
    var to = g.status === 'active' ? Date.now() : (end || Date.now());
    var n = Math.floor((to - start) / DAY) + 1;
    return Math.max(1, n);
  }
  function goalStat(g) {
    if (!g) return null;
    var lkg = latestKg();
    var total = g.startWeight - g.targetWeight;
    var lost = lkg == null ? 0 : Store.round(g.startWeight - lkg, 1);
    var pct = total > 0 ? Math.round(lost / total * 100) : 0;
    if (pct < 0) pct = 0;
    if (pct > 100) pct = 100;
    var remain = lkg == null ? Store.round(total, 1) : Store.round(lkg - g.targetWeight, 1);
    return { goal: g, pct: pct, lost: lost, remain: remain, total: Store.round(total, 1), day: dayN(g) };
  }
  function recentWeights(days) {
    var from = Store.dayAt(-(days || 30), 0, 0);
    return (st().weights || []).filter(function (w) { return w.ts >= from; })
      .sort(function (a, b) { return a.ts - b.ts; });
  }
  function barsHtml(values) {
    var arr = (values || []).slice(-10);
    if (!arr.length) return '';
    var min = Math.min.apply(null, arr);
    var max = Math.max.apply(null, arr);
    var span = (max - min) || 1;
    return arr.map(function (v) {
      var h = 20 + Math.round((v - min) / span * 76);
      return '<i style="height:' + h + '%"></i>';
    }).join('');
  }
  function sparkSvg(values, w, h, colorVar) {
    return '<div style="color:' + (colorVar || 'var(--teal-3)') + '">' +
      UI.spark(values, { w: w || 292, h: h || 84, color: 'currentColor' }) + '</div>';
  }
  function sheetRow(act, v, iconName, title, sub) {
    return '<div class="li" data-act="' + act + '"' + (v ? ' data-v="' + esc(v) + '"' : '') + '>' +
      '<div class="li-icon">' + ic(iconName, 18) + '</div>' +
      '<div class="li-body"><div class="li-title">' + esc(title) + '</div>' +
      (sub ? '<div class="li-sub">' + esc(sub) + '</div>' : '') + '</div>' +
      '<div class="chev">' + ic('chevron', 18) + '</div></div>';
  }
  function sheetList(rows) {
    return '<div class="list" style="box-shadow:none;margin-bottom:0">' + rows.join('') + '</div>';
  }
  function go(route, params) { UI.go(route, params || {}); }

  function streakDays() {
    var keys = {};
    (st().weights || []).forEach(function (w) { keys[Store.dateKey(w.ts)] = 1; });
    var n = 0;
    for (var i = 0; i < 400; i++) {
      if (keys[Store.isoDay(-i)]) n++;
      else if (i === 0) continue;
      else break;
    }
    return n;
  }
  function recordedDays() {
    var keys = {};
    (st().weights || []).forEach(function (w) { keys[Store.dateKey(w.ts)] = 1; });
    return Object.keys(keys).length;
  }

  /* ============================================================
     二、今日饮食卡（首页 / 饮食页共用片段）
     ============================================================ */

  // V2：今日饮食卡里的极简膳食塔
  function miniTowerGraphic(stats) {
    var order = dietCats().slice().reverse();
    var n = order.length;
    var layers = order.map(function (k, i) {
      var s = stats && stats[k] ? stats[k] : { count: 0 };
      var has = s.count > 0;
      var b = n - 1 - i;
      var pt = (b + 1) * 5;
      var pb = b * 5;
      return '<i class="mt-layer' + (has ? '' : ' is-empty') + '"' +
        ' style="--pt:' + pt + '%;--pb:' + pb + '%;--layer:' + (has ? dietColor(k) : '#dfe6e4') + '"></i>';
    }).join('');
    return '<span class="mini-tower" aria-hidden="true">' + layers + '</span>';
  }

  function dietSummaryCard(sum, bud, opts) {
    var o = opts || {};
    var showLink = o.link !== false;
    var showMeals = o.meals !== false;
    var showCta = o.cta !== false;
    var cardTitle = o.title || '今日饮食';
    var over = !!(bud && sum.intake > bud.budget);
    var remain = bud ? bud.budget - sum.intake : 0;
    var pct = bud && bud.budget ? Math.min(100, Math.round(sum.intake / bud.budget * 100)) : 0;
    var ringOpts = { size: 104, stroke: 9 };
    if (over) ringOpts.color = 'var(--amber)';

    var ringLabel = bud
      ? (over
        ? '<b style="color:var(--danger)">' + UI.fmtInt(Math.abs(remain)) + '</b><span>已超出</span>'
        : '<b>' + UI.fmtInt(remain) + '</b><span>还剩千卡</span>')
      : '<b>—</b><span>待完善资料</span>';

    var miniBtn = '';
    if (o.hero && o.miniTower) {
      miniBtn = '<button type="button" class="diet-mini" data-act="home.dailyReport" data-v="' + esc(o.dateKey || '') + '" aria-label="查看膳食结构">' +
        miniTowerGraphic(o.categoryStats || {}) + '<span>看结构</span></button>';
    }
    var html = '<div class="card diet-card' + (o.hero ? ' hero' : '') + '">' +
      '<div class="between" style="margin-bottom:12px">' +
      '<b style="font-size:14.5px">' + esc(cardTitle) + '</b>' +
      (showLink ? '<button class="text-btn muted" data-act="home.dietDetail">明细 ›</button>' : '<span></span>') +
      '</div>' +
      '<div class="diet-hero' + (o.hero ? ' hero' : '') + '">' +
      '<div class="diet-ring">' + UI.ring(pct, ringOpts) +
      '<div class="ring-label">' + ringLabel + '</div></div>' +
      miniBtn +
      '<div class="diet-numbers' + (o.hero ? ' hero' : '') + '">' +
      '<div><b>' + UI.fmtInt(sum.intake) + '</b><span>' + (o.hero ? '已摄入' : '已摄入 · 千卡') + '</span></div>' +
      '<div><b>' + (bud ? UI.fmtInt(bud.budget) : '—') + '</b><span>' + (o.hero ? '参考量' : '参考量' + (bud ? ' · 千卡' : '')) + '</span></div>' +
      '</div></div>';

    /* 三大营养素 */
    var pGoal = bud ? bud.protein : 0;
    var cGoal = bud ? bud.carb : 0;
    var fGoal = bud ? bud.fat : 0;
    html += '<div class="macro">' +
      macroRow('蛋白质', sum.p, pGoal) +
      macroRow('碳水', sum.c, cGoal) +
      macroRow('脂肪', sum.f, fGoal) +
      '</div>';

    if (!bud) {
      html += '<div class="info-note" style="margin-top:14px">完善资料后计算' +
        ' · <button class="link" data-act="home.dietComplete">去完善</button></div>';
    } else if (!sum.rows.length) {
      html += '<div class="info-note" style="margin-top:14px">' + esc(o.emptyText || '想记就拍一张，不拍也没事') + '</div>';
    }

    if (showCta) {
      html += '<button class="btn primary block diet-cta" data-act="home.photo">' +
        ic('camera', 18) + ' ' + esc(o.ctaText || '拍一张，看看热量') + '</button>';
    }

    /* 四餐格 */
    if (!showMeals) {
      html += '</div>';
      return html;
    }
    html += '<div class="meal-grid">' + sum.meals.map(function (m) {
      var name = m.label + (m.count ? ' · ' + m.count + ' 条' : '');
      var sub = m.count ? UI.fmtInt(m.kcal) + ' 千卡' : '还未记录';
      return '<div class="meal-tile" data-act="home.meal" data-v="' + m.key + '">' +
        '<span class="m-emoji">' + m.emoji + '</span>' +
        '<span style="flex:1;min-width:0"><span class="m-name" style="display:block">' + name + '</span>' +
        '<span class="m-sub" style="display:block">' + sub + '</span></span>' +
        '<span class="m-plus">' + ic('plus', 16) + '</span></div>';
    }).join('') + '</div>';

    html += '';
    html += '</div>';
    return html;
  }

  function macroRow(name, val, goal) {
    var pct = goal ? Math.min(100, Math.round(val / goal * 100)) : 0;
    var warn = !!(goal && val > goal);
    return '<div class="macro-row"><span>' + name + '</span>' +
      '<div class="bar' + (warn ? ' warn' : '') + '"><i style="width:' + pct + '%"></i></div>' +
      '<b>' + Math.round(val) + '/' + Math.round(goal) + 'g</b></div>';
  }

  /* ============================================================
     三、首页
     ============================================================ */

  var homeDate = '';
  function homeDateTs(key) { return new Date(key + 'T12:00:00').getTime(); }
  function homeDateShort(key) {
    var t = homeDateTs(key);
    if (key === Store.dateKey()) return Store.fmtDate(t) + ' ' + Store.weekday(t);
    if (key === Store.isoDay(-1)) return '昨天 · ' + Store.fmtDate(t);
    if (key === Store.isoDay(-2)) return '前天 · ' + Store.fmtDate(t);
    return Store.fmtDate(t) + ' ' + Store.weekday(t);
  }
  function openDateSheet() {
    if (!homeDate) homeDate = Store.dateKey();
    var quick = [0, -1, -2].map(function (off) {
      var key = Store.isoDay(off);
      var label = off === 0 ? '今天' : off === -1 ? '昨天' : '前天';
      return '<button class="chip' + (homeDate === key ? ' on' : '') + '" data-act="home.pickDate" data-v="' + key + '">' + label + '</button>';
    }).join('');
    var rows = [];
    for (var i = 0; i < 7; i++) {
      var key = Store.isoDay(-i);
      var t = homeDateTs(key);
      var rel = i === 0 ? '今天' : i === 1 ? '昨天' : i === 2 ? '前天' : '';
      rows.push('<button class="li" style="text-align:left;width:100%" data-act="home.pickDate" data-v="' + key + '">' +
        '<div class="li-body"><div class="li-title">' + Store.fmtDate(t) + ' ' + Store.weekday(t) + '</div>' +
        (rel ? '<div class="li-sub">' + rel + '</div>' : '') + '</div>' +
        (homeDate === key ? '<span class="pill">当前</span>' : '<span class="chev">' + ic('chevron', 18) + '</span>') +
        '</button>');
    }
    UI.sheet({
      title: '切换日期',
      sub: '首页的饮食卡、膳食塔和时间线会切换到所选日期',
      body: '<div class="chips" style="margin:2px 0 14px">' + quick + '</div>' +
        '<div class="section-title" style="margin-top:0;font-size:12px">过去 7 天</div>' +
        '<div class="list" style="box-shadow:none;border:1px solid var(--line)">' + rows.join('') + '</div>'
    });
  }

  function signedWeight(delta) {
    if (delta == null || !isFinite(Number(delta))) return '—';
    var v = Store.toDisplay(Number(delta));
    return (v > 0 ? '+' : '') + v.toFixed(1) + Store.unitInfo().short;
  }

  function homeWeightCard(s, lkg, ascW) {
    var gp = ascW.length ? (Store.goalProgress ? Store.goalProgress() : null) : null;
    var target = gp && gp.goal ? Number(gp.goal.targetWeight) : (s.profile ? Number(s.profile.targetWeight) : null);
    var start = ascW.length ? Number(ascW[0].kg) : null;
    var prev = ascW.length >= 2 ? Number(ascW[ascW.length - 2].kg) : null;
    var lastDelta = (lkg != null && prev != null) ? Number(lkg) - prev : null;
    var startDelta = (lkg != null && start != null) ? Number(lkg) - start : null;
    var remain = (lkg != null && target != null) ? Number(lkg) - target : null;
    var pct = gp ? gp.pct : ((start != null && target != null && lkg != null && start !== target)
      ? Math.max(0, Math.min(100, Math.round((start - lkg) / (start - target) * 100))) : 0);
    var trend = ascW.slice(-10);
    var min = trend.length ? Math.min.apply(null, trend.map(function (w) { return Number(w.kg); })) : 0;
    var max = trend.length ? Math.max.apply(null, trend.map(function (w) { return Number(w.kg); })) : 0;
    var bars = trend.map(function (w) {
      var h = max === min ? 55 : 18 + (Number(w.kg) - min) / (max - min) * 80;
      return '<i style="height:' + h.toFixed(0) + '%"></i>';
    }).join('');
    var targetTxt = target != null ? wNum(target) + Store.unitInfo().short : '未设置';
    var remainTxt = remain == null ? '' : (remain > 0
      ? '还有 ' + Store.toDisplay(remain).toFixed(1) + Store.unitInfo().short
      : '到了');
    var lastCls = lastDelta != null && lastDelta < 0 ? 'down' : lastDelta != null && lastDelta > 0 ? 'up' : '';
    var startCls = startDelta != null && startDelta < 0 ? 'down' : startDelta != null && startDelta > 0 ? 'up' : '';
    return '<div class="weight-card" data-act="home.openQuick" role="button" tabindex="0" aria-label="记录体重">' +
      '<div class="wc-top"><span>我们走到这儿了</span><span>' + (target != null ? '想去 ' + esc(targetTxt) : '还没定方向') + '</span></div>' +
      '<div class="wc-main"><div class="wc-num">' + (lkg != null ? wNum(lkg) : '—') + '</div>' +
      '<div class="wc-unit">' + unitLabel() + '</div>' +
      '<div class="wc-emoji">' + esc(s.settings.emotion || '☀️') + '</div></div>' +
      '<div class="wc-sub"><span>比上次 <em class="' + lastCls + '">' + signedWeight(lastDelta) + '</em></span>' +
      '<span>比初始 <em class="' + startCls + '">' + signedWeight(startDelta) + '</em></span></div>' +
      '<div class="wc-goal"><div class="wc-goal-row"><span>' + esc(typeof Companion !== 'undefined' ? Companion.journeyLine() : '记录') + '</span><span>' + (target != null ? esc(remainTxt) : '') + '</span></div>' +
      '<div class="wc-bar"><i style="width:' + pct + '%"></i></div></div>' +
      '<div class="wc-spark-label"><span>体重趋势</span><span>' + (trend.length >= 2 ? '近 ' + trend.length + ' 次' : '记录 2 次后显示') + '</span></div>' +
      '<div class="wc-spark">' + (trend.length >= 2 ? bars : '<span class="wc-spark-empty">—</span>') + '</div>' +
      '</div>';
  }

  /* 角色今日一句：替代原来的「今天还没记录」开场 */
  function companionCard() {
    if (typeof Companion === 'undefined') return '';
    var r = Companion.role();
    var shield = Companion.gapShieldInfo();
    var line = Companion.greeting();
    var head = shield
      ? '这几天你没来，我替你按住了连续天数。'
      : line;
    return '<div class="companion-card" data-act="home.companion" role="button" tabindex="0">' +
      '<div class="cp-avatar">' + esc(r.avatar) + '</div>' +
      '<div class="cp-body">' +
      '<div class="cp-name">' + esc(r.name) +
      (Companion.gapDays() >= 3 ? '<span class="cp-tag">好多天没见</span>' : '') +
      '</div>' +
      '<div class="cp-line">' + esc(head) + '</div>' +
      '</div>' +
      '<div class="cp-cta">唠两句</div>' +
      '</div>';
  }

  /* 一句话记下：输入「中午吃了碗牛肉面」直接记录/进识别 */
  function quickAsk() {
    return '<div class="qa-card">' +
      '<div class="qa-row">' +
      '<input id="qaInput" class="qa-input" placeholder="说一句，比如「中午吃了碗牛肉面」" autocomplete="off" />' +
      '<button class="qa-send" data-act="home.qaSend">记下</button>' +
      '</div>' +
      '<div class="qa-chips">' +
      '<button class="chip" data-act="home.qaPick" data-v="早饭">早饭</button>' +
      '<button class="chip" data-act="home.qaPick" data-v="午饭">午饭</button>' +
      '<button class="chip" data-act="home.qaPick" data-v="晚饭">晚饭</button>' +
      '<button class="chip" data-act="home.qaPick" data-v="加餐">加餐</button>' +
      '</div>' +
      '</div>';
  }

  /* 今天：不报热量，只报「记了几样」和角色的判断 */
  function todaySummaryStrip(s, items) {
    var meals = {};
    (s.records || []).forEach(function (r) {
      if (Store.dateKey(r.ts) !== homeDate) return;
      meals[r.meal] = (meals[r.meal] || 0) + 1;
    });
    var parts = [];
    ['breakfast', 'lunch', 'dinner', 'snack'].forEach(function (m) {
      if (meals[m]) parts.push(Store.mealLabel(m) + ' ' + meals[m] + ' 样');
    });
    var text = parts.length ? parts.join(' · ') : '今天还没拍过';
    return '<div class="today-strip">' +
      '<div class="ts-main">' + esc(text) + '</div>' +
      '<button class="ts-btn" data-act="home.photo">' + ic('camera', 16) + ' 拍一张</button>' +
      '</div>';
  }

  UI.register('home', function () {
    homeDate = Store.state.homeDate || Store.dateKey();
    var s = st();
    var todayKey = Store.dateKey();
    var isToday = homeDate === todayKey;
    var weekly = Store.getWeeklySummary();
    var lkg = latestKg();
    var streak = Store.getUserStreak ? Store.getUserStreak() : 0;
    var currentBadge = Store.getCurrentBadge ? Store.getCurrentBadge() : null;

    /* 顶部栏：品牌（日期切换）+ 日期 + 体重轻入口 + 更多 */
    var head = '<div class="home-head">' +
      '<div>' +
      '<div class="brand-line">' +
      '<button class="brand" data-act="home.openDate" aria-label="切换日期">' +
      esc(DATA.APP_NAME) + '<span class="caret">' + ic('down', 15) + '</span></button>' +

      '</div>' +
      '<div class="home-meta">' +
      '<span class="home-date">' + esc(homeDateShort(homeDate)) + '</span>' +
      '</div></div>' +
      '<button class="icon-btn" data-act="home.more" aria-label="更多">' + ic('more', 22) + '</button>' +
      '</div>';

    /* 时间线 */
    var items = [];
    (s.records || []).forEach(function (r) {
      if (Store.dateKey(r.ts) !== homeDate) return;
      items.push({ kind: 'r', ts: r.ts, r: r });
    });
    items.sort(function (a, b) { return b.ts - a.ts; });

    var ascW = (s.weights || []).slice().sort(function (a, b) { return a.ts - b.ts; });
    var diffMap = {};
    ascW.forEach(function (w, i) {
      if (i > 0) diffMap[w.id] = Store.round(w.kg - ascW[i - 1].kg, 1);
    });

    var groups = [];
    var gmap = {};
    items.forEach(function (it) {
      var k = Store.dateKey(it.ts);
      if (!gmap[k]) { gmap[k] = []; groups.push(k); }
      gmap[k].push(it);
    });

    var tl = '';
    if (!items.length) {
      tl = emptyBox('📝', isToday ? '这里还是空白' : '这一天是空白的',
        isToday ? '什么时候想记就记，不急。' : '换一天看看，或回到今天。',
        '<div class="btn-row" style="justify-content:center">' +
        '<button class="btn primary" data-act="home.photo">拍一张就好</button></div>');
    } else {
      groups.forEach(function (k) {
        var list = gmap[k].slice().sort(function (a, b) { return b.ts - a.ts; });
        tl += '<div class="tl-date"><span>' + esc(dateTitle(k)) + '</span>' +
          '<span>' + (k === Store.dateKey() ? '今天' : '') + '</span></div>';
        tl += list.map(function (it) {
          if (it.kind === 'w') {
            var w = it.w;
            var d = diffMap[w.id];
            var hl = (s.highlightWeight && s.highlightWeight === w.id);
            var dTxt = d == null ? '首次记录'
              : ((d < 0 ? '↓' : d > 0 ? '↑' : '') + dnum(Math.abs(d)) + ' ' + unitLabel());
            return '<div class="tl-item" data-act="home.openReport" data-v="' + esc(w.id) + '"' +
              (hl ? ' data-hl="1" style="outline:2px solid var(--teal-3);outline-offset:-2px"' : '') + '>' +
              '<div class="tl-time">' + Store.fmtTime(w.ts) + '</div>' +
              '<div class="tl-icon">' + esc(s.settings.emotion || '☀️') + '</div>' +
              '<div class="tl-main"><b>体重 <em>' + esc(w.state || '无') + '</em></b>' +
              '<p>' + (w.note ? esc(w.note) : '未填写备注') + '</p></div>' +
              '<div class="tl-val">' + wNum(w.kg) +
              '<span class="' + (d < 0 ? 'down' : '') + '">' + dTxt + '</span></div></div>';
          }
          var r = it.r;
          return '<div class="tl-item" data-act="home.openRecord" data-v="' + esc(r.id) + '">' +
            '<div class="tl-time">' + Store.fmtTime(r.ts) + '</div>' +
            '<div class="tl-icon meal">' + esc(r.emoji || '🍽️') + '</div>' +
            '<div class="tl-main"><b>' + esc(Store.mealLabel(r.meal)) + ' · ' + esc(r.name) + '</b>' +
            '<p>' + esc(srcLabel(r.source)) + (r.note ? ' · ' + esc(r.note) : '') + '</p></div></div>';
        }).join('');
      });
    }

    /* 周报引导 Banner（新增） */
    var weeklyBanner = '<div class="card" data-act="home.weeklyReport" style="display:flex;align-items:center;gap:12px;cursor:pointer">' +
      '<div class="li-icon" style="background:var(--mint-soft);color:var(--teal-3)">' + ic('chart', 18) + '</div>' +
      '<div class="li-body">' +
      '<div class="li-title" style="font-size:14px">本周饮食与体重周报</div>' +
      '<div class="li-sub">' + (weekly.records.length
        ? '近 7 天 · 已记录 ' + weekly.recordedDays + ' 天 · 平均 ' + UI.fmtInt(weekly.avgDailyKcal) + ' 千卡'
        : '近 7 天还没有记录，先记一餐') + '</div></div>' +
      '<span class="chev">' + ic('chevron', 18) + '</span></div>';

    var body = companionCard() +
      quickAsk() +
      todaySummaryStrip(s, items) +
      '<div class="section-title"><span>今天吃了什么</span>' +
      '<span class="link">' + (items.length ? items.length + ' 条' : '') + '</span></div>' + tl;

    return {
      html: '<div class="screen">' + head + '<div class="scroll home-scroll">' + body + '</div>' +
        '</div>',
      tab: 'home',
      mount: function () {
        var s2 = st();
        if (s2.highlightWeight) {
          delete s2.highlightWeight;
          Store.save();
        }
        var el = document.querySelector('[data-hl="1"]');
        if (el) {
          window.setTimeout(function () {
            el.style.outline = 'none';
            el.style.outlineOffset = '0';
          }, 1000);
        }
      }
    };
  });

  /* ---------- 首页 actions ---------- */

  function openMore() {
    UI.sheet({
      title: '更多',
      body: sheetList([
        sheetRow('home.nav', 'frequentFoods', 'flame', '常吃的', '看看最近总在吃的那几样'),
        sheetRow('home.nav', 'share', 'share', '分享', '把今天发给朋友'),
        sheetRow('home.seedDemo', '', 'refresh', '演示数据', '塞一些例子，方便展示用')
      ])
    });
  }

  UI.action('home.more', function () { openMore(); });

  UI.action('home.seedDemo', function (v) {
    UI.confirm({
      title: '注入演示数据？',
      text: '会清空当前的饮食记录与体重记录，并生成过去 7 天的演示数据。此操作不可撤销。',
      ok: '注入',
      danger: true
    }).then(function (yes) {
      if (!yes) return;
      var r = Store.seedDemoData();
      pagodaSel = '';
      homeDate = Store.dateKey();
      Store.state.homeDate = homeDate;
      Store.save();
      UI.go('home', {}, { root: true });
      UI.toast('已注入 ' + r.records + ' 条饮食、' + r.weights + ' 条体重');
    });
  });
  UI.action('home.nav', function (v) { go(v); });
  UI.action('home.openQuick', function () { openQuick(null); });
  UI.action('home.weightCard', function () {
    var rec = latestRec();
    if (rec) { go('report', { id: rec.id }); return; }
    openQuick();
  });

  UI.action('home.openReport', function (v) { if (v) go('report', { id: v }); });
  UI.action('home.openRecord', function (v) { if (v) go('recordDetail', { id: v }); });
  UI.action('home.dietDetail', function () { go('diet'); });
  /* ---------- 一句话记下（仿飞鸭的聊天记账） ---------- */
  var QA_MEALS = [
    { k: 'breakfast', words: ['早', '早上', '早餐', '早饭'] },
    { k: 'lunch', words: ['中午', '午餐', '午饭', '晌午'] },
    { k: 'dinner', words: ['晚上', '晚餐', '晚饭', '夜宵'] },
    { k: 'snack', words: ['下午', '加餐', '零食', '奶茶', '夜宵'] }
  ];

  /** 从一句话里拆出「吃了几样什么」 */
  function parseQuick(text) {
    var t = String(text || '').trim();
    if (!t) return null;

    // 1) 先认餐次
    var meal = Store.mealByHour();
    var mealHit = '';
    var MEALS = [
      { k: 'breakfast', re: /(早餐|早饭|早上|早晨|清早)/ },
      { k: 'lunch', re: /(午餐|午饭|中午|晌午)/ },
      { k: 'dinner', re: /(晚餐|晚饭|晚上|傍晚)/ },
      { k: 'snack', re: /(加餐|下午|夜宵|宵夜|零食)/ }
    ];
    for (var i = 0; i < MEALS.length; i++) {
      var mm = t.match(MEALS[i].re);
      if (mm) { meal = MEALS[i].k; mealHit = mm[0]; break; }
    }

    // 2) 把句子切成「一样一样」：按标点和连接词断
    var body = mealHit ? t.slice(t.indexOf(mealHit) + mealHit.length) : t;
    body = body.replace(/^(我)?(今天|刚才|刚刚)?/g, '')
      .replace(/(吃|喝|点)了?/g, '|')
      .replace(/[，,。.!！?？；;、]/g, '|')
      .replace(/(还有|以及|再加上|外加|和|跟)/g, '|');

    var items = [];
    body.split('|').forEach(function (part) {
      var x = part.trim();
      if (!x) return;
      // 3) 去掉量词前缀：两个鸡蛋 / 一碗燕麦粥 / 一杯豆浆
      var m = x.match(/^[一二两三四五六七八九十几0-9半]*(个|碗|盘|份|杯|瓶|块|张|只|袋|包|盒|根|条|片|勺|小|大)?(.+)$/);
      var name = m ? m[2] : x;
      name = String(name || '').replace(/^的/, '').trim();
      if (name && name.length <= 12) items.push(name);
    });
    if (!items.length) items = [t];
    return { meal: meal, items: items, raw: t };
  }

  /** 用名称在食物库里找最接近的一条（含别名） */
  function findFoodByName(name) {
    var n = String(name || '')
      .replace(/^[一二两三四五六七八九十几0-9半]+/g, '')
      .replace(/[一碗盘份个杯瓶块张只袋包盒根条片勺小大]+$/g, '')
      .trim();
    if (!n) return null;
    var list = DATA.FOODS || [];
    // 1) 名字或别名完全相等
    var hit = list.filter(function (f) {
      return f.name === n || (f.aliases || []).indexOf(n) >= 0;
    })[0];
    if (hit) return hit;
    // 2) 互相包含（西红柿炒蛋 ⊃ 西红柿）
    hit = list.filter(function (f) {
      var names = [f.name].concat(f.aliases || []);
      return names.some(function (x) { return x.length >= 2 && (n.indexOf(x) >= 0 || x.indexOf(n) >= 0); });
    })[0];
    return hit || null;
  }

  UI.action('home.qaSend', function () {
    var input = document.getElementById('qaInput');
    var text = input ? input.value.trim() : '';
    if (!text) { UI.toast('说一句就好，比如「中午吃了碗牛肉面」'); return; }
    var parsed = parseQuick(text);
    var saved = 0;
    var unknown = [];
    parsed.items.forEach(function (name) {
      var food = findFoodByName(name);
      if (!food) { unknown.push(name); return; }
      var amount = 1;
      var m = String(text).match(new RegExp(name + '\\s*(\\d+)\\s*([碗盘份个杯瓶块张只袋包盒根条片勺])?'));
      Store.addFoodRecord({
        foodId: food.id, name: food.name, emoji: food.emoji,
        amount: amount, unit: (food.unit && food.unit[0]) || '份',
        meal: parsed.meal, ts: Date.now(), source: 'manual'
      });
      saved++;
    });
    if (saved) {
      UI.toast('记下 ' + saved + ' 样' + (unknown.length ? '；' + unknown.join('、') + ' 我还不认识，可以拍照识别' : ''), 2600);
      Store.save();
      UI.refresh({ preserveScroll: true });
      var inp = document.getElementById('qaInput');
      if (inp) inp.value = '';
    } else {
      UI.toast('这句我还认不出是哪道菜，拍一张会准一些', 2400);
    }
  });

  UI.action('home.qaPick', function (v) {
    var input = document.getElementById('qaInput');
    if (!input) return;
    var map = { '早饭': '早饭吃了', '午饭': '午饭吃了', '晚饭': '晚饭吃了', '加餐': '下午吃了' };
    input.value = map[v] || (v + '吃了');
    input.focus();
  });

  UI.action('home.qaKey', function () { });

  UI.action('home.photo', function () { go('camera', { meal: Store.mealByHour(), date: homeDate || Store.dateKey() }); });
  UI.action('home.meal', function (v) { go('camera', { meal: v || Store.mealByHour(), date: homeDate || Store.dateKey() }); });
  UI.action('home.goHome', function () { UI.go('home', {}, { root: true }); });

  /* ============================================================
     四、快速记体重
     ============================================================ */

  var qd = null; /* {editId, value, offset, state, note, origTs, origOffset} */

  function offsetOf(ts) {
    var a = new Date();
    a.setHours(12, 0, 0, 0);
    var b = new Date(ts);
    b.setHours(12, 0, 0, 0);
    return Math.round((b - a) / DAY);
  }

  function openQuick(rec) {
    if (rec) {
      qd = {
        editId: rec.id,
        value: Store.weightNum(rec.kg),
        offset: offsetOf(rec.ts),
        state: rec.state || '',
        note: rec.note || '',
        origTs: rec.ts,
        origOffset: offsetOf(rec.ts)
      };
    } else {
      qd = { editId: null, value: '', offset: 0, state: '', note: '', origTs: null, origOffset: 0 };
    }
    go('quickWeight', rec ? { id: rec.id } : {});
  }

  function qwFind(id) {
    var list = st().weights || [];
    for (var i = 0; i < list.length; i++) if (list[i].id === id) return list[i];
    return null;
  }

  function qwRange() {
    return { min: Store.toDisplay(30), max: Store.toDisplay(300) };
  }
  function qwValid(v) {
    var r = qwRange();
    return !isNaN(v) && v >= r.min && v <= r.max;
  }
  function qwTs() {
    if (qd.editId && qd.offset === qd.origOffset && qd.origTs) return qd.origTs;
    if (qd.offset === 0) return Date.now();
    return Store.dayAt(qd.offset, 8, 10);
  }
  function qwHintText() {
    var r = qwRange();
    var v = parseFloat(qd.value);
    if (qd.value === '' || isNaN(v)) return '请输入体重';
    if (v < r.min || v > r.max) {
      return '请输入 ' + dnum(r.min) + '–' + dnum(r.max) + ' ' + unitLabel() + ' 之间的体重';
    }
    var kg = Store.fromDisplay(v);
    var ts = qwTs();
    var list = (st().weights || []).slice().sort(function (a, b) { return b.ts - a.ts; });
    var prev = null;
    for (var i = 0; i < list.length; i++) {
      if (list[i].id === qd.editId) continue;
      if (list[i].ts <= ts) { prev = list[i]; break; }
    }
    if (!prev) return qd.editId ? '这是当前最早的一条记录' : '这会是你的第一条体重记录';
    var d = Store.round(kg - prev.kg, 1);
    if (d === 0) return '与上次记录持平';
    return (d < 0 ? '比上次 ↓ ' : '比上次 ↑ ') + dnum(Math.abs(d)) + ' ' + unitLabel();
  }
  function qwSync() {
    if (!qd) return;
    var val = document.querySelector('[data-qw-val]');
    if (val) val.textContent = qd.value || '0.0';
    var hint = document.querySelector('[data-qw-hint]');
    if (hint) hint.textContent = qwHintText();
    var btn = document.querySelector('[data-act="home.qwSave"]');
    if (btn) {
      var ok = qwValid(parseFloat(qd.value));
      if (ok) btn.classList.remove('disabled'); else btn.classList.add('disabled');
      btn.setAttribute('aria-disabled', ok ? 'false' : 'true');
    }
  }
  function qwPush(ch) {
    var v = qd.value;
    if (ch === '.') {
      if (v.indexOf('.') >= 0) return;
      qd.value = (v || '0') + '.';
      return;
    }
    var parts = v.split('.');
    if (parts.length > 1 && parts[1].length >= 1) return;
    if (parts[0].length >= 3 && parts.length === 1) return;
    if (v === '0') { qd.value = ch; return; }
    qd.value = v + ch;
  }

  function qwDateSheet() {
    var html = '<div style="display:grid;grid-template-columns:repeat(3,1fr);gap:8px">';
    var maxBack = 30;
    if (qd.offset < -maxBack) maxBack = -qd.offset;
    for (var i = 0; i <= maxBack; i++) {
      var ts = Store.dayAt(-i, 12, 0);
      var label = i === 0 ? '今天' : (i === 1 ? '昨天' : Store.fmtDate(ts));
      var on = qd.offset === -i;
      html += '<button class="chip' + (on ? ' on' : '') +
        '" style="justify-content:center;height:40px" data-act="home.qwSetDate" data-v="' + (-i) + '">' +
        esc(label) + '<span style="font-size:9px;opacity:.6;margin-left:4px">' + esc(Store.weekday(ts)) + '</span></button>';
    }
    html += '</div>';
    UI.sheet({
      title: '选择日期',
      sub: '可以补记过去 30 天，不支持未来日期',
      body: html
    });
  }

  /* ============================================================
     陪伴页：和角色聊天（情绪价值主场景）
     ============================================================ */
  function cpBubbles() {
    var msgs = Companion.history();
    // 偶尔角色先开口，不用等用户先说
    if (!msgs.length && Companion.whisper) {
      var w = Companion.whisper();
      if (w) msgs = [{ r: 'assistant', t: w, ts: Date.now() }];
    }
    if (!msgs.length) {
      return '<div class="cp-hint">不用记什么，随便说说就好。<br>今天怎么样？想吃什么？' +
        '</div>' +
        '<div class="cp-quick">' +
        '<button class="chip" data-act="home.cpQuick" data-v="今天吃了什么">今天吃了什么</button>' +
        '<button class="chip" data-act="home.cpQuick" data-v="有点累">有点累</button>' +
        '<button class="chip" data-act="home.cpQuick" data-v="想吃点好的">想吃点好的</button>' +
        '</div>';
    }
    return msgs.map(function (m) {
      return '<div class="cp-row ' + (m.r === 'user' ? 'me' : 'ai') + '">' +
        '<div class="cp-b">' + esc(m.t) + '</div></div>';
    }).join('');
  }

  var cpSending = false;

  UI.register('companion', function () {
    var r = Companion.role();
    var shield = Companion.gapShieldInfo();
    var head = '<div class="cp-head">' +
      '<div class="cp-head-left"><div class="cp-avatar big">' + esc(r.avatar) + '</div>' +
      '<div><div class="cp-name">' + esc(r.name) + '</div>' +
      '<div class="cp-sub">' + esc(r.tagline) + '</div>' +
      '<div class="cp-mood">' + esc(Companion.moodOfToday().name) + '</div></div></div>' +
      '<button class="cp-swap" data-act="home.cpRoles">换一个</button>' +
      '</div>' +
      '<div class="cp-status"><span class="cp-dot"></span>' + esc(Companion.journeyLine()) + '</div>';

    var shieldBar = shield
      ? '<div class="cp-shield">这几天不在，我替你按住了。连续天数没断。</div>' : '';

    var body = head + shieldBar +
      '<div class="cp-stream" id="cpStream">' + cpBubbles() + '</div>' +
      '<div class="cp-input">' +
      '<input id="cpInput" placeholder="说点什么…" autocomplete="off" />' +
      '<button class="btn primary" data-act="home.cpSend" id="cpSend">发送</button>' +
      '</div>';

    return {
      html: '<div class="screen cp-screen">' + UI.header('', { back: 'home' }) + body + '</div>',
      tab: 'home',
      mount: function () {
        var box = document.getElementById('cpStream');
        if (box) box.scrollTop = box.scrollHeight;
        var input = document.getElementById('cpInput');
        if (input) {
          input.addEventListener('keydown', function (ev) {
            if (ev.key === 'Enter') { ev.preventDefault(); cpSay(input.value.trim()); }
          });
          input.focus();
        }
      }
    };
  });

  UI.action('home.companion', function () { UI.go('companion'); });

  UI.action('home.cpRoles', function () {
    var cur = Companion.role().id;
    var cards = Companion.allRoles().map(function (r) {
      var on = cur === r.id;
      return '<button class="role-card' + (on ? ' on' : '') + '" data-act="home.cpSetRole" data-v="' + r.id + '">' +
        '<span class="rc-face">' + esc(r.avatar) + '</span>' +
        '<span class="rc-name">' + esc(r.name) + '</span>' +
        '<span class="rc-tone">' + esc(r.tone) + '</span>' +
        '<span class="rc-mood">今天：' + esc(Companion.moodOfToday().short) + '</span>' +
        (on ? '<span class="rc-badge">就它了</span>' : '') +
        '</button>';
    }).join('');
    var body = '<div class="role-grid">' + cards + '</div>' +
      '<div class="li no-line" style="margin-top:6px"><div class="li-body">' +
      '<div class="li-title">断签保护</div>' +
      '<div class="li-sub">隔几天回来，连续天数不清零</div></div>' +
      '<button class="switch ' + (Companion.gapProtectOn() ? 'on' : '') + '" data-act="home.cpGapToggle" aria-label="断签保护"></button></div>';
    UI.sheet({ title: '今天跟谁说说话', sub: '换个口味，随时能换回来', body: body });
  });

  UI.action('home.cpSetRole', function (v) {
    Companion.setRole(v);
    UI.closeLayer();
    UI.go('companion');
  });

  UI.action('home.cpGapToggle', function () {
    Companion.setGapProtect(!Companion.gapProtectOn());
    UI.closeLayer();
    UI.toast(Companion.gapProtectOn() ? '断签保护已开启' : '断签保护已关闭');
  });

  function cpAppend(role, text) {
    var box = document.getElementById('cpStream');
    if (!box) return;
    if (box.querySelector('.cp-hint')) box.innerHTML = '';
    var row = document.createElement('div');
    row.className = 'cp-row ' + (role === 'user' ? 'me' : 'ai');
    row.innerHTML = '<div class="cp-b">' + esc(text) + '</div>';
    box.appendChild(row);
    box.scrollTop = box.scrollHeight;
  }

  async function cpSay(text) {
    if (cpSending || !text) return;
    cpSending = true;
    cpAppend('user', text);
    var input = document.getElementById('cpInput');
    if (input) input.value = '';
    var typing = document.createElement('div');
    typing.className = 'cp-row ai';
    typing.innerHTML = '<div class="cp-b cp-typing">···</div>';
    var box = document.getElementById('cpStream');
    if (box) { box.appendChild(typing); box.scrollTop = box.scrollHeight; }
    try {
      var reply = await Companion.ask(text);
      if (typing.parentNode) typing.parentNode.removeChild(typing);
      if (reply) cpAppend('assistant', reply);
      if (typeof Stickers !== 'undefined' && Companion.replySticker) {
        var sid = Companion.replySticker(text);
        if (sid && Stickers.SET[sid]) Stickers.pop(Stickers.SET[sid], 1600);
      }
    } catch (e) {
      if (typing.parentNode) typing.parentNode.removeChild(typing);
      cpAppend('assistant', '我这边有点卡，但话我记着了。');
    }
    cpSending = false;
  }

  UI.action('home.cpQuick', function (v) { cpSay(v); });
  UI.action('home.cpSend', function () {
    var input = document.getElementById('cpInput');
    cpSay(input ? input.value.trim() : '');
  });

  UI.register('quickWeight', function (params) {
    if (!qd) {
      var rec0 = (params && params.id) ? qwFind(params.id) : null;
      if (rec0) {
        qd = {
          editId: rec0.id,
          value: Store.weightNum(rec0.kg),
          offset: offsetOf(rec0.ts),
          state: rec0.state || '',
          note: rec0.note || '',
          origTs: rec0.ts,
          origOffset: offsetOf(rec0.ts)
        };
      } else {
        qd = { editId: null, value: '', offset: 0, state: '', note: '', origTs: null, origOffset: 0 };
      }
    }
    var dateTs = Store.dayAt(qd.offset, 12, 0);
    var dateText = qd.offset === 0
      ? '今天 · ' + Store.fmtDate(dateTs) + '（' + Store.weekday(dateTs) + '）'
      : (qd.offset === -1 ? '昨天 · ' : '补记 · ') + Store.fmtDateFull(dateTs) + '（' + Store.weekday(dateTs) + '）';

    var keys = ['1', '2', '3', '4', '5', '6', '7', '8', '9', '.', '0', 'del'];
    var keypad = '<div style="display:grid;grid-template-columns:repeat(3,1fr);gap:9px;margin-top:10px">' +
      keys.map(function (k) {
        if (k === 'del') {
          return '<button class="btn ghost" style="height:56px;font-size:22px;line-height:1" data-act="home.qwKey" data-v="del" aria-label="退格">⌫</button>';
        }
        return '<button class="btn ghost" style="height:56px;font-size:23px;font-weight:500" data-act="home.qwKey" data-v="' + k + '">' + k + '</button>';
      }).join('') + '</div>';

    var html = '<div class="screen">' +
      UI.header(qd.editId ? '编辑体重' : '记录体重') +
      '<div class="scroll no-tab">' +
      '<button class="date-pick" data-act="home.qwDate">' + ic('calendar', 16) +
      '<span style="margin-left:6px">' + esc(dateText) + '</span>' +
      '<span style="margin-left:auto;color:var(--muted)">' + ic('chevron', 15) + '</span></button>' +
      '<div class="btn-row" style="margin-top:12px">' +
      '<button class="btn sm ghost" data-act="home.qwNote">' + ic('edit', 15) +
      (qd.note ? '备注已填写' : '备注') + '</button></div>' +
      '<div style="text-align:center;padding:26px 0 4px">' +
      '<div data-qw-val style="font-size:60px;line-height:1;font-weight:300;letter-spacing:-2px;font-variant-numeric:tabular-nums">' +
      (qd.value || '0.0') + '</div>' +
      '<div class="tiny" style="margin-top:8px">单位：' + unitLabel() +
      '（可在「我的 - 体重单位」切换）</div></div>' +
      '<div class="center tiny" data-qw-hint style="min-height:18px;margin-bottom:6px">' + esc(qwHintText()) + '</div>' +
      keypad +
      '<div class="tiny" style="margin-top:14px">最多 1 位小数；整数位最多 3 位。保存后可同步 Apple 健康（若已授权）。</div>' +
      '</div>' +
      '<div class="sticky-foot"><button class="btn primary block' +
      (qwValid(parseFloat(qd.value)) ? '' : ' disabled') + '" data-act="home.qwSave">' +
      (qd.editId ? '保存修改' : '保存记录') + '</button></div>' +
      '</div>';

    return { html: html, tabs: false };
  });

  UI.action('home.qwKey', function (v) {
    if (!qd) return;
    if (v === 'del') qd.value = qd.value.slice(0, -1);
    else qwPush(v);
    qwSync();
  });

  UI.action('home.qwDate', function () { if (qd) qwDateSheet(); });

  UI.action('home.qwSetDate', function (v) {
    if (!qd) return;
    qd.offset = parseInt(v, 10) || 0;
    UI.closeLayer();
    UI.refresh();
  });

  UI.action('home.qwNote', function () {
    if (!qd) return;
    UI.modal({
      body: '<h3>备注</h3><p>记录一下当时的感受，最多 200 字。</p>' +
        '<div class="field" style="margin-top:14px">' +
        '<textarea class="textarea" id="qwNoteInput" maxlength="200" placeholder="例如：昨天聚餐，稍微多了一点">' + esc(qd.note) + '</textarea>' +
        '</div><div class="btn-row">' +
        '<button class="btn ghost" data-act="closeLayer">取消</button>' +
        '<button class="btn primary" data-act="home.qwSaveNote">保存</button></div>'
    });
  });

  UI.action('home.qwSaveNote', function () {
    var el = document.getElementById('qwNoteInput');
    if (qd && el) qd.note = String(el.value || '').slice(0, 200);
    UI.closeLayer();
    UI.refresh();
  });

  UI.action('home.qwSave', function () {
    if (!qd) return;
    if (qd._saving) return;
    var v = parseFloat(qd.value);
    if (!qwValid(v)) { UI.toast('请输入 ' + dnum(qwRange().min) + '–' + dnum(qwRange().max) + ' 之间的体重'); return; }
    qd._saving = true;
    var kg = Store.fromDisplay(v);
    var ts = qwTs();
    var s = st();
    var targetId = qd.editId;
    if (targetId) {
      var rec = qwFind(targetId);
      if (rec) {
        rec.kg = Store.round(kg, 2);
        rec.ts = ts;
        rec.state = qd.state || '无';
        rec.note = qd.note || '';
        targetId = rec.id;
      }
    } else {
      var nr = Store.addWeight(kg, { ts: ts, state: qd.state || '无', note: qd.note || '' });
      targetId = nr.id;
    }
    var lkg = latestKg();
    if (s.profile && lkg != null) s.profile.weight = Store.round(lkg, 2);
    s.highlightWeight = targetId;
    Store.save();
    qd = null;
    UI.go('home', {}, { root: true });
  });

  /* ============================================================
     五、日期报告
     ============================================================ */

  function metricDetail(id, inner) {
    return '<div class="metric-detail" id="md-' + id + '" style="display:none">' + inner + '</div>';
  }

  function reportMetricRow(key, name, valTxt, values, unitTxt) {
    return '<div class="metric-row" data-act="home.repToggle" data-v="' + key + '">' +
      '<div class="m-name">' + name + '</div>' +
      '<div class="m-spark">' + barsHtml(values) + '</div>' +
      '<div class="m-val">' + valTxt + '</div>' +
      '<div class="chev">' + ic('chevron', 16) + '</div></div>';
  }

  UI.register('report', function (params) {
    var s = st();
    var id = params && params.id;
    var rec = id ? qwFind(id) : null;
    if (!rec) {
      return {
        html: '<div class="screen">' + UI.header('日期报告') +
          '<div class="scroll no-tab">' +
          emptyBox('🗑️', '该记录已被删除', '这条体重记录可能已在其他设备删除，时间线已经更新。',
            '<button class="btn primary" data-act="home.goHome">返回首页</button>') +
          '</div></div>',
        tabs: false
      };
    }

    var diff = Store.weightDiff(rec);
    var prof = s.profile;
    var bmi = (prof && prof.height) ? Store.bmiOf(rec.kg, prof.height) : null;
    var bf = bfAt(rec.ts);
    var bmr = prof ? Store.calcBudget(Object.assign({}, prof, { weight: rec.kg })).bmr : null;

    var diffTxt = '首次记录';
    if (!diff.first) {
      if (diff.diff < 0) diffTxt = '相比上次下降 <em>' + dnum(Math.abs(diff.diff)) + ' ' + unitLabel() + '</em>';
      else if (diff.diff > 0) diffTxt = '相比上次上升 <em>' + dnum(diff.diff) + ' ' + unitLabel() + '</em>';
      else diffTxt = '与上次持平';
      if (diff.days && diff.days > 7) diffTxt += ' · 距上次记录 ' + diff.days + ' 天';
    }

    var head = UI.header('日期报告', {
      right: '<button class="icon-btn" data-act="home.repMore" aria-label="更多">' + ic('more', 22) + '</button>'
    });

    var html = '<div class="screen">' + head + '<div class="scroll no-tab">' +
      '<div class="report-head">' +
      '<div class="report-date">' + Store.fmtDateFull(rec.ts) + ' ' + Store.fmtTime(rec.ts) +
      ' · ' + Store.weekday(rec.ts) + '</div>' +
      '<div class="report-weight"><b>' + wNum(rec.kg) + '</b><span>' + unitLabel() + '</span></div>' +
      '<div class="report-diff">' + diffTxt + '</div>' +
      '</div>';

    /* 记录时刻快照 */
    html += '<div class="card">' +
      '<div class="between" style="margin-bottom:4px">' +
      '<span class="tiny">记录时刻快照</span>' +
      '<span class="pill gray">' + esc(rec.state || '无') + '</span></div>';

    /* 基础代谢 */
    html += '<div class="metric-row" data-act="home.repToggle" data-v="bmr">' +
      '<div class="m-name">基础代谢</div><div class="m-spark"></div>' +
      '<div class="m-val">' + (bmr != null ? UI.fmtInt(bmr) + ' 千卡' : '待计算') + '</div>' +
      '<div class="chev">' + ic('chevron', 16) + '</div></div>' +
      metricDetail('bmr', bmr != null
        ? '按 Mifflin-St Jeor 公式估算：男 10×体重 + 6.25×身高 − 5×年龄 + 5；女 10×体重 + 6.25×身高 − 5×年龄 − 161。此处按记录时刻的体重计算，' +
        '<b>' + UI.fmtInt(bmr) + ' 千卡（kcal）</b>。仅供参考，不构成医疗或营养诊断建议。'
        : '完善身体档案（性别、生日、身高）后即可估算基础代谢。' +
        '<div style="margin-top:8px"><button class="btn xs outline" data-act="home.nav" data-v="profile">去完善档案</button></div>');

    /* 体重 / 体脂 / BMI */
    var wvals = recentWeights(30).map(function (w) { return w.kg; });
    html += reportMetricRow('weight', '体重', wNum(rec.kg) + ' ' + unitLabel(), wvals) +
      metricDetail('weight',
        '<div class="mini-chart">' +
        (wvals.length > 1 ? sparkSvg(wvals, 268, 64) : '<div class="tiny">近 30 天还没有足够的记录</div>') +
        '<div class="tiny" style="margin-top:6px">近 30 天区间 ' +
        (wvals.length ? wText(Math.min.apply(null, wvals)) + ' – ' + wText(Math.max.apply(null, wvals)) : '—') +
        ' · 共 ' + wvals.length + ' 条记录</div></div>');

    if (bmi != null) {
      var bvals2 = recentWeights(30).map(function (w) { return Store.bmiOf(w.kg, prof.height); });
      html += reportMetricRow('bmi', 'BMI', String(bmi.toFixed(1)), bvals2) +
        metricDetail('bmi',
          '<div class="mini-chart">' +
          (bvals2.length > 1 ? sparkSvg(bvals2, 268, 64) : '<div class="tiny">近 30 天还没有足够的记录</div>') +
          '<div class="tiny" style="margin-top:6px">当前 ' + bmi.toFixed(1) + '，' + esc(Store.bmiBand(bmi)) +
          '（BMI 18.5–23.9 为正常区间）。</div></div>');
    }

    /* 备注 */
    html += '<div class="between" data-act="home.repNote" style="padding:14px 0;border-top:1px solid var(--line-2);gap:10px">' +
      '<div class="small" style="min-width:0">备注：' +
      (rec.note ? esc(rec.note) : '<span class="muted">添加备注</span>') + '</div>' +
      '<span class="chev">' + ic('chevron', 16) + '</span></div>';

    html += '</div>';

    html += '<div class="tiny" style="padding:2px 4px 8px">报告展示的是记录时刻的快照；BMI 按记录时刻的身高计算，身高变更后历史 BMI 会同步重算。</div>';

    /* 快捷入口 */
    html += '<div class="btn-row" style="margin-top:6px">' +
      '<button class="btn ghost" data-act="home.repEdit">编辑这条记录</button>' +
      '<button class="btn outline" data-act="home.repShare">分享</button></div>';

    html += '</div></div>';
    return { html: html, tabs: false };
  });

  UI.action('home.repToggle', function (v, el) {
    var d = document.getElementById('md-' + v);
    if (!d) return;
    var open = d.style.display !== 'none';
    d.style.display = open ? 'none' : '';
    if (el) {
      if (open) el.classList.remove('open'); else el.classList.add('open');
    }
  });

  UI.action('home.repMore', function () {
    var stk = UI.stack;
    var cur = stk[stk.length - 1];
    var id = cur && cur.params ? cur.params.id : '';
    UI.sheet({
      title: '记录操作',
      body: sheetList([
        sheetRow('home.repEdit', '', 'edit', '编辑', '修改体重、日期、状态与备注'),
        sheetRow('home.repShare', '', 'share', '分享', '生成体重分享图'),
        '<div class="li" data-act="home.repDelete"><div class="li-icon" style="background:var(--danger-soft);color:var(--danger)">' +
        ic('trash', 18) + '</div><div class="li-body"><div class="li-title" style="color:var(--danger)">删除记录</div>' +
        '<div class="li-sub">删除后需要二次确认</div></div></div>'
      ])
    });
  });

  UI.action('home.repEdit', function () {
    var stk = UI.stack;
    var cur = stk[stk.length - 1];
    var id = cur && cur.params ? cur.params.id : '';
    var rec = id ? qwFind(id) : null;
    UI.closeLayer();
    if (rec) openQuick(rec);
  });

  UI.action('home.repDelete', function () {
    var stk = UI.stack;
    var cur = stk[stk.length - 1];
    var id = cur && cur.params ? cur.params.id : '';
    UI.closeLayer();
    UI.confirm({
      title: '删除这条体重记录？',
      text: '删除后，这一天的时间线与体重卡会重新计算。此操作不可撤销。',
      ok: '删除', cancel: '取消', danger: true
    }).then(function (yes) {
      if (!yes) return;
      var s = st();
      s.weights = (s.weights || []).filter(function (w) { return w.id !== id; });
      var lkg = latestKg();
      if (s.profile && lkg != null) s.profile.weight = Store.round(lkg, 2);
      Store.save();
      UI.toast('已删除这条记录');
      UI.go('home', {}, { root: true });
    });
  });

  UI.action('home.repShare', function () { go('share'); });

  UI.action('home.repNote', function () {
    var stk = UI.stack;
    var cur = stk[stk.length - 1];
    var id = cur && cur.params ? cur.params.id : '';
    if (id) go('noteEdit', { kind: 'weight', id: id });
  });

  /* ============================================================
     六、编辑备注
     ============================================================ */

  var noteCtx = null;

  UI.register('noteEdit', function (params) {
    var s = st();
    var p = params || {};
    var kind = p.kind === 'record' ? 'record' : 'weight';
    var list = kind === 'weight' ? (s.weights || []) : (s.records || []);
    var target = null;
    for (var i = 0; i < list.length; i++) if (list[i].id === p.id) { target = list[i]; break; }

    if (!target) {
      return {
        html: '<div class="screen">' + UI.header('编辑备注') +
          '<div class="scroll no-tab">' +
          emptyBox('🗑️', '该记录已经不存在', '这条记录可能已被删除，返回上一页看看。',
            '<button class="btn primary" data-act="back">返回</button>') +
          '</div></div>',
        tabs: false
      };
    }

    noteCtx = { kind: kind, id: p.id, original: target.note || '', dirty: false };

    var html = '<div class="screen">' +
      UI.header('编辑备注', {
        right: '<button class="icon-btn" data-act="home.noteSave" aria-label="保存" style="opacity:.35">' +
          ic('check', 21) + '</button>'
      }) +
      '<div class="scroll no-tab">' +
      '<div class="field"><label>备注内容</label>' +
      '<textarea class="textarea" id="noteArea" maxlength="500" style="min-height:160px" placeholder="记录一下今天的状态，例如聚餐、运动或生理期">' +
      esc(noteCtx.original) + '</textarea>' +
      '<div class="form-hint" style="display:flex;justify-content:space-between;gap:10px">' +
      '<span>最多 500 字，粘贴超长内容会自动截断</span>' +
      '<span id="noteCount">' + noteCtx.original.length + '/500</span></div></div>' +
      '<div class="form-label">快捷标签</div>' +
      '<div class="chips">' + ['#聚餐', '#节食', '#运动'].map(function (t) {
        return '<button class="chip ghost" data-act="home.noteTag" data-v="' + t + '">' + t + '</button>';
      }).join('') + '</div>' +
      '<div class="tiny" style="margin-top:16px">标签会插入到光标位置，方便之后按标签回看记录。首版支持 3 个固定标签。</div>' +
      '<div class="info-note" style="margin-top:14px">小提示：写下当时的饮食或运动，之后回看更有参考价值。</div>' +
      '</div></div>';

    return {
      html: html,
      tabs: false,
      mount: function () {
        var ta = document.getElementById('noteArea');
        var cnt = document.getElementById('noteCount');
        var btn = document.querySelector('[data-act="home.noteSave"]');
        function sync() {
          if (!ta || !noteCtx) return;
          if (cnt) cnt.textContent = ta.value.length + '/500';
          noteCtx.dirty = ta.value !== noteCtx.original;
          if (btn) btn.style.opacity = noteCtx.dirty ? '1' : '.35';
        }
        if (ta) ta.addEventListener('input', sync);
        sync();
        /* 有修改时拦截返回，二次确认（ui.js 的 back 走 document 冒泡，这里在捕获阶段拦下） */
        var backBtn = document.querySelector('.appbar [data-act="back"]');
        if (backBtn) {
          backBtn.addEventListener('click', function (ev) {
            if (!noteCtx || !noteCtx.dirty) return;
            ev.preventDefault();
            ev.stopPropagation();
            UI.confirm({
              title: '放弃编辑？',
              text: '备注还没有保存，返回后修改会丢失。',
              ok: '放弃', cancel: '继续编辑', danger: true
            }).then(function (yes) { if (yes) UI.back(); });
          }, true);
        }
      }
    };
  });

  UI.action('home.noteTag', function (v) {
    var ta = document.getElementById('noteArea');
    if (!ta) return;
    var tag = String(v || '');
    var start = ta.selectionStart == null ? ta.value.length : ta.selectionStart;
    var end = ta.selectionEnd == null ? ta.value.length : ta.selectionEnd;
    var next = ta.value.slice(0, start) + tag + ta.value.slice(end);
    var clipped = next.length > 500;
    if (clipped) next = next.slice(0, 500);
    ta.value = next;
    var pos = Math.min(clipped ? 500 : start + tag.length, ta.value.length);
    try { ta.setSelectionRange(pos, pos); } catch (e) { /* ignore */ }
    ta.focus();
    ta.dispatchEvent(new Event('input'));
    if (clipped) UI.toast('最多 500 字，已截断');
  });

  UI.action('home.noteSave', function () {
    if (!noteCtx) return;
    var ta = document.getElementById('noteArea');
    if (!ta) return;
    var text = String(ta.value || '').slice(0, 500);
    if (text === noteCtx.original) { UI.toast('还没有修改'); return; }
    var s = st();
    var list = noteCtx.kind === 'weight' ? (s.weights || []) : (s.records || []);
    var target = null;
    for (var i = 0; i < list.length; i++) if (list[i].id === noteCtx.id) { target = list[i]; break; }
    if (!target) { UI.toast('该记录已经不存在'); return; }
    target.note = text;
    Store.save();
    noteCtx.dirty = false;
    UI.toast('备注已保存');
    UI.back();
  });

  /* ============================================================
     七、今日饮食明细
     ============================================================ */

  function findRecord(id) {
    var list = st().records || [];
    for (var i = 0; i < list.length; i++) if (list[i].id === id) return list[i];
    return null;
  }

  UI.register('diet', function () {
    var s = st();
    var sum = Store.todayMealSummary();
    var bud = budOf();

    var html = '<div class="screen">' + UI.header('今日饮食') + '<div class="scroll no-tab">';

    html += dietSummaryCard(sum, bud, { title: '今日汇总', link: false, meals: false, cta: false });

    /* 今日饮食结构入口（新增） */
    html += '<div class="card" data-act="home.dailyReport" style="display:flex;align-items:center;gap:12px;cursor:pointer">' +
      '<div class="li-icon" style="background:var(--mint-soft);color:var(--teal-3)">' + ic('chart', 18) + '</div>' +
      '<div class="li-body"><div class="li-title" style="font-size:14px">今天吃了些什么</div>' +
      '<div class="li-sub">按宝塔看看种类配比，不是打分</div></div>' +
      '<span class="chev">' + ic('chevron', 18) + '</span></div>';

    /* 预算构成 */
    html += '<div class="card">' +
      '<div class="between" style="margin-bottom:10px"><b style="font-size:14.5px">这一天的参考量</b>' +
      (bud ? '<span class="pill">' + UI.fmtInt(bud.budget) + ' 千卡</span>' : '') + '</div>';
    if (bud) {
      var rows = [
        ['躺着也在用（BMR）', UI.fmtInt(bud.bmr) + ' 千卡'],
        ['加上日常活动（TDEE）', UI.fmtInt(bud.tdee) + ' 千卡'],
        ['留出来的一点', '−' + UI.fmtInt(bud.deficit) + ' 千卡'],
        ['所以每天大概这样', kcalBoth(bud.budget)]
      ];
      html += rows.map(function (r) {
        return '<div class="between" style="padding:7px 0;font-size:12.5px">' +
          '<span class="muted">' + r[0] + '</span><b>' + r[1] + '</b></div>';
      }).join('');
      html += '<div class="hr"></div>' +
        '<div class="between" style="font-size:12px"><span class="muted">大概的搭配</span>' +
        '<span>蛋白质 ' + bud.protein + 'g · 脂肪 ' + bud.fat + 'g · 碳水 ' + bud.carb + 'g</span></div>';
      if (bud.capped) {
        html += '<div class="info-note" style="margin-top:10px">节奏加快了，我按更舒服的方式算</div>';
      }
      if (bud.floorApplied) {
        html += '<div class="info-note" style="margin-top:10px">已经按底限算过了，吃不到这个量也不用勉强</div>';
      }
      html += '<div class="tiny" style="margin-top:10px">都是估算，给你一个大概方向，不是要你照着数字吃。</div>';
    } else {
      html += '<div class="info-note">填一点点资料，我就能给你算个大概</div>' +
        '<div class="btn-row" style="margin-top:12px">' +
        '<button class="btn primary" data-act="home.dietComplete">去完善资料</button></div>';
    }
    html += '</div>';

    /* 四餐明细 */
    if (!sum.rows.length) {
      html += emptyBox('🍽️', '今天还没记录', '拍一张照片，AI 会估算每种食物的份量与热量。',
        '<button class="btn primary" data-act="home.photo">去拍照</button>');
    } else {
      sum.meals.forEach(function (m) {
        var list = sum.rows.filter(function (r) { return r.meal === m.key; });
        html += '<div class="card">' +
          '<div class="between" style="margin-bottom:10px">' +
          '<b style="font-size:14px">' + m.emoji + ' ' + m.label +
          (list.length ? ' · ' + UI.fmtInt(m.kcal) + ' 千卡' : '') + '</b>' +
          '<button class="text-btn muted" data-act="home.meal" data-v="' + m.key + '">+ 添加</button></div>';
        if (!list.length) {
          html += '<div class="tiny">还未记录</div>';
        } else {
          html += list.map(function (r) {
            return '<div class="tl-item" data-act="home.dietRec" data-v="' + esc(r.id) + '" style="box-shadow:none;background:var(--line-2);margin-bottom:8px">' +
              '<div class="tl-time">' + Store.fmtTime(r.ts) + '</div>' +
              '<div class="tl-icon meal">' + esc(r.emoji || '🍽️') + '</div>' +
              '<div class="tl-main"><b>' + esc(r.name) + '</b>' +
              '<p>' + esc(srcLabel(r.source)) + '</p></div>' +
              '<div class="tl-val">' + UI.fmtInt(r.kcal) + '<span>千卡</span></div></div>';
          }).join('');
        }
        html += '</div>';
      });

      /* 今日建议入口 */
      html += '<div class="card" data-act="home.dietAdvice">' +
        '<div class="between" style="align-items:flex-start">' +
        '<div><div style="font-size:14px;font-weight:650">今日饮食建议</div>' +
        '<div class="tiny" style="margin-top:5px">下一餐可以怎么吃，给你几个轻松的选择</div></div>' +
        aiBadge() + '</div>' +
        '<div style="margin-top:12px" class="between">' +
        '<span class="tiny">还剩 ' + (bud ? UI.fmtInt(Math.max(0, bud.budget - sum.intake)) : '—') + ' 千卡</span>' +
        '<span class="link small" style="white-space:nowrap">查看今日建议 ' + ic('chevron', 14) + '</span></div>' +
        disclaimer() + '</div>';
    }

    /* 底部 */
    html += '<div class="btn-row" style="margin-top:8px">' +
      '<button class="btn ghost" data-act="home.photo">' + ic('camera', 17) + '继续记录</button>' +
      '<button class="btn outline" data-act="home.dietAdvice">今日建议</button></div>';

    html += '</div></div>';
    return { html: html, tabs: false };
  });

  UI.action('home.dietRec', function (v) {
    var rec = findRecord(v);
    if (!rec) { UI.toast('该记录已不存在'); return; }
    UI.sheet({
      title: esc(rec.name),
      sub: esc(Store.fmtDateTime(rec.ts)) + ' · ' + esc(Store.mealLabel(rec.meal)) + ' · ' + UI.fmtInt(rec.kcal) + ' 千卡',
      body: sheetList([
        sheetRow('home.dietQty', rec.id, 'scale', '修改份量', '当前 ' + UI.fmtInt(rec.amount) + ' 克'),
        sheetRow('home.dietDetailRec', rec.id, 'info', '查看详情', '营养素与元素分析'),
        '<div class="li" data-act="home.dietDel" data-v="' + esc(rec.id) + '">' +
        '<div class="li-icon" style="background:var(--danger-soft);color:var(--danger)">' + ic('trash', 18) + '</div>' +
        '<div class="li-body"><div class="li-title" style="color:var(--danger)">删除这条记录</div>' +
        '<div class="li-sub">删除后今日热量会重新计算</div></div></div>'
      ])
    });
  });

  UI.action('home.dietQty', function (v) {
    var rec = findRecord(v);
    if (!rec) { UI.toast('该记录已不存在'); return; }
    UI.sheet({
      title: '修改份量',
      sub: esc(rec.name) + ' · 修改后热量与营养素会重新计算',
      body: '<div class="field"><label>份量（克）</label>' +
        '<div class="inline-input"><input class="input" style="flex:1;min-width:0" id="dietQty" type="number" inputmode="decimal" step="10" min="1" max="2000" value="' + esc(rec.amount) + '">' +
        '<span class="input-unit">克</span></div>' +
        '<div class="form-hint">份量是影响热量最大的变量，请按实际估算</div></div>' +
        '<div class="btn-row"><button class="btn ghost" data-act="closeLayer">取消</button>' +
        '<button class="btn primary" data-act="home.dietSaveQty" data-v="' + esc(rec.id) + '">保存</button></div>'
    });
  });

  UI.action('home.dietSaveQty', function (v) {
    var rec = findRecord(v);
    if (!rec) { UI.toast('该记录已不存在'); return; }
    var el = document.getElementById('dietQty');
    var amount = el ? Number(el.value) : NaN;
    if (!isFinite(amount) || amount < 1 || amount > 2000) { UI.toast('请输入 1–2000 之间的克数'); return; }
    var food = Store.foodById(rec.foodId);
    if (food) {
      var n = Store.nutritionOf(food, amount);
      rec.kcal = Math.round(n.kcal);
      rec.p = n.p; rec.c = n.c; rec.f = n.f;
      rec.fiber = n.fiber; rec.sodium = n.sodium;
    } else {
      var ratio = amount / (Number(rec.amount) || 1);
      rec.kcal = Math.round(rec.kcal * ratio);
      rec.p = Store.round(rec.p * ratio, 1);
      rec.c = Store.round(rec.c * ratio, 1);
      rec.f = Store.round(rec.f * ratio, 1);
    }
    rec.amount = amount;
    Store.save();
    UI.closeLayer();
    UI.refresh();
    UI.toast('份量已更新，热量已重新计算');
  });

  UI.action('home.dietDel', function (v) {
    UI.closeLayer();
    UI.confirm({
      title: '删除这条饮食记录？',
      text: '删除后，今日热量会重新计算。此操作不可撤销。',
      ok: '删除', cancel: '取消', danger: true
    }).then(function (yes) {
      if (!yes) return;
      var s = st();
      s.records = (s.records || []).filter(function (r) { return r.id !== v; });
      Store.save();
      UI.refresh();
      UI.toast('已删除这条记录');
    });
  });

  UI.action('home.dietDetailRec', function (v) {
    UI.closeLayer();
    if (v) go('recordDetail', { id: v });
  });

  UI.action('home.dietAdvice', function () { go('advice', { meal: Store.mealByHour() }); });
  UI.action('home.dietComplete', function () { go('profile'); });

  /* ============================================================
     八、目标管理
     ============================================================ */

  function stageCard(g, current) {
    var stt = g.id === (st().activeGoalId || '') || g.status === 'active' ? 'active' : 'done';
    var body = '<div class="stage-card" data-act="home.openGoal" data-v="' + esc(g.id) + '">' +
      '<div class="sc-top"><div><h4>' + esc(g.name || '阶段') + '</h4>' +
      '<div class="dates">' + esc(Store.isoToCn(g.startDate)) + ' — ' + esc(Store.isoToCn(g.endDate)) + '</div></div>' +
      '<div>' + (stt === 'active'
        ? '<button class="text-btn" data-act="home.goalEditFrom" data-v="' + esc(g.id) + '">编辑</button>'
        : '<span class="pill gray">已结束</span>') + '</div></div>' +
      '<div class="sc-body"><span>' + wNum(g.startWeight) + '</span>' +
      '<span class="sc-arrow">→</span>' +
      '<b>' + (current != null ? wNum(current) : '—') + '</b>' +
      '<span class="sc-arrow">→</span>' +
      '<span>' + wNum(g.targetWeight) + '</span>' +
      '<span class="tiny" style="margin-left:auto">' + unitLabel() + '</span></div>';
    if (stt === 'active') {
      var gs = goalStat(g);
      body += '<div class="tiny" style="margin-top:8px">已减 ' + dnum(Math.abs(gs.lost)) + ' ' + unitLabel() +
        ' · 距目标 ' + dnum(Math.max(0, gs.remain)) + ' ' + unitLabel() + '</div>';
    }
    body += '</div>';
    return body;
  }

  UI.register('goal', function () {
    var s = st();
    var g = activeGoal();
    var gs = goalStat(g);
    var lkg = latestKg();

    var html = '<div class="screen">' + UI.header('目标管理') + '<div class="scroll no-tab">';

    if (!g) {
      html += '<div class="card">' + emptyBox('🎯', '设定一个目标，进度才有意义',
        '定一个可达成的小目标，每次记录都会自动更新进度。',
        '<button class="btn primary" data-act="home.goalNew">创建目标</button>') + '</div>';
    } else {
      html += '<div class="card dark goal-hero">' +
        '<div class="wc-top"><span>当前阶段</span><span>' + esc(g.name || '阶段') + '</span></div>' +
        '<div class="goal-pct" style="margin-top:10px">' + gs.pct + '<span>%</span></div>' +
        '<div class="goal-rail"><span>起始 ' + wNum(g.startWeight) + '</span>' +
        '<span>目标 ' + wNum(g.targetWeight) + '</span></div>' +
        '<div class="bar" style="margin:12px 0 8px"><i style="width:' + gs.pct + '%"></i></div>' +
        '<div class="tiny" style="color:rgba(255,255,255,.72)">' +
        (gs.pct >= 100 ? '已达成目标，可以设定下一阶段了'
          : '距目标 ' + dnum(Math.max(0, gs.remain)) + ' ' + unitLabel()) +
        ' · 本阶段第 ' + gs.day + ' 天</div>' +
        '</div>';

      html += '<div class="section-title"><span>进行中</span>' +
        '<span class="link">第 ' + gs.day + ' 天</span></div>' +
        stageCard(g, lkg);
    }

    /* 历史阶段 */
    var history = (s.goals || []).filter(function (x) { return x.status !== 'active'; });
    html += '<div class="section-title"><span>历史阶段</span>' +
      '<span class="link">' + (history.length ? history.length + ' 个' : '') + '</span></div>';
    html += history.length
      ? history.map(function (x) {
        var hw = stageWeights(x);
        return stageCard(x, hw.length ? hw[hw.length - 1].kg : null);
      }).join('')
      : emptyBox('🗂️', '还没有历史阶段', '阶段结束后会归档在这里，方便回顾当时的进度。', '');

    html += '<div class="tiny" style="margin-top:10px">同一时间只保留一个「进行中」阶段；新建阶段时会先结束原阶段。</div>';
    html += '</div>' +
      '<button class="fab" style="bottom:22px" data-act="home.goalNew" aria-label="新建阶段">' + ic('plus', 24) + '</button>' +
      '</div>';

    return { html: html, tabs: false };
  });

  UI.action('home.goalNew', function () { go('goalEdit'); });
  UI.action('home.openGoal', function (v) { if (v) go('goalDetail', { id: v }); });
  UI.action('home.goalEditFrom', function (v) { if (v) go('goalEdit', { id: v }); });

  /* ============================================================
     九、目标进度详情
     ============================================================ */

  function findGoal(id) {
    var list = st().goals || [];
    for (var i = 0; i < list.length; i++) if (list[i].id === id) return list[i];
    return null;
  }

  function stageWeights(g) {
    var from = parseIso(g.startDate);
    var to = parseIso(g.endDate);
    var limit = g.status === 'active' ? Date.now() : (to || Date.now());
    if (from) limit = Math.max(limit, from);
    return (st().weights || []).filter(function (w) {
      return (!from || w.ts >= from) && w.ts <= limit + DAY;
    }).sort(function (a, b) { return a.ts - b.ts; });
  }

  UI.register('goalDetail', function (params) {
    var s = st();
    var g = params && params.id ? findGoal(params.id) : activeGoal();
    if (!g) {
      return {
        html: '<div class="screen">' + UI.header('阶段详情') +
          '<div class="scroll no-tab">' +
          emptyBox('🎯', '阶段不存在', '这个阶段可能已经被删除，回目标管理看看。',
            '<button class="btn primary" data-act="home.goalNew">创建目标</button>') +
          '</div></div>',
        tabs: false
      };
    }

    var gs = goalStat(g);
    var ws = stageWeights(g);
    var first = ws.length ? ws[0] : null;
    var last = ws.length ? ws[ws.length - 1] : null;
    var curKg = g.status === 'active' ? latestKg() : (last ? last.kg : null);
    var lost = curKg == null ? 0 : Store.round(g.startWeight - curKg, 1);
    var prof = s.profile;
    var height = prof && prof.height ? prof.height : null;

    var head = UI.header('阶段详情', {
      right: '<button class="icon-btn" data-act="home.gdMore" aria-label="更多">' + ic('more', 22) + '</button>'
    });

    var html = '<div class="screen">' + head + '<div class="scroll no-tab">';

    html += '<div class="card">' +
      '<div class="between"><span class="tiny">' + esc(g.name || '阶段') + ' · 第 ' + gs.day + ' 天</span>' +
      '<span class="pill' + (g.status === 'active' ? '' : ' gray') + '">' +
      (g.status === 'active' ? '进行中' : '已结束') + '</span></div>' +
      '<div style="text-align:center;padding:14px 0 4px">' +
      '<div class="tiny">已减</div>' +
      '<div class="report-weight" style="margin-top:2px"><b>' + dnum(Math.abs(lost)) + '</b>' +
      '<span>' + unitLabel() + '</span></div>' +
      '<div class="tiny" style="margin-top:4px">' +
      (lost < 0 ? '本阶段体重略有上升，可以看看趋势再调整' : '继续保持，进度会自动更新') + '</div></div>' +

      '<div style="display:grid;grid-template-columns:repeat(3,1fr);gap:8px;margin-top:14px">' +
      '<div class="compare-box"><span>起始</span><b>' + wNum(g.startWeight) + '</b><small>' +
      esc(Store.isoToCn(g.startDate)) + '</small></div>' +
      '<div class="compare-box"><span>当前</span><b>' + (curKg != null ? wNum(curKg) : '—') + '</b><small>今天</small></div>' +
      '<div class="compare-box"><span>目标</span><b>' + wNum(g.targetWeight) + '</b><small>' +
      esc(Store.isoToCn(g.endDate)) + '</small></div>' +
      '</div></div>';

    /* 趋势图 */
    html += '<div class="card">' +
      '<div class="between" style="margin-bottom:10px"><b style="font-size:14px">本阶段趋势</b>' +
      '<span class="tiny">共 ' + ws.length + ' 条记录</span></div>';
    if (ws.length > 1) {
      var vals = ws.map(function (w) { return w.kg; });
      html += '<div class="mini-chart">' + sparkSvg(vals, 268, 96) +
        '<div class="tiny" style="margin-top:8px">区间 ' + wText(Math.min.apply(null, vals)) +
        ' – ' + wText(Math.max.apply(null, vals)) + ' · 折线按记录的先后顺序连接</div></div>';
    } else {
      html += '<div class="info-note">本阶段还没有足够的体重记录，记两次以上就能看到趋势。</div>' +
        '<div class="btn-row" style="margin-top:12px">' +
        '<button class="btn primary" data-act="home.openQuick">记一次体重</button></div>';
    }
    html += '</div>';

    /* 身体变化 */
    html += '<div class="card">' +
      '<b style="font-size:14px">身体变化</b>' +
      '<div class="macro" style="margin-top:6px">';

    var wDelta = (first && last) ? Store.round(last.kg - first.kg, 1) : null;
    html += changeRow('体重',
      first && last ? wNum(first.kg) + ' → ' + wNum(last.kg) + ' ' + unitLabel() : '—',
      wDelta, unitLabel());

    if (height && first && last) {
      var b1 = Store.bmiOf(first.kg, height);
      var b2 = Store.bmiOf(last.kg, height);
      html += changeRow('BMI', b1.toFixed(1) + ' → ' + b2.toFixed(1),
        Store.round(b2 - b1, 1), Store.bmiBand(b2));
    } else {
      html += changeRow('BMI', '—', null, '需要身高数据');
    }

    var bfList = (s.bodyFats || []).filter(function (b) {
      var from = parseIso(g.startDate);
      return !from || b.ts >= from;
    }).sort(function (a, b) { return a.ts - b.ts; });
    if (bfList.length > 1) {
      var f1 = bfPct(bfList[0]);
      var f2 = bfPct(bfList[bfList.length - 1]);
      html += changeRow('体脂率', f1.toFixed(1) + '% → ' + f2.toFixed(1) + '%',
        Store.round(f2 - f1, 1), '个百分点');
    } else {
      html += changeRow('体脂率', '—', null, '还没有体脂记录');
    }

    html += '</div></div>';

    html += '<div class="btn-row" style="margin-top:6px">' +
      '<button class="btn ghost" data-act="home.goalEditFrom" data-v="' + esc(g.id) + '">编辑阶段</button>' +
      '<button class="btn outline" data-act="home.repShare">分享</button></div>';

    html += '</div></div>';
    return { html: html, tabs: false };
  });

  function changeRow(name, value, delta, unit) {
    var dTxt = '';
    if (delta != null) {
      if (delta === 0) dTxt = '持平';
      else dTxt = (delta < 0 ? '↓ ' : '↑ ') + dnum(Math.abs(delta)) + ' ' + (unit || '');
    }
    return '<div class="between" style="padding:11px 0;border-top:1px solid var(--line-2)">' +
      '<span class="small" style="color:var(--ink-2)">' + name + '</span>' +
      '<span style="text-align:right"><b style="font-size:13px">' + value + '</b>' +
      (dTxt ? '<span class="tiny" style="margin-left:8px">' + dTxt + '</span>' : '') +
      '</span></div>';
  }

  UI.action('home.gdMore', function () {
    var stk = UI.stack;
    var cur = stk[stk.length - 1];
    var id = cur && cur.params ? cur.params.id : '';
    UI.sheet({
      title: '阶段操作',
      body: sheetList([
        sheetRow('home.gdEdit', id, 'edit', '编辑阶段', '修改目标体重与周期'),
        sheetRow('home.repShare', '', 'share', '分享', '把本阶段进度分享出去')
      ])
    });
  });

  UI.action('home.gdEdit', function (v) {
    UI.closeLayer();
    if (v) go('goalEdit', { id: v });
  });

  /* ============================================================
     十、新建 / 编辑阶段
     ============================================================ */

  function fmtW(v) { return Number(v || 0).toFixed(dec()); }

  UI.register('goalEdit', function (params) {
    var s = st();
    var prof = s.profile || {};
    var id = params && params.id;
    var g = id ? findGoal(id) : null;
    var lkg = latestKg();

    var startWeight = g ? g.startWeight : (lkg != null ? lkg : (Number(prof.weight) || 60));
    var targetWeight = g ? g.targetWeight : (Number(prof.targetWeight) || Store.round(startWeight - 5, 1));
    var startDate = g ? g.startDate : Store.isoDay(0);
    var endDate = g ? g.endDate : Store.isoDay(56);
    var name = g ? (g.name || '') : '第一阶段';
    var isNew = !g;

    var html = '<div class="screen">' +
      UI.header(g ? '编辑阶段' : '新建阶段') +
      '<div class="scroll no-tab">' +
      '<div class="field"><label>目标名称</label>' +
      '<input class="input" id="geName" maxlength="12" value="' + esc(name) + '" placeholder="例如：第一阶段">' +
      '<div class="form-hint">不超过 12 个字，默认「第一阶段」</div></div>' +

      '<div class="field"><label>目标体重（' + unitLabel() + '）</label>' +
      '<div class="inline-input"><input class="input" style="flex:1;min-width:0" id="geTarget" type="number" inputmode="decimal" step="0.1" value="' + esc(fmtW(Store.toDisplay(targetWeight))) + '">' +
      '<span class="input-unit">' + unitLabel() + '</span></div></div>' +

      '<div class="field"><label>起始体重（' + unitLabel() + '）</label>' +
      '<div class="inline-input"><input class="input" style="flex:1;min-width:0" id="geStart" type="number" inputmode="decimal" step="0.1" value="' + esc(fmtW(Store.toDisplay(startWeight))) + '">' +
      '<span class="input-unit">' + unitLabel() + '</span></div>' +
      '<div class="form-hint">默认取当前最新体重，可手动调整</div></div>' +

      '<div class="field"><label>开始日期</label>' +
      '<input class="input" id="geStartDate" type="date" value="' + esc(startDate) + '" max="' + Store.isoDay(0) + '"></div>' +

      '<div class="field"><label>结束日期</label>' +
      '<input class="input" id="geEndDate" type="date" value="' + esc(endDate) + '"></div>' +

      '<div id="geErr" class="form-error"></div>' +
      '<div class="info-note" style="margin-top:8px">节奏取自身体档案（每周 ' +
      esc(String(prof.speed || 0.5)) + ' 公斤）。保存时会按 7.3 的规则校验，只提示不阻止。</div>' +
      '<div class="tiny" style="margin-top:12px">周期建议 8 周左右；阶段结束后会进入历史阶段，可随时回看当时的趋势。</div>' +
      '</div>' +
      '<div class="sticky-foot"><button class="btn primary block" data-act="home.geSave">保存阶段</button></div>' +
      '</div>';

    return { html: html, tabs: false };
  });

  function geRead() {
    function val(id) {
      var el = document.getElementById(id);
      return el ? String(el.value || '') : '';
    }
    var prof = st().profile || {};
    var minW = Store.toDisplay(30);
    var maxW = Store.toDisplay(300);
    var targetRaw = parseFloat(val('geTarget'));
    var startRaw = parseFloat(val('geStart'));
    var errs = [];
    if (isNaN(targetRaw) || targetRaw < minW || targetRaw > maxW) {
      errs.push('目标体重请输入 ' + fmtW(minW) + '–' + fmtW(maxW) + ' ' + unitLabel() + ' 之间的数值');
    }
    if (isNaN(startRaw) || startRaw < minW || startRaw > maxW) {
      errs.push('起始体重请输入 ' + fmtW(minW) + '–' + fmtW(maxW) + ' ' + unitLabel() + ' 之间的数值');
    }
    var sd = val('geStartDate');
    var ed = val('geEndDate');
    if (!sd || !ed) errs.push('请选择开始与结束日期');
    else {
      if (sd > Store.isoDay(0)) errs.push('开始日期不能晚于今天');
      if (sd >= ed) errs.push('结束日期需要晚于开始日期');
      if (parseIso(sd) && parseIso(ed) && (parseIso(ed) - parseIso(sd)) < 7 * DAY) {
        errs.push('周期至少 1 周');
      }
    }
    if (!errs.length) {
      var targetKg = Store.fromDisplay(targetRaw);
      var startKg = Store.fromDisplay(startRaw);
      if (Math.abs(targetKg - startKg) < 0.1) errs.push('目标体重不能与起始体重相同');
    }
    if (errs.length) return { ok: false, err: errs.join('；') };

    var targetKg2 = Store.fromDisplay(targetRaw);
    var startKg2 = Store.fromDisplay(startRaw);
    var warns = [];
    var height = Number(prof.height) || 0;
    if (height) {
      var tb = Store.bmiOf(targetKg2, height);
      if (tb != null && tb < 18.5) warns.push('该目标对应的 BMI 为 ' + tb.toFixed(1) + '，低于健康范围，建议先咨询医生。');
    }
    if (targetKg2 >= startKg2) {
      warns.push('目标体重不低于起始体重，那就按「保持」来记，不催你。');
    } else {
      var speed = Number(prof.speed || 0.5) || 0.5;
      var needWeeks = (startKg2 - targetKg2) / speed;
      var cycleWeeks = Math.round((parseIso(ed) - parseIso(sd)) / DAY / 7);
      if (needWeeks > cycleWeeks + 0.2) {
        warns.push('按每周 ' + speed + ' 公斤，需要 ' + Math.ceil(needWeeks) + ' 周达成，当前周期只有 ' +
          cycleWeeks + ' 周。可以延长周期或放缓速度。');
      }
    }
    return {
      ok: true,
      data: {
        id: (function () {
          var stk = UI.stack;
          var cur = stk[stk.length - 1];
          return cur && cur.params ? cur.params.id : '';
        })(),
        name: (function () {
          var el = document.getElementById('geName');
          var v = el ? String(el.value || '').replace(/\s+/g, '') : '';
          return v.slice(0, 12) || '第一阶段';
        })(),
        startWeight: Store.round(startKg2, 2),
        targetWeight: Store.round(targetKg2, 2),
        startDate: sd,
        endDate: ed
      },
      warns: warns
    };
  }

  function geCommit(data) {
    var s = st();
    var g = data.id ? findGoal(data.id) : null;
    if (g) {
      g.name = data.name;
      g.startWeight = data.startWeight;
      g.targetWeight = data.targetWeight;
      g.startDate = data.startDate;
      g.endDate = data.endDate;
      if (g.status === 'active') s.activeGoalId = g.id;
    } else {
      (s.goals || []).forEach(function (x) {
        if (x.status === 'active') x.status = 'done';
      });
      g = {
        id: Store.uid('g'),
        name: data.name,
        startWeight: data.startWeight,
        targetWeight: data.targetWeight,
        startDate: data.startDate,
        endDate: data.endDate,
        status: 'active'
      };
      s.goals = s.goals || [];
      s.goals.push(g);
      s.activeGoalId = g.id;
    }
    if (s.profile) s.profile.targetWeight = data.targetWeight;
    Store.save();
    UI.go('goal', {}, { root: true });
  }

  UI.action('home.geSave', function () {
    var r = geRead();
    var errEl = document.getElementById('geErr');
    if (!r.ok) {
      if (errEl) errEl.textContent = r.err;
      UI.toast('请先修正表单里的问题');
      return;
    }
    if (errEl) errEl.textContent = '';
    if (r.warns && r.warns.length) {
      UI.confirm({
        title: '目标校验提示',
        text: r.warns.join('<br>'),
        ok: '仍然保存', cancel: '返回修改'
      }).then(function (yes) { if (yes) geCommit(r.data); });
      return;
    }
    geCommit(r.data);
  });

  /* ============================================================
     十一、体重对比
     ============================================================ */

  var cmp = null; /* {aOffset, bOffset} */

  function pickAt(offset) {
    var s = st();
    var key = Store.dateKey(Store.dayAt(offset, 12, 0));
    var eod = Store.dayAt(offset, 23, 59);
    var list = (s.weights || []).slice().sort(function (a, b) { return b.ts - a.ts; });
    if (!list.length) return null;
    for (var i = 0; i < list.length; i++) {
      if (Store.dateKey(list[i].ts) === key) return { rec: list[i], exact: true };
    }
    for (var j = 0; j < list.length; j++) {
      if (list[j].ts <= eod) return { rec: list[j], exact: false };
    }
    return { rec: list[list.length - 1], exact: false };
  }

  function cmpDateText(offset, pick) {
    if (!pick) return '暂无记录';
    if (pick.exact) return Store.fmtDate(Store.dayAt(offset, 12, 0));
    return Store.fmtDate(pick.rec.ts) + '（最近记录）';
  }

  UI.register('compare', function () {
    var s = st();
    var list = s.weights || [];
    var html = '<div class="screen">' + UI.header('体重对比') + '<div class="scroll no-tab">';

    if (list.length < 2) {
      html += emptyBox('⚖️', '至少需要两次记录才能对比',
        '多记录几次体重，这里就能看到之前与现在的变化。',
        '<button class="btn primary" data-act="home.openQuick">去记一次体重</button>') +
        '</div></div>';
      return { html: html, tabs: false };
    }

    if (!cmp) cmp = { aOffset: -30, bOffset: 0 };
    var pa = pickAt(cmp.aOffset);
    var pb = pickAt(cmp.bOffset);
    if (pa && pb && pa.rec.ts > pb.rec.ts) {
      var t = cmp.aOffset;
      cmp.aOffset = cmp.bOffset;
      cmp.bOffset = t;
      pa = pickAt(cmp.aOffset);
      pb = pickAt(cmp.bOffset);
    }

    var kgA = pa ? pa.rec.kg : null;
    var kgB = pb ? pb.rec.kg : null;
    var diff = (kgA != null && kgB != null) ? Store.round(kgB - kgA, 1) : null;
    var diffTxt = diff == null ? '—'
      : (diff === 0 ? '持平' : (diff < 0 ? '已减 ' : '已增 ') + dnum(Math.abs(diff)) + ' ' + unitLabel());

    html += '<div class="card">' +
      '<div class="between" style="margin-bottom:14px"><b style="font-size:14.5px">对比结果</b>' +
      '<span class="tiny">' + esc(diffTxt) + '</span></div>' +
      '<div class="compare-grid">' +
      '<div class="compare-box"><span>之前</span><b>' + (kgA != null ? wNum(kgA) : '—') + '</b>' +
      '<small>' + esc(cmpDateText(cmp.aOffset, pa)) + '</small></div>' +
      '<div class="compare-mid">' +
      (diff != null && diff < 0 ? '↓' : diff != null && diff > 0 ? '↑' : '') +
      (diff != null ? '<br><b style="font-size:19px">' + dnum(Math.abs(diff)) + '</b><br>' + unitLabel() : '') +
      '</div>' +
      '<div class="compare-box"><span>现在</span><b>' + (kgB != null ? wNum(kgB) : '—') + '</b>' +
      '<small>' + esc(cmpDateText(cmp.bOffset, pb)) + '</small></div>' +
      '</div>' +
      '<div class="tiny" style="margin-top:12px">任一侧选择的日期没有记录时，会取这一天之前最近的一条并在下方标注。</div>' +
      '</div>';

    /* 日期选择 */
    html += '<div class="card">' +
      '<b style="font-size:14px">选择日期</b>' +
      '<div class="field" style="margin-top:12px;margin-bottom:0">' +
      '<label>之前</label>' +
      '<button class="date-pick" data-act="home.cmpPick" data-v="a">' + ic('calendar', 16) +
      '<span style="margin-left:6px">' + esc(Store.fmtDate(Store.dayAt(cmp.aOffset, 12, 0))) +
      (pa && !pa.exact ? '（最近记录）' : '') + '</span>' +
      '<span style="margin-left:auto;color:var(--muted)">' + ic('chevron', 15) + '</span></button></div>' +
      '<div class="field" style="margin-top:12px;margin-bottom:0">' +
      '<label>现在</label>' +
      '<button class="date-pick" data-act="home.cmpPick" data-v="b">' + ic('calendar', 16) +
      '<span style="margin-left:6px">' + esc(Store.fmtDate(Store.dayAt(cmp.bOffset, 12, 0))) +
      (pb && !pb.exact ? '（最近记录）' : '') + '</span>' +
      '<span style="margin-left:auto;color:var(--muted)">' + ic('chevron', 15) + '</span></button></div>' +
      '<button class="btn xs ghost" style="margin-top:12px" data-act="home.cmpSwap">交换之前／现在</button>' +
      '</div>';

    /* 指标行 */
    var height = s.profile && s.profile.height ? s.profile.height : null;
    var bfA = pa ? bfAt(pa.rec.ts) : null;
    var bfB = pb ? bfAt(pb.rec.ts) : null;
    html += '<div class="card">' +
      '<b style="font-size:14px">指标变化</b>' +
      compareMetric('体重', kgA, kgB, function (v) { return wNum(v); }, unitLabel()) +
      (height ? compareMetric('BMI', kgA, kgB, function (v) { return Store.bmiOf(v, height).toFixed(1); }, '') : '') +
      (bfA != null && bfB != null
        ? compareMetric('体脂率', bfA, bfB, function (v) { return v.toFixed(1); }, '%')
        : '') +
      '</div>';

    html += '<div class="tiny" style="padding:0 4px 10px">体脂率取所选日期之前最近的一次体脂记录；BMI 按当前身高等分比折算。</div>';
    html += '</div></div>';
    return { html: html, tabs: false };
  });

  function compareMetric(name, a, b, fmt, unit) {
    var txt = (a == null || b == null) ? '—' : fmt(a) + ' → ' + fmt(b) + (unit ? ' ' + unit : '');
    return '<div class="between" style="padding:12px 0;border-top:1px solid var(--line-2)">' +
      '<span class="small" style="color:var(--ink-2)">' + name + '</span>' +
      '<b style="font-size:13px">' + txt + '</b></div>';
  }

  UI.action('home.cmpPick', function (v) {
    var side = v === 'b' ? 'b' : 'a';
    var s = st();
    var keys = {};
    (s.weights || []).forEach(function (w) { keys[Store.dateKey(w.ts)] = 1; });
    var html = '<div style="display:grid;grid-template-columns:repeat(3,1fr);gap:8px">';
    for (var i = 0; i <= 90; i++) {
      var ts = Store.dayAt(-i, 12, 0);
      var key = Store.dateKey(ts);
      var on = (side === 'a' ? cmp.aOffset : cmp.bOffset) === -i;
      html += '<button class="chip' + (on ? ' on' : '') +
        '" style="justify-content:center;height:40px;flex-direction:column;gap:0" data-act="home.cmpSetDay" data-v="' + side + ':' + (-i) + '">' +
        '<span style="font-size:11.5px">' + esc(i === 0 ? '今天' : Store.fmtDate(ts)) + '</span>' +
        '<span style="font-size:8.5px;opacity:.6">' + (keys[key] ? '有记录' : Store.weekday(ts)) + '</span></button>';
    }
    html += '</div>';
    UI.sheet({
      title: side === 'a' ? '选择「之前」的日期' : '选择「现在」的日期',
      sub: '可选最近 90 天；没有记录的日期会取之前最近一条',
      body: html
    });
  });

  UI.action('home.cmpSetDay', function (v) {
    if (!cmp || !v) return;
    var p = String(v).split(':');
    var side = p[0] === 'b' ? 'b' : 'a';
    var off = parseInt(p[1], 10) || 0;
    if (side === 'a') cmp.aOffset = off; else cmp.bOffset = off;
    UI.closeLayer();
    UI.refresh();
  });

  UI.action('home.cmpSwap', function () {
    if (!cmp) return;
    var t = cmp.aOffset;
    cmp.aOffset = cmp.bOffset;
    cmp.bOffset = t;
    UI.refresh();
  });

  /* ============================================================
     十二、分享
     ============================================================ */

  var shr = { mode: 'image', style: 'classic', range: 7, source: true };

  function shareSlogan() {
    return '随便嚼两口，随便聊聊';
  }

  function shareFoot() {
    if (!shr.source) return '';
    return '<div class="sc-foot">' +
      '<div class="sc-slogan">' + esc(DATA.APP_NAME) + '<br>' + shareSlogan() + '</div>' +
      UI.qr() + '</div>';
  }

  function calHtml() {
    var d = new Date();
    var y = d.getFullYear();
    var m = d.getMonth();
    var lead = new Date(y, m, 1).getDay();
    var total = new Date(y, m + 1, 0).getDate();
    var has = {};
    (st().weights || []).forEach(function (w) {
      var x = new Date(w.ts);
      if (x.getFullYear() === y && x.getMonth() === m) has[x.getDate()] = 1;
    });
    var cells = [];
    for (var i = 0; i < lead; i++) cells.push('<span></span>');
    for (var day = 1; day <= total; day++) {
      var cls = has[day] ? 'dot' : '';
      if (day === d.getDate()) cls += ' today';
      cells.push('<span class="' + cls.replace(/^\s+|\s+$/g, '') + '">' + day + '</span>');
    }
    return '<div class="share-cal" style="gap:4px;margin-top:8px">' + cells.join('') + '</div>';
  }

  /** 分享卡：今天吃了什么（不再放体重和 BMI） */
  function shareClassic() {
    var s = st();
    var day = Store.dateKey();
    var recs = (s.records || []).filter(function (r) { return Store.dateKey(r.ts) === day; });
    var meals = { breakfast: [], lunch: [], dinner: [], snack: [] };
    recs.forEach(function (r) { (meals[r.meal] || meals.snack).push(r); });

    var rows = ['breakfast', 'lunch', 'dinner', 'snack'].map(function (k) {
      var list = meals[k];
      if (!list.length) return '';
      var emojis = list.slice(0, 5).map(function (r) { return esc(r.emoji || '🍽️'); }).join('');
      var names = list.map(function (r) { return r.name; }).join('、');
      return '<div class="sc-meal">' +
        '<div class="sc-ml">' + esc(Store.mealLabel(k)) + '</div>' +
        '<div class="sc-mr"><span class="sc-emoji">' + emojis + '</span>' +
        '<span class="sc-names">' + esc(names.length > 24 ? names.slice(0, 24) + '…' : names) + '</span></div>' +
        '</div>';
    }).join('');

    if (!recs.length) {
      return '<div class="share-card warm">' +
        '<div class="sc-brand">' + ic('sparkle', 12) + '<span>' + esc(DATA.APP_NAME) + '</span></div>' +
        '<div class="sc-label" style="margin-top:10px">' + esc(Store.todayLabel()) + '</div>' +
        '<div class="sc-empty">今天还没嚼两口<br>拍一张就有了</div>' +
        shareFoot() + '</div>';
    }

    var line = (typeof Companion !== 'undefined') ? Companion.journeyLine() : '';
    return '<div class="share-card warm">' +
      '<div class="sc-brand">' + ic('sparkle', 12) + '<span>' + esc(DATA.APP_NAME) + '</span></div>' +
      '<div class="sc-label" style="margin-top:10px">' + esc(Store.todayLabel()) + '</div>' +
      '<div class="sc-title">今天嚼了 ' + recs.length + ' 样</div>' +
      '<div class="sc-meals">' + rows + '</div>' +
      (line ? '<div class="sc-tip">' + esc(line) + '</div>' : '') +
      shareFoot() + '</div>';
  }

  function shareCardHtml() {
    if (shr.style === 'cal') return shareWeek();
    return shareClassic();
  }

  /** 这周嚼了什么：七天小格子 */
  function shareWeek() {
    var s = st();
    var days = [];
    for (var i = 6; i >= 0; i--) days.push(Store.isoDay(-i));
    var total = 0;
    var recorded = 0;
    var cells = days.map(function (k) {
      var n = (s.records || []).filter(function (r) { return Store.dateKey(r.ts) === k; }).length;
      total += n;
      if (n) recorded++;
      var cls = n === 0 ? 'empty' : n < 3 ? 'few' : 'many';
      var d = new Date(k + 'T12:00:00');
      return '<div class="sw-cell ' + cls + '">' +
        '<div class="sw-n">' + (n || '·') + '</div>' +
        '<div class="sw-d">' + (d.getMonth() + 1) + '/' + d.getDate() + '</div>' +
        '</div>';
    }).join('');
    return '<div class="share-card warm">' +
      '<div class="sc-brand">' + ic('sparkle', 12) + '<span>' + esc(DATA.APP_NAME) + '</span></div>' +
      '<div class="sc-label" style="margin-top:10px">' + esc(Store.todayLabel()) + '</div>' +
      '<div class="sc-title">这周嚼了 ' + total + ' 样</div>' +
      '<div class="sw-grid">' + cells + '</div>' +
      '<div class="sc-tip">' + esc(total
        ? '一周里记了 ' + recorded + ' 天'
        : '这周还没留下什么，从现在开始也行') + '</div>' +
      shareFoot() + '</div>';
  }

  function shareText() {
    var s = st();
    var day = Store.dateKey();
    var recs = (s.records || []).filter(function (r) { return Store.dateKey(r.ts) === day; });
    var lines = [];
    lines.push(Store.todayLabel());
    if (!recs.length) {
      lines.push('今天还没嚼两口。');
    } else {
      lines.push('今天嚼了 ' + recs.length + ' 样：');
      ['breakfast', 'lunch', 'dinner', 'snack'].forEach(function (k) {
        var list = recs.filter(function (r) { return r.meal === k; });
        if (list.length) lines.push(Store.mealLabel(k) + '：' + list.map(function (r) { return r.name; }).join('、'));
      });
    }
    lines.push('');
    lines.push('#嚼两口');
    return lines.join('\n');
  }

  UI.register('share', function () {
    var s = st();
    var html = '<div class="screen">' + UI.header('分享') + '<div class="scroll no-tab">';

    html += '<div class="seg" style="margin-bottom:14px">' +
      '<button class="' + (shr.mode === 'image' ? 'on' : '') + '" data-act="home.shareMode" data-v="image">图片</button>' +
      '<button class="' + (shr.mode === 'text' ? 'on' : '') + '" data-act="home.shareMode" data-v="text">文字</button>' +
      '</div>';

    if (shr.mode === 'image') {
      /* 样式切换 */
      html += '<div class="chips" style="margin-bottom:12px">' +
        [['classic', '今天'], ['cal', '这周']].map(function (x) {
          return '<button class="chip' + (shr.style === x[0] ? ' on' : '') + '" data-act="home.shareStyle" data-v="' + x[0] + '">' + x[1] + '</button>';
        }).join('') +
        '</div>';

      html += '<div class="share-preview-wrap">' + shareCardHtml() + '</div>';

      html += '<div class="toggle-row"><span>显示分享来源</span>' +
        '<div class="switch' + (shr.source ? ' on' : '') + '" role="switch" aria-checked="' + (shr.source ? 'true' : 'false') + '" data-act="home.shareSource"></div></div>';

      html += '<div class="btn-row">' +
        '<button class="btn outline" data-act="home.shareSave">' + ic('download', 17) + '保存图片</button>' +
        '<button class="btn primary" data-act="home.shareShare">' + ic('share', 17) + '分享图片</button>' +
        '</div>';

      html += '<div class="info-note" style="margin-top:14px">分享图只包含今天吃了什么，不带体重和身份信息。</div>' +
        '<div class="tiny" style="margin-top:10px;line-height:1.7">保存图片需要相册写入权限；本演示不调用系统相册，点击后以提示模拟结果。</div>';
      html += '<div class="btn-row" style="margin-top:14px">' +
        '<button class="btn ghost" data-act="home.shareCopy">复制文字版文案</button></div>';
    } else {
      html += '<div class="card"><div style="font-size:13px;line-height:2;white-space:pre-line">' +
        esc(shareText()) + '</div></div>';
      html += '<div class="btn-row">' +
        '<button class="btn outline" data-act="home.shareCopy">复制文本</button>' +
        '<button class="btn primary" data-act="home.shareShare">' + ic('share', 17) + '分享文本</button>' +
        '</div>';
      html += '<div class="info-note" style="margin-top:14px">话题标签固定为 #嚼两口。</div>';
    }

    html += '</div></div>';
    return { html: html, tabs: false };
  });

  UI.action('home.shareMode', function (v) {
    shr.mode = v === 'text' ? 'text' : 'image';
    UI.refresh();
  });
  UI.action('home.shareStyle', function (v) {
    shr.style = (v === 'cal') ? v : 'classic';
    UI.refresh();
  });
  UI.action('home.shareRange', function (v) {
    shr.range = parseInt(v, 10) === 30 ? 30 : 7;
    UI.refresh();
  });
  UI.action('home.shareSource', function () {
    shr.source = !shr.source;
    UI.refresh();
  });
  UI.action('home.shareCopy', function () {
    UI.toast('已复制分享文案（演示模拟）');
  });
  UI.action('home.shareSave', function () {
    UI.toast('分享图已保存到相册（演示模拟）');
  });
  UI.action('home.shareShare', function () {
    UI.toast('已打开系统分享面板（演示模拟）');
  });

  /* ============================================================
     九、个人常吃库 / 每日饮食结构 / 每周周报（增量）
     ============================================================ */

  var DIET_CAT_COLORS = {
    '谷薯': 'var(--amber)',
    '蔬菜': '#2f8a72',
    '蛋白': 'var(--teal-3)',
    '奶豆': 'var(--blue)',
    '油盐': 'var(--danger)',
    '其他': 'var(--muted)'
  };

  function dietCats() {
    return DATA.DIET_CATEGORY_ORDER || ['谷薯', '蔬菜', '蛋白', '奶豆', '油盐', '其他'];
  }
  function dietColor(k) { return DIET_CAT_COLORS[k] || 'var(--muted)'; }
  function dietTextColor(k) { return k === '谷薯' ? '#3b2a06' : '#fff'; }
  var pagodaSel = '';
  var weeklyPagodaSel = '';

  function pyramidWarn(key, pct) {
    if (key === '蔬菜' && pct < 15) return 'low';
    if (key === '蛋白' && pct < 15) return 'low';
    if (key === '奶豆' && pct < 5) return 'low';
    if (key === '谷薯' && pct > 65) return 'high';
    if (key === '油盐' && pct > 10) return 'high';
    return '';
  }

  // 公用：根据分类占比画 6 层膳食宝塔
  // categoryStats: [{ key:'谷薯', pct:40 }, ...]，也兼容 byCategory 的 shareKcal
  function renderDietPyramid(categoryStats, opts) {
    var o = opts || {};
    var order = DATA.DIET_CATEGORY_ORDER || ['谷薯', '蔬菜', '蛋白', '奶豆', '油盐', '其他'];
    var map = {};
    (categoryStats || []).forEach(function (c) {
      if (!c || !c.key) return;
      var pct = Number(c.pct);
      if (!isFinite(pct)) pct = Number(c.shareKcal);
      if (!isFinite(pct)) pct = 0;
      map[c.key] = {
        key: c.key,
        pct: pct,
        grams: Number(c.grams) || 0,
        kcal: Number(c.kcal) || 0,
        items: c.items || [],
        directKcal: Number(c.directKcal) || 0,
        hiddenKcal: Number(c.hiddenKcal) || 0
      };
    });

    var totalPct = 0;
    Object.keys(map).forEach(function (k) { totalPct += map[k].pct; });
    var hasData = totalPct > 0;

    var layers = order.slice().reverse();
    var n = layers.length;
    var clickable = !!o.clickAct;          // 传入 data-act 名即可让塔层可点击
    var sel = o.selected || '';
    var body = layers.map(function (k, i) {
      var row = map[k] || { key: k, pct: 0, grams: 0, kcal: 0, items: [] };
      var b = n - 1 - i;
      var pt = (b + 1) * 4;
      var pb = b * 4;
      var warn = hasData ? pyramidWarn(k, row.pct) : '';
      var has = row.pct > 0;
      var bg = warn ? 'var(--danger)' : (has ? dietColor(k) : '#e3e9e7');
      var fg = warn ? '#fff' : (has ? dietTextColor(k) : '#7f9095');
      var flag = warn === 'high' ? '偏高' : (warn === 'low' ? '偏低' : '');
      var tip = k + '：' + Math.round(row.pct) + '% · ' +
        Math.round(row.grams) + ' 克 · ' + Math.round(row.kcal) + ' 千卡' +
        (flag ? '（' + flag + '）' : '') +
        (row.items && row.items.length ? ' · 点击看明细' : '');
      var inner = '<span class="dp-inner"><b class="dp-name">' + esc(k) + '</b>' +
        '<span class="dp-right"><span class="dp-val">' + Math.round(row.pct) + '%</span>' +
        (flag ? '<span class="dp-flag">' + flag + '</span>' : '') +
        '</span></span>';
      var cls = 'dp-layer' + (warn ? ' is-warn' : '') + (has ? '' : ' is-empty') + (sel === k ? ' is-on' : '');
      var shapeStyle = '--pt:' + pt + '%;--pb:' + pb + '%;--layer:' + bg + ';color:' + fg + ';opacity:' + (warn || has ? 1 : .55);
      // 梯形视觉放在内层 .dp-shape，外层是整块直角热区，保证斜边与缝隙也能点中
      if (clickable) {
        return '<button type="button" class="' + cls + '"' +
          ' data-act="' + esc(o.clickAct) + '" data-v="' + esc(k) + '"' +
          ' aria-pressed="' + (sel === k ? 'true' : 'false') + '"' +
          ' title="' + esc(tip) + '" aria-label="' + esc(tip) + '">' +
          '<span class="dp-shape" style="' + shapeStyle + '">' + inner + '</span></button>';
      }
      return '<div class="' + cls + '"><span class="dp-shape" style="' + shapeStyle + '"' +
        ' title="' + esc(tip) + '" aria-label="' + esc(tip) + '">' + inner + '</span></div>';
    }).join('');

    var legend = o.legend === false ? '' :
      '<div class="dp-legend"><span><i class="dp-dot"></i>红色斜纹 = 偏低 / 偏高</span><span>按热量占比</span></div>';
    return '<div class="diet-pyramid" role="img" aria-label="本周膳食宝塔">' + body + '</div>' + legend;
  }
  function dietCatOf(foodId) {
    if (Store.dietCategoryOf) return Store.dietCategoryOf(foodId);
    var f = Store.foodById(foodId);
    return (f && f.dietCategory) || '其他';
  }
  function pctOf(n, d) { return d > 0 ? Math.round(n / d * 100) : 0; }
  function shortDate(ts) {
    var d = new Date(ts);
    return (d.getMonth() + 1) + '/' + d.getDate();
  }
  function aiMark() {
    return (window.HomeViews && window.HomeViews.aiBadge) ? window.HomeViews.aiBadge() : aiBadge();
  }
  function statTile(label, value) {
    return '<div style="background:var(--line-2);border-radius:12px;padding:12px">' +
      '<div class="tiny">' + esc(label) + '</div>' +
      '<div style="font-size:16px;font-weight:650;margin-top:4px">' + esc(value) + '</div></div>';
  }

  /* ---------- 我的常吃库 ---------- */
  UI.register('frequentFoods', function () {
    var foods = Store.getFrequentFoods();
    var head = UI.header('我的常吃库');

    if (!foods.length) {
      return {
        html: '<div class="screen">' + head +
          '<div class="scroll no-tab">' +
          emptyBox('🍽️', '还没有常吃食物', '记录几餐之后，这里会按你吃过的食物自动汇总。',
            '<button class="btn primary" data-act="home.photo">去拍一张</button>') +
          '</div></div>',
        tabs: false
      };
    }

    var totalMeals = foods.reduce(function (n, f) { return n + f.count; }, 0);
    var groups = {};
    foods.forEach(function (f) {
      if (!groups[f.dietCategory]) groups[f.dietCategory] = [];
      groups[f.dietCategory].push(f);
    });

    var lead = '<div class="card">' +
      '<div class="between"><div><b style="font-size:14.5px">共 ' + foods.length + ' 种常吃食物</b>' +
      '<div class="tiny" style="margin-top:4px">来自 ' + UI.fmtInt(totalMeals) + ' 条饮食记录，按出现次数排序</div></div>' +
      '<span class="pill">' + UI.fmtInt(totalMeals) + ' 次</span></div>' +
      '<div class="tiny" style="margin-top:10px">识别份量可能存在误差，统计结果仅供参考。</div></div>';

    var order = dietCats().filter(function (k) {
      return groups[k] && groups[k].length;
    });
    Object.keys(groups).forEach(function (k) {
      if (order.indexOf(k) < 0) order.push(k);
    });
    var body = order.map(function (k) {
      var list = groups[k];
      return '<div class="section-title"><span>' + esc(k) + '</span>' +
        '<span class="link">' + list.length + ' 种</span></div>' +
        '<div class="list">' + list.map(function (f) {
          var last = f.lastEatenAt ? shortDate(f.lastEatenAt) : '—';
          return '<div class="li" data-act="home.freqPick" data-v="' + esc(f.foodId) + '">' +
            '<div class="li-icon" style="font-size:20px;background:var(--line-2)">' + f.emoji + '</div>' +
            '<div class="li-body"><div class="li-title">' + esc(f.name) + '</div>' +
            '<div class="li-sub">吃过 ' + f.count + ' 次 · 平均每次 ' + f.avgAmount + ' ' + esc(f.unit) +
            ' · 最近 ' + esc(last) + '</div></div>' +
            '<div class="li-right"><b style="color:var(--teal-3);font-size:15px">' + f.count + '</b>' +
            '<span class="chev">' + ic('chevron', 18) + '</span></div></div>';
        }).join('') + '</div>';
    }).join('');

    return {
      html: '<div class="screen">' + head + '<div class="scroll no-tab">' + lead + body +
        '<div class="disclaimer">按历史记录自动汇总，识别结果可能存在误差，仅供参考，不构成医疗或营养诊断建议。</div>' +
        '</div></div>',
      tabs: false
    };
  });

  /* ---------- 今日饮食结构 ---------- */
  /* 宝塔统计改用 Store.pagodaStats（常规分类 + 隐性油盐双轨） */
  function dailyCategoryStats(dayKey) {
    var sum = Store.mealSummaryFor ? Store.mealSummaryFor(dayKey) : Store.todayMealSummary();
    var pg = Store.pagodaStats(sum.rows);
    var stats = pg.layers;
    var totalGrams = 0;
    dietCats().forEach(function (k) { totalGrams += (stats[k] ? stats[k].grams : 0); });
    return {
      sum: sum, stats: stats,
      totalKcal: pg.totalKcal,
      totalGrams: Math.round(totalGrams),
      totalOilG: pg.totalOilG,
      totalSaltMg: pg.totalSaltMg
    };
  }

  function dailyComment(stats, totalKcal, extra) {
    if (!totalKcal) return '今天还没有有效的热量数据，先记录一餐再看结构。';
    var tips = [];
    var grain = stats['谷薯'] ? stats['谷薯'].kcal : 0;
    var veg = stats['蔬菜'] ? stats['蔬菜'].kcal : 0;
    var protein = stats['蛋白'] ? stats['蛋白'].kcal : 0;
    var oil = stats['油盐'] ? stats['油盐'].kcal : 0;
    var e = extra || {};
    // 先提示「超量」项（尤以隐性油盐为重），再提示「不足」项
    if (e.oilG >= 25) {
      tips.push('今天各类食物里额外藏了大约 ' + Math.round(e.oilG) + ' 克油脂（约 ' +
        Math.round(e.oilG * 9) + ' 千卡），主要来自红烧、油炸和重油菜，下一餐试试清蒸或白灼。');
    } else if (pctOf(oil, totalKcal) > 20) {
      tips.push('油盐类占比偏高（含隐性油脂），下一餐可以选清淡一点的做法。');
    }
    if (pctOf(grain, totalKcal) > 60) tips.push('主食占比可能偏高，可以试着把一部分主食换成蔬菜或蛋白质。');
    if (pctOf(veg, totalKcal) < 20) tips.push('蔬菜类占比可能偏低，下一餐可以加一份绿叶菜。');
    if (pctOf(protein, totalKcal) < 20) tips.push('蛋白质可能偏少，可以加一个鸡蛋或一份豆制品。');
    if (!tips.length) tips.push('今天各类别相对均衡，保持这个节奏就好。');
    return tips.slice(0, 2).join('');
  }

  /* ============================================================
     台账（替代原「膳食结构」）
     ------------------------------------------------------------
     不显示宝塔、不算比例、不评结构。只看「这段时间吃了些什么」，
     按台账分组，像翻相册一样翻。
     ============================================================ */
  var LEDGER_DEF = [
    { id: 'home', name: '在家吃的', emoji: '🏠', hint: '自己做的、家里人做的' },
    { id: 'out', name: '外卖下馆子', emoji: '🛵', hint: '外卖、堂食、聚餐' },
    { id: 'trip', name: '出门在外', emoji: '🧳', hint: '旅行、出差、路上' },
    { id: 'late', name: '深夜食堂', emoji: '🌙', hint: '夜宵、加班那顿' }
  ];

  function ledgerList() {
    var s = st();
    if (!s.ledgers) {
      s.ledgers = LEDGER_DEF.map(function (d) { return { id: d.id, name: d.name, emoji: d.emoji, hint: d.hint }; });
    }
    return s.ledgers;
  }
  function ledgerOf(id) {
    return ledgerList().filter(function (l) { return l.id === id; })[0] || null;
  }
  function ledgerRecords(id) {
    var s = st();
    return (s.records || []).filter(function (r) { return (r.ledger || 'home') === id; })
      .sort(function (a, b) { return b.ts - a.ts; });
  }

  UI.register('ledger', function (params) {
    var p = params || {};
    var s = st();
    var list = ledgerList();
    var current = p.id || s.ledgerCurrent || (list[0] && list[0].id) || 'home';
    s.ledgerCurrent = current;
    var recs = ledgerRecords(current);

    var head = '<div class="ledger-head">' +
      '<div class="lh-title">台账</div>' +
      '<button class="lh-add" data-act="ledger.newTag">＋ 新台账</button>' +
      '</div>';

    var tabs = '<div class="ledger-tabs">' + list.map(function (l) {
      var n = ledgerRecords(l.id).length;
      return '<button class="ledger-tab' + (l.id === current ? ' on' : '') + '"' +
        ' data-act="ledger.pick" data-v="' + esc(l.id) + '">' +
        '<span class="lt-emoji">' + esc(l.emoji) + '</span>' +
        '<span class="lt-name">' + esc(l.name) + '</span>' +
        '<span class="lt-n">' + n + '</span>' +
        '</button>';
    }).join('') + '</div>';

    var cur = ledgerOf(current);
    var body = '';
    if (!recs.length) {
      body = '<div class="ledger-empty">' +
        '<div class="le-emoji">' + esc(cur ? cur.emoji : '📖') + '</div>' +
        '<div class="le-title">「' + esc(cur ? cur.name : '这本台账') + '」还是空的</div>' +
        '<div class="le-sub">拍一张，或者回去说一句，就记进来了</div>' +
        '<button class="btn primary" data-act="home.photo">拍一张</button>' +
        '</div>';
    } else {
      // 按天分组，像相册
      var byDay = {};
      var order = [];
      recs.forEach(function (r) {
        var k = Store.dateKey(r.ts);
        if (!byDay[k]) { byDay[k] = []; order.push(k); }
        byDay[k].push(r);
      });
      body = order.slice(0, 30).map(function (k) {
        var rows = byDay[k];
        var isToday = k === Store.dateKey();
        var title = isToday ? '今天' : Store.fmtDate(new Date(k + 'T12:00:00').getTime());
        return '<div class="ledger-day">' +
          '<div class="ld-head"><span>' + esc(title) + '</span><span class="ld-n">' + rows.length + ' 样</span></div>' +
          '<div class="ld-cards">' + rows.map(function (r) {
            return '<div class="ld-card" data-act="home.openRecord" data-v="' + esc(r.id) + '">' +
              '<div class="ld-emoji">' + esc(r.emoji || '🍽️') + '</div>' +
              '<div class="ld-main"><b>' + esc(r.name) + '</b>' +
              '<span>' + esc(Store.mealLabel(r.meal)) + ' · ' + esc(Store.fmtTime(r.ts)) + '</span></div>' +
              '</div>';
          }).join('') + '</div>' +
          '</div>';
      }).join('');
    }

    return {
      html: '<div class="screen ledger-screen">' + head + tabs +
        '<div class="scroll no-tab" style="padding-top:6px">' + body + '</div></div>',
      tab: 'ledger'
    };
  });

  UI.action('ledger.pick', function (v) {
    var s = st();
    s.ledgerCurrent = v;
    Store.save();
    UI.go('ledger', { id: v }, { root: true });
  });

  UI.action('ledger.newTag', function () {
    UI.sheet({
      title: '新开一本台账',
      sub: '比如「减脂期」「和爸妈吃」「出差」',
      body: '<div class="field"><label class="form-label">名字</label>' +
        '<input class="input" id="ledgerName" placeholder="给这本台账起个名" maxlength="12" /></div>' +
        '<div class="btn-row" style="margin-top:16px">' +
        '<button class="btn ghost" data-act="closeLayer">算了</button>' +
        '<button class="btn primary" data-act="ledger.create">建好了</button></div>'
    });
  });

  UI.action('ledger.create', function () {
    var inp = document.getElementById('ledgerName');
    var name = inp ? inp.value.trim() : '';
    if (!name) { UI.toast('先起个名字'); return; }
    var s = st();
    var list = ledgerList();
    var id = 'lg_' + Date.now().toString(36);
    list.push({ id: id, name: name, emoji: '📔', hint: '' });
    s.ledgerCurrent = id;
    Store.save();
    UI.closeLayer();
    UI.go('ledger', { id: id }, { root: true });
    UI.toast('「' + name + '」建好了');
  });

  UI.register('weeklyReport', function () {
    var w = Store.getWeeklySummary();
    var head = UI.header('每周饮食与体重周报');
    var pts = w.weightPoints || [];

    var spark = pts.length >= 2
      ? '<div style="color:var(--teal-3)">' +
        UI.spark(pts.map(function (p) { return p.kg; }), { w: 300, h: 88, color: 'currentColor' }) +
        '</div>'
      : '<div class="info-note">近 7 天体重记录不足 2 条，暂不绘制趋势。</div>';

    var changeTxt;
    if (w.weightChange == null) changeTxt = '记录不足';
    else if (w.weightChange === 0) changeTxt = '与 7 天前持平';
    else changeTxt = (w.weightChange > 0 ? '↑ ' : '↓ ') + Math.abs(w.weightChange).toFixed(1) + ' ' + unitLabel();

    var top = w.topFoods.length
      ? w.topFoods.map(function (f, i) {
        return '<div class="li no-line" style="padding-left:0;padding-right:0">' +
          '<div class="li-icon" style="background:var(--line-2);font-size:19px">' + f.emoji + '</div>' +
          '<div class="li-body"><div class="li-title">' + (i + 1) + '. ' + esc(f.name) + '</div>' +
          '<div class="li-sub">' + esc(f.dietCategory) + ' · ' + UI.fmtInt(f.kcal) + ' 千卡</div></div>' +
          '<div class="li-right"><b style="color:var(--teal-3)">' + f.count + ' 次</b></div></div>';
      }).join('')
      : '<div class="tiny">本周还没有饮食记录</div>';

    var statRow = '<div style="display:grid;grid-template-columns:1fr 1fr;gap:10px">' +
      statTile('平均每日', UI.fmtInt(w.avgDailyKcal) + ' 千卡') +
      statTile('记录天数', w.recordedDays + ' / 7 天') +
      statTile('外卖次数', w.takeoutCount + ' 次') +
      statTile('夜宵次数', w.lateNightCount + ' 次') +
      '</div>';

    var tips = weeklyTips(w).map(function (t) {
      return '<div class="small" style="line-height:1.8;color:var(--ink-2);margin-top:8px">· ' + esc(t) + '</div>';
    }).join('');

    var cat = {};
    w.byCategory.forEach(function (c) { cat[c.key] = c; });
    var vegShare = cat['蔬菜'] ? cat['蔬菜'].shareKcal : 0;
    var proteinShare = cat['蛋白'] ? cat['蛋白'].shareKcal : 0;
    var sw = structureWeightComment(w);
    var deltaText = w.weightChange == null ? '—'
      : (w.weightChange > 0 ? '+' : '') + Store.toDisplay(w.weightChange).toFixed(1) + unitLabel();
    var structureCard = '<div class="card"><div class="between"><b style="font-size:14px">结构与体重关联</b>' + aiMark() + '</div>' +
      '<div class="sw-metrics">' +
      swMetric('体重', deltaText) +
      swMetric('蔬菜', vegShare + '%') +
      swMetric('蛋白', proteinShare + '%') +
      swMetric('夜宵', (w.lateNightCount || 0) + ' 次') +
      '</div>' +
      '<div class="sw-comment"><span class="pill">' + esc(sw.tag) + '</span>' +
      '<p>' + esc(sw.text) + '</p></div>' +
      '<div class="disclaimer" style="padding-bottom:0">关联判断基于本周记录，仅供参考，不构成医疗或营养诊断建议。</div></div>';
    var scoutHtml = scoutCard(w);

    var html = '<div class="screen">' + head + '<div class="scroll no-tab">' +
      '<div class="card">' +
      '<div class="between"><b style="font-size:14.5px">近 7 天体重趋势</b>' +
      '<span class="pill">' + esc(changeTxt) + '</span></div>' + spark +
      '<div class="between" style="margin-top:10px">' +
      '<span class="tiny">' + (w.weightStart != null ? '起点 ' + w.weightStart.toFixed(1) + ' ' + unitLabel() : '暂无体重记录') + '</span>' +
      '<span class="tiny">' + (w.weightEnd != null ? '最新 ' + w.weightEnd.toFixed(1) + ' ' + unitLabel() : '') + '</span>' +
      '</div></div>' +
      '<div class="card"><div class="between" style="margin-bottom:12px"><b style="font-size:14px">本周概况</b>' +
      '<span class="tiny">' + Store.isoToCn(Store.dateKey(w.from)) + ' — 今天</span></div>' + statRow + '</div>' +
      '<div class="card"><div class="between"><b style="font-size:14px">高频食物 Top3</b><span class="tiny">按次数</span></div>' +
      '<div style="margin-top:8px">' + top + '</div></div>' +
      '<div class="card"><div class="between"><b style="font-size:14px">本周饮食结构宝塔</b>' +
      (w.totalOilG ? '<span class="pill" style="background:#fdecea;color:var(--danger)">隐性油脂 ' + Math.round(w.totalOilG) + ' g</span>' : '') +
      '</div>' +
      renderDietPyramid(w.byCategory, {
        legend: w.records.length > 0,
        clickAct: 'home.weeklyPagodaLayer',
        selected: weeklyPagodaSel
      }) +
      (w.records.length
        ? (w.totalOilG
          ? '<div class="tiny" style="margin-top:2px;text-align:center">油盐层含隐性油脂折算约 ' + UI.fmtInt(Math.round(w.totalOilG * 9)) +
            ' 千卡 · 钠约 ' + UI.fmtInt(w.totalSaltMg) + ' 毫克</div>'
          : '')
        : '<div class="tiny" style="margin-top:2px;text-align:center">本周还没有饮食记录，塔层暂不评估</div>') +
      (w.records.length ? '<div class="pagoda-hint">点击塔层查看具体食物</div>' : '') +
      '</div>' +
      weeklyPagodaDetail(w) +
      structureCard + scoutHtml +
      '<div class="card"><div class="between"><b style="font-size:14px">下周微调建议</b>' + aiMark() + '</div>' +
      tips +
      '<div class="disclaimer" style="padding-bottom:0">以上建议由嚼两口根据近 7 天记录生成，识别份量可能存在误差，仅供参考，不构成医疗或营养诊断建议。</div></div>' +
      '</div></div>';

    return { html: html, tabs: false };
  });

  UI.action('home.dailyReport', function (v) { go('dailyReport', v ? { date: v } : {}); });
  UI.action('home.goToday', function () {
    homeDate = Store.dateKey();
    Store.state.homeDate = homeDate;
    Store.save();
    UI.go('home', {}, { root: true });
  });
  UI.action('home.openDate', function () { openDateSheet(); });
  UI.action('home.pickDate', function (v) {
    if (!v) return;
    homeDate = v;
    Store.state.homeDate = v;
    Store.save();
    UI.closeLayer();
    UI.go('home', {}, { root: true });
  });
  UI.action('home.pagodaLayer', function (v) {
    if (!v) return;
    pagodaSel = (pagodaSel === v) ? '' : v;
    UI.refresh();
  });
  UI.action('home.weeklyReport', function () { go('weeklyReport'); });
  UI.action('home.weeklyPagodaLayer', function (v) {
    if (!v) return;
    weeklyPagodaSel = (weeklyPagodaSel === v) ? '' : v;
    UI.refresh();
    setTimeout(function () {
      var el = document.getElementById('weeklyPagodaDetail');
      if (el && el.scrollIntoView) el.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
    }, 60);
  });
  UI.action('home.freqPick', function (v) {
    // 与现有「添加食物」页保持一致；foodId 作为预留参数，便于后续预选
    go('correctFood', { idx: 'new', foodId: v, pick: String(Date.now()) });
  });

  /* ---------- 暴露给其它页面复用（只读） ---------- */
  window.HomeViews = {
    openQuick: openQuick,
    openMore: openMore,
    kcal: kcal,
    kcalBoth: kcalBoth,
    aiBadge: aiBadge,
    renderDietPyramid: renderDietPyramid
  };
  window.renderDietPyramid = renderDietPyramid;
})();
