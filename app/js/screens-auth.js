/* ============================================================
   登录 / 注册、新用户建档
   ============================================================ */
(function () {
  'use strict';

  /* ---------------- 登录草稿 ---------------- */
  let login = { mode: 'login', phone: '', password: '', code: '', agreed: false, sent: false, showPwd: false, err: '', errField: '' };
  let cdTimer = null;

  const DOC_LINK = (doc, text) => '<a href="#" class="link" data-act="auth.doc" data-v="' + doc + '">' + text + '</a>';

  function stopCd() {
    if (cdTimer) { clearInterval(cdTimer); cdTimer = null; }
  }

  function phoneValid() { return /^1\d{10}$/.test(login.phone); }
  function codeValid() { return /^\d{6}$/.test(login.code); }

  function afterLogin(phone) {
    const S = Store.state;
    S.loggedIn = true;
    S.guest = false;
    S.privacyAgreed = true;
    if (phone) S.user.phone = phone;
    Store.save();
    if (!S.profile) UI.go('onboarding', { step: 1 }, { root: true });
    else UI.go('home', {}, { root: true });
  }

  function pwdValid() { return /^(?=.*[A-Za-z])(?=.*\d).{6,32}$/.test(login.password); }

  UI.register('login', function (params) {
    const isLogin = login.mode !== 'register';
    const modeText = isLogin ? '登录' : '注册';
    const canSubmit = isLogin
      ? (phoneValid() && pwdValid() && login.agreed)
      : (phoneValid() && pwdValid() && codeValid() && login.agreed);

    const err = (f) => login.err && login.errField === f
      ? '<div class="form-error">' + UI.esc(login.err) + '</div>' : '';

    // 账号
    const accountField =
      '<div class="field">' +
        '<label class="form-label">账号</label>' +
        '<div class="phone-input">' +
          '<span class="prefix">+86</span>' +
          '<input id="lgPhone" type="tel" inputmode="numeric" maxlength="11" autocomplete="username" placeholder="请输入 11 位手机号" value="' + UI.esc(login.phone) + '" />' +
        '</div>' +
        err('phone') +
      '</div>';

    // 密码
    const passwordField =
      '<div class="field">' +
        '<label class="form-label">密码</label>' +
        '<div class="phone-input">' +
          '<input id="lgPwd" type="' + (login.showPwd ? 'text' : 'password') + '" maxlength="32" autocomplete="' + (isLogin ? 'current-password' : 'new-password') + '" placeholder="6–32 位，需含字母和数字" value="' + UI.esc(login.password) + '" />' +
          '<button class="pwd-eye" data-act="auth.showPwd" aria-label="显示或隐藏密码">' + (login.showPwd ? '隐藏' : '显示') + '</button>' +
        '</div>' +
        err('password') +
      '</div>';

    // 验证码（只在注册时出现）
    const codeField =
      '<div class="field">' +
        '<label class="form-label">验证码</label>' +
        '<div class="code-row">' +
          '<input class="input" id="lgCode" type="tel" inputmode="numeric" maxlength="6" placeholder="6 位验证码" value="' + UI.esc(login.code) + '" />' +
          '<button class="btn soft" id="lgSend" data-act="auth.sendCode">获取验证码</button>' +
        '</div>' +
        err('code') +
      '</div>';

    return {
      tabs: false,
      dark: true,
      html:
        '<div class="screen bleed">' +
          '<div class="scroll no-tab flush" style="padding-bottom:20px">' +
            '<div class="login-hero" style="padding-top:60px">' +
              '<div class="logo-mark">' + UI.icon('flame', 26) + '</div>' +
              '<h1>' + UI.esc(DATA.APP_NAME) + '</h1>' +
              '<p>' + (isLogin ? '随便嚼两口，随便聊聊' : '一分钟认识一下，以后有人陪你吃饭') + '</p>' +
            '</div>' +
            '<div class="login-body">' +
              '<div class="seg auth-mode" style="margin-bottom:18px">' +
                '<button class="' + (isLogin ? 'on' : '') + '" data-act="auth.mode" data-v="login">登录</button>' +
                '<button class="' + (isLogin ? '' : 'on') + '" data-act="auth.mode" data-v="register">注册</button>' +
              '</div>' +
              '<div class="auth-mode-hint">' + (isLogin ? '使用账号和密码登录' : '注册需要账号、设置密码，并完成验证码') + '</div>' +
              accountField +
              passwordField +
              (isLogin ? '' : codeField) +
              '<div class="agree-row" data-act="auth.toggleAgree">' +
                '<span class="checkbox ' + (login.agreed ? 'on' : '') + '">' +
                  (login.agreed ? UI.icon('check', 13) : '') + '</span>' +
                '<span>我已阅读并同意 ' + DOC_LINK('terms', '《用户服务协议》') + ' 与 ' + DOC_LINK('privacy', '《隐私政策》') + '</span>' +
              '</div>' +
              '<button class="btn primary block ' + (canSubmit ? '' : 'disabled') + '" data-act="auth.login">' + modeText + '</button>' +
              '<div class="auth-switch">' +
                (isLogin ? '还没有账号？' : '已有账号？') +
                '<a href="#" class="link" data-act="auth.mode" data-v="' + (isLogin ? 'register' : 'login') + '">' +
                  (isLogin ? '立即注册' : '去登录') + '</a>' +
              '</div>' +
              '<div class="demo-note">' +
                '<b>演示说明</b><br>' +
                (isLogin
                  ? '点下方按钮可直接用演示账号 13800000001 进入，数据只保存在本机浏览器。'
                  : '注册需要账号、密码和验证码；验证码填完后点下方按钮即可。') +
                '<div style="margin-top:8px"><button class="btn xs soft" data-act="auth.fill">一键进入演示账号</button></div>' +
                '<div style="margin-top:8px"><button class="btn xs ghost" data-act="app.guest">先逛逛，不登录（游客模式）</button></div>' +
              '</div>' +
            '</div>' +
          '</div>' +
        '</div>',
      mount: function () {
        stopCd();
        if (login.sent) startCountdown(0);
        const p = document.getElementById('lgPhone');
        const w = document.getElementById('lgPwd');
        const c = document.getElementById('lgCode');
        if (p) p.addEventListener('input', function () {
          login.phone = this.value.replace(/\D/g, '').slice(0, 11);
          if (login.errField === 'phone') login.err = '';
        });
        if (w) w.addEventListener('input', function () {
          login.password = this.value.slice(0, 32);
          if (login.errField === 'password') login.err = '';
        });
        if (c) c.addEventListener('input', function () {
          login.code = this.value.replace(/\D/g, '').slice(0, 6);
          if (login.errField === 'code') login.err = '';
        });
      }
    };
  });

  function startCountdown(from) {
    stopCd();
    let n = from == null ? 60 : from;
    const btn = document.getElementById('lgSend');
    if (!btn) return;
    const tick = () => {
      const el = document.getElementById('lgSend');
      if (!el) { stopCd(); return; }
      if (n <= 0) {
        el.textContent = '重新获取';
        el.classList.remove('disabled');
        stopCd();
        return;
      }
      el.textContent = n + ' 秒后重发';
      el.classList.add('disabled');
      n--;
    };
    tick();
    cdTimer = setInterval(tick, 1000);
  }

  UI.action('auth.doc', function (v) {
    App.openDoc(v, '');
  });
  UI.action('auth.mode', function (v) {
    login.mode = v === 'register' ? 'register' : 'login';
    login.err = '';
    login.errField = '';
    if (login.mode === 'register') { login.code = ''; login.sent = false; stopCd(); }
    UI.refresh();
  });
  UI.action('auth.showPwd', function () {
    login.showPwd = !login.showPwd;
    UI.refresh();
  });
  UI.action('auth.toggleAgree', function () {
    login.agreed = !login.agreed;
    login.err = '';
    UI.refresh();
  });
  UI.action('auth.fill', function () {
    // 演示账号一键直接进入：跳过表单校验与本机建档，直接看到完整首页
    const S = Store.state;
    login.mode = 'login';
    login.phone = '13800000001';
    login.password = 'Sx123456';
    login.agreed = true;
    login.err = '';
    login.errField = '';
    S.loggedIn = true;
    S.guest = false;
    S.privacyAgreed = true;
    S.user.phone = '13800000001';
    if (!S.profile) {
      S.profile = Store.ensureProfileDefaults({
        gender: 'female', birth: '1995-06-12', height: 165, weight: 60,
        targetWeight: 55, speed: 0.5, activity: 1.3
      });
      S.budget = Store.calcBudget(S.profile);
      Store.seedForProfile();
    }
    Store.save();
    UI.closeLayer();
    UI.toast('已进入演示账号');
    UI.go('home', {}, { root: true });
  });
  UI.action('auth.sendCode', function () {
    // 先同步输入框的值（UI.refresh 会重绘表单，不能依赖旧草稿）
    const pEl = document.getElementById('lgPhone');
    if (pEl && pEl.value) login.phone = pEl.value.trim();
    if (!phoneValid()) {
      login.err = '请输入正确的 11 位手机号';
      login.errField = 'phone';
      UI.refresh();
      return;
    }
    login.sent = true;
    login.err = '';
    login.errField = '';
    if (window.API && API.enabled && !Store.state.guest) {
      API.sendCode(login.phone).then(r => {
        if (!r.ok) { UI.toast(r.message || '发送失败，请稍后重试'); return; }
        const code = r.devCode || '';
        if (code) {
          // 开发模式：服务端直接下发验证码，填进输入框并同步到草稿
          login.code = code;
          const el = document.getElementById('lgCode');
          if (el) { el.value = code; el.focus(); }
          UI.toast('验证码已发送：' + code);
        } else {
          UI.toast('验证码已发送');
        }
        startCountdown(60);
      });
      return;
    }
    UI.refresh();
    UI.toast('验证码已发送（演示：任意 6 位均可）');
  });
  /** 登录成功后统一处理 */
  function onAuthSuccess(phone) {
    login.code = '';
    login.password = '';
    const S = Store.state;
    S.guest = false;
    if (S.profile && S.budget) { S.loggedIn = true; S.privacyAgreed = true; Store.save(); UI.go('home', {}, { root: true }); }
    else afterLogin(phone);
  }

  /** 从输入框取最新值（UI.refresh 会重绘，不能只靠草稿） */
  function syncInputs() {
    const elPhone = document.getElementById('lgPhone');
    const elPwd = document.getElementById('lgPwd');
    const elCode = document.getElementById('lgCode');
    if (elPhone && elPhone.value) login.phone = elPhone.value.trim();
    if (elPwd && elPwd.value) login.password = elPwd.value;
    if (elCode && elCode.value) login.code = elCode.value.trim();
  }

  function submitLogin() {
    syncInputs();
    const isLogin = login.mode !== 'register';

    if (!phoneValid()) {
      login.err = '请输入正确的 11 位手机号'; login.errField = 'phone'; UI.refresh(); return;
    }
    if (!pwdValid()) {
      login.err = login.password.length < 6 ? '密码至少 6 位' : '密码需同时包含字母和数字';
      login.errField = 'password'; UI.refresh(); return;
    }
    if (!isLogin && !codeValid()) {
      login.err = '请输入 6 位验证码'; login.errField = 'code'; UI.refresh(); return;
    }
    if (!login.agreed) {
      UI.toast('请先阅读并同意协议');
      return;
    }
    stopCd();

    const offline = !(window.API && API.enabled && !Store.state.guest);
    if (offline) {
      UI.toast(isLogin ? '登录成功（本地演示）' : '注册成功（本地演示）');
      onAuthSuccess(login.phone);
      return;
    }

    if (isLogin) {
      UI.toast('正在登录…');
      API.loginWithPassword(login.phone, login.password).then(r => {
        if (!r.ok) {
          login.err = r.message || '登录失败，请重试';
          login.errField = /密码/.test(login.err) ? 'password' : 'phone';
          UI.refresh();
          return;
        }
        UI.toast('登录成功');
        onAuthSuccess(login.phone);
      });
      return;
    }

    UI.toast('正在注册…');
    API.register(login.phone, login.password, login.code).then(r => {
      if (!r.ok) {
        login.err = r.message || '注册失败，请重试';
        login.errField = /验证码/.test(login.err) ? 'code' : (/密码/.test(login.err) ? 'password' : 'phone');
        UI.refresh();
        return;
      }
      UI.toast('注册成功');
      onAuthSuccess(login.phone);
    });
  }
  UI.action('auth.login', function () { submitLogin(); });
  UI.action('auth.oauth', function (v) {
    if (!login.agreed) {
      login.agreed = true;
    }
    UI.toast(v === 'wechat' ? '微信授权成功（模拟）' : 'Apple 登录成功（模拟）');
    afterLogin('');
  });

  /* ---------------- 新用户建档 ---------------- */
  const DEFAULT_ONB = {
    step: 1, gender: '', birth: '1995-06-12', height: 165, weight: 60,
    targetWeight: 55, speed: 0.5, activity: 1.3, prefs: [], allergens: [], dislikes: []
  };

  function onb() {
    const S = Store.state;
    if (!S.onboarding) S.onboarding = Object.assign({}, DEFAULT_ONB);
    return S.onboarding;
  }
  function saveOnb() {
    Store.save();
  }

  const PREFS = ['清淡', '重口', '偏辣', '偏甜', '素食', '清真', '低碳水', '高蛋白'];
  const ALLERGENS = ['花生', '坚果', '海鲜', '乳制品', '鸡蛋', '麸质', '大豆'];
  const DISLIKES = ['猪肉', '牛肉', '羊肉', '内脏', '香菜', '葱蒜'];
  const SPEEDS = [
    { v: 0.25, name: '慢', sub: '0.25 kg / 周' },
    { v: 0.5, name: '标准', sub: '0.5 kg / 周' },
    { v: 0.75, name: '快', sub: '0.75 kg / 周' }
  ];

  function multiChips(field, list) {
    const o = onb();
    return '<div class="chips">' + list.map(t => {
      const on = (o[field] || []).indexOf(t) >= 0;
      return '<button class="chip ' + (on ? 'on' : '') + '" data-act="auth.multi" data-v="' + field + '|' + t + '">' +
        UI.esc(t) + (on ? ' ' + UI.icon('check', 12) : '') + '</button>';
    }).join('') + '</div>';
  }

  function budgetPreview() {
    const o = onb();
    const b = Store.calcBudget({
      gender: o.gender || 'female', birth: o.birth, height: o.height,
      weight: o.weight, targetWeight: o.targetWeight, speed: o.speed, activity: o.activity
    });
    if (!b) return '';
    return '<div class="budget-preview">' +
      '<div class="bp-label">每天大概吃这么多就挺舒服</div>' +
      '<div class="bp-num">' + UI.fmtInt(b.budget) + ' <span>千卡 / 天</span></div>' +
      '<div class="bp-macros">' +
        '<span>蛋白质 ' + b.protein + ' g</span>' +
        '<span>碳水 ' + b.carb + ' g</span>' +
        '<span>脂肪 ' + b.fat + ' g</span>' +
      '</div>' +
      '<div class="bp-macros" style="margin-top:6px;opacity:.75">' +
        '<span>BMR ' + UI.fmtInt(b.bmr) + '</span>' +
        '<span>TDEE ' + UI.fmtInt(b.tdee) + '</span>' +
        '<span>留白 ' + UI.fmtInt(b.deficit) + '</span>' +
      '</div>' +
      (b.capped ? '<div class="tiny" style="color:#ffe0a8;margin-top:8px">节奏加快了，我按更舒服的方式帮你算。</div>' : '') +
      (b.floorApplied ? '<div class="tiny" style="color:#ffe0a8;margin-top:8px">已按安全下限计算，避免热量过低。</div>' : '') +
      '</div>';
  }

  function stepHtml() {
    const o = onb();
    const age = Store.ageFromBirth(o.birth);
    if (o.step === 1) {
      return '' +
        '<div class="onb-step">第 1 步 / 共 3 步</div>' +
        '<div class="onb-title">先认识一下你</div>' +
        '<div class="onb-sub">这些只用来帮你算出一天大概吃多少，不做打分。</div>' +
        '<label class="form-label">性别</label>' +
        '<div class="gender-grid">' +
          '<button class="choice-card ' + (o.gender === 'male' ? 'on' : '') + '" data-act="auth.gender" data-v="male">' +
            '<div class="ic">🙋‍♂️</div><b>男</b><span>生理性别</span></button>' +
          '<button class="choice-card ' + (o.gender === 'female' ? 'on' : '') + '" data-act="auth.gender" data-v="female">' +
            '<div class="ic">🙋‍♀️</div><b>女</b><span>生理性别</span></button>' +
        '</div>' +
        '<div class="field">' +
          '<label class="form-label">生日</label>' +
          '<input class="input" id="onbBirth" type="date" value="' + UI.esc(o.birth) + '" max="' + Store.dateKey() + '" />' +
          '<div class="form-hint">当前年龄 ' + age + ' 岁' +
            (age < 12 ? ' · 年龄小于 12 岁，请在监护人指导下使用' : '') +
            (age > 80 ? ' · 已超过 80 岁，建议咨询专业人员' : '') + '</div>' +
        '</div>';
    }
    if (o.step === 2) {
      const minor = age < 18;
      return '' +
        '<div class="onb-step">第 2 步 / 共 3 步</div>' +
        '<div class="onb-title">身体数据</div>' +
        '<div class="onb-sub">随便填个大概就行，随时能改，数字不是考核。</div>' +
        '<div class="field"><label class="form-label">身高（cm）</label>' +
          '<div class="num-stepper">' +
            '<button class="step-btn" data-act="auth.step" data-v="height|-1">' + UI.icon('minus', 18) + '</button>' +
            '<input class="input" id="onbHeight" type="number" inputmode="decimal" value="' + o.height + '" />' +
            '<button class="step-btn" data-act="auth.step" data-v="height|1">' + UI.icon('plus', 18) + '</button>' +
          '</div><div class="form-hint">100–250 cm</div></div>' +
        '<div class="field"><label class="form-label">当前体重（kg）</label>' +
          '<div class="num-stepper">' +
            '<button class="step-btn" data-act="auth.step" data-v="weight|-0.5">' + UI.icon('minus', 18) + '</button>' +
            '<input class="input" id="onbWeight" type="number" inputmode="decimal" value="' + o.weight + '" />' +
            '<button class="step-btn" data-act="auth.step" data-v="weight|0.5">' + UI.icon('plus', 18) + '</button>' +
          '</div><div class="form-hint">30–300 kg</div></div>' +
        '<div class="field"><label class="form-label">目标体重（kg）</label>' +
          '<div class="num-stepper">' +
            '<button class="step-btn" data-act="auth.step" data-v="targetWeight|-0.5">' + UI.icon('minus', 18) + '</button>' +
            '<input class="input" id="onbTarget" type="number" inputmode="decimal" value="' + o.targetWeight + '" />' +
            '<button class="step-btn" data-act="auth.step" data-v="targetWeight|0.5">' + UI.icon('plus', 18) + '</button>' +
          '</div><div class="form-hint">需比当前体重低 0.5 kg 以上</div></div>' +
        '<div class="field"><label class="form-label">节奏</label>' +
          '<div class="seg">' + SPEEDS.map(s =>
            '<button class="' + (Number(o.speed) === s.v ? 'on' : '') + '" data-act="auth.speed" data-v="' + s.v + '">' +
            s.name + '</button>').join('') + '</div>' +
          '<div class="form-hint">' + (minor
            ? '未成年人请选择「慢」，并建议在监护人指导下使用。'
            : '慢慢来，选最舒服的那个；留出来的量不会超过总消耗的 30%。') + '</div>' +
        '</div>' +
        budgetPreview();
    }
    return '' +
      '<div class="onb-step">第 3 步 / 共 3 步</div>' +
      '<div class="onb-title">饮食偏好</div>' +
      '<div class="onb-sub">可跳过。填了之后 AI 建议会避开过敏原与忌口。</div>' +
      '<label class="form-label">饮食偏好</label>' + multiChips('prefs', PREFS) +
      '<div style="height:16px"></div>' +
      '<label class="form-label">过敏原</label>' + multiChips('allergens', ALLERGENS) +
      '<div class="form-hint">命中过敏原时，建议中会主动规避并提示。</div>' +
      '<div style="height:16px"></div>' +
      '<label class="form-label">忌口</label>' + multiChips('dislikes', DISLIKES) +
      '<div class="info-note" style="margin-top:16px">本产品提供健康管理辅助功能，不构成医疗、营养或诊断建议。孕期、哺乳期或有慢性疾病者请先咨询医生。</div>';
  }

  UI.register('onboarding', function (params) {
    const o = onb();
    if (params && params.step) o.step = Number(params.step);
    const isLast = o.step === 3;
    return {
      tabs: false,
      html:
        '<div class="screen" style="padding-top:0">' +
          '<div class="onb">' +
            '<div class="onb-head">' +
              '<div class="between">' +
                '<div class="row" style="gap:2px">' +
                  (o.step > 1 ? '<button class="icon-btn" data-act="auth.prevStep">' + UI.icon('back', 22) + '</button>'
                              : '<span style="width:42px"></span>') +
                  '<span class="onb-step">新用户建档</span>' +
                '</div>' +
                (isLast ? '<button class="text-btn" data-act="auth.finish">跳过</button>' : '<span style="width:42px"></span>') +
              '</div>' +
              '<div class="onb-progress">' +
                [1, 2, 3].map(i => '<i class="' + (i <= o.step ? 'on' : '') + '"></i>').join('') +
              '</div>' +
            '</div>' +
            '<div class="onb-body">' + stepHtml() + '</div>' +
            '<div class="onb-foot">' +
              '<button class="btn primary block" data-act="auth.next">' +
                (isLast ? '完成建档' : '下一步') + '</button>' +
            '</div>' +
          '</div>' +
        '</div>',
      mount: function () {
        const bind = (id, key, parser) => {
          const el = document.getElementById(id);
          if (!el) return;
          el.addEventListener('input', function () {
            const v = parser ? parser(this.value) : this.value;
            onb()[key] = v;
            saveOnb();
            if (key === 'height' || key === 'weight' || key === 'targetWeight' || key === 'birth') {
              const box = document.querySelector('.budget-preview');
              if (box) {
                const wrap = document.createElement('div');
                wrap.innerHTML = budgetPreview();
                box.replaceWith(wrap.firstElementChild);
              }
              if (key === 'birth') {
                const hint = document.querySelector('.onb-body .form-hint');
                if (hint) hint.textContent = '当前年龄 ' + Store.ageFromBirth(onb().birth) + ' 岁';
              }
            }
          });
        };
        bind('onbBirth', 'birth');
        bind('onbHeight', 'height', Number);
        bind('onbWeight', 'weight', Number);
        bind('onbTarget', 'targetWeight', Number);
      }
    };
  });

  UI.action('auth.gender', function (v) {
    onb().gender = v; saveOnb(); UI.refresh();
  });
  UI.action('auth.speed', function (v) {
    const o = onb();
    o.speed = Number(v);
    saveOnb(); UI.refresh();
  });
  UI.action('auth.step', function (v) {
    const p = String(v).split('|');
    const o = onb();
    const key = p[0], d = Number(p[1]);
    let val = Number(o[key] || 0) + d;
    if (key === 'height') val = Math.min(250, Math.max(100, val));
    else val = Math.min(300, Math.max(30, val));
    o[key] = Math.round(val * 10) / 10;
    saveOnb(); UI.refresh();
  });
  UI.action('auth.multi', function (v) {
    const p = String(v).split('|');
    const field = p[0], text = p[1];
    const o = onb();
    o[field] = o[field] || [];
    const i = o[field].indexOf(text);
    if (i >= 0) o[field].splice(i, 1); else o[field].push(text);
    saveOnb(); UI.refresh();
  });
  UI.action('auth.prevStep', function () {
    const o = onb();
    o.step = Math.max(1, o.step - 1);
    saveOnb(); UI.go('onboarding', { step: o.step }, { root: true, keepScroll: true });
  });
  UI.action('auth.next', function () {
    const o = onb();
    if (o.step === 1) {
      if (!o.gender) { UI.toast('请选择性别'); return; }
      if (!o.birth) { UI.toast('请选择生日'); return; }
      if (o.birth > Store.dateKey()) { UI.toast('生日不能晚于今天'); return; }
      o.step = 2; saveOnb();
      UI.go('onboarding', { step: 2 }, { root: true, keepScroll: true });
      return;
    }
    if (o.step === 2) {
      if (!(o.height >= 100 && o.height <= 250)) { UI.toast('请输入 100–250 cm 之间的身高'); return; }
      if (!(o.weight >= 30 && o.weight <= 300)) { UI.toast('请输入 30–300 kg 之间的体重'); return; }
      if (!(Number(o.targetWeight) < Number(o.weight) - 0.5)) {
        UI.toast('目标体重需比当前体重低 0.5 kg 以上');
        return;
      }
      if (Store.ageFromBirth(o.birth) < 18) o.speed = 0.25;
      o.step = 3; saveOnb();
      UI.go('onboarding', { step: 3 }, { root: true, keepScroll: true });
      return;
    }
    finishOnb();
  });
  UI.action('auth.finish', function () {
    finishOnb();
  });

  function finishOnb() {
    const o = onb();
    if (!o.gender || !o.birth || !o.height || !o.weight) {
      o.step = 1;
      saveOnb();
      UI.go('onboarding', { step: 1 }, { root: true });
      UI.toast('请先完成前两步');
      return;
    }
    const b = Store.calcBudget({
      gender: o.gender, birth: o.birth, height: o.height, weight: o.weight,
      targetWeight: o.targetWeight, speed: o.speed, activity: o.activity
    });
    Store.finishOnboarding({
      gender: o.gender, birth: o.birth, height: Number(o.height), weight: Number(o.weight),
      targetWeight: Number(o.targetWeight), speed: Number(o.speed), activity: Number(o.activity),
      prefs: o.prefs || [], allergens: o.allergens || [], dislikes: o.dislikes || []
    });
    Store.state.onboarding = null;
    Store.save();
    // 建档完成：立即把档案与初始记录推到服务端（不等防抖，避免用户马上关页丢数据）
    if (window.API && API.enabled && API.token) {
      API.syncNow().then(() => API.pushLocalData()).catch(() => {});
    }
    UI.toast('好啦，以后吃饭有我陪着');
    UI.go('home', {}, { root: true });
  }
})();
