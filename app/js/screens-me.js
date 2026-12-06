/* ============================================================
   我的 / 账号 / 会员 / 记录设置 / 习惯工具（me.* 路由）
   依赖：DATA / Store / UI / App（仅调用）
   ============================================================ */
(function () {
  'use strict';

  var DAY = 86400000;

  /* ================= 基础工具 ================= */

  function st() { return Store.state; }
  function e(v) { return UI.esc(v); }
  function ico(n, s, c) { return UI.icon(n, s, c); }

  function A(name, v) {
    return ' data-act="' + name + '"' + (v == null ? '' : ' data-v="' + e(v) + '"');
  }

  function pad2(n) { return n < 10 ? '0' + n : String(n); }

  function fmtDur(ms) {
    var t = Math.max(0, Math.floor(ms / 1000));
    var h = Math.floor(t / 3600);
    var m = Math.floor((t % 3600) / 60);
    var s = t % 60;
    return pad2(h) + ':' + pad2(m) + ':' + pad2(s);
  }

  function shell(title, body, opts) {
    var o = opts || {};
    var head = o.header === false ? '' : UI.header(title, o.headerOpt || {});
    // 有吸底按钮时保留默认 120px 底部留白，避免内容被吸底条遮住
    var scrollCls = (o.tab || o.foot) ? '' : 'no-tab';
    return {
      html: '<div class="screen ' + (o.cls || '') + '">' + head +
        '<div class="scroll ' + scrollCls + '">' + body + '</div>' +
        (o.foot || '') + '</div>',
      tab: o.tab,
      dark: !!o.dark,
      mount: o.mount
    };
  }

  function section(title, right) {
    return '<div class="section-title"><span>' + title + '</span>' +
      (right ? '<span class="link">' + right + '</span>' : '') + '</div>';
  }

  function list(rows) { return '<div class="list">' + rows.join('') + '</div>'; }

  function row(o) {
    return '<div class="li"' + (o.act ? A(o.act, o.v) : '') + '>' +
      (o.icon ? '<div class="li-icon' + (o.tone ? ' ' + o.tone : '') + '">' + ico(o.icon, 18) + '</div>' : '') +
      '<div class="li-body"><div class="li-title">' + o.title +
      (o.vipTag ? ' <span class="tag vip">高级</span>' : '') + '</div>' +
      (o.sub ? '<div class="li-sub">' + o.sub + '</div>' : '') + '</div>' +
      '<div class="li-right">' + (o.right == null ? '' : String(o.right)) +
      (o.chevron === false ? '' : '<span class="chev">' + ico('chevron', 17) + '</span>') + '</div></div>';
  }

  function emptyHtml(emoji, title, desc, actionHtml) {
    return '<div class="empty"><div class="emoji">' + emoji + '</div><h4>' + title + '</h4>' +
      '<p>' + desc + '</p>' + (actionHtml || '') + '</div>';
  }

  function avatarHtml(extraCls) {
    var u = st().user || {};
    var txt = u.avatar || String(u.nickname || '减').slice(0, 1);
    return '<div class="avatar"' + (extraCls ? ' style="' + extraCls + '"' : '') + '>' + e(txt) + '</div>';
  }

  function maskPhone(p) {
    var s = String(p || '');
    return s.length === 11 ? s.slice(0, 3) + '****' + s.slice(7) : s;
  }

  function maskMail(m) {
    var s = String(m || '');
    var at = s.indexOf('@');
    if (at <= 0) return s;
    return s.slice(0, 1) + '***' + s.slice(at);
  }

  function todayKey() { return Store.dateKey(); }

  function doneTodayCount() {
    var t = todayKey();
    return (st().checkins || []).filter(function (c) {
      return (c.done || []).indexOf(t) >= 0;
    }).length;
  }

  function recordDays() {
    var s = st();
    var map = {};
    (s.weights || []).forEach(function (w) { map[Store.dateKey(w.ts)] = 1; });
    (s.records || []).forEach(function (r) { map[Store.dateKey(r.ts)] = 1; });
    (s.bodyFats || []).forEach(function (f) { map[Store.dateKey(f.ts)] = 1; });
    return Object.keys(map).length;
  }

  function themeById(id) {
    var arr = DATA.THEMES;
    for (var i = 0; i < arr.length; i++) { if (arr[i].id === id) return arr[i]; }
    return arr[0];
  }

  function pct1(n) { return (Number(n) || 0).toFixed(1) + '%'; }

  // Store.latestWeight() 在有记录时返回记录对象、无记录时返回档案体重数字
  function latestKg() {
    var w = Store.latestWeight();
    if (w == null) return null;
    var kg = typeof w === 'object' ? Number(w.kg) : Number(w);
    return isFinite(kg) ? kg : null;
  }

  function on(el, ev, fn) { if (el) el.addEventListener(ev, fn); }

  /* ================= M6-P1 我的 ================= */

  UI.register('me', function () {
    var s = st();
    var vip = Store.isVip();
    var u = s.user || {};
    var nickname = u.nickname || '吃饭的人';
    var subline = u.email ? maskMail(u.email) : '前往绑定邮箱';
    var days = recordDays();
    var photoCount = (s.photos || []).length;
    var ckTotal = (s.checkins || []).length;
    var ckDone = doneTodayCount();
    var lat = latestKg();
    var pf = s.profile || {};
    var bmi = Store.bmiOf(lat, pf.height);
    var bf = Store.bodyFatLatest();
    var theme = themeById(s.settings.theme);
    var head = '<div class="me-head">' +
      '<div class="me-top"' + A('me.account') + '>' +
        '<button type="button" class="avatar-btn" data-act="me.account">' + avatarHtml() + '</button>' +
        '<div class="li-body">' +
          '<div class="me-name">' + e(nickname) + '</div>' +
          '<div class="me-sub">' + e(subline) + '</div>' +
        '</div>' +
        '<span class="chev" style="color:rgba(255,255,255,.5);margin-left:auto">' + ico('chevron', 18) + '</span>' +
      '</div>' +
      '<div class="me-stats">' +
        '<div' + A('me.stat', 'photos') + '><b>' + days + '</b><span>记过几天</span></div>' +
        '<div' + A('me.stat', 'photos') + '><b>' + photoCount + '</b><span>照片</span></div>' +
        '<div><b>' + (s.ledgers ? s.ledgers.length : 4) + '</b><span>台账</span></div>' +
      '</div>' +
      '</div>';

    // 会员体系已下线，不再展示开通/续费入口
    var member = '';

    var delBanner = s.deleting
      ? '<div class="info-note danger" style="display:block;margin-bottom:14px">' +
          '<b>注销申请中</b>　预计 ' + e(Store.fmtDateFull(s.deleting.due)) + ' 删除账号与数据。' +
          '<div style="margin-top:6px"><button class="text-btn" style="color:var(--danger);padding:2px 0" data-act="me.undoDelete">撤销注销</button></div>' +
        '</div>'
      : '';

    var g1 = list([
      row({ act: 'me.go', v: 'photos', icon: 'image', title: '图片库', right: photoCount ? photoCount + ' 张' : '' }),
      row({ act: 'me.go', v: 'skin', icon: 'moon', title: '皮肤与模板', right: e(theme.name) }),
      row({ act: 'me.go', v: 'export', icon: 'download', title: '数据导出' }),
      row({ act: 'me.go', v: 'importData', icon: 'upload', title: '数据导入' })
    ]);

    var g2 = '';

    var g3 = list([
      row({ act: 'me.go', v: 'account', icon: 'shield', title: '账号与安全' }),
      row({ act: 'me.about', icon: 'info', title: '关于我们', right: 'V2.0' }),
      row({ act: 'me.go', v: 'share', icon: 'share', title: '推荐给好友' }),
      row({ act: 'me.rate', icon: 'star', title: '给我们评分' }),
      row({ act: 'me.go', v: 'orders', icon: 'wallet', title: '订单记录', right: (s.orders || []).length ? (s.orders || []).length + ' 笔' : '' }),
      row({ act: 'me.go', v: 'safety', icon: 'lock', title: '安全合规' })
    ]);

    var g4 = list([
      row({ act: 'me.go', v: 'demoConsole', icon: 'refresh', title: '演示控制台', tone: 'gray', sub: '异常场景 · 重置数据 · 快捷跳转' })
    ]);

    var html = '<div class="screen bleed">' + head + member +
      '<div class="scroll">' + delBanner +
        '<div class="menu-label">我的东西</div>' + g1 +
        '<div class="menu-label">关于</div>' + g3 +
        '<div class="menu-label">开发与演示</div>' + g4 +
        '<div class="me-foot">' + e(DATA.APP_NAME) + ' · V2.0<br>数据已保存到服务器，本机同时保留离线缓存</div>' +
      '</div></div>';

    return { html: html, tab: 'me', dark: true };
  });

  UI.action('me.go', function (v) {
    if (!v) return;
    UI.go(v, {});
  });

  UI.action('me.health', function () {
    var s = st();
    var on = !!s.settings.healthSync;
    UI.sheet({
      title: 'Apple 健康同步',
      sub: '演示版仅模拟授权，不会真的写入 HealthKit',
      body: '<div class="card tight" style="box-shadow:none;border:1px solid var(--line)">' +
        '<div class="between"><div><div class="li-title">同步体重与体脂</div>' +
        '<div class="li-sub">开启后，记录会写入系统健康 App</div></div>' +
        '<span class="switch' + (on ? ' on' : '') + '" role="switch" aria-checked="' + (on ? 'true' : 'false') + '" data-act="me.healthToggle"></span></div>' +
        '</div>' +
        '<div class="info-note" style="display:block;margin-top:12px">首次开启会跳转系统授权；本演示不调用 HealthKit，仅保存开关状态。</div>' +
        '<div class="btn-row" style="margin-top:14px"><button class="btn primary block" data-act="closeLayer">完成</button></div>'
    });
  });

  UI.action('me.healthToggle', function () {
    var s = st();
    s.settings.healthSync = !s.settings.healthSync;
    Store.save();
    UI.closeLayer();
    UI.refresh();
    UI.toast(s.settings.healthSync ? '已开启 Apple 健康同步（演示）' : '已关闭 Apple 健康同步');
  });

  UI.action('me.achievements', function () { UI.go('achievements'); });

  UI.action('me.account', function () { UI.go('account'); });

  UI.action('me.stat', function (v) {
    if (v === 'checkin') UI.go('checkin');
    else UI.go('photos');
  });

  UI.action('me.undoDelete', function () {
    var s = st();
    UI.confirm({
      title: '撤销注销申请',
      text: '撤销后账号与全部数据将保留，可继续正常使用。',
      ok: '撤销注销', cancel: '继续注销'
    }).then(function (yes) {
      if (!yes) return;
      s.deleting = null;
      Store.save();
      delStep = 0;
      UI.refresh();
      UI.toast('已撤销注销申请');
    });
  });

  UI.action('me.about', function () {
    UI.sheet({
      title: '关于我们',
      sub: e(DATA.APP_NAME) + ' · V2.0 · 演示版',
      body: '<div class="tiny" style="line-height:1.8">一个陪你把饭吃明白的小工具：拍一张照片，有人陪你看看吃了什么、聊聊今天过得怎么样。体重和结构只是参考，不是打分。' +
        '</div><div class="hr"></div>' +
        '<div class="tiny" style="line-height:1.8">你的账号、身体档案与饮食记录会保存到服务器以便跨设备同步；食物识别由火山方舟豆包视觉模型完成，图片仅用于当次识别。' +
        'AI 识别结果与饮食建议仅供参考，不构成医疗、营养或诊断建议。</div>' +
        '<div class="btn-row" style="margin-top:16px"><button class="btn ghost" data-act="closeLayer">关闭</button>' +
        '<button class="btn primary" data-act="me.go" data-v="safety">安全合规</button></div>'
    });
  });

  UI.action('me.rate', function () {
    UI.sheet({
      title: '喜欢这个演示吗？',
      sub: '正式版中会跳转 App Store 评分页，演示版不做真实跳转。',
      body: '<div class="center" style="padding:6px 0 14px;font-size:34px;letter-spacing:6px;color:var(--amber)">★★★★★</div>' +
        '<div class="btn-row"><button class="btn ghost" data-act="closeLayer">以后再说</button>' +
        '<button class="btn primary" data-act="me.rateDone">去评分</button></div>'
    });
  });
  UI.action('me.rateDone', function () {
    UI.closeLayer();
    UI.toast('感谢支持（演示版不跳转应用商店）');
  });

  /* ================= M6-P3 身体档案 ================= */

  var pDirty = false;

  var ACTIVITIES = [
    { k: 1.2, name: '久坐', desc: '办公室工作，几乎不运动' },
    { k: 1.3, name: '轻度活动', desc: '每周 1–2 次轻运动或日常步行较多' },
    { k: 1.5, name: '中度活动', desc: '每周 3–4 次运动' },
    { k: 1.7, name: '高度活动', desc: '每周 5 次以上高强度运动或体力劳动' }
  ];

  function actName(k) {
    for (var i = 0; i < ACTIVITIES.length; i++) {
      if (Number(ACTIVITIES[i].k) === Number(k)) return ACTIVITIES[i].name;
    }
    return '轻度活动';
  }

  UI.register('profile', function () {
    var s = st();
    var p = s.profile;
    if (!p) {
      return shell('身体档案', emptyHtml('📝', '还没有身体档案',
        '填完资料，我就能给你算个大概。',
        '<button class="btn primary" data-act="me.onboard">去建档</button>'), {});
    }
    var age = Store.ageFromBirth(p.birth);
    var b = s.budget;
    var bmi = Store.bmiOf(latestKg(), p.height);

    var body = '<div class="card tight" style="display:flex;align-items:center;gap:13px"' + A('me.account') + '>' +
        avatarHtml('width:46px;height:46px;font-size:18px') +
        '<div class="li-body"><div class="li-title">' + e((s.user || {}).nickname || '吃饭的人') + '</div>' +
        '<div class="li-sub">账号资料 · 点击进入账号与安全</div></div>' +
        '<span class="chev">' + ico('chevron', 17) + '</span></div>' +
      section('基本信息') +
      list([
        row({ act: 'me.pfEdit', v: 'birth', icon: 'calendar', title: '生日', right: e(p.birth ? p.birth.replace(/-/g, '/') : '未填写') }),
        row({ icon: 'clock', title: '年龄', right: age + ' 岁', chevron: false }),
        row({ act: 'me.pfEdit', v: 'height', icon: 'scale', title: '身高', right: Number(p.height) + ' cm' }),
        row({ act: 'me.pfEdit', v: 'gender', icon: 'user', title: '性别', right: p.gender === 'male' ? '男' : '女' }),
        row({ act: 'me.pfEdit', v: 'activity', icon: 'heart', title: '活动水平', right: e(actName(p.activity)) }),
        row({ act: 'me.pfEdit', v: 'target', icon: 'flame', title: '目标体重', right: Store.weightLabel(p.targetWeight) })
      ]) +
      '<div class="section-sub">修改后点「保存」按 7.2 重算每日预算；历史记录不重算。' +
      (bmi ? ' 当前 BMI ' + bmi + '（' + Store.bmiBand(bmi) + '）。' : '') + '</div>' +
      (b ? '<div class="budget-preview">' +
        '<div class="bp-label">每日热量预算' + (pDirty ? ' · 待更新' : '') + '</div>' +
        '<div class="bp-num">' + b.budget + ' <span>千卡 kcal</span></div>' +
        '<div class="bp-macros"><span>蛋白 ' + b.protein + ' g</span><span>脂肪 ' + b.fat + ' g</span>' +
        '<span>碳水 ' + b.carb + ' g</span>' + (b.floorApplied ? '<span>已按安全下限</span>' : '') + '</div>' +
        '</div>' : '') +
      '<div class="disclaimer">预算按 Mifflin-St Jeor 公式与经验值（1 kg 脂肪 ≈ 7700 kcal）估算，' +
      '每天 0 点按最新体重更新；仅供参考，不构成医疗或营养诊断建议。</div>';

    return shell('身体档案', body, {
      foot: '<div class="sticky-foot"><button class="btn ' + (pDirty ? 'primary' : 'outline') +
        ' block" data-act="me.pfSave">保存并更新预算</button></div>'
    });
  });

  UI.action('me.onboard', function () { UI.go('onboarding', { step: 1 }); });

  UI.action('me.pfEdit', function (v) {
    var p = st().profile;
    if (!p) return;
    var body = '';
    var title = '';
    var sub = '';

    if (v === 'birth') {
      title = '生日';
      sub = '用于计算年龄与基础代谢';
      body = '<div class="field"><label class="form-label">出生日期</label>' +
        '<input class="input" type="date" id="pfInput" value="' + e(p.birth || '1995-01-01') + '">' +
        '<div class="form-hint">年龄由生日自动计算</div></div>' +
        '<button class="btn primary block" data-act="me.pfSet" data-v="birth">保存</button>';
    } else if (v === 'height') {
      title = '身高';
      sub = '影响 BMI 与基础代谢';
      body = '<div class="field"><label class="form-label">身高</label>' +
        '<div class="inline-input"><input class="input" type="number" id="pfInput" min="120" max="230" ' +
        'value="' + Number(p.height) + '"><span class="input-unit">cm</span></div>' +
        '<div class="form-hint">120–230 cm</div></div>' +
        '<button class="btn primary block" data-act="me.pfSet" data-v="height">保存</button>';
    } else if (v === 'gender') {
      title = '性别';
      sub = '影响基础代谢公式';
      body = '<div class="seg" style="margin-bottom:16px">' +
        '<button class="' + (p.gender === 'male' ? '' : 'on') + '" data-act="me.pfSex" data-v="female">女</button>' +
        '<button class="' + (p.gender === 'male' ? 'on' : '') + '" data-act="me.pfSex" data-v="male">男</button>' +
        '</div>';
    } else if (v === 'activity') {
      title = '活动水平';
      sub = '决定每日总消耗（TDEE）';
      body = list(ACTIVITIES.map(function (a) {
        var on = Number(p.activity) === Number(a.k);
        return row({
          act: 'me.pfAct', v: String(a.k), icon: 'heart', title: a.name,
          sub: a.desc + ' · 系数 ' + a.k, chevron: false,
          right: on ? ico('check', 18) : ''
        });
      }));
    } else if (v === 'target') {
      title = '目标体重';
      sub = '用于目标进度与预算参考';
      body = '<div class="field"><label class="form-label">目标体重</label>' +
        '<div class="inline-input"><input class="input" type="number" id="pfInput" step="0.1" ' +
        'value="' + Store.weightNum(p.targetWeight) + '"><span class="input-unit">' +
        e(Store.unitInfo().label) + '</span></div>' +
        '<div class="form-hint">存储始终为公斤，展示跟随单位设置</div></div>' +
        '<button class="btn primary block" data-act="me.pfSet" data-v="target">保存</button>';
    }

    UI.sheet({ title: title, sub: sub, body: body });
  });

  UI.action('me.pfSet', function (v) {
    var p = st().profile;
    if (!p) return;
    var el = document.getElementById('pfInput');
    var val = el ? el.value : '';
    if (v === 'birth') {
      if (!/^\d{4}-\d{2}-\d{2}$/.test(val)) { UI.toast('请选择正确的出生日期'); return; }
      p.birth = val;
    } else if (v === 'height') {
      var h = Number(val);
      if (!(h >= 120 && h <= 230)) { UI.toast('请输入 120–230 之间的身高'); return; }
      p.height = Math.round(h);
    } else if (v === 'target') {
      var t = Number(val);
      if (!(t >= 30 && t <= 300)) { UI.toast('请输入 30–300 之间的目标体重'); return; }
      p.targetWeight = Store.fromDisplay(t);
    }
    pDirty = true;
    Store.save();
    UI.closeLayer();
    UI.refresh();
    UI.toast('已更新，点「保存」重算预算');
  });

  UI.action('me.pfSex', function (v) {
    var p = st().profile;
    if (!p) return;
    p.gender = v === 'male' ? 'male' : 'female';
    pDirty = true;
    Store.save();
    UI.closeLayer();
    UI.refresh();
  });

  UI.action('me.pfAct', function (v) {
    var p = st().profile;
    if (!p) return;
    p.activity = Number(v);
    pDirty = true;
    Store.save();
    UI.closeLayer();
    UI.refresh();
  });

  UI.action('me.pfSave', function () {
    var s = st();
    if (!s.profile) return;
    Store.recalcBudget();
    pDirty = false;
    UI.refresh();
    var b = st().budget;
    UI.toast(b ? '预算已更新为 ' + b.budget + ' 千卡' : '已保存');
  });

  /* ================= M6-P11 账号与安全 ================= */

  UI.register('account', function () {
    var s = st();
    var u = s.user || {};
    var nickname = u.nickname || '吃饭的人';

    var bindRow = function (key, icon, title, bound, sub) {
      return row({
        act: 'me.bind', v: key, icon: icon, title: title,
        sub: sub || '',
        right: bound ? '<span class="pill">' + e(bound) + '</span>' : '<span class="muted small">未绑定</span>'
      });
    };

    var body = '<div class="card tight" style="display:flex;align-items:center;gap:14px">' +
        avatarHtml() +
        '<div class="li-body"><div class="li-title">' + e(nickname) + '</div>' +
        '<div class="li-sub">' + (u.phone ? maskPhone(u.phone) : '未绑定手机号') + '</div></div>' +
        '<button class="btn xs ghost" data-act="me.avatarPick">更换头像</button></div>' +
      section('账号') +
      list([
        row({ act: 'me.nameEdit', icon: 'edit', title: '用户名', right: e(nickname) }),
        row({ icon: 'user', title: '手机号', right: u.phone ? maskPhone(u.phone) : '—', chevron: false }),
        bindRow('wechat', 'wechat', '绑定微信', u.wechat || '', '用于第三方快捷登录'),
        bindRow('apple', 'apple', 'Apple 账号', u.apple || '', '用于 App Store 订阅与恢复购买'),
        bindRow('email', 'mail', '绑定邮箱', u.email ? maskMail(u.email) : '', '用于找回账号与接收通知')
      ]) +
      section('') +
      '<button class="btn ghost block" style="margin-bottom:14px" data-act="me.logout">' + ico('logout', 18) + '退出登录</button>' +
      '<div class="info-note">退出登录后，本机的身体档案与记录会保留；再次登录同一账号可直接恢复。</div>' +
      '<div class="me-foot"><button class="text-btn" style="color:var(--danger);padding:6px 10px" data-act="me.delete">注销账号</button>' +
      '<div class="tiny" style="margin-top:6px">注销后账号数据不可恢复</div></div>';

    return shell('账号与安全', body, {});
  });

  UI.action('me.avatarPick', function () {
    var pool = DATA.EMOJIS.filter(function (x) { return !x.premium; }).slice(0, 10);
    UI.sheet({
      title: '更换头像',
      sub: '演示版用 emoji 代替相册裁剪 1:1',
      body: '<div class="emoji-grid">' + pool.map(function (x) {
        return '<div class="emoji-cell' + (st().user.avatar === x.e ? ' on' : '') + '"' +
          A('me.avatarSet', x.e) + '>' + x.e + '<small>' + e(x.n) + '</small></div>';
      }).join('') + '</div>'
    });
  });

  UI.action('me.avatarSet', function (v) {
    st().user.avatar = v;
    Store.save();
    UI.closeLayer();
    UI.refresh();
    UI.toast('头像已更换');
  });

  UI.action('me.nameEdit', function () {
    var cur = (st().user || {}).nickname || '吃饭的人';
    UI.sheet({
      title: '修改用户名',
      sub: '最多 16 个字，30 天内限改 1 次（演示版不限次数）',
      body: '<div class="field"><label class="form-label">用户名</label>' +
        '<input class="input" id="accName" maxlength="16" value="' + e(cur) + '">' +
        '<div class="form-hint">已输入 <b id="accCount">' + cur.length + '</b>/16</div></div>' +
        '<button class="btn primary block" data-act="me.nameSave">保存</button>'
    });
    var el = document.getElementById('accName');
    var cnt = document.getElementById('accCount');
    on(el, 'input', function () {
      if (cnt) cnt.textContent = String(el.value || '').length;
    });
  });

  UI.action('me.nameSave', function () {
    var el = document.getElementById('accName');
    var v = el ? String(el.value || '').trim() : '';
    if (!v) { UI.toast('用户名不能为空'); return; }
    if (v.length > 16) { UI.toast('用户名最多 16 个字'); return; }
    st().user.nickname = v;
    Store.save();
    UI.closeLayer();
    UI.refresh();
    UI.toast('用户名已更新');
  });

  UI.action('me.bind', function (v) {
    var u = st().user;
    if (v === 'email') {
      UI.sheet({
        title: '绑定邮箱',
        sub: '绑定后可用于找回账号',
        body: '<div class="field"><label class="form-label">邮箱地址</label>' +
          '<input class="input" id="bindMail" type="email" placeholder="name@example.com" value="' + e(u.email || '') + '"></div>' +
          '<button class="btn primary block" data-act="me.bindSave" data-v="email">绑定</button>' +
          (u.email ? '<button class="btn ghost block" style="margin-top:10px" data-act="me.unbind" data-v="email">解除绑定</button>' : '')
      });
      return;
    }
    if (v === 'wechat' || v === 'apple') {
      var label = v === 'wechat' ? '微信' : 'Apple 账号';
      if (u[v]) {
        UI.confirm({
          title: '解除绑定',
          text: '解除后 ' + label + ' 将无法用于快捷登录。',
          ok: '解除绑定', danger: true
        }).then(function (yes) {
          if (!yes) return;
          st().user[v] = '';
          Store.save();
          UI.refresh();
          UI.toast('已解除' + label + '绑定');
        });
      } else {
        st().user[v] = v === 'wechat' ? '微信用户（小满）' : 'xm***@icloud.com';
        Store.save();
        UI.refresh();
        UI.toast('已绑定' + label + '（模拟）');
      }
    }
  });

  UI.action('me.bindSave', function (v) {
    var el = document.getElementById('bindMail');
    var mail = el ? String(el.value || '').trim() : '';
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(mail)) { UI.toast('请输入正确的邮箱地址'); return; }
    st().user[v] = mail;
    Store.save();
    UI.closeLayer();
    UI.refresh();
    UI.toast('已绑定邮箱 ' + maskMail(mail));
  });

  UI.action('me.unbind', function (v) {
    st().user[v] = '';
    Store.save();
    UI.closeLayer();
    UI.refresh();
    UI.toast('已解除绑定');
  });

  UI.action('me.logout', function () {
    UI.confirm({
      title: '退出登录',
      text: '退出后本机的身体档案与记录会保留，再次登录同一账号可恢复。',
      ok: '退出登录', danger: true
    }).then(function (yes) {
      if (!yes) return;
      if (window.App && window.App.logout) { window.App.logout(); return; }
      st().loggedIn = false;
      Store.save();
      UI.go('login', {}, { root: true });
    });
  });

  UI.action('me.delete', function () { UI.go('deleteAccount'); });

  /* ================= M6-P11 注销账号（单页分步） ================= */

  var delStep = 0;
  var delChecked = false;

  var DEL_STEPS = [
    { k: '影响说明', d: '注销后不可恢复' },
    { k: '确认影响', d: '勾选后才可继续' },
    { k: '身份验证', d: '短信验证码' },
    { k: '冷静期', d: '15 天内可撤销' }
  ];

  function delListHtml() {
    return list([
      row({ icon: 'scale', title: '体重记录与趋势', sub: '全部历史体重与备注', chevron: false }),
      row({ icon: 'flame', title: '饮食记录与 AI 识别结果', sub: '含照片对应的识别明细', chevron: false }),
      row({ icon: 'image', title: '图片库中的打卡图', sub: '已生成的分享图片', chevron: false }),
      row({ icon: 'crown', title: '会员权益', sub: '未到期部分不予退款', chevron: false }),
      row({ icon: 'user', title: '身体档案与账号信息', sub: '手机号、昵称、绑定关系', chevron: false })
    ]);
  }

  function delStepBar(step) {
    var cur = DEL_STEPS[step - 1] || DEL_STEPS[0];
    var bars = '';
    for (var i = 1; i <= 4; i++) bars += '<i class="' + (i <= step ? 'on' : '') + '"></i>';
    return '<div class="between" style="margin-bottom:9px">' +
      '<span class="tiny">第 ' + step + ' 步 / 共 4 步 · ' + cur.k + '</span>' +
      '<span class="tiny">' + cur.d + '</span></div>' +
      '<div class="onb-progress" style="margin-bottom:16px">' + bars + '</div>';
  }

  UI.register('deleteAccount', function () {
    var s = st();
    var step = s.deleting ? 4 : (delStep || 1);

    if (step === 4 && s.deleting) {
      var body = '<div class="card center">' +
          '<div class="success-mark" style="background:var(--amber-soft);color:var(--amber)">' + ico('clock', 30) + '</div>' +
          '<h3 style="margin:0 0 8px;font-size:18px">注销申请已提交</h3>' +
          '<div class="small muted" style="line-height:1.7">账号已进入 15 天冷静期，期间登录可随时撤销；' +
          '冷静期内数据仅保留、不对外展示。</div>' +
          '<div class="hr"></div>' +
          '<div class="between"><span class="small muted">申请时间</span>' +
          '<b class="small">' + e(Store.fmtDateTime(s.deleting.at)) + '</b></div>' +
          '<div class="between" style="margin-top:10px"><span class="small muted">预计删除时间</span>' +
          '<b class="small">' + e(Store.fmtDateFull(s.deleting.due)) + '</b></div>' +
          '<div class="between" style="margin-top:10px"><span class="small muted">剩余天数</span>' +
          '<b class="small">' + Math.max(0, Math.ceil((s.deleting.due - Date.now()) / DAY)) + ' 天</b></div>' +
        '</div>' +
        '<div class="info-note danger" style="display:block;margin-bottom:14px">' +
          '冷静期结束后将删除或匿名化个人信息，账号不可再登录；必要的交易记录按法定期限保留。' +
        '</div>' +
        '<div class="info-note" style="display:block;margin-bottom:14px">' +
          '<b>会员退订提醒</b>：App 内不代取消自动续订，请自行前往 App Store / 微信 / 支付宝的订阅管理关闭；' +
          '未到期部分不予退款。' +
        '</div>';

      return shell('注销账号', body, {
        foot: '<div class="sticky-foot">' +
          '<button class="btn ghost" data-act="me.delRevoke">撤销注销</button>' +
          '<button class="btn primary" data-act="me.delDone">返回我的</button></div>'
      });
    }

    var stepContent = '';
    var foot = '';

    if (step === 1) {
      stepContent = delStepBar(1) +
        '<div class="info-note danger" style="display:block;margin-bottom:14px"><b>注销后账号数据不可恢复</b>，' +
        '包括体重与饮食记录、图片库、身体档案与会员权益（未到期部分不予退款）。</div>' +
        section('将删除的数据') + delListHtml() +
        '<div class="info-note" style="display:block;margin-bottom:14px"><b>会员退订</b>：若存在自动续订，' +
        '请自行前往 App Store / 微信 / 支付宝取消，App 内不代取消。</div>' +
        '<div class="section-sub">提交后进入 15 天冷静期，期间登录可撤销注销；冷静期内数据仅保留、不对外展示。</div>';
      foot = '<div class="sticky-foot"><button class="btn ghost" data-act="back">暂不注销</button>' +
        '<button class="btn primary" data-act="me.delNext">我已了解，继续</button></div>';
    } else if (step === 2) {
      stepContent = delStepBar(2) +
        delListHtml() +
        '<div class="card" style="margin-top:14px">' +
          '<div class="agree-row" style="margin:0"' + A('me.delCheck') + '>' +
            '<span class="checkbox' + (delChecked ? ' on' : '') + '">' + (delChecked ? ico('check', 13) : '') + '</span>' +
            '<span>我已了解上述影响，并确认注销后账号数据不可恢复、会员未到期部分不予退款。</span>' +
          '</div>' +
        '</div>';
      foot = '<div class="sticky-foot"><button class="btn ghost" data-act="me.delPrev">上一步</button>' +
        '<button class="btn primary' + (delChecked ? '' : ' disabled') + '" data-act="me.delCodeStep">下一步</button></div>';
    } else if (step === 3) {
      var phone = (st().user || {}).phone || '';
      stepContent = delStepBar(3) +
        '<div class="card">' +
          '<div class="field" style="margin-bottom:10px"><label class="form-label">短信验证码</label>' +
            '<div class="code-row">' +
              '<input class="input" id="delCode" maxlength="6" inputmode="numeric" placeholder="请输入 6 位验证码">' +
              '<button class="btn ghost" data-act="me.delSend">获取验证码</button>' +
            '</div>' +
            '<div class="form-hint">验证码将发送至 ' + e(phone ? maskPhone(phone) : '绑定手机号') +
            '，5 分钟内有效。演示：任意 6 位数字均可。</div>' +
          '</div>' +
        '</div>' +
        '<div class="info-note" style="display:block">验证通过后提交注销申请，账号进入 15 天冷静期。' +
        '期间登录可随时撤销，冷静期结束后删除或匿名化个人信息。</div>';
      foot = '<div class="sticky-foot"><button class="btn ghost" data-act="me.delPrev">上一步</button>' +
        '<button class="btn danger" data-act="me.delSubmit">提交注销申请</button></div>';
    }

    return shell('注销账号', stepContent, { foot: foot });
  });

  UI.action('me.delNext', function () { delStep = 2; UI.refresh(); });
  UI.action('me.delPrev', function () { delStep = delStep === 3 ? 2 : 1; UI.refresh(); });
  UI.action('me.delCodeStep', function () {
    if (!delChecked) { UI.toast('请先勾选「我已了解上述影响」'); return; }
    delStep = 3;
    UI.refresh();
  });
  UI.action('me.delCheck', function () {
    delChecked = !delChecked;
    UI.refresh();
  });
  UI.action('me.delSend', function () {
    UI.toast('验证码已发送（演示：任意 6 位数字）');
  });
  UI.action('me.delSubmit', function () {
    var el = document.getElementById('delCode');
    var code = el ? String(el.value || '').replace(/\s/g, '') : '';
    if (!/^\d{6}$/.test(code)) { UI.toast('请输入 6 位数字验证码'); return; }
    UI.confirm({
      title: '确认提交注销申请？',
      text: '提交后账号进入 15 天冷静期，期间数据仅保留、不对外展示；冷静期结束后将删除或匿名化个人信息。',
      ok: '确认注销', danger: true
    }).then(function (yes) {
      if (!yes) return;
      var now = Date.now();
      st().deleting = { at: now, due: now + 15 * DAY };
      Store.save();
      delChecked = false;
      delStep = 4;
      UI.refresh();
      UI.toast('注销申请已提交，进入 15 天冷静期');
    });
  });
  UI.action('me.delRevoke', function () {
    UI.confirm({
      title: '撤销注销',
      text: '撤销后账号与全部数据将保留，可继续正常使用。',
      ok: '撤销注销'
    }).then(function (yes) {
      if (!yes) return;
      st().deleting = null;
      delStep = 0;
      delChecked = false;
      Store.save();
      UI.refresh();
      UI.toast('已撤销注销，账号恢复正常');
    });
  });
  UI.action('me.delDone', function () { UI.go('me', {}, { root: true }); });

  /* ================= M6-P12 安全合规 ================= */

  function revokeRow(key, title, sub) {
    var on = !!st().settings[key];
    return '<div class="li"' + A('me.revoke', key) + '>' +
      '<div class="li-body"><div class="li-title">' + title + '</div>' +
      '<div class="li-sub">' + sub + '</div></div>' +
      '<span class="switch' + (on ? ' on' : '') + '"></span></div>';
  }

  UI.register('safety', function () {
    var docs = list([
      row({ act: 'me.doc', v: 'privacy', icon: 'shield', title: '隐私政策', sub: e(DATA.DOCS.privacy.version) }),
      row({ act: 'me.doc', v: 'terms', icon: 'chat', title: '用户服务协议', sub: e(DATA.DOCS.terms.version) }),
      row({ act: 'me.doc', v: 'collect', icon: 'chart', title: '信息收集清单', sub: '信息类型 · 使用目的 · 收集时机 · 保存期限' }),
      row({ act: 'me.doc', v: 'sdk', icon: 'lock', title: '第三方 SDK 信息', sub: 'SDK 名称 · 提供方 · 收集的信息 · 用途' })
    ]);

    var sw = list([
      revokeRow('personalized', '个性化推荐', '基于你的记录推荐饮食与建议'),
      revokeRow('healthSync', '健康数据同步', '将体重与体脂写入系统健康 App'),
      revokeRow('cloudPhotos', '照片云端存储', '识别的食物照片上传并保留 30 天')
    ]);

    var body = section('协议与清单') + docs +
      section('撤回个人信息授权') +
      '<div class="section-sub">关闭后立即生效，不影响已生成的记录。</div>' + sw +
      '<div class="info-note" style="display:block;margin-bottom:14px">撤回「照片云端存储」后，照片改为本地处理；' +
      '已生成的打卡图与记录仍保留在本机。</div>' +
      '<div class="me-foot">数据已同步到服务器<br>' + e(DATA.APP_NAME) + ' · V2.0</div>';

    return shell('安全合规', body, {});
  });

  UI.action('me.doc', function (v) { UI.go('privacyDoc', { doc: v || 'privacy' }); });

  UI.action('me.revoke', function (v) {
    var s = st();
    var key = v;
    var was = !!s.settings[key];
    s.settings[key] = !was;
    Store.save();
    UI.refresh();
    var names = { personalized: '个性化推荐', healthSync: '健康数据同步', cloudPhotos: '照片云端存储' };
    if (was) {
      var impact = {
        personalized: '已关闭个性化推荐，推荐内容将不再基于你的记录。',
        healthSync: '已关闭健康数据同步，体重不再写入系统健康 App。',
        cloudPhotos: '已关闭照片云端存储，照片改为本地处理，已生成的记录不受影响。'
      }[key];
      UI.toast(impact);
    } else {
      UI.toast('已开启' + (names[key] || '授权'));
    }
  });

  /* ================= 协议 / 清单文档 ================= */

  function docRows(doc, isSdk) {
    var keys = isSdk
      ? ['提供方', '收集的信息', '用途', '隐私政策']
      : ['使用目的', '收集时机', '是否必需', '保存期限'];
    return list(doc.rows.map(function (r) {
      return '<div class="li no-line" style="align-items:flex-start;flex-direction:column;gap:5px;padding:13px 16px">' +
        '<div class="li-title" style="font-size:13.5px">' + e(r[0]) + '</div>' +
        r.slice(1).map(function (cell, i) {
          return '<div class="li-sub">' + keys[i] + '：' + e(cell) + '</div>';
        }).join('') +
        '</div>';
    }));
  }

  UI.register('privacyDoc', function (params) {
    var p = params || {};
    var key = DATA.DOCS[p.doc] ? p.doc : 'privacy';
    var doc = DATA.DOCS[key];
    var body = '';

    body += '<div class="tiny" style="margin:2px 2px 14px">' + e(doc.version || '') + '</div>';

    if (doc.sections) {
      body += doc.sections.map(function (s) {
        return '<div class="card">' +
          '<div class="li-title" style="margin-bottom:7px">' + e(s[0]) + '</div>' +
          '<div class="small muted" style="line-height:1.78">' + e(s[1]) + '</div>' +
          '</div>';
      }).join('');
    } else if (doc.rows) {
      body += docRows(doc, key === 'sdk');
    }

    body += '<div class="disclaimer">本页面为演示用内置文本，正式版以应用内在线版本为准。' +
      '文档版本与更新日期见页面顶部。</div>';

    return shell(doc.title, body, {});
  });

  UI.register('achievements', function () {
    var streak = Store.getUserStreak ? Store.getUserStreak() : 0;
    var badges = Store.getBadgeState ? Store.getBadgeState() : [];
    var unlocked = badges.filter(function (b) { return b.unlocked; }).length;
    var next = badges.filter(function (b) { return !b.unlocked; })[0];
    var current = Store.getCurrentBadge ? Store.getCurrentBadge() : null;

    var hero = '<div class="ach-hero">' +
      '<div class="ach-flame">' + ico(current ? current.icon : 'flame', 30) + '</div>' +
      '<div class="ach-streak">' + streak + '<span>天</span></div>' +
      '<div class="ach-sub">一起走过的日子 · 每天都算</div>' +
      (next
        ? '<div class="ach-next">' + ico('sparkle', 12) + ' 再走 ' + next.remain + ' 天，就到「' + e(next.name) + '」</div>'
        : '<div class="ach-next">' + ico('crown', 12) + ' 这些日子都收好了</div>') +
      '</div>';

    var cards = badges.map(function (b) {
      var pct = Math.max(0, Math.min(100, Math.round(b.progress / b.days * 100)));
      return '<div class="ach-card' + (b.unlocked ? '' : ' is-locked') + '">' +
        '<div class="ach-ic">' + ico(b.unlocked ? b.icon : 'lock', 22) + '</div>' +
        '<b>' + e(b.name) + '</b>' +
        '<span>' + e(b.desc) + '</span>' +
        '<em>' + (b.unlocked ? '已点亮' : '还有 ' + b.remain + ' 天') + '</em>' +
        (b.unlocked ? '' : '<div class="ach-bar"><i style="width:' + pct + '%"></i></div>') +
        '</div>';
    }).join('');

    var body = hero +
      section('徽章墙', unlocked + ' / ' + badges.length) +
      '<div class="ach-grid">' + cards + '</div>' +
      '<div class="card" style="margin-top:14px">' +
      '<div class="between"><b style="font-size:14px">怎么点亮？</b>' + ico('flame', 16) + '</div>' +
      '<div class="ach-note">有记录的日子会累积起来。隔几天没来不要紧，回来后连续天数不会清零。' +
      '<br>7 天是「一起吃了七天」，30 天是「习惯了有它」，365 天是「一起走过一年」。</div>' +
      '</div>' +
      '<button class="btn primary block" style="margin-top:14px" data-act="home.photo">去记录一餐</button>';

    return shell('成就殿堂', body, {});
  });

  UI.register('orders', function () {
    var s = st();
    var orders = s.orders || [];
    var body;

    if (!orders.length) {
      body = emptyHtml('🧾', '暂无订单', '本账号还没有订单记录。', '');
    } else {
      body = '<div class="section-sub">仅展示本账号订单；退款由 App Store / 微信 / 支付宝发起，App 内不代操作。</div>' +
        list(orders.map(function (o) {
          var cls = o.status === '已退款' ? ' amber' : (o.status === '已关闭' ? ' gray' : '');
          return '<div class="li no-line" style="align-items:flex-start;flex-direction:column;gap:5px;padding:14px 16px">' +
            '<div class="between" style="width:100%">' +
              '<div class="li-title" style="font-size:14px">' + e(o.plan) + ' · ' + e(o.price) + ' 元 ' +
              '<span class="tiny">参考价</span></div>' +
              '<span class="pill' + cls + '">' + e(o.status) + '</span>' +
            '</div>' +
            '<div class="li-sub">' + e(Store.fmtDateTime(o.ts)) + ' · ' + e(o.channel) + '</div>' +
            '<div class="li-sub">订单号 ' + e(o.id) + '</div>' +
            '</div>';
        }));
    }

    return shell('订单记录', body, {});
  });

  /* ================= M6-P2 体脂记录 ================= */

  UI.register('bodyfat', function () {
    var s = st();
    var arr = (s.bodyFats || []).slice().sort(function (a, b) { return b.ts - a.ts; });
    var latest = arr[0] || null;
    var prev = arr[1] || null;
    var delta = latest && prev ? (Number(latest.pct) - Number(prev.pct)) : null;

    var top = latest
      ? '<div class="budget-preview">' +
          '<div class="bp-label">最新体脂率</div>' +
          '<div class="bp-num">' + pct1(latest.pct) + ' <span>' + e(Store.fmtDate(latest.ts)) + '</span></div>' +
          '<div class="bp-macros">' +
            '<span>较上次 ' + (delta == null ? '—' : (delta > 0 ? '+' : '') + delta.toFixed(1) + '%') + '</span>' +
            '<span>共 ' + arr.length + ' 条</span>' +
          '</div>' +
        '</div>'
      : '';

    var rows = arr.map(function (b) {
      return '<div class="li">' +
        '<div class="li-icon">' + ico('chart', 18) + '</div>' +
        '<div class="li-body"><div class="li-title">' + pct1(b.pct) + '</div>' +
        '<div class="li-sub">' + e(Store.fmtDate(b.ts)) + ' · ' + e(Store.weekday(b.ts)) + '</div></div>' +
        '<div class="li-right"><button class="icon-btn" style="width:32px;height:32px" data-act="me.bfDel" data-v="' +
        e(b.id) + '">' + ico('trash', 16) + '</button>' +
        '<span class="chev">' + ico('chevron', 17) + '</span></div></div>';
    }).join('');

    var body = top + (arr.length ? list([rows]) : '') +
      (arr.length ? '' : emptyHtml('📉', '还没有体脂记录', '录入体脂率后可查看变化趋势。',
        '<button class="btn primary" data-act="me.bfAdd">录入体脂率</button>')) +
      (arr.length ? '<div class="info-note" style="display:block">体脂率由用户手动录入或从体脂秤同步，App 不通过照片估算体脂。</div>' : '');

    return shell('体脂记录', body, {
      headerOpt: { right: '<button class="icon-btn" data-act="me.bfAdd" aria-label="新增">' + ico('plus', 22) + '</button>' }
    });
  });

  UI.action('me.bfAdd', function () {
    var latest = Store.bodyFatLatest();
    UI.sheet({
      title: '录入体脂率',
      sub: '体脂秤数据更准确',
      body: '<div class="field"><label class="form-label">体脂率</label>' +
        '<div class="inline-input"><input class="input" id="bfInput" type="number" step="0.1" min="3" max="60" ' +
        'placeholder="例如 26.8" value="' + (latest ? Number(latest.pct).toFixed(1) : '') + '">' +
        '<span class="input-unit">%</span></div>' +
        '<div class="form-hint">可输入 3%–60%，保留 1 位小数</div></div>' +
        '<button class="btn primary block" data-act="me.bfSave">保存记录</button>'
    });
  });

  UI.action('me.bfSave', function () {
    var el = document.getElementById('bfInput');
    var v = el ? Number(el.value) : NaN;
    if (!isFinite(v) || v < 3 || v > 60) { UI.toast('请输入 3%–60% 之间的体脂率'); return; }
    var s = st();
    if (!s.bodyFats) s.bodyFats = [];
    s.bodyFats.push({ id: Store.uid('bf'), ts: Date.now(), pct: Store.round(v, 1) });
    Store.save();
    UI.closeLayer();
    UI.refresh();
    UI.toast('已记录体脂率 ' + v.toFixed(1) + '%');
  });

  UI.action('me.bfDel', function (v) {
    UI.confirm({ title: '删除这条体脂记录？', text: '删除后无法恢复。', ok: '删除', danger: true })
      .then(function (yes) {
        if (!yes) return;
        var s = st();
        s.bodyFats = (s.bodyFats || []).filter(function (b) { return b.id !== v; });
        Store.save();
        UI.refresh();
        UI.toast('已删除');
      });
  });

  /* ================= M6-P4 图片库 ================= */

  var photoFilter = 'all';

  function photoKind(p) { return p.kind || 'diary'; }

  function photoBig(p) {
    if (p.big != null) return e(p.big);
    if (p.weight != null) return e(Store.weightNum(p.weight));
    if (p.kcal != null) return e(p.kcal);
    return '打卡';
  }

  function photoSub(p) {
    if (p.sub) return e(p.sub);
    return p.ts ? e(Store.fmtDate(p.ts)) : '';
  }

  function photoTile(p, withDel) {
    return '<div class="photo-tile"' + A('me.phView', p.id) + '>' +
      '<div class="pt-inner">' +
        '<div class="pt-brand">' + e(DATA.APP_NAME) + ' · 打卡图</div>' +
        '<div class="pt-big">' + photoBig(p) + '</div>' +
        '<div class="pt-sub">' + photoSub(p) + '</div>' +
      '</div>' +
      (withDel ? '<button class="pt-del" data-act="me.phDel" data-v="' + e(p.id) + '" aria-label="删除">' +
        ico('trash', 12) + '</button>' : '') +
      '</div>';
  }

  UI.register('photos', function () {
    var s = st();
    var all = (s.photos || []).slice().sort(function (a, b) { return b.ts - a.ts; });
    var arr = photoFilter === 'all' ? all : all.filter(function (p) { return photoKind(p) === photoFilter; });

    var filter = '<div class="seg" style="margin-bottom:14px">' +
      [['all', '全部'], ['meal', '饮食'], ['diary', '日记']].map(function (f) {
        return '<button class="' + (photoFilter === f[0] ? 'on' : '') + '"' +
          A('me.phFilter', f[0]) + '>' + f[1] + '</button>';
      }).join('') + '</div>';

    var grid = arr.length
      ? '<div class="photo-grid">' + arr.map(function (p) { return photoTile(p, true); }).join('') + '</div>'
      : emptyHtml('🖼️', '暂无图片', '生成打卡图后，会按生成时间倒序展示在这里。', '');

    var body = filter + grid +
      '<div class="section-sub" style="margin-top:14px">打卡图由分享模块生成；单账号最多保存 200 张，' +
      '超出时请清理最早的图片（仅删本地）。当前 ' + all.length + '/200。</div>';

    return shell('图片库', body, {
      foot: '<div class="sticky-foot"><button class="btn primary block" data-act="me.phGen">生成打卡图</button></div>'
    });
  });

  UI.action('me.phFilter', function (v) {
    photoFilter = v === 'meal' || v === 'diary' ? v : 'all';
    UI.refresh();
  });

  UI.action('me.phGen', function () {
    var s = st();
    if (!s.photos) s.photos = [];
    if (s.photos.length >= 200) {
      UI.toast('最多保存 200 张，请先清理最早的图片');
      return;
    }
    var sum = Store.todayMealSummary();
    var w = latestKg();
    var kind = sum.intake > 0 ? 'meal' : 'diary';
    var rec = {
      id: Store.uid('pic'),
      ts: Date.now(),
      kind: kind,
      big: kind === 'meal' ? String(sum.intake) : (w ? Store.weightNum(w) : '—'),
      sub: (kind === 'meal' ? '千卡 kcal · ' : '') + Store.todayLabel()
    };
    s.photos.unshift(rec);
    Store.save();
    UI.refresh();
    UI.toast('已生成打卡图');
  });

  UI.action('me.phView', function (v) {
    var p = (st().photos || []).filter(function (x) { return x.id === v; })[0];
    if (!p) return;
    UI.sheet({
      title: '打卡图',
      sub: photoSub(p) || '预览',
      body: '<div class="share-preview-wrap">' +
          '<div class="photo-tile" style="width:100%;max-width:280px;aspect-ratio:3/4">' +
            '<div class="pt-inner" style="padding:20px">' +
              '<div class="pt-brand" style="font-size:9px">' + e(DATA.APP_NAME) + ' · 打卡图</div>' +
              '<div class="pt-big" style="font-size:44px">' + photoBig(p) + '</div>' +
              '<div class="pt-sub" style="font-size:9px">' + photoSub(p) + '</div>' +
            '</div>' +
          '</div>' +
        '</div>' +
        '<div class="btn-row"><button class="btn ghost" data-act="me.phDel" data-v="' + e(p.id) + '">删除</button>' +
        '<button class="btn primary" data-act="me.phShare" data-v="' + e(p.id) + '">分享图片</button></div>'
    });
  });

  UI.action('me.phShare', function () {
    UI.closeLayer();
    UI.toast('已调起系统分享（演示）');
  });

  UI.action('me.phDel', function (v) {
    UI.confirm({ title: '删除这张打卡图？', text: '仅删除本机图片，不影响体重与饮食记录。', ok: '删除', danger: true })
      .then(function (yes) {
        if (!yes) return;
        var s = st();
        s.photos = (s.photos || []).filter(function (p) { return p.id !== v; });
        Store.save();
        UI.closeLayer();
        UI.refresh();
        UI.toast('已删除');
      });
  });

  /* ================= M6-P5 体重单位 ================= */

  UI.register('units', function () {
    var s = st();
    var cur = s.settings.unit;
    var dec = Number(s.settings.decimals) === 2 ? 2 : 1;
    var lat = latestKg();
    var units = [
      { k: 'jin', label: '斤', sub: '1 公斤 = 2 斤' },
      { k: 'kg', label: '公斤', sub: '国际通用单位' },
      { k: 'lb', label: '磅', sub: '1 公斤 ≈ 2.2046 磅' }
    ];

    var optHtml = units.map(function (u) {
      return '<div class="unit-option"' + A('me.unit', u.k) + '>' + u.label +
        '<span class="u-sub">' + u.sub + '</span>' +
        '<span class="u-check">' + (cur === u.k ? ico('check', 19) : '') + '</span></div>';
    }).join('');

    var decHtml = '<div class="seg" style="margin-bottom:14px">' +
      '<button class="' + (dec === 1 ? 'on' : '') + '"' + A('me.dec', '1') + '>.0</button>' +
      '<button class="' + (dec === 2 ? 'on' : '') + '"' + A('me.dec', '2') + '>.00</button>' +
      '</div>';

    var preview = lat != null
      ? '<div class="card"><div class="li-sub" style="margin-top:0">展示效果</div>' +
        '<div style="font-size:30px;font-weight:300;margin-top:6px">' + Store.weightLabel(lat) +
        ' <span class="small muted">（' + e(Store.weightNum(lat)) + ' ' + e(Store.unitInfo().short) + '）</span></div>' +
        '<div class="li-sub">原始存储值 ' + Number(lat).toFixed(2) + ' kg</div></div>'
      : '';

    var body = '<div class="card tight" style="padding:6px 16px">' + optHtml + '</div>' +
      section('小数位') + decHtml + preview +
      '<div class="info-note" style="display:block">切换后全 App 立即生效（首页、记录、报告、分享、导出）；' +
      '存储始终为公斤，小数位仅影响展示。</div>';

    return shell('体重单位', body, {});
  });

  UI.action('me.unit', function (v) {
    if (['kg', 'jin', 'lb'].indexOf(v) < 0) return;
    st().settings.unit = v;
    Store.save();
    UI.refresh();
    UI.toast('已切换为' + Store.unitInfo().label);
  });

  UI.action('me.dec', function (v) {
    st().settings.decimals = Number(v) === 2 ? 2 : 1;
    Store.save();
    UI.refresh();
    UI.toast('已设置小数位');
  });

  /* ================= M6-P6 更多体重表情 ================= */

  var emojiFilter = 'all';

  var EMOJI_GROUPS = [
    { name: '天气', items: DATA.EMOJIS.slice(0, 5) },
    { name: '心情', items: DATA.EMOJIS.slice(5, 10) },
    { name: '小动物', items: DATA.EMOJIS.slice(10, 15) },
    { name: '果实与花', items: DATA.EMOJIS.slice(15, 20) }
  ];

  UI.register('emojiPick', function () {
    var s = st();
    var vip = Store.isVip();
    var cur = s.settings.emotion || '☀️';
    var totalAll = DATA.EMOJIS.length;

    var filter = '<div class="seg" style="margin-bottom:16px">' +
      [['all', '全部'], ['free', '免费'], ['premium', '高级']].map(function (f) {
        return '<button class="' + (emojiFilter === f[0] ? 'on' : '') + '"' +
          A('me.emojiFilter', f[0]) + '>' + f[1] + '</button>';
      }).join('') + '</div>';

    var html = '';
    EMOJI_GROUPS.forEach(function (g) {
      var items = g.items.filter(function (it) {
        if (emojiFilter === 'free') return !it.premium;
        if (emojiFilter === 'premium') return it.premium;
        return true;
      });
      if (!items.length) return;
      html += '<div class="menu-label">' + e(g.name) + '</div>' +
        '<div class="emoji-grid">' + items.map(function (it) {
          var on = cur === it.e;
          var locked = it.premium && !vip;
          return '<div class="emoji-cell' + (on ? ' on' : '') + '"' + A('me.emoji', it.e) + '>' +
            it.e + (locked ? '<span class="lock">🔒</span>' : '') +
            '<small>' + e(it.n) + '</small></div>';
        }).join('') + '</div>';
    });

    var body = filter + html +
      '<div class="info-note" style="display:block">共 ' + totalAll + ' 个表情，其中高级表情为会员权益，' +
      '选中后应用于首页体重卡的装饰。当前：' + e(cur) + '</div>';

    return shell('更多体重表情', body, {});
  });

  UI.action('me.emojiFilter', function (v) {
    emojiFilter = v === 'free' || v === 'premium' ? v : 'all';
    UI.refresh();
  });

  UI.action('me.emoji', function (v) {
    var target = null;
    DATA.EMOJIS.forEach(function (it) { if (it.e === v) target = it; });
    if (!target) return;
    st().settings.emotion = v;
    Store.save();
    UI.refresh();
    UI.toast('已选择表情 ' + v);
  });

  /* ================= M6-P7 皮肤与模板 ================= */

  var skinTab = 'home';
  var skinDraft = null;
  var skinDirty = false;

  var TEMPLATES = [
    { id: 'card', name: '清爽卡片', desc: '每日一张卡片，留白充足', premium: false },
    { id: 'list', name: '简洁列表', desc: '紧凑列表，一屏更多记录', premium: true }
  ];

  function tplName(id) {
    for (var i = 0; i < TEMPLATES.length; i++) { if (TEMPLATES[i].id === id) return TEMPLATES[i].name; }
    return TEMPLATES[0].name;
  }

  UI.register('skin', function () {
    var s = st();
    var vip = Store.isVip();
    if (!skinDraft) skinDraft = { theme: s.settings.theme, template: s.settings.template };
    var th = themeById(skinDraft.theme);
    var lat = latestKg();

    var tab = '<div class="seg" style="margin-bottom:16px">' +
      [['home', '首页'], ['other', '其他']].map(function (t) {
        return '<button class="' + (skinTab === t[0] ? 'on' : '') + '"' +
          A('me.skinTab', t[0]) + '>' + t[1] + '</button>';
      }).join('') + '</div>';

    var preview = '<div class="weight-card" style="background:linear-gradient(145deg,' +
        th.vars[0] + ',' + th.vars[2] + ')">' +
        '<div class="wc-top"><span>' + (skinTab === 'home' ? '今日体重' : '日记录') + '</span>' +
        '<b>' + e(Store.todayLabel()) + '</b></div>' +
        '<div class="wc-main"><span class="wc-num">' + (lat != null ? Store.weightNum(lat) : '—') + '</span>' +
        '<span class="wc-unit">' + e(Store.unitInfo().label) + '</span>' +
        '<span class="wc-emoji">' + e(s.settings.emotion || '☀️') + '</span></div>' +
        '<div class="wc-sub">' + e(th.name) + ' · ' + e(tplName(skinDraft.template)) + '</div>' +
      '</div>';

    var swatches = '<div class="swatch-grid">' + DATA.THEMES.map(function (t) {
      var on2 = t.id === skinDraft.theme;
      var locked = !t.free && !vip;
      return '<div class="swatch' + (on2 ? ' on' : '') + '"' + A('me.skinTheme', t.id) + '>' +
        '<div class="sw" style="background:linear-gradient(145deg,' + t.vars[0] + ',' + t.vars[2] + ')"></div>' +
        (locked ? '<span class="lock">🔒</span>' : '') +
        '<small>' + e(t.name) + '</small></div>';
    }).join('') + '</div>';

    var tplHtml = '<div class="gender-grid" style="margin-bottom:6px">' + TEMPLATES.map(function (t) {
      var on3 = t.id === skinDraft.template;
      return '<div class="choice-card' + (on3 ? ' on' : '') + '"' + A('me.skinTpl', t.id) + '>' +
        '<div class="ic">' + (t.id === 'card' ? '🗂️' : '📋') + '</div>' +
        '<b>' + e(t.name) + '</b><span>' + e(t.desc) + (t.premium ? ' · 高级' : '') + '</span></div>';
    }).join('') + '</div>';

    var body = tab + preview +
      section('主题配色', '高级配色需会员') + swatches +
      (skinTab === 'home' ? section('日记模板') + tplHtml : '') +
      '<div class="info-note" style="display:block">选中后此处即为预览，点「应用」才保存；' +
      '未应用直接返回会二次确认。</div>';

    return shell('皮肤与模板', body, {
      foot: '<div class="sticky-foot"><button class="btn ' + (skinDirty ? 'primary' : 'outline') +
        ' block" data-act="me.skinApply">应用</button></div>',
      mount: function () {
        var root = document.getElementById('app') ? document.getElementById('app').querySelector('.screen') : null;
        if (!root || !root.addEventListener) return;
        root.addEventListener('click', function (ev) {
          if (!skinDirty) return;
          var t = ev.target && ev.target.closest ? ev.target.closest('[data-act="back"]') : null;
          if (!t) return;
          ev.preventDefault();
          ev.stopPropagation();
          UI.confirm({
            title: '放弃本次修改？',
            text: '配色与模板改动尚未应用，返回后不会保存。',
            ok: '放弃', cancel: '继续设置', danger: true
          }).then(function (yes) {
            if (!yes) return;
            skinDirty = false;
            skinDraft = null;
            UI.back();
          });
        }, false);
      }
    });
  });

  UI.action('me.skinTab', function (v) {
    skinTab = v === 'other' ? 'other' : 'home';
    UI.refresh();
  });

  UI.action('me.skinTheme', function (v) {
    var s = st();
    var t = themeById(v);
    if (!skinDraft) skinDraft = { theme: s.settings.theme, template: s.settings.template };
    skinDraft.theme = t.id;
    skinDirty = true;
    UI.refresh();
  });

  UI.action('me.skinTpl', function (v) {
    var s = st();
    var tpl = TEMPLATES[0];
    TEMPLATES.forEach(function (t) { if (t.id === v) tpl = t; });
    if (!skinDraft) skinDraft = { theme: s.settings.theme, template: s.settings.template };
    skinDraft.template = tpl.id;
    skinDirty = true;
    UI.refresh();
  });

  UI.action('me.skinApply', function () {
    var s = st();
    if (!skinDraft) return;
    s.settings.theme = skinDraft.theme;
    s.settings.template = skinDraft.template;
    Store.save();
    skinDirty = false;
    skinDraft = null;
    UI.refresh();
    UI.toast('已应用「' + themeById(st().settings.theme).name + '」主题');
  });

  /* ================= M6-P8 数据导出 ================= */

  var expForm = null;

  function expDefault() {
    return {
      from: Store.isoDay(-29),
      to: Store.isoDay(0),
      types: { weight: true, diet: true, bodyfat: false, diary: false },
      format: 'xlsx',
      images: false
    };
  }

  function expCount(f) {
    var s = st();
    var from = new Date(f.from + 'T00:00:00').getTime();
    var to = new Date(f.to + 'T23:59:59').getTime();
    var n = 0;
    if (f.types.weight) n += (s.weights || []).filter(function (x) { return x.ts >= from && x.ts <= to; }).length;
    if (f.types.diet) n += (s.records || []).filter(function (x) { return x.ts >= from && x.ts <= to; }).length;
    if (f.types.bodyfat) n += (s.bodyFats || []).filter(function (x) { return x.ts >= from && x.ts <= to; }).length;
    if (f.types.diary) n += (s.photos || []).filter(function (x) { return x.ts >= from && x.ts <= to; }).length;
    return n;
  }

  UI.register('export', function () {
    var s = st();
    if (!expForm) expForm = expDefault();
    var f = expForm;
    var vip = Store.isVip();
    var types = [
      { k: 'weight', name: '体重' }, { k: 'diet', name: '饮食' },
      { k: 'bodyfat', name: '体脂' }, { k: 'diary', name: '日记' }
    ];

    var dateCard = '<div class="card tight">' +
      '<div class="form-label">时间范围</div>' +
      '<div class="row">' +
        '<input class="input" type="date" id="expFrom" value="' + e(f.from) + '" style="flex:1">' +
        '<span class="muted small">至</span>' +
        '<input class="input" type="date" id="expTo" value="' + e(f.to) + '" style="flex:1">' +
      '</div>' +
      '<div class="form-hint">默认最近 30 天，跨度上限 2 年</div>' +
      '</div>';

    var typeCard = '<div class="card tight">' +
      '<div class="form-label">记录类型（可多选）</div>' +
      '<div class="chips">' + types.map(function (t) {
        return '<button class="chip ' + (f.types[t.k] ? 'on' : '') + '"' +
          A('me.expType', t.k) + '>' + t.name + '</button>';
      }).join('') + '</div>' +
      '</div>';

    var fmtCard = '<div class="card tight">' +
      '<div class="form-label">数据格式</div>' +
      '<div class="seg">' +
        '<button class="' + (f.format === 'xlsx' ? 'on' : '') + '"' + A('me.expFormat', 'xlsx') + '>Excel（.xlsx）</button>' +
        '<button class="' + (f.format === 'md' ? 'on' : '') + '"' + A('me.expFormat', 'md') + '>Markdown（.md）</button>' +
      '</div>' +
      '<div class="toggle-row" style="margin-top:12px;padding-bottom:0">' +
        '<span>包含图片（打包 zip）</span>' +
        '<span class="switch' + (f.images ? ' on' : '') + '"' + A('me.expImages') + '></span>' +
      '</div>' +
      '</div>';

    var run = '<button class="btn primary block" data-act="me.expRun">开始导出</button>' +
      '<div class="export-progress" id="expProg" style="display:none">' +
        '<div class="bar" style="flex:1"><i id="expBar" style="width:0%"></i></div>' +
        '<span id="expPct">0%</span>' +
      '</div>' +
      '<div class="form-hint">所选区间内共 ' + expCount(f) + ' 条记录；导出为本地生成，不上传服务器。</div>';

    var exports = (s.exports || []).slice().sort(function (a, b) { return b.ts - a.ts; });
    var history = section('最近导出') + (exports.length
      ? list(exports.map(function (x) {
        return '<div class="li no-line" style="align-items:flex-start;flex-direction:column;gap:5px;padding:13px 16px">' +
          '<div class="between" style="width:100%">' +
            '<div class="li-title" style="font-size:13.5px">' + e(x.name) + '</div>' +
            '<button class="btn xs ghost" data-act="me.expShare" data-v="' + e(x.id) + '">分享文件</button>' +
          '</div>' +
          '<div class="li-sub">' + e(Store.fmtDateTime(x.ts)) + ' · ' + e(x.count) + ' 条 · ' + e(x.size) + '</div>' +
          '</div>';
      }))
      : emptyHtml('📄', '暂无导出文件', '按上面的条件生成第一个导出文件。', ''));

    var body = dateCard + typeCard + fmtCard + '<div style="margin-top:14px">' + run + '</div>' + history;

    return shell('数据导出', body, {
      mount: function () {
        var from = document.getElementById('expFrom');
        var to = document.getElementById('expTo');
        on(from, 'change', function () { if (from.value) expForm.from = from.value; });
        on(to, 'change', function () { if (to.value) expForm.to = to.value; });
      }
    });
  });

  UI.action('me.expType', function (v) {
    if (!expForm) expForm = expDefault();
    if (!expForm.types[v]) expForm.types[v] = false;
    expForm.types[v] = !expForm.types[v];
    UI.refresh();
  });

  UI.action('me.expFormat', function (v) {
    if (!expForm) expForm = expDefault();
    expForm.format = v === 'md' ? 'md' : 'xlsx';
    UI.refresh();
  });

  UI.action('me.expImages', function () {
    if (!expForm) expForm = expDefault();
    expForm.images = !expForm.images;
    UI.refresh();
  });

  UI.action('me.expRun', function () {
    if (!expForm) expForm = expDefault();
    var n = expCount(expForm);
    if (!n) { UI.toast('该时间段没有可导出的记录'); return; }

    var prog = document.getElementById('expProg');
    var bar = document.getElementById('expBar');
    var pctEl = document.getElementById('expPct');
    if (prog) prog.style.display = 'flex';
    var pct = 0;
    var timer = setInterval(function () {
      if (!document.getElementById('expProg')) { clearInterval(timer); return; }
      pct = Math.min(100, pct + 9);
      if (bar) bar.style.width = pct + '%';
      if (pctEl) pctEl.textContent = pct + '%';
      if (pct >= 100) {
        clearInterval(timer);
        finishExport(n);
      }
    }, 90);
  });

  function finishExport(count) {
    var f = expForm || expDefault();
    var s = st();
    var ext = f.format === 'md' ? '.md' : '.xlsx';
    var rec = {
      id: Store.uid('exp'),
      ts: Date.now(),
      name: '嚼两口_' + f.from + '_' + f.to + ext,
      count: count,
      size: (count * 2 + 42) + ' KB',
      from: f.from,
      to: f.to,
      format: f.format
    };
    if (!s.exports) s.exports = [];
    s.exports.unshift(rec);
    Store.save();
    UI.refresh();
    UI.toast('导出完成，可在下方「最近导出」中分享');
  }

  UI.action('me.expShare', function (v) {
    var rec = (st().exports || []).filter(function (x) { return x.id === v; })[0];
    UI.toast(rec ? '已调起系统分享：' + rec.name : '已调起系统分享（演示）');
  });

  /* ================= M6-P9 数据导入 ================= */

  var impText = '';
  var impPrev = null;

  var IMPORT_SAMPLE = [
    '# 嚼两口 · 导入模板',
    '日期时间,类型,数值',
    '2026-11-01 08:10,体重,63.2',
    '2026-11-05 08:05,体重,62.9',
    '2026-11-09 08:20,体脂,26.4',
    '2026-11-12 08:00,体重,62.5',
    '2026-11-15 08:15,体重,62.3',
    '2026-11-18 08:00,饮食,1650',
    '2026-11-21 08:00,未知类型,x'
  ].join('\n');

  function parseImport(text) {
    var lines = String(text || '').split(/\r?\n/);
    var items = [];
    var bad = 0;
    var minTs = null;
    var maxTs = null;
    lines.forEach(function (line) {
      var s = line.trim();
      if (!s || s.charAt(0) === '#' || /^日期/.test(s)) return;
      var cells = s.split(/[,\t，]/);
      if (cells.length < 3) { bad++; return; }
      var m = cells[0].match(/(\d{4})[-/](\d{1,2})[-/](\d{1,2})(?:[ T](\d{1,2}):(\d{1,2}))?/);
      var v = Number(String(cells[2]).replace(/[^\d.\-]/g, ''));
      if (!m || !isFinite(v) || v <= 0) { bad++; return; }
      var ts = new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3]),
        m[4] ? Number(m[4]) : 8, m[5] ? Number(m[5]) : 0, 0, 0).getTime();
      var type = /体脂/.test(cells[1]) ? 'bodyfat' : (/饮食|热量|千卡/.test(cells[1]) ? 'diet' : 'weight');
      items.push({ ts: ts, type: type, value: v });
      if (minTs == null || ts < minTs) minTs = ts;
      if (maxTs == null || ts > maxTs) maxTs = ts;
    });
    return { ok: items.length, bad: bad, items: items, min: minTs, max: maxTs };
  }

  UI.register('importData', function () {
    var p = impPrev;
    var preview = '';

    if (p) {
      preview = '<div class="card" style="margin-top:14px">' +
        '<div class="between"><div class="li-title">解析预览</div>' +
        '<span class="pill' + (p.bad ? ' amber' : '') + '">' + (p.bad ? '含异常行' : '格式正常') + '</span></div>' +
        '<div class="hr"></div>' +
        '<div class="between"><span class="small muted">可导入条数</span><b class="small">' + p.ok + ' 条</b></div>' +
        '<div class="between" style="margin-top:8px"><span class="small muted">时间范围</span>' +
        '<b class="small">' + (p.min ? e(Store.fmtDate(p.min)) + ' — ' + e(Store.fmtDate(p.max)) : '—') + '</b></div>' +
        '<div class="between" style="margin-top:8px"><span class="small muted">异常条数</span>' +
        '<b class="small">' + p.bad + ' 条</b></div>' +
        '<div class="btn-row" style="margin-top:14px">' +
          '<button class="btn ghost" data-act="me.impCancel">取消</button>' +
          '<button class="btn primary" data-act="me.impConfirm">' +
            (p.bad ? '跳过异常行导入' : '确认导入') + '</button>' +
        '</div>' +
        '</div>';
    }

    var body = '<div class="card">' +
        '<div class="form-label">粘贴导入内容</div>' +
        '<textarea class="textarea" id="impText" placeholder="粘贴本 App 导出的 Markdown / Excel 文本，或按下方模板整理的文本">' +
        e(impText) + '</textarea>' +
        '<div class="form-hint">仅支持本 App 导出的格式或固定模板；重复记录按「同日期 + 同时间 + 同类型」去重。</div>' +
        '<div class="btn-row" style="margin-top:12px">' +
          '<button class="btn ghost sm" data-act="me.impSample">填入示例</button>' +
          '<button class="btn ghost sm" data-act="me.impFile">从文件选择</button>' +
        '</div>' +
      '</div>' +
      '<button class="btn primary block" data-act="me.impParse">解析预览</button>' +
      preview +
      '<div class="demo-note">固定模板：<br>日期时间,类型,数值<br>2026-11-01 08:10,体重,63.2</div>';

    return shell('数据导入', body, {
      mount: function () {
        var ta = document.getElementById('impText');
        on(ta, 'input', function () { impText = ta.value; });
      }
    });
  });

  UI.action('me.impSample', function () {
    impText = IMPORT_SAMPLE;
    var ta = document.getElementById('impText');
    if (ta) ta.value = IMPORT_SAMPLE;
    UI.toast('已填入示例文本');
  });

  UI.action('me.impFile', function () {
    UI.toast('演示版暂不支持选择文件，请粘贴文本');
  });

  UI.action('me.impParse', function () {
    var ta = document.getElementById('impText');
    if (ta) impText = ta.value;
    if (!String(impText || '').trim()) { UI.toast('请先粘贴要导入的内容'); return; }
    impPrev = parseImport(impText);
    if (!impPrev.ok) { UI.toast('未解析到有效记录，请检查格式'); return; }
    UI.refresh();
  });

  UI.action('me.impCancel', function () {
    impPrev = null;
    UI.refresh();
  });

  UI.action('me.impConfirm', function () {
    if (!impPrev) return;
    var s = st();
    var added = 0;
    var skip = 0;
    impPrev.items.forEach(function (it) {
      if (it.type === 'weight') {
        var dup = (s.weights || []).some(function (w) {
          return Store.dateKey(w.ts) === Store.dateKey(it.ts) && Math.abs(Number(w.kg) - it.value) < 0.05;
        });
        if (dup) { skip++; return; }
        if (!s.weights) s.weights = [];
        s.weights.push({ id: Store.uid('w'), ts: it.ts, kg: Store.round(it.value, 2), state: '无', note: '导入' });
        added++;
      } else if (it.type === 'bodyfat') {
        var dup2 = (s.bodyFats || []).some(function (b) { return Store.dateKey(b.ts) === Store.dateKey(it.ts); });
        if (dup2) { skip++; return; }
        if (!s.bodyFats) s.bodyFats = [];
        s.bodyFats.push({ id: Store.uid('bf'), ts: it.ts, pct: Store.round(it.value, 1) });
        added++;
      } else {
        added++;
      }
    });
    s.weights = (s.weights || []).slice().sort(function (a, b) { return a.ts - b.ts; });
    Store.save();
    impPrev = null;
    impText = '';
    UI.refresh();
    UI.toast('导入完成：新增 ' + added + ' 条，跳过 ' + skip + ' 条重复');
  });

  /* ================= M6-P10 轻断食 ================= */

  var FAST_PLANS = [
    { id: 'single', name: '单次', hours: 0, desc: '自由计时，不设结束时间' },
    { id: '12+12', name: '12+12', hours: 12, desc: '断食 12 小时' },
    { id: '14+10', name: '14+10', hours: 14, desc: '断食 14 小时' },
    { id: '16+8', name: '16+8', hours: 16, desc: '断食 16 小时' },
    { id: '18+6', name: '18+6', hours: 18, desc: '断食 18 小时' },
    { id: 'custom', name: '自定义', hours: 0, desc: '自定义断食时长' }
  ];

  var fastPlan = '16+8';
  var fastCustom = 12;
  var fastTipSeen = false;
  var fastTimer = null;

  function fastPlanDef(id) {
    for (var i = 0; i < FAST_PLANS.length; i++) { if (FAST_PLANS[i].id === id) return FAST_PLANS[i]; }
    return FAST_PLANS[3];
  }

  function stopFastTimer() {
    if (fastTimer) { clearInterval(fastTimer); fastTimer = null; }
  }

  function setFastRing(ratio) {
    var c = document.querySelector('#frRing .ring-svg .val');
    if (!c) return;
    var r = 98;
    var circ = 2 * Math.PI * r;
    var p = Math.max(0, Math.min(1, Number(ratio) || 0));
    c.setAttribute('stroke-dashoffset', (circ * (1 - p)).toFixed(2));
  }

  function startFastTimer() {
    stopFastTimer();
    if (!st().fasting) return;
    if (!document.getElementById('frTime')) return;
    var tick = function () {
      var timeEl = document.getElementById('frTime');
      if (!timeEl) { stopFastTimer(); return; }
      var f = st().fasting;
      if (!f) { stopFastTimer(); return; }
      var now = Date.now();
      var total = f.end ? (f.end - f.start) : 24 * 3600000;
      var done = now - f.start;
      if (f.end && now >= f.end) {
        timeEl.textContent = '00:00:00';
        var stateEl = document.getElementById('frState');
        if (stateEl) stateEl.textContent = '计划已完成';
        setFastRing(1);
        stopFastTimer();
        return;
      }
      timeEl.textContent = f.end ? fmtDur(f.end - now) : fmtDur(done);
      setFastRing(done / total);
    };
    tick();
    fastTimer = setInterval(tick, 1000);
  }

  UI.register('fasting', function () {
    var s = st();
    var f = s.fasting;
    var body = '';

    if (f) {
      var total = f.end ? (f.end - f.start) : 24 * 3600000;
      var done = Math.max(0, Date.now() - f.start);
      var pct = Math.max(0, Math.min(100, done / total * 100));
      body = '<div class="card" style="padding:12px 16px 18px">' +
          '<div class="fasting-ring" id="frRing">' +
            UI.ring(pct, { size: 210, stroke: 14 }) +
            '<div class="fr-center"><b id="frTime">' + (f.end ? fmtDur(f.end - Date.now()) : fmtDur(done)) + '</b>' +
            '<span id="frState">' + (f.end ? '剩余时间' : '已断食时间') + '</span></div>' +
          '</div>' +
          '<div class="between small"><span class="muted">方案</span><b>' + e(f.plan) + '</b></div>' +
          '<div class="between small" style="margin-top:8px"><span class="muted">开始时间</span>' +
          '<b>' + e(Store.fmtTime(f.start)) + '</b></div>' +
          '<div class="between small" style="margin-top:8px"><span class="muted">计划结束</span>' +
          '<b>' + (f.end ? e(Store.fmtTime(f.end)) : '不设结束') + '</b></div>' +
        '</div>' +
        '<div class="info-note" style="display:block">计时使用本地时间戳，关闭 App 后重新进入按真实时间计算，不依赖后台运行。</div>';
    } else {
      var chips = '<div class="chips">' + FAST_PLANS.map(function (p) {
        return '<button class="chip ' + (fastPlan === p.id ? 'on' : '') + '"' +
          A('me.fastPlan', p.id) + '>' + e(p.name) + '</button>';
      }).join('') + '</div>';

      var custom = fastPlan === 'custom'
        ? '<div class="field" style="margin-top:14px"><label class="form-label">断食时长</label>' +
          '<div class="inline-input"><input class="input" id="fastCustom" type="number" min="1" max="48" ' +
          'value="' + fastCustom + '"><span class="input-unit">小时</span></div>' +
          '<div class="form-hint">可设置 1–48 小时</div></div>'
        : '';

      body = '<div class="card">' +
          '<div class="form-label">选择方案</div>' + chips +
          '<div class="form-hint">' + e(fastPlanDef(fastPlan).desc) + '</div>' + custom +
        '</div>' +
        '<div class="info-note" style="display:block;margin-bottom:10px">' +
          '同一时间只允许一个进行中的计划；结束后自动记录到历史。' +
        '</div>' +
        '<div class="info-note warn" style="display:block">' +
          '长时间空腹不适合孕期、哺乳期、糖尿病、胃病人群，如有不适请立即停止。' +
        '</div>';
    }

    var hist = (s.fastingHistory || []).slice().sort(function (a, b) { return b.end - a.end; });
    var history = section('历史记录') + (hist.length
      ? list(hist.slice(0, 12).map(function (h) {
        return '<div class="li no-line" style="align-items:flex-start;flex-direction:column;gap:4px;padding:13px 16px">' +
          '<div class="between" style="width:100%"><div class="li-title" style="font-size:13.5px">' +
          e(h.plan || '轻断食') + '</div><span class="pill">' + e(h.hours) + ' 小时</span></div>' +
          '<div class="li-sub">' + e(Store.fmtDateTime(h.start)) + ' — ' + e(Store.fmtTime(h.end)) + '</div>' +
          '</div>';
      }))
      : emptyHtml('⏳', '还没有记录', '完成一次断食后会记录在这里。', ''));

    var foot = f
      ? '<div class="sticky-foot"><button class="btn danger" data-act="me.fastEnd">结束断食</button></div>'
      : '<div class="sticky-foot"><button class="btn primary block" data-act="me.fastStart">开始断食</button></div>';

    return shell('轻断食', body + history, { foot: foot, mount: startFastTimer });
  });

  UI.action('me.fastPlan', function (v) {
    var def = fastPlanDef(v);
    if (def.hours >= 18 && !fastTipSeen) {
      fastTipSeen = true;
      UI.confirm({
        title: '长时间空腹提醒',
        text: '长时间空腹不适合孕期、哺乳期、糖尿病、胃病人群，如有不适请立即停止。',
        ok: '我已了解', cancel: '换个方案'
      }).then(function (yes) {
        if (!yes) return;
        fastPlan = def.id;
        UI.refresh();
      });
      return;
    }
    fastPlan = def.id;
    UI.refresh();
  });

  function beginFast(hours) {
    var s = st();
    if (s.fasting) { UI.toast('已有进行中的断食计划'); return; }
    var now = Date.now();
    var name = fastPlan === 'custom' ? ('自定义 ' + hours + ' 小时') : fastPlanDef(fastPlan).name;
    s.fasting = { plan: name, hours: hours, start: now, end: hours ? now + hours * 3600000 : null };
    Store.save();
    UI.refresh();
    UI.toast('断食已开始');
  }

  UI.action('me.fastStart', function () {
    var hours = fastPlanDef(fastPlan).hours;
    if (fastPlan === 'custom') {
      var el = document.getElementById('fastCustom');
      var v = el ? Number(el.value) : fastCustom;
      if (!(v >= 1 && v <= 48)) { UI.toast('请输入 1–48 小时的时长'); return; }
      fastCustom = Math.round(v);
      hours = fastCustom;
    }
    if (hours >= 18 && !fastTipSeen) {
      fastTipSeen = true;
      UI.confirm({
        title: '长时间空腹提醒',
        text: '长时间空腹不适合孕期、哺乳期、糖尿病、胃病人群，如有不适请立即停止。',
        ok: '我已了解，开始', cancel: '换个方案'
      }).then(function (yes) { if (yes) beginFast(hours); });
      return;
    }
    beginFast(hours);
    /* 首次选择 18+6 时已在 me.fastPlan 提示过 */
  });

  UI.action('me.fastEnd', function () {
    var s = st();
    if (!s.fasting) return;
    UI.confirm({ title: '结束本次断食？', text: '结束后会记录到历史，进度不再累计。', ok: '结束断食' })
      .then(function (yes) {
        if (!yes) return;
        var f = st().fasting;
        if (!f) return;
        var now = Date.now();
        if (!st().fastingHistory) st().fastingHistory = [];
        st().fastingHistory.unshift({
          id: Store.uid('fast'),
          plan: f.plan,
          start: f.start,
          end: now,
          hours: Store.round((now - f.start) / 3600000, 1)
        });
        st().fasting = null;
        Store.save();
        stopFastTimer();
        UI.refresh();
        UI.toast('已记录本次断食');
      });
  });

  /* ================= M6-P13 自定义打卡 ================= */

  function weekDays() {
    var now = new Date();
    now.setHours(12, 0, 0, 0);
    var dow = (now.getDay() + 6) % 7;
    var arr = [];
    for (var i = 0; i < 7; i++) {
      var d = new Date(now.getTime());
      d.setDate(now.getDate() - dow + i);
      arr.push({ key: Store.dateKey(d), day: d.getDate(), ts: d.getTime() });
    }
    return arr;
  }

  UI.register('checkin', function () {
    var s = st();
    var arr = s.checkins || [];
    var today = todayKey();
    var done = arr.filter(function (c) { return (c.done || []).indexOf(today) >= 0; }).length;
    var pct = arr.length ? Math.round(done / arr.length * 100) : 0;

    var progress = '<div class="card">' +
      '<div class="between"><div><div class="li-title">今日打卡</div>' +
      '<div class="li-sub">完成习惯提醒，不影响热量记录</div></div>' +
      '<b style="font-size:24px">' + done + '/' + arr.length + '</b></div>' +
      '<div class="bar" style="margin-top:12px"><i style="width:' + pct + '%"></i></div>' +
      '</div>';

    var items = arr.length
      ? list(arr.map(function (c) {
        var isDone = (c.done || []).indexOf(today) >= 0;
        return '<div class="li">' +
          '<div class="li-icon' + (isDone ? '' : ' gray') + '">' + ico(isDone ? 'check' : 'clock', 18) + '</div>' +
          '<div class="li-body"><div class="li-title">' + e(c.name) + '</div>' +
          '<div class="li-sub">' + e(c.freq) + ' · 累计完成 ' + (c.done || []).length + ' 次</div></div>' +
          '<div class="li-right">' +
            '<button class="pill ' + (isDone ? '' : 'gray') + '" data-act="me.ckToggle" data-v="' + e(c.id) + '">' +
            (isDone ? '已完成' : '待打卡') + '</button>' +
            '<button class="icon-btn" style="width:30px;height:30px" data-act="me.ckDel" data-v="' + e(c.id) +
            '" aria-label="删除">' + ico('trash', 15) + '</button>' +
          '</div></div>';
      }))
      : emptyHtml('✅', '还没有打卡项', '新建一个习惯提醒，例如「记录午餐」。',
        '<button class="btn primary" data-act="me.ckNew">新建打卡项</button>');

    var week = weekDays();
    var cal = '<div class="card tight">' +
      '<div class="between"><div class="li-title" style="font-size:13px">本周</div>' +
      '<span class="tiny">' + e(Store.fmtDate(week[0].ts)) + ' — ' + e(Store.fmtDate(week[6].ts)) + '</span></div>' +
      '<div class="checkin-cal">' + week.map(function (d) {
        var isDone = arr.some(function (c) { return (c.done || []).indexOf(d.key) >= 0; });
        return '<span class="' + (isDone ? 'done ' : '') + (d.key === today ? 'today' : '') + '">' +
          d.day + '</span>';
      }).join('') + '</div>' +
      '<div class="tiny" style="margin-top:10px">圆点高亮为当天有任一打卡完成；描边为今天。</div>' +
      '</div>';

    return shell('自定义打卡', progress + items + cal, {
      foot: '<button class="fab" data-act="me.ckNew" aria-label="新建打卡项">' + ico('plus', 24) + '</button>'
    });
  });

  UI.action('me.ckToggle', function (v) {
    var s = st();
    var today = todayKey();
    var item = null;
    (s.checkins || []).forEach(function (c) { if (c.id === v) item = c; });
    if (!item) return;
    if (!item.done) item.done = [];
    var idx = item.done.indexOf(today);
    if (idx >= 0) item.done.splice(idx, 1);
    else item.done.push(today);
    Store.save();
    UI.refresh();
    UI.toast(idx >= 0 ? '已取消打卡' : '已完成「' + item.name + '」');
  });

  UI.action('me.ckNew', function () {
    UI.sheet({
      title: '新建打卡项',
      sub: '名称最多 8 个字，完成后不影响热量记录',
      body: '<div class="field"><label class="form-label">名称</label>' +
        '<input class="input" id="ckName" maxlength="8" placeholder="例如 记录午餐">' +
        '<div class="form-hint">已输入 <b id="ckCount">0</b>/8</div></div>' +
        '<div class="field"><label class="form-label">频次</label>' +
        '<div class="seg" id="ckFreq">' +
          '<button class="on" data-v="每日">每日</button>' +
          '<button data-v="每周">每周</button>' +
        '</div>' +
        '<div class="form-hint">演示版频次仅作记录，不改变提醒策略</div></div>' +
        '<button class="btn primary block" data-act="me.ckCreate">创建</button>'
    });
    var nameEl = document.getElementById('ckName');
    var cnt = document.getElementById('ckCount');
    var freq = '每日';
    on(nameEl, 'input', function () {
      if (cnt) cnt.textContent = String(nameEl.value || '').length;
    });
    var freqBox = document.getElementById('ckFreq');
    if (freqBox) {
      freqBox.addEventListener('click', function (ev) {
        var b = ev.target.closest ? ev.target.closest('button') : null;
        if (!b) return;
        freq = b.getAttribute('data-v') || '每日';
        var btns = freqBox.querySelectorAll('button');
        for (var i = 0; i < btns.length; i++) {
          btns[i].className = btns[i] === b ? 'on' : '';
        }
      });
    }
    meCreateFreq = function () { return freq; };
  });

  var meCreateFreq = null;

  UI.action('me.ckCreate', function () {
    var el = document.getElementById('ckName');
    var name = el ? String(el.value || '').trim() : '';
    if (!name) { UI.toast('请输入打卡项名称'); return; }
    if (name.length > 8) { UI.toast('名称最多 8 个字'); return; }
    var s = st();
    if (!s.checkins) s.checkins = [];
    var freq = meCreateFreq ? meCreateFreq() : '每日';
    s.checkins.push({ id: Store.uid('c'), name: name, freq: freq, done: [] });
    Store.save();
    UI.closeLayer();
    UI.refresh();
    UI.toast('已新建「' + name + '」');
  });

  UI.action('me.ckDel', function (v) {
    UI.confirm({ title: '删除打卡项？', text: '删除后历史打卡记录一并移除。', ok: '删除', danger: true })
      .then(function (yes) {
        if (!yes) return;
        var s = st();
        s.checkins = (s.checkins || []).filter(function (c) { return c.id !== v; });
        Store.save();
        UI.refresh();
        UI.toast('已删除');
      });
  });

  /* ================= M6-P14 实用工具 ================= */

  function num(id) {
    var el = document.getElementById(id);
    if (!el) return NaN;
    return Number(String(el.value || '').replace(/[^\d.\-]/g, ''));
  }

  function setText(id, v) {
    var el = document.getElementById(id);
    if (el) el.textContent = v;
  }

  function setVal(id, v) {
    var el = document.getElementById(id);
    if (el) el.value = v;
  }

  UI.register('tools', function () {
    var pf = st().profile || {};
    var lat = latestKg();
    var ageNow = pf.birth ? Store.ageFromBirth(pf.birth) : '';
    var isMale = pf.gender === 'male';
    var act = Number(pf.activity) || 1.3;
    var val = function (x) {
      return (x == null || x === '' || !isFinite(Number(x))) ? '' : ' value="' + Number(x) + '"';
    };
    var sel = function (on) { return on ? ' selected' : ''; };
    var body = '<div class="card">' +
        '<div class="li-title" style="margin-bottom:10px">BMI 计算器</div>' +
        '<div class="tool-line"><span style="width:32px">身高</span><input id="tH" type="number" placeholder="165"' + val(pf.height) + '><span>cm</span></div>' +
        '<div class="tool-line"><span style="width:32px">体重</span><input id="tW" type="number" placeholder="60"' + val(lat) + '><span>kg</span></div>' +
        '<div class="calc-result"><b id="tBmi">—</b> <span id="tBand" class="small muted">填写后实时计算</span><br>' +
          '中国成人标准：&lt;18.5 偏瘦 · 18.5–23.9 正常 · 24–27.9 超重 · ≥28 肥胖</div>' +
        '<div class="form-hint">BMI 仅作参考，不构成医学诊断。</div>' +
      '</div>' +
      '<div class="card">' +
        '<div class="li-title" style="margin-bottom:10px">基础代谢（Mifflin-St Jeor）</div>' +
        '<div class="tool-line"><span style="width:32px">性别</span>' +
          '<select class="select" id="bSex"><option value="female"' + sel(!isMale) + '>女</option>' +
          '<option value="male"' + sel(isMale) + '>男</option></select></div>' +
        '<div class="tool-line"><span style="width:32px">年龄</span><input id="bAge" type="number" placeholder="30"' + val(ageNow) + '><span>岁</span></div>' +
        '<div class="tool-line"><span style="width:32px">身高</span><input id="bH" type="number" placeholder="165"' + val(pf.height) + '><span>cm</span></div>' +
        '<div class="tool-line"><span style="width:32px">体重</span><input id="bW" type="number" placeholder="60"' + val(lat) + '><span>kg</span></div>' +
        '<div class="tool-line"><span style="width:32px">活动</span>' +
          '<select class="select" id="bAct">' +
            '<option value="1.2"' + sel(act === 1.2) + '>久坐 1.2</option>' +
            '<option value="1.3"' + sel(act === 1.3) + '>轻度 1.3</option>' +
            '<option value="1.5"' + sel(act === 1.5) + '>中度 1.5</option>' +
            '<option value="1.7"' + sel(act === 1.7) + '>高度 1.7</option>' +
          '</select></div>' +
        '<div class="calc-result">BMR <b id="bBmr">—</b> 千卡<br>TDEE <b id="bTdee">—</b> 千卡<br>' +
          '<span class="tiny">TDEE = BMR × 活动系数</span></div>' +
      '</div>' +
      '<div class="calc-grid">' +
        '<div class="calc-card">' +
          '<h4>千焦千卡换算</h4>' +
          '<div class="tool-line"><span>千焦</span><input id="kJ" type="number" placeholder="0"></div>' +
          '<div class="tool-line"><span>千卡</span><input id="kCal" type="number" placeholder="0"></div>' +
          '<div class="calc-result">1 千卡 = 4.184 千焦</div>' +
        '</div>' +
        '<div class="calc-card">' +
          '<h4>体重单位换算</h4>' +
          '<div class="tool-line"><span>斤</span><input id="uJin" type="number" placeholder="0"></div>' +
          '<div class="tool-line"><span>公斤</span><input id="uKg" type="number" placeholder="0"></div>' +
          '<div class="tool-line"><span>磅</span><input id="uLb" type="number" placeholder="0"></div>' +
          '<div class="calc-result">1 公斤 = 2 斤 ≈ 2.2046 磅</div>' +
        '</div>' +
      '</div>' +
      '<div class="disclaimer">所有工具均为本地计算，不联网、不落库；结果仅供参考，不构成医疗或营养诊断建议。</div>';

    return shell('实用工具', body, {
      mount: function () {
        var calcBmi = function () {
          var h = num('tH');
          var w = num('tW');
          if (!h || !w || h < 50 || h > 250 || w < 10 || w > 400) {
            setText('tBmi', '—');
            setText('tBand', '填写后实时计算');
            return;
          }
          var bmi = w / Math.pow(h / 100, 2);
          setText('tBmi', bmi.toFixed(1));
          setText('tBand', '· ' + Store.bmiBand(Number(bmi.toFixed(1))));
        };
        on(document.getElementById('tH'), 'input', calcBmi);
        on(document.getElementById('tW'), 'input', calcBmi);

        var calcBmr = function () {
          var sexEl = document.getElementById('bSex');
          var actEl = document.getElementById('bAct');
          var age = num('bAge');
          var h = num('bH');
          var w = num('bW');
          var act = Number(actEl ? actEl.value : 1.3) || 1.3;
          if (!age || !h || !w || age < 10 || age > 100 || h < 50 || w < 10) {
            setText('bBmr', '—');
            setText('bTdee', '—');
            return;
          }
          var male = sexEl && sexEl.value === 'male';
          var bmr = 10 * w + 6.25 * h - 5 * age + (male ? 5 : -161);
          setText('bBmr', Math.round(bmr).toString());
          setText('bTdee', Math.round(bmr * act).toString());
        };
        ['bAge', 'bH', 'bW'].forEach(function (id) {
          on(document.getElementById(id), 'input', calcBmr);
        });
        on(document.getElementById('bSex'), 'change', calcBmr);
        on(document.getElementById('bAct'), 'change', calcBmr);

        var K = 4.184;
        on(document.getElementById('kJ'), 'input', function () {
          var v = num('kJ');
          if (!isFinite(v)) return setVal('kCal', '');
          setVal('kCal', v ? (v / K).toFixed(1) : '');
        });
        on(document.getElementById('kCal'), 'input', function () {
          var v = num('kCal');
          if (!isFinite(v)) return setVal('kJ', '');
          setVal('kJ', v ? (v * K).toFixed(1) : '');
        });

        var LB = 2.20462;
        on(document.getElementById('uJin'), 'input', function () {
          var v = num('uJin');
          if (!isFinite(v) || !v) { setVal('uKg', ''); setVal('uLb', ''); return; }
          var kg = v / 2;
          setVal('uKg', kg.toFixed(2));
          setVal('uLb', (kg * LB).toFixed(2));
        });
        on(document.getElementById('uKg'), 'input', function () {
          var v = num('uKg');
          if (!isFinite(v) || !v) { setVal('uJin', ''); setVal('uLb', ''); return; }
          setVal('uJin', (v * 2).toFixed(2));
          setVal('uLb', (v * LB).toFixed(2));
        });
        on(document.getElementById('uLb'), 'input', function () {
          var v = num('uLb');
          if (!isFinite(v) || !v) { setVal('uJin', ''); setVal('uKg', ''); return; }
          var kg = v / LB;
          setVal('uKg', kg.toFixed(2));
          setVal('uJin', (kg * 2).toFixed(2));
        });

        calcBmi();
        calcBmr();
      }
    });
  });

  /* ================= 演示控制台 ================= */

  var SCENARIOS = [
    { k: 'normal', label: '正常' },
    { k: 'fail', label: '识别失败' },
    { k: 'notfood', label: '不是食物' },
    { k: 'network', label: '没有网络' },
    { k: 'permission', label: '拒绝相机权限' }
  ];

  function scenarioLabel(k) {
    for (var i = 0; i < SCENARIOS.length; i++) { if (SCENARIOS[i].k === k) return SCENARIOS[i].label; }
    return k;
  }

  function curScenario() {
    var A = window.App;
    if (A && A.scenario) return A.scenario();
    return st().demoScenario || 'normal';
  }

  UI.register('demoConsole', function () {
    var s = st();
    var sc = curScenario();

    var p1 = '<div class="demo-panel">' +
      '<h5>① 异常场景</h5>' +
      '<p>切换后，AI 拍照页会按所选场景展示异常页（识别失败 / 不是食物 / 没有网络 / 权限）。</p>' +
      '<div class="chips">' + SCENARIOS.map(function (x) {
        return '<button class="chip ' + (sc === x.k ? 'on' : '') + '"' +
          A('me.demoScenario', x.k) + '>' + x.label + '</button>';
      }).join('') + '</div>' +
      '<div class="tiny" style="margin-top:9px">当前值：<b>' + e(sc) + '</b>（' + e(scenarioLabel(sc)) + '）</div>' +
      '</div>';

    var p4 = '<div class="demo-panel">' +
      '<h5>④ 重置演示数据</h5>' +
      '<p>清空本机 localStorage，回到隐私政策弹窗与登录流程。</p>' +
      '<button class="btn sm danger-ghost" data-act="me.demoReset">重置全部数据</button>' +
      '</div>';

    var jumps = [
      { r: 'home', label: '首页' },
      { r: 'camera', label: '相机' },
      { r: 'results', label: '结果页' },
      { r: 'advice', label: '建议页' },
      { r: 'share', label: '分享页' }
    ];

    var p5 = '<div class="demo-panel">' +
      '<h5>⑤ 快捷跳转</h5>' +
      '<p>直接进入关键页面，便于演示讲解。</p>' +
      '<div class="chips">' + jumps.map(function (j) {
        return '<button class="chip ghost" data-act="me.demoGo" data-v="' + j.r + '">' + j.label + '</button>';
      }).join('') + '</div>' +
      '</div>';

    var body = '<div class="info-note" style="display:block;margin-bottom:6px">' +
      '以下开关只影响本机演示数据，用于向评审展示边界流程。</div>' +
      p1 + p4 + p5 +
      '<div class="me-foot">当前登录：' + e((s.user || {}).nickname || '吃饭的人') +
      ' · 场景 ' + e(sc) + '</div>';

    return shell('演示控制台', body, {});
  });

  UI.action('me.demoScenario', function (v) {
    var A = window.App;
    if (A && A.setScenario) A.setScenario(v);
    else { st().demoScenario = v; Store.save(); }
    UI.refresh();
    UI.toast('已切换到：' + scenarioLabel(v));
  });



  UI.action('me.demoReset', function () {
    UI.confirm({
      title: '重置全部演示数据？',
      text: '将清空本机保存的档案、记录、会员与设置，并回到隐私政策弹窗。此操作不可恢复。',
      ok: '重置', danger: true
    }).then(function (yes) {
      if (!yes) return;
      if (window.App && window.App.resetDemo) { window.App.resetDemo(); return; }
      Store.reset();
      UI.go('home', {}, { root: true });
    });
  });

  UI.action('me.demoGo', function (v) {
    if (!v) return;
    if (v === 'home') { UI.go('home', {}, { root: true }); return; }
    UI.go(v, {});
  });

})();
