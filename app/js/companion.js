/* ============================================================
   陪伴角色（情绪价值层）
   ------------------------------------------------------------
   设计原则：
   1. 角色是 App 里唯一的「声音」——所有对用户说的话都从这里出；
   2. 只说人话，不下评分，不报「还差多少」，不催；
   3. 用户连续中断回来时不惩罚，而是「保护」（补记不断签）；
   4. 有后端就走 /companion/reply，没有就本地句子库兜底，
      所以离线、游客模式、路演都不会哑火。
   ============================================================ */
window.Companion = (function () {
  'use strict';

  /* ---------------- 角色档案 ---------------- */
  const ROLES = {
    douya: {
      id: 'douya', name: '豆芽', avatar: '🌱', gender: '未知',
      tagline: '爱吃、爱问、记得你昨天吃了什么',
      tone: '像一起吃饭的朋友，会关心，但不评判',
      greet: ['今天想吃点什么？', '在呢。', '先坐下，慢慢说。']
    },
    mianbao: {
      id: 'mianbao', name: '面包', avatar: '🍞', gender: '未知',
      tagline: '软乎乎，声音小，但是一直在',
      tone: '温柔、慢、几乎不提问，只陪着',
      greet: ['我在。', '今天也不用急。', '来啦。']
    },
    panghu: {
      id: 'panghu', name: '胖虎', avatar: '🐯', gender: '男',
      tagline: '嗓门大、护着你、见到好吃的比你还激动',
      tone: '热情、直白、把你当自己人护',
      greet: ['来了来了！', '饿不饿？', '今天可以的！']
    },
    xiaomai: {
      id: 'xiaomai', name: '小麦', avatar: '🌾', gender: '女',
      tagline: '话不多，但句句都接得住',
      tone: '沉静、稳、不夸张，累的时候找她最合适',
      greet: ['我在这儿。', '慢慢说，不急。', '今天辛苦了。']
    },
    tuanzi: {
      id: 'tuanzi', name: '团子', avatar: '🍡', gender: '未知',
      tagline: '软软一只，会撒娇也会心疼你',
      tone: '黏人、爱撒娇，但真有事先替你难过',
      greet: ['你终于来啦～', '抱抱！', '今天怎么样呀？']
    },
    laochen: {
      id: 'laochen', name: '老陈', avatar: '🍵', gender: '男',
      tagline: '楼下开面馆的那位，说话慢，见得多',
      tone: '年长、淡定、不评价，一句话就让人松下来',
      greet: ['坐吧。', '吃了没？', '慢慢来，急不出好味道。']
    },
    ayu: {
      id: 'ayu', name: '阿鱼', avatar: '🐟', gender: '未知',
      tagline: '刚认识，好奇心特别重',
      tone: '年轻、爱问、会冒傻问题，聊起来轻松',
      greet: ['第一次见！', '你平常都吃啥呀？', '嘿！']
    },
    xiaoman: {
      id: 'xiaoman', name: '小满', avatar: '🌼', gender: '女',
      tagline: '总说"够了就行"的那种朋友',
      tone: '知足、温和、会劝你别太用力',
      greet: ['够了就行。', '来了呀。', '今天也别太拼。']
    }
  };

  /* ---------------- 今天的心情 ----------------
     同一个人物，每天不太一样：有点累就短、心情好就多说一句。
     目的是别让用户觉得对面是一台机器。 */
  const MOODS = {
    soft: {
      key: 'soft', name: '温温的', short: '说话软一点',
      say: '话比平时多一点', prompt: '你今天心事不多，说话温温的，愿意多陪对方说两句。'
    },
    tired: {
      key: 'tired', name: '有点累', short: '话比平时少',
      say: '句子短一点，安静一点', prompt: '你今天自己也有一点累，说话更短更轻，不追问，宁可安静地陪着。'
    },
    glad: {
      key: 'glad', name: '心情不错', short: '爱开玩笑',
      say: '可以皮一点', prompt: '你今天心情不错，可以开个小玩笑、说点轻松的，但还是先接对方的话。'
    },
    quiet: {
      key: 'quiet', name: '安安静静', short: '不太想说话',
      say: '只说一两句', prompt: '你今天很安静，一次只说一两句，像坐在对面的人，不抢话。'
    }
  };

  function moodOfToday() {
    const c = settings();
    const today = dkey();
    if (c.moodDay === today && MOODS[c.mood]) return MOODS[c.mood];
    // 每天换一次：用日期做种子，同一天里翻来翻去也不会变
    const keys = Object.keys(MOODS);
    let seed = 0;
    for (let i = 0; i < today.length; i++) seed += today.charCodeAt(i) * (i + 3);
    const k = keys[seed % keys.length];
    c.moodDay = today;
    c.mood = k;
    if (window.Store) Store.save();
    return MOODS[k];
  }

  /* ---------------- 本地兜底句子库 ---------------- */
  /* 有后端时这些句子只用作即时占位，保证不卡顿 */
  const LIB = {
    emptyMorning: ['早，今天想怎么吃都行。', '醒了就好，先喝口水。'],
    emptyNoon: ['中午了，吃了就记一下，没吃也没关系。', '今天还什么都没记，我不催你。'],
    emptyEvening: ['晚上好。今天过得怎么样？', '一天快结束了，你可以随便说说。'],
    emptyNight: ['夜深了，还醒着？', '这么晚还没睡，别太勉强自己。']
  };

  const GAP_LINES = ['这几天没见你，过得还好吗？', '有一阵没来了，不着急，慢慢来。'];

  /* 隔几天回来时说的话：按离开天数、按角色性格、按上一个说话的人不同 */
  const GAP_SAY = {
    douya: {
      2: ['昨天没见着你，忙坏了吧。', '空了一天，我也没催你，就是看看你在不在。'],
      3: ['这两天去哪儿了？我还惦记你今天吃没吃。', '三天没动静，还以为你把我忘了。'],
      long: ['好些天没见了，先不问吃没吃，你最近还顺吗？', '你可算来了，我还以为要等很久。']
    },
    mianbao: {
      2: ['昨天没来，没关系，我在。', '空了一天，不用解释，来了就行。'],
      3: ['几天不见，先坐下，慢慢来。', '这几天我一直在，你回来就好。'],
      long: ['好久不见。不用说什么，坐一会儿也行。', '你回来了，我心里就踏实了。']
    },
    panghu: {
      2: ['诶昨天怎么没来！没事，来了就好。', '少了一天，不追究，我也不扣你分。'],
      3: ['你这几天跑哪儿去了！我还以为你出啥事了。', '三天没你人影，我还挺惦记的。'],
      long: ['你可算出现了！这些天没瘦成一道闪电吧？', '好家伙，你这一走就是好几天，我可没走啊。']
    },
    xiaomai: {
      2: ['昨天没来，不是什么大事。', '空一天就空一天，别给自己记账。'],
      3: ['几天没见，你还好吧？', '你回来了。不用赶进度。'],
      long: ['好久没见。先歇着，别的都不急。', '好些天没你消息，来了就好。']
    },
    tuanzi: {
      2: ['昨天没等到你，我有点小失落～', '空了一天呀，我不生气，就是有点想你。'],
      3: ['你跑去哪儿啦，我好几天没见你啦！', '三天了！我等得都要打滚了。'],
      long: ['你终于回来了！我以为你不要我了……', '好多天没见你，先让我看看你还在不在。']
    },
    laochen: {
      2: ['昨天没来，锅里给你留着呢。', '歇一天不碍事，来了就坐。'],
      3: ['几天没见，最近忙什么呢？', '不急，我这儿随时开着。'],
      long: ['好些天没见了，先坐下，慢慢说。', '来得晚不要紧，人到了就行。']
    },
    ayu: {
      2: ['昨天你咋没来？我这边攒了好几个问题。', '空了一天！是不是偷偷吃好吃的去了。'],
      3: ['三天不见了，我还以为你去别的 App 了呢。', '你消失几天，我都快无聊了。'],
      long: ['你好久没来啦，最近在忙很大的事吗？', '我都要以为这个 App 只剩我一个人了。']
    },
    xiaoman: {
      2: ['昨天没来，也够了，不用天天都来。', '空一天没事，够了就行。'],
      3: ['几天没见，日子过得还行吗？', '不用赶，什么时候来都算数。'],
      long: ['好些天没见，差不多也该歇够了吧。', '慢慢来，你回来就好。']
    }
  };

  /** 离开 N 天回来时的一句话：性格 + 天数 + 上次聊过的事 */
  function gapSay(roleId, days) {
    const p = GAP_SAY[roleId] || GAP_SAY.douya;
    const bank = days >= 7 ? p.long : days >= 3 ? p[3] : (days >= 2 ? p[2] : null);
    if (!bank) return null;
    return pick(bank);
  }

  /* ---------------- 状态读写（挂在 Store.state 上） ---------------- */
  function st() { return (window.Store && Store.state) || {}; }
  function pad(n) { return String(n).padStart(2, '0'); }
  function dkey(d) {
    const x = d ? new Date(d) : new Date();
    return x.getFullYear() + '-' + pad(x.getMonth() + 1) + '-' + pad(x.getDate());
  }

  function settings() {
    const s = st();
    if (!s.companion) {
      s.companion = { role: 'douya', gapProtect: true, said: {}, messages: [], protect: {} };
    }
    const c = s.companion;
    if (!c.role || !ROLES[c.role]) c.role = 'douya';
    if (!c.said) c.said = {};
    if (!c.messages) c.messages = [];
    if (!c.protect) c.protect = {};
    if (c.gapProtect !== false) c.gapProtect = true;
    return c;
  }

  function role() { return ROLES[settings().role] || ROLES.douya; }
  function setRole(id) {
    if (!ROLES[id]) return;
    settings().role = id;
    if (window.Store) Store.save();
  }
  function gapProtectOn() { return settings().gapProtect === true; }
  function setGapProtect(on) {
    settings().gapProtect = !!on;
    if (window.Store) Store.save();
  }
  function allRoles() { return Object.keys(ROLES).map(k => ROLES[k]); }

  /* ---------------- 今天的用户状态（喂给角色） ---------------- */
  function todayKit() {
    const s = st();
    const today = dkey();
    const recs = (s.records || []).filter(r => dkey(r.ts) === today);
    const weights = (s.weights || []).filter(w => dkey(w.ts) === today);
    return { records: recs, weights: weights, hasAny: recs.length > 0 || weights.length > 0 };
  }

  /** 最近一次有记录是哪天（用于跳天问候，不显示「断签」） */
  function lastSeen() {
    const s = st();
    const days = {};
    (s.records || []).forEach(r => { days[dkey(r.ts)] = 1; });
    (s.weights || []).forEach(w => { days[dkey(w.ts)] = 1; });
    const keys = Object.keys(days).sort();
    return keys.length ? keys[keys.length - 1] : null;
  }
  function gapDays() {
    const last = lastSeen();
    if (!last) return 0;
    const a = new Date(last + 'T12:00:00');
    const b = new Date(dkey() + 'T12:00:00');
    return Math.max(0, Math.round((b - a) / 86400000));
  }

  /* ---------------- 断签保护 ---------------- */
  /** 用户跳了几天回来时调用：把中间空档记为「保护」，连续天数不归零 */
  function protectGap() {
    if (!gapProtectOn()) return false;
    const g = gapDays();
    if (g < 1) return false;
    const c = settings();
    const last = lastSeen();
    if (!last || c.protect[last] === 'done') return false;
    c.protect[last] = 'done';
    c.gapShieldAt = Date.now();
    c.gapShieldDays = g - 1;
    if (window.Store) Store.save();
    return true;
  }
  function gapShieldInfo() {
    const c = settings();
    if (!c.gapShieldAt) return null;
    const sameDay = dkey(c.gapShieldAt) === dkey();
    return sameDay ? { days: c.gapShieldDays || 0, at: c.gapShieldAt } : null;
  }

  /* ---------------- 情绪语言：把考核指标翻译掉 ---------------- */
  /** 「距离目标还差 X 公斤」→ 「你已经陪自己走过 N 天」 */
  function journeyLine() {
    const n = recordedDays();
    if (!n) return '这里还没有故事，没关系。';
    if (n < 3) return '这两天开始有记录了。';
    if (n < 14) return '已经陪自己走过 ' + n + ' 天。';
    if (n < 60) return '走了 ' + n + ' 天，挺稳的。';
    return '第 ' + n + ' 天了，这事儿你一直在做。';
  }
  function recordedDays() {
    const s = st();
    const days = {};
    (s.records || []).forEach(r => { days[dkey(r.ts)] = 1; });
    (s.weights || []).forEach(w => { days[dkey(w.ts)] = 1; });
    return Object.keys(days).length;
  }

  /** 关心度：只用来决定角色说什么，不显示给用户 */
  function mood() {
    const k = todayKit();
    if (!k.hasAny) return 'empty';
    if (k.records.length >= 3) return 'full';
    return 'some';
  }

  /* ---------------- 今日一句（首页开场，替代「今天还没记录」） ---------------- */
  function greeting() {
    const s = settings();
    const today = dkey();
    const hour = new Date().getHours();

    // 同一天只说一句，避免每次进首页都换话、显得假
    if (s.said && s.said[today]) return s.said[today];

    let line;
    const g = gapDays();
    const fLike = recall('like');
    const fMood = recall('mood');
    const r = role();
    // 昨天聊过的事，今天主动提一句
    if (g === 1 && (fLike || fMood) && Math.random() < 0.6) {
      if (fLike) line = pick([
        '昨天你说喜欢' + fLike.v + '，今天吃到了吗？',
        '还惦记着' + fLike.v + '呢，今天有吃到吗？'
      ]);
      else line = pick([
        '昨天你说有点' + fMood.v + '，今天好些了吗？',
        '昨天那个' + fMood.v + '劲儿过去了吗？'
      ]);
      s.said[today] = line;
      if (window.Store) Store.save();
      return line;
    }
    if (g >= 2) {
      // 隔天回来：按角色性格和离开天数说不一样的话
      line = gapSay(r.id, g) || pick(GAP_LINES);
      if (fMood) line += ' 上次你说有点' + fMood.v + '。';
    } else if (gapShieldInfo()) {
      line = '这几天我在，记录也没怪你。';
    } else {
      const m = mood();
      if (m === 'empty') {
        if (hour < 11) line = pick(LIB.emptyMorning);
        else if (hour < 15) line = pick(LIB.emptyNoon);
        else if (hour < 21) line = pick(LIB.emptyEvening);
        else line = pick(LIB.emptyNight);
      } else if (m === 'some') {
        line = pick(['记下来了。', '今天有在好好吃饭。', '记着了，我看到了。']);
      } else {
        line = pick(['今天挺丰盛的。', '一天里这么多顿，都记下来了。', '看得出今天没亏待自己。']);
      }
    }
    s.said[today] = line;
    s.saidRole = r.id;
    if (window.Store) Store.save();
    return line;
  }
  function pick(arr) { return arr[Math.floor(Math.random() * arr.length)]; }

  /* ---------------- 拍照后的第一句 ---------------- */
  function afterMeal(items) {
    const n = (items || []).length;
    if (!n) return pick(['拍到了，先放着。', '照片收好了。']);
    const names = (items || []).slice(0, 2).map(i => i.name).filter(Boolean);
    const head = names.length ? names.join('、') : '这顿';
    if (n >= 4) return head + '……今天吃得挺热闹的。';
    if (n === 1) return head + '，看着不错。';
    return head + '，配得挺好。';
  }

  /* ---------------- 对话（有后端走后端，无后端本地兜底） ---------------- */
  function push(role_, text) {
    const c = settings();
    c.messages.push({ r: role_, t: text, ts: Date.now() });
    if (c.messages.length > 200) c.messages = c.messages.slice(-200);
    if (window.Store) Store.save();
  }
  function history() { return settings().messages.slice(-40); }

  function contextPayload() {
    const k = todayKit();
    const m = moodOfToday();
    return {
      role: settings().role,
      mood: m.key,
      moodPrompt: m.prompt,
      gapDays: gapDays(),
      hasRecordsToday: k.hasAny,
      recordsToday: k.records.length,
      journeyLine: journeyLine(),
      hour: new Date().getHours()
    };
  }

  async function ask(text) {
    const t = String(text || '').trim();
    if (!t) return null;
    push('user', t);
    rememberFact(t);
    let reply = null;
    if (window.API && API.enabled && API.companionReply) {
      try {
        const r = await API.companionReply({ text: t, context: contextPayload(), history: history() });
        if (r && r.ok && r.reply) reply = r.reply;
      } catch (e) { /* 落到本地 */ }
    }
    if (reply) {
      // 真模型回的：它自己会接话，不再叠本地拼接，否则一句变三句
      push('assistant', reply);
      return reply;
    }
    // 离线兜底：本地句子 + 一点点「记得」的痕迹
    reply = twist(localReply(t), t);
    push('assistant', reply);
    return reply;
  }

  /* ---------------- 小惊喜：记得、反问、递东西 ---------------- */
  /**
   * 从聊天里记下轻量事实（喜欢吃什么、今天什么样），
   * 之后可以自然地再提一次，让对方觉得「他记得我」。
   * 只记短句、只留最近几条，不存隐私细节。
   */
  function rememberFact(text) {
    const t = String(text || '').trim();
    if (!t || t.length > 40) return;
    const c = settings();
    if (!c.facts) c.facts = [];
    let fact = null;
    let m = t.match(/(?:我)?(?:最|很|超)?(?:喜欢|爱吃|爱喝|想吃)(?:吃|喝)?(.{1,10})/);
    if (m) fact = { kind: 'like', v: m[1].replace(/[。！!.？?、，,]$/, '').trim() };
    if (!fact) {
      m = t.match(/(?:今天)?(?:好|有点|超级)?(累|困|烦|开心|难过|撑不住|忙)/);
      if (m) fact = { kind: 'mood', v: m[1] };
    }
    if (!fact || !fact.v) return;
    fact.at = Date.now();
    c.facts = c.facts.filter(f => !(f.kind === fact.kind && f.v === fact.v));
    c.facts.push(fact);
    if (c.facts.length > 8) c.facts = c.facts.slice(-8);
  }

  /** 取一条还能用的记忆（24 小时内）；kind 不传就取最近一条 */
  function recall(kind) {
    const c = settings();
    let list = (c.facts || []).filter(f => Date.now() - f.at < 86400000);
    if (kind) list = list.filter(f => f.kind === kind);
    return list.length ? list[list.length - 1] : null;
  }

  /** 惊喜语：三成概率会带一句「记得」或者反问 */
  function twist(reply, userText) {
    const c = settings();
    const n = (c.turn || 0);
    c.turn = n + 1;
    const likeF = recall('like');
    const moodF = recall('mood');
    // 记住的「喜欢」优先用掉，显得真的在听
    if (likeF && !c.usedLike) {
      c.usedLike = true;
      return reply + '\n（你说过喜欢' + likeF.v + '，我记住了）';
    }
    // 每两轮一次反问，否则回复太像客服
    if (n % 2 === 1) {
      const asks = ['你今天有好好吃饭吗？', '最近睡得好吗？', '有没有什么想吃的？', '今天还有什么想说的？'];
      return reply + '\n' + pick(asks);
    }
    if (moodF && Math.random() < 0.4) {
      return reply + '\n上次你也说有点' + moodF.v + '，今天好些了吗？';
    }
    return reply;
  }

  /** 离线兜底：不假装懂，给一个不打断的回应（尽量不重复上一句） */
  function localReply(text) {
    var bank;
    if (/瘦|胖|减|体重|数字/.test(text)) {
      bank = ['数字我记着，但你不用每天对它负责。', '体重就是个读数，不代表你。', '这事儿急不来，我陪你慢慢看。'];
    } else if (/累|烦|压力|加班|难过|委屈|崩溃|摆烂/.test(text)) {
      bank = ['嗯，今天确实不容易。', '辛苦了，先歇会儿也行。', '不想动就别硬撑，我在这儿。'];
    } else if (/吃|饭|饿|外卖|想吃|宵夜/.test(text)) {
      bank = ['想吃就吃，我陪你记下来就行。', '这顿想吃什么？', '饿了就先吃，别的晚点再说。'];
    } else {
      bank = ['我在听。', '嗯，然后呢？', '记着了。', '你说，我看着呢。'];
    }
    var c = settings();
    var last = '';
    for (var i = c.messages.length - 1; i >= 0; i--) {
      if (c.messages[i].r === 'assistant') { last = c.messages[i].t; break; }
    }
    var pool = bank.filter(function (x) { return x !== last; });
    return pick(pool.length ? pool : bank);
  }


  /** 悄悄话：偶尔在对话页开头先递一句，不等人问 */
  function whisper() {
    const c = settings();
    const today = dkey();
    if (c.lastWhisper === today) return null;
    if (Math.random() > 0.35) return null;
    const h = new Date().getHours();
    const g = gapDays();
    let pool;
    if (g >= 2) {
      const gs = gapSay(settings().role, g);
      pool = gs ? [gs, '你回来了。'] : ['你回来了。', '来了就好。'];
    } else {
      const m = moodOfToday().key;
      const base = h < 10 ? ['早上好，今天想吃点什么？', '醒了就好。']
        : h < 15 ? ['中午了，吃了没？', '这会儿忙不忙？']
        : h < 21 ? ['今天过得怎么样？', '晚饭吃了吗？']
        : ['这么晚还没睡？', '别熬太晚。'];
      const extra = m === 'glad' ? ['今天我这心情不错，你呢？', '嘿，今天有点想聊。']
        : m === 'tired' ? ['我今天有点懒得说话，但你在就行。', '嗯……我在。']
        : m === 'quiet' ? ['我在这儿。', '嗯。']
        : ['今天想聊点什么？', '我泡了杯热的，陪你坐会儿。'];
      pool = base.concat(extra);
    }
    c.lastWhisper = today;
    if (window.Store) Store.save();
    return pick(pool);
  }

  /* ---------------- 挂载时的一次性检查 ---------------- */
  function boot() {
    settings();
    moodOfToday();
    const had = protectGap();
    // 隔几天回来 → 一张「抱抱」；深夜 → 一张「困了」
    if (typeof Stickers !== 'undefined') {
      const h = new Date().getHours();
      if (had) setTimeout(() => Stickers.pop(Stickers.SET.hug, 2400), 600);
      else if (h >= 23 || h < 5) setTimeout(() => Stickers.pop(Stickers.SET.sleep, 2400), 900);
    }
  }

  /** 对话里的即时回应也配一张贴纸 */
  function replySticker(text) {
    const t = String(text || '');
    if (/累|烦|压力|加班|难过|委屈|崩溃/.test(t)) return 'hug';
    if (/好吃|香|馋|想吃/.test(t)) return 'yum';
    if (/胖|瘦|减|体重|数字/.test(t)) return 'think';
    if (/谢谢|夸|厉害|棒/.test(t)) return 'shy';
    if (/哈哈|笑|开心|高兴/.test(t)) return 'cheer';
    return null;
  }

  return {
    ROLES, role, allRoles, setRole,
    gapProtectOn, setGapProtect, protectGap, gapShieldInfo, gapDays,
    greeting, afterMeal, journeyLine, recordedDays, mood, todayKit,
    ask, push, history, localReply, boot, replySticker, rememberFact, recall, twist, whisper,
    MOODS, moodOfToday, gapSay
  };
})();
