/* ============================================================
   本地状态、计算规则与持久化（localStorage）
   ============================================================ */
window.Store = (function () {
  const KEY = 'ai_weight_demo_v1';
  const DAY = 86400000;

  const pad = n => String(n).padStart(2, '0');
  function dateKey(d) {
    const x = d ? new Date(d) : new Date();
    return x.getFullYear() + '-' + pad(x.getMonth() + 1) + '-' + pad(x.getDate());
  }
  function isoDay(offsetDays) {
    const d = new Date();
    d.setHours(12, 0, 0, 0);
    d.setDate(d.getDate() + offsetDays);
    return dateKey(d);
  }
  function dayAt(offsetDays, hh, mm) {
    const d = new Date();
    d.setDate(d.getDate() + offsetDays);
    d.setHours(hh == null ? 12 : hh, mm == null ? 0 : mm, 0, 0);
    return d.getTime();
  }
  function uid(prefix) {
    return (prefix || 'id') + '_' + Math.random().toString(36).slice(2, 8) + Date.now().toString(36).slice(-4);
  }
  function round(n, d) {
    const m = Math.pow(10, d == null ? 1 : d);
    return Math.round(n * m) / m;
  }

  function defaultState() {
    return {
      version: 1,
      privacyAgreed: false,
      guest: false,
      loggedIn: false,
      user: { phone: '', nickname: '吃饭的人', email: '', joined: Date.now() },
      profile: null,
      budget: null,
      weights: [],
      records: [],
      bodyFats: [],
      goals: [],
      activeGoalId: null,
      quota: { date: dateKey(), used: 0 },
      membership: { status: 'free', expire: null },
      orders: [],
      exports: [],
      photos: [],
      filterState: '',
      customStates: [],
      homeDate: null,
      team: null,
      leaderboard: null,
      settings: {
        unit: 'kg', decimals: 1, showAdvice: true, cloudPhotos: true,
        personalized: true, healthSync: false, theme: 'teal', emotion: '☀️',
        template: 'card'
      },
      checkins: [
        { id: 'c_lunch', name: '记录午餐', freq: '每日', done: [] },
        { id: 'c_dinner', name: '记录晚餐', freq: '每日', done: [] }
      ],
      fasting: null,
      fastingHistory: [],
      deleting: null,
      demoScenario: 'normal',
      seeded: false,
      addFoodUsed: false
    };
  }

  let state = defaultState();

  function load() {
    try {
      const raw = localStorage.getItem(KEY);
      if (raw) {
        const saved = JSON.parse(raw);
        state = Object.assign(defaultState(), saved);
        state.settings = Object.assign(defaultState().settings, saved.settings || {});
        state.user = Object.assign(defaultState().user, saved.user || {});
        state.membership = Object.assign({ status: 'free', expire: null }, saved.membership || {});
      }
    } catch (e) {
      state = defaultState();
    }
    touchQuota();
    return state;
  }
  function save() {
    try { localStorage.setItem(KEY, JSON.stringify(state)); } catch (e) { /* ignore */ }
    // 后端接入点（方式 A）：本地写成功后防抖同步到服务端
    try { if (window.API && API.scheduleSync) API.scheduleSync(); } catch (e) { /* 离线时忽略 */ }
  }
  function reset() {
    localStorage.removeItem(KEY);
    state = defaultState();
    save();
  }

  function touchQuota() {
    const today = dateKey();
    if (!state.quota || state.quota.date !== today) {
      state.quota = { date: today, used: 0 };
    }
  }

  /* ---------- 单位 ---------- */
  const UNITS = {
    kg: { label: '公斤', factor: 1, short: 'kg' },
    jin: { label: '斤', factor: 2, short: '斤' },
    lb: { label: '磅', factor: 2.20462, short: 'lb' }
  };
  function unitInfo() { return UNITS[state.settings.unit] || UNITS.kg; }
  function toDisplay(kg) {
    const u = unitInfo();
    return round(kg * u.factor, state.settings.decimals || 1);
  }
  function fromDisplay(v) {
    const u = unitInfo();
    return round(Number(v) / u.factor, 2);
  }
  function weightLabel(kg, withUnit) {
    const v = toDisplay(kg);
    const dec = state.settings.decimals || 1;
    const txt = Number(v).toFixed(dec);
    return withUnit === false ? txt : txt + ' ' + unitInfo().label;
  }
  function weightNum(kg) {
    return Number(toDisplay(kg)).toFixed(state.settings.decimals || 1);
  }

  /* ---------- 计算 ---------- */
  function ageFromBirth(birth) {
    if (!birth) return 30;
    const b = new Date(birth + 'T00:00:00');
    const now = new Date();
    let age = now.getFullYear() - b.getFullYear();
    const m = now.getMonth() - b.getMonth();
    if (m < 0 || (m === 0 && now.getDate() < b.getDate())) age--;
    return Math.max(1, age);
  }
  function calcBudget(profile) {
    if (!profile) return null;
    const age = ageFromBirth(profile.birth);
    const male = profile.gender === 'male';
    const kg = Number(profile.weight);
    const cm = Number(profile.height);
    const activity = activityFactor(profile.activity);
    const bmr = 10 * kg + 6.25 * cm - 5 * age + (male ? 5 : -161);
    const tdee = bmr * activity;
    let deficit = Number(profile.speed || 0.5) * 7700 / 7;
    let capped = false;
    if (deficit > tdee * 0.3) { deficit = tdee * 0.3; capped = true; }
    const floor = Math.max(bmr, male ? 1500 : 1200);
    const budget = Math.max(tdee - deficit, floor);
    return {
      bmr: Math.round(bmr),
      tdee: Math.round(tdee),
      deficit: Math.round(deficit),
      budget: Math.round(budget),
      floorApplied: (tdee - deficit) < floor,
      capped: capped,
      protein: Math.round(budget * 0.2 / 4),
      fat: Math.round(budget * 0.3 / 9),
      carb: Math.round(budget * 0.5 / 4),
      age: age
    };
  }

  /** 把字符串活动量（light/moderate/active）折算成系数，避免 TDEE 变 NaN */
  function activityFactor(v) {
    const n = Number(v);
    if (!isNaN(n) && n > 0) return n;
    const map = { light: 1.375, sedentary: 1.2, low: 1.2, moderate: 1.55, mid: 1.55, active: 1.725, high: 1.725, extreme: 1.9 };
    return map[String(v || '').toLowerCase()] || 1.375;
  }

  function bmiOf(kg, cm) {
    if (!kg || !cm) return null;
    return round(kg / Math.pow(cm / 100, 2), 1);
  }
  function bmiBand(bmi) {
    if (bmi == null) return '';
    if (bmi < 18.5) return '偏瘦';
    if (bmi < 24) return '正常';
    if (bmi < 28) return '超重';
    return '肥胖';
  }

  /* ---------- 饮食 ---------- */
  function foodById(id) { return DATA.FOODS.find(f => f.id === id); }
  // 归类兜底：未知 / 非法分类统一归到「其他」，避免日报、周报、常吃库漏算
  function dietCategoryOf(foodId) {
    const f = foodById(foodId);
    const c = f && f.dietCategory;
    const order = DATA.DIET_CATEGORY_ORDER || ['谷薯', '蔬菜', '蛋白', '奶豆', '油盐', '其他'];
    return (c && order.indexOf(c) >= 0) ? c : '其他';
  }
  /* ---------- 膳食宝塔：常规分类 + 隐性油盐双轨统计 ---------- */
  /**
   * 食物库之外（AI 识别出的新菜 / 自定义菜）按名称关键词推断：
   * 分类、隐性油、隐性盐、是否深加工。库里的食物优先用库内数据。
   */
  // 先判断「是什么」（类别），再判断「怎么做的」（油盐强度）
  const CAT_RULES = [
    { re: /奶茶|奶盖|可乐|汽水|雪碧|果汁|饮料|冰红茶|绿茶|咖啡|蛋糕|奶油|泡芙|冰淇淋|雪糕|巧克力|薯片|饼干|曲奇|糖果/, cat: '油盐', processed: true },
    { re: /饭|面|粉|粥|馒头|包子|饺|饼|吐司|面包|红薯|玉米|土豆|燕麦|米线|年糕|汤圆|寿司/, cat: '谷薯' },
    { re: /奶|酸奶|芝士|豆浆|豆腐|腐竹|豆干/, cat: '奶豆' },
    { re: /鸡|鸭|牛|羊|猪|鱼|虾|蟹|贝|蚝|蛋|肉|排骨|肠|火腿|海鲜|鱿鱼|鳝|蛙/, cat: '蛋白' },
    { re: /菜|瓜|茄|椒|豆角|菠菜|生菜|西兰花|萝卜|蘑菇|菌|笋|藕|金针菇|四季豆|花菜|芹/, cat: '蔬菜' },
    { re: /果|莓|橙|梨|桃|葡萄|西瓜|芒果|香蕉|苹果/, cat: '蔬菜' }
  ];
  const OIL_RULES = [
    { re: /红烧|东坡|回锅|干锅|干煸|水煮|香辣|麻辣|油焖|糖醋|锅包|炸|酥|烤|煎|爆炒|锡纸|烧烤|铁板|孜然|椒盐/, oil: 12, salt: 750 },
    { re: /炒|熘|烧|焖|炖|煸/, oil: 6, salt: 550 },
    { re: /凉拌|拌|腌|卤|酱/, oil: 4, salt: 650 },
    { re: /蒸|煮|汆|白灼|清炒|汤|涮/, oil: 1.5, salt: 300 }
  ];

  function inferFromName(name) {
    const n = String(name || '');
    let cat = null, processed = false;
    for (const r of CAT_RULES) {
      if (r.re.test(n)) { cat = r.cat; processed = !!r.processed; break; }
    }
    let oil = 3, salt = 300;
    for (const r of OIL_RULES) {
      if (r.re.test(n)) { oil = r.oil; salt = r.salt; break; }
    }
    // 深加工饮料甜点：主分类为油盐，油盐按成品含糖油估
    if (processed) { oil = Math.max(oil, 3); salt = Math.max(salt, 60); }
    return { oilPer100: oil, saltPer100: salt, cat, processed, inferred: true };
  }

  /** 取某个已保存饮食记录的「分类 + 隐性油盐」，库内优先、否则按名称推断 */
  function resolveFoodTraits(r) {
    const f = foodById(r.foodId);
    if (f) {
      return {
        cat: f.isProcessedFood ? '油盐' : dietCategoryOf(r.foodId),
        oilPer100: Number(f.hiddenOil) || 0,
        saltPer100: Number(f.hiddenSalt) || 0,
        processed: !!f.isProcessedFood,
        known: true
      };
    }
    const inf = inferFromName(r.name);
    return {
      cat: inf.processed ? '油盐' : (inf.cat || '其他'),
      oilPer100: inf.oilPer100,
      saltPer100: inf.saltPer100,
      processed: inf.processed,
      known: false
    };
  }

  // 隐性油盐字段：g/100g（油）、mg/100g（盐/钠）；食物库没标注时按 0 处理
  function hiddenOf(food) {
    if (!food) return { oilPer100: 0, saltPer100: 0, processed: false };
    return {
      oilPer100: Number(food.hiddenOil) || 0,
      saltPer100: Number(food.hiddenSalt) || 0,
      processed: !!food.isProcessedFood
    };
  }

  /**
   * 计算一批饮食记录在膳食宝塔各层的分布（双轨制）。
   * - 常规层：按 dietCategory 归类，记克数与热量
   * - 油盐层：直接归属（dietCategory === '油盐' 或深加工食品） + 隐性折算
   *   （其他层的食物按 摄入克数/100 × hiddenOil 折算出的油脂热量，额外计入油盐层）
   * 返回 { layers:{key:{grams,kcal,items,direct,hidden}}, totalKcal, totalOilG, totalSaltMg }
   */
  function pagodaStats(rows) {
    const order = DATA.DIET_CATEGORY_ORDER || ['谷薯', '蔬菜', '蛋白', '奶豆', '油盐', '其他'];
    const layers = {};
    order.forEach(k => { layers[k] = { key: k, grams: 0, kcal: 0, count: 0, items: [], directKcal: 0, hiddenKcal: 0 }; });

    let totalKcal = 0, totalOilG = 0, totalSaltMg = 0;

    (rows || []).forEach(r => {
      const food = foodById(r.foodId);
      // 脏数据防护：负数或异常大的份量/热量不入塔（历史测试数据、识别异常）
      let amount = Number(r.amount) || 0;
      let kcal = Number(r.kcal) || 0;
      if (amount < 0) amount = 0;
      if (kcal < 0) kcal = 0;
      if (amount > 5000) amount = 5000;
      if (kcal > 5000) kcal = 5000;
      const traits = resolveFoodTraits(r);
      const h = { oilPer100: traits.oilPer100, saltPer100: traits.saltPer100, processed: traits.processed };
      let cat = traits.cat;
      if (order.indexOf(cat) < 0) cat = '其他';

      const factor = amount / 100;
      const oilG = round(h.oilPer100 * factor, 1);
      const saltMg = round(h.saltPer100 * factor, 0);

      totalKcal += kcal;

      // 常规层：计入所属分类
      const L = layers[cat];
      L.grams += amount;
      L.kcal += kcal;
      L.count += 1;
      L.items.push({
        id: r.id, name: r.name || (food && food.name) || '未知食物',
        emoji: r.emoji || (food && food.emoji) || '🍽️',
        amount, unit: r.unit || '克', kcal, meal: r.meal,
        p: Number(r.p) || 0, f: Number(r.f) || 0,
        hiddenOilG: oilG, hiddenSaltMg: saltMg
      });

      if (cat === '油盐') {
        // 直接归属油盐层的食物，其油盐就是它本身，不再重复折算
        totalOilG += round(Number(r.f) || 0, 1);
        totalSaltMg += Number(r.sodium) || 0;
        L.directKcal += kcal;
        return;
      }

      // 隐性拆分：附加计入油盐层（不减少原分类的克数与热量）
      if (oilG >= 0.5) {
        const oilKcal = round(oilG * 9, 0); // 1g 脂肪 = 9 千卡
        totalOilG += oilG;
        totalSaltMg += saltMg;
        const O = layers['油盐'];
        O.hiddenKcal += oilKcal;
        O.items.push({
          id: r.id + ':hidden', name: (r.name || (food && food.name) || '食物') + ' 的隐性油脂',
          emoji: '🫗', amount: oilG, unit: '克油', kcal: oilKcal, meal: r.meal,
          fromFood: r.name || (food && food.name), hiddenOilG: oilG, hiddenSaltMg: saltMg
        });
      }
    });

    // 油盐层最终热量 = 直接归属 + 隐性折算
    const O = layers['油盐'];
    O.kcal = round(O.directKcal + O.hiddenKcal, 0);
    O.grams = round(totalOilG, 1); // 克数换成「油脂克数」，比食物总重更有意义

    return {
      layers, totalKcal,
      totalOilG: round(totalOilG, 1),
      totalSaltMg: Math.round(totalSaltMg)
    };
  }

  function nutritionOf(food, amount) {
    const factor = Number(amount) / 100;
    return {
      kcal: round(food.kcal * factor, 1),
      p: round(food.p * factor, 1),
      c: round(food.c * factor, 1),
      f: round(food.f * factor, 1),
      fiber: round((food.fiber || 0) * factor, 1),
      sodium: Math.round((food.sodium || 0) * factor)
    };
  }
  function mealByHour(h) {
    const hour = h == null ? new Date().getHours() : h;
    if (hour >= 4 && hour < 10.5) return 'breakfast';
    if (hour >= 10.5 && hour < 15) return 'lunch';
    if (hour >= 15 && hour < 17) return 'snack';
    if (hour >= 17 && hour < 21.5) return 'dinner';
    return 'snack';
  }
  function mealLabel(key) {
    const m = DATA.MEALS.find(x => x.key === key);
    return m ? m.label : '加餐';
  }
  function mealEmoji(key) {
    const m = DATA.MEALS.find(x => x.key === key);
    return m ? m.emoji : '🍪';
  }
  function mealSummaryFor(dayKey) {
    const key = dayKey || dateKey();
    const rows = state.records.filter(r => dateKey(r.ts) === key);
    const sum = { kcal: 0, p: 0, c: 0, f: 0, fiber: 0, sodium: 0 };
    const meals = DATA.MEALS.map(m => ({ ...m, count: 0, kcal: 0 }));
    rows.forEach(r => {
      sum.kcal += r.kcal; sum.p += r.p; sum.c += r.c; sum.f += r.f;
      sum.fiber += r.fiber || 0; sum.sodium += r.sodium || 0;
      const m = meals.find(x => x.key === r.meal);
      if (m) { m.count++; m.kcal += r.kcal; }
    });
    const budget = state.budget ? state.budget.budget : 0;
    const remain = budget - Math.round(sum.kcal);
    return {
      date: key, rows, meals,
      intake: Math.round(sum.kcal),
      p: round(sum.p, 1), c: round(sum.c, 1), f: round(sum.f, 1),
      fiber: round(sum.fiber, 1), sodium: Math.round(sum.sodium),
      budget, remain, pct: budget ? Math.min(999, Math.round(sum.kcal / budget * 100)) : 0,
      over: remain < 0
    };
  }
  function todayMealSummary() { return mealSummaryFor(dateKey()); }
  function addFoodRecord(item) {
    const food = foodById(item.foodId) || { id: 'custom', name: item.name, emoji: item.emoji || '🍽️', kcal: item.kcalPer100 || 0, p: 0, c: 0, f: 0, fiber: 0, sodium: 0 };
    const nut = item.kcal != null ? { kcal: item.kcal, p: item.p, c: item.c, f: item.f, fiber: item.fiber, sodium: item.sodium } : nutritionOf(food, item.amount);
    const rec = {
      id: uid('rec'),
      ts: item.ts || Date.now(),
      meal: item.meal || mealByHour(),
      foodId: food.id,
      name: item.name || food.name,
      emoji: item.emoji || food.emoji,
      amount: Number(item.amount),
      unit: item.unit || food.unit || '克',
      kcal: Math.round(nut.kcal),
      p: round(nut.p, 1), c: round(nut.c, 1), f: round(nut.f, 1),
      fiber: round(nut.fiber || 0, 1),
      sodium: Math.round(nut.sodium || 0),
      source: item.source || 'ai',
      note: item.note || ''
    };
    state.records.push(rec);
    save();
    return rec;
  }

  /* ---------- 常吃食物 ---------- */
  // 按 foodId 聚合历史饮食记录，返回按频次倒序的常吃食物数组
  function getFrequentFoods() {
    const map = {};
    (state.records || []).forEach(r => {
      const id = r.foodId || ('name:' + (r.name || ''));
      const f = foodById(r.foodId);
      if (!map[id]) {
        map[id] = {
          foodId: r.foodId || '',
          name: (f && f.name) || r.name || '未知食物',
          emoji: (f && f.emoji) || r.emoji || '🍽️',
          dietCategory: dietCategoryOf(r.foodId),
          count: 0,
          totalAmount: 0,
          firstEatenAt: 0,
          lastEatenAt: 0,
          unit: r.unit === '毫升' ? '毫升' : '克'
        };
      }
      const it = map[id];
      const ts = Number(r.ts) || 0;
      it.count += 1;
      it.totalAmount += Number(r.amount) || 0;
      if (ts > it.lastEatenAt) it.lastEatenAt = ts;
      if (!it.firstEatenAt || ts < it.firstEatenAt) it.firstEatenAt = ts;
      if (r.unit === '毫升') it.unit = '毫升';
    });
    return Object.keys(map).map(k => {
      const it = map[k];
      it.avgAmount = it.count ? round(it.totalAmount / it.count, 0) : 0;
      return it;
    }).sort((a, b) => b.count - a.count || b.lastEatenAt - a.lastEatenAt);
  }

  // 近 7 天（含今天）的饮食与体重汇总
  function getWeeklySummary() {
    const from = dayAt(-6, 0, 0, 0);
    const now = Date.now();
    const records = (state.records || []).filter(r => {
      const ts = Number(r.ts) || 0;
      return ts >= from && ts <= now;
    });
    const weights = (state.weights || []).filter(w => {
      const ts = Number(w.ts) || 0;
      return ts >= from && ts <= now;
    }).sort((a, b) => a.ts - b.ts);

    const foodMap = {};
    const catMap = {};
    const dailyMap = {};
    const TAKE_OUT_RE = /外卖|配送|打包|美团|饿了么/;
    let totalKcal = 0;
    let takeoutCount = 0;
    let lateNightCount = 0;

    records.forEach(r => {
      const ts = Number(r.ts) || now;
      const kcal = Number(r.kcal) || 0;
      const amount = Number(r.amount) || 0;
      const day = dateKey(ts);
      const f = foodById(r.foodId);
      const cat = dietCategoryOf(r.foodId);

      totalKcal += kcal;
      if (!dailyMap[day]) dailyMap[day] = { kcal: 0, count: 0 };
      dailyMap[day].kcal += kcal;
      dailyMap[day].count += 1;

      const fid = r.foodId || ('name:' + (r.name || ''));
      if (!foodMap[fid]) {
        foodMap[fid] = {
          foodId: r.foodId || '',
          name: (f && f.name) || r.name || '未知食物',
          emoji: (f && f.emoji) || r.emoji || '🍽️',
          dietCategory: cat,
          count: 0,
          kcal: 0
        };
      }
      foodMap[fid].count += 1;
      foodMap[fid].kcal += kcal;

      if (!catMap[cat]) catMap[cat] = { key: cat, grams: 0, kcal: 0, count: 0 };
      catMap[cat].grams += amount;
      catMap[cat].kcal += kcal;
      catMap[cat].count += 1;

      const h = new Date(ts).getHours();
      // 只有「加餐 / 夜宵」才计入夜宵，避免凌晨补录的早餐/午餐被误算
      const isLateNight = (h >= 21 || h < 4) && (r.meal === 'snack' || /夜宵/.test(r.note || ''));
      if (isLateNight) lateNightCount += 1;
      if (TAKE_OUT_RE.test(r.note || '')) takeoutCount += 1;
    });

    const topFoods = Object.keys(foodMap).map(k => foodMap[k])
      .sort((a, b) => b.count - a.count || b.kcal - a.kcal)
      .slice(0, 3);

    const days = [];
    for (let i = 6; i >= 0; i--) {
      const d = isoDay(-i);
      const row = dailyMap[d] || { kcal: 0, count: 0 };
      let dayWeight = null;
      weights.forEach(w => {
        if (dateKey(w.ts) === d) dayWeight = Number(w.kg);
      });
      days.push({ date: d, kcal: Math.round(row.kcal), count: row.count, weight: dayWeight });
    }

    const weightPoints = weights.map(w => ({ ts: w.ts, kg: Number(w.kg) }));
    const weightStart = weightPoints.length ? weightPoints[0].kg : null;
    const weightEnd = weightPoints.length ? weightPoints[weightPoints.length - 1].kg : null;
    const weightChange = weightPoints.length >= 2 ? round(weightEnd - weightStart, 1) : null;

    // 周报宝塔同样走双轨统计：常规五类 + 隐性油盐附加
    const pg = pagodaStats(records);
    const order = DATA.DIET_CATEGORY_ORDER || ['谷薯', '蔬菜', '蛋白', '奶豆', '油盐', '其他'];
    // 油盐层含「隐性折算」，会与来源食物重复计热；占比统一按「各层热量之和」算，保证合计 100%
    const sumLayerKcal = order.reduce((n, k) => n + ((pg.layers[k] && pg.layers[k].kcal) || 0), 0);
    const byCategory = order.map(key => {
      const c = pg.layers[key] || { grams: 0, kcal: 0, count: 0 };
      return {
        key,
        grams: Math.round(c.grams),
        kcal: Math.round(c.kcal),
        count: c.count,
        pct: sumLayerKcal ? Math.round(c.kcal / sumLayerKcal * 100) : 0,
        shareKcal: sumLayerKcal ? Math.round(c.kcal / sumLayerKcal * 100) : 0,
        directKcal: Math.round(c.directKcal || 0),
        hiddenKcal: Math.round(c.hiddenKcal || 0),
        items: c.items || [],
        shareGrams: 0
      };
    });
    const totalGrams = byCategory.reduce((n, c) => n + c.grams, 0);
    byCategory.forEach(c => { c.shareGrams = totalGrams ? Math.round(c.grams / totalGrams * 100) : 0; });

    return {
      from,
      to: now,
      records,
      weights,
      days,
      topFoods,
      byCategory,
      totalOilG: pg.totalOilG,
      totalSaltMg: pg.totalSaltMg,
      pagodaKcal: pg.totalKcal,
      totalKcal: Math.round(totalKcal),
      totalGrams,
      avgDailyKcal: Math.round(totalKcal / 7),
      recordedDays: Object.keys(dailyMap).length,
      takeoutCount,
      lateNightCount,
      weightPoints,
      weightStart,
      weightEnd,
      weightChange,
      budget: state.budget ? state.budget.budget : 0
    };
  }

  /* ---------- 体重 ---------- */
  function latestWeight() {
    if (!state.weights.length) return state.profile ? state.profile.weight : null;
    return state.weights.slice().sort((a, b) => b.ts - a.ts)[0];
  }
  function weightDiff(rec) {
    const sorted = state.weights.slice().sort((a, b) => a.ts - b.ts);
    const idx = sorted.findIndex(w => w.id === rec.id);
    if (idx <= 0) return { first: true, diff: 0 };
    const prev = sorted[idx - 1];
    return { first: false, diff: round(rec.kg - prev.kg, 1), days: Math.round((rec.ts - prev.ts) / DAY), prev };
  }
  function addWeight(kg, opts) {
    const o = opts || {};
    const rec = {
      id: uid('w'), ts: o.ts || Date.now(), kg: round(kg, 2),
      state: o.state || '无', note: o.note || ''
    };
    state.weights.push(rec);
    // 当天该条为最新时同步身体档案体重
    const latest = latestWeight();
    if (latest && latest.id === rec.id && state.profile) state.profile.weight = rec.kg;
    save();
    return rec;
  }
  function bodyFatLatest() {
    if (!state.bodyFats.length) return null;
    return state.bodyFats.slice().sort((a, b) => b.ts - a.ts)[0];
  }

  /* ---------- 连续坚持 / 徽章 ---------- */
  function recordsOn(key) {
    return (state.records || []).some(r => dateKey(r.ts) === key);
  }
  function shiftDayKey(key, delta) {
    const d = new Date(key + 'T12:00:00');
    d.setDate(d.getDate() + delta);
    return dateKey(d);
  }
  function getUserStreak() {
    // 断签保护（情绪化改造）：用户隔了几天回来，App 不把连续天数清零，
    // 而是由 Companion.protectGap() 在回来时补一个「保护」，
    // 历史上两段记录之间的空档不再算断。
    function dayHas(key) {
      return (state.records || []).some(r => dateKey(r.ts) === key) ||
             (state.weights || []).some(w => dateKey(w.ts) === key);
    }
    const allKeys = new Set();
    (state.records || []).forEach(r => allKeys.add(dateKey(r.ts)));
    (state.weights || []).forEach(w => allKeys.add(dateKey(w.ts)));
    const sorted = Array.from(allKeys).sort();
    const first = sorted[0], last = sorted[sorted.length - 1];

    const friend = state.companion || {};
    const protectOn = friend.gapProtect !== false;
    if (!sorted.length) return 0;

    // 从今天（或昨天）往回扫，只数真实记录日；
    // 保护开启时，中间空档跳过但不中断，最多容忍 30 天不回访
    let key = dateKey();
    if (!dayHas(key)) key = shiftDayKey(key, -1);
    let streak = 0;
    let guard = 0;
    let gap = 0;
    while (guard < 3660) {
      guard++;
      if (dayHas(key)) {
        streak++;
        gap = 0;
      } else {
        gap++;
        if (!protectOn || gap > 30) break;
      }
      key = shiftDayKey(key, -1);
      if (key < first) break;
    }
    return streak;
  }
  function getWeeklyStructureDays() {
    let count = 0;
    for (let i = 0; i < 7; i++) {
      const key = isoDay(-i);
      const rows = (state.records || []).filter(r => dateKey(r.ts) === key);
      if (!rows.length) continue;
      const cats = new Set(rows.map(r => dietCategoryOf(r.foodId)));
      if (cats.size >= 3) count++;
    }
    return count;
  }
  function getBadgeState() {
    const streak = getUserStreak();
    return (DATA.BADGES || []).map(b => Object.assign({}, b, {
      unlocked: streak >= b.days,
      progress: Math.min(streak, b.days),
      remain: Math.max(0, b.days - streak)
    }));
  }
  function getCurrentBadge() {
    const streak = getUserStreak();
    let current = null;
    (DATA.BADGES || []).forEach(b => { if (streak >= b.days) current = b; });
    return current;
  }

  /* ---------- 组队 ---------- */
  function demoTeam() {
    return {
      id: 'team_demo',
      name: '一起吃外卖的小队',
      rank: 3,
      percentile: 15,
      power: 8500,
      season: 'S3',
      gap: 420,
      report: '本周小队因为「阿强」连续三天吃炸鸡，导致战队战力扣除 300 分，下周需重点监督他。',
      members: [
        { id: 'me', name: '我', avatar: '我', self: true, role: '队员', deltaKg: null, structDays: null, status: 'active' },
        { id: 'xiaoman', name: '小满', avatar: '满', role: '队长', deltaKg: -1.5, structDays: 6, status: 'active', note: '战力狂人' },
        { id: 'aqiang', name: '阿强', avatar: '强', role: '队员', deltaKg: 0.5, structDays: 3, status: 'warning', note: '几天没来了', kickable: true },
        { id: 'lili', name: '莉莉', avatar: '莉', role: '队员', deltaKg: -0.2, structDays: 3, status: 'active' },
        { id: 'daxiong', name: '大熊', avatar: '熊', role: '队员', deltaKg: -0.4, structDays: 1, status: 'kicked', note: '已踢出' }
      ]
    };
  }
  function demoLeaderboard() {
    return {
      season: 'S3',
      updated: '每周一 00:00',
      teams: [
        { rank: 1, name: '朝阳区轻食特工队', power: 12050 },
        { rank: 2, name: '西二旗外卖避雷针', power: 11800 },
        { rank: 3, name: '一起吃外卖的小队', power: 8500, self: true },
        { rank: 4, name: '陆家嘴沙拉局', power: 8120 },
        { rank: 5, name: '南山不夜城跑团', power: 7860 },
        { rank: 6, name: '天通苑轻断食联盟', power: 7540 },
        { rank: 7, name: '望京碳水管控组', power: 7210 },
        { rank: 8, name: '五道口食堂侦察连', power: 6980 },
        { rank: 9, name: '张江外卖改造计划', power: 6720 },
        { rank: 10, name: '天河CBD饭搭子', power: 6450 }
      ],
      structure: [
        { rank: 1, name: '只吃草的兔子', avatar: '兔', days: 45 },
        { rank: 2, name: '沙拉不加酱', avatar: '沙', days: 38 },
        { rank: 3, name: '鸡胸肉刺客', avatar: '鸡', days: 32 },
        { rank: 4, name: '低碳水小队长', avatar: '碳', days: 29 },
        { rank: 5, name: '蔬菜自由', avatar: '蔬', days: 27 },
        { rank: 6, name: '不锈钢胃', avatar: '钢', days: 24 },
        { rank: 7, name: '外卖终结者', avatar: '外', days: 21 },
        { rank: 8, name: '七分饱小姐', avatar: '七', days: 18 },
        { rank: 9, name: '糙米饭团', avatar: '糙', days: 16 },
        { rank: 10, name: '今天不喝奶茶', avatar: '奶', days: 14 }
      ],
      weight: [
        { rank: 1, name: '逆袭的胖虎', avatar: '虎', pct: -12.5 },
        { rank: 2, name: '瘦成一道闪电', avatar: '闪', pct: -9.8 },
        { rank: 3, name: '跑步机上的猫', avatar: '猫', pct: -8.6 },
        { rank: 4, name: '轻断食重度患者', avatar: '轻', pct: -7.9 },
        { rank: 5, name: '体脂率下降中', avatar: '体', pct: -7.2 },
        { rank: 6, name: '不吃夜宵联盟', avatar: '夜', pct: -6.8 },
        { rank: 7, name: '午饭自带选手', avatar: '午', pct: -6.1 },
        { rank: 8, name: '小基数逆袭', avatar: '小', pct: -5.7 },
        { rank: 9, name: '戒糖第30天', avatar: '糖', pct: -5.4 },
        { rank: 10, name: '体重管理大师', avatar: '秤', pct: -5.2 }
      ],
      self: {
        teamRank: 3, teamPower: 8500,
        structureDays: 4, structureRank: 128,
        weightPct: -1.1, weightRank: 386
      }
    };
  }
  function getLeaderboard() { return state.leaderboard || null; }
  function ensureDemoLeaderboard() {
    if (!state.leaderboard && (state.team || state.seeded || (state.records && state.records.length))) {
      state.leaderboard = demoLeaderboard();
      save();
    }
    return state.leaderboard;
  }
  function getTeam() { return state.team || null; }
  function seedTeamDemo() {
    state.team = demoTeam();
    save();
    return state.team;
  }
  function ensureDemoTeam() {
    if (!state.team && (state.seeded || (state.records && state.records.length))) {
      state.team = demoTeam();
      save();
    }
    return state.team;
  }

  /* ---------- 目标 ---------- */
  function activeGoal() {
    return state.goals.find(g => g.id === state.activeGoalId) || state.goals.find(g => g.status === 'active') || null;
  }
  function goalProgress() {
    const g = activeGoal();
    const latest = latestWeight();
    if (!g || !latest) return null;
    const total = g.startWeight - g.targetWeight;
    const done = g.startWeight - latest.kg;
    let pct = total > 0 ? Math.round(done / total * 100) : 0;
    if (pct < 0) pct = 0;
    if (pct > 100) pct = 100;
    return {
      goal: g, pct,
      lost: round(done, 1),
      remain: round(latest.kg - g.targetWeight, 1),
      day: Math.max(1, Math.floor((Date.now() - new Date(g.startDate + 'T00:00:00').getTime()) / DAY) + 1)
    };
  }

  /* ---------- 会员与额度（会员付费已下线，识别不再限次数） ---------- */
  // 保留函数签名，避免历史调用报错；一律视为不限次数
  function isVip() { return true; }
  function quotaRemaining() { return Infinity; }
  function useQuota() { /* 不再计数 */ }
  function expireLabel() { return ''; }
  function startMembership() {
    // 会员体系已移除：不再创建订单、不再收费
    return { id: 'N/A', plan: '已下线', price: 0, channel: '', status: '已下线' };
  }

  /* ---------- 初始演示数据 ---------- */
  function seedForProfile() {
    if (!state.profile || state.seeded) return;
    const cur = Number(state.profile.weight) || 60;
    const offsets = [2.8, 2.4, 1.9, 1.3, 0.8, 0.4, 0];
    const days = [18, 15, 12, 9, 6, 3, 0];
    state.weights = offsets.map((o, i) => ({
      id: uid('w'),
      ts: i === offsets.length - 1 ? Date.now() : dayAt(-days[i], 8, 10),
      kg: round(cur + o, 2),
      state: '起床后',
      note: i === 0 ? '开始记录的第一周' : (i === 4 ? '昨天聚餐，稍微多了一点' : '')
    }));
    state.bodyFats = [
      { id: uid('bf'), ts: dayAt(-18, 8, 12), pct: 28.2 },
      { id: uid('bf'), ts: dayAt(-9, 8, 12), pct: 27.4 },
      { id: uid('bf'), ts: dayAt(-3, 8, 12), pct: 26.8 }
    ];
    const start = round(cur + 4, 2);
    state.goals = [
      {
        id: uid('g'), name: '预备期', startWeight: round(cur + 8, 2), targetWeight: start,
        startDate: isoDay(-70), endDate: isoDay(-30), status: 'done'
      },
      {
        id: uid('g'), name: '第一阶段', startWeight: start, targetWeight: Number(state.profile.targetWeight) || round(cur - 5, 1),
        startDate: isoDay(-24), endDate: isoDay(42), status: 'active'
      }
    ];
    state.activeGoalId = state.goals[1].id;
    state.seeded = true;
    save();
  }

  /* ---------- 路演演示数据 ---------- */
  // 今天计划时间还没到时，自动挪到当前时间之前，避免未来记录被周报过滤
  function demoTs(dayOffset, hh, mm, minutesAgo) {
    const planned = dayAt(dayOffset, hh, mm);
    const now = Date.now();
    if (planned <= now - 60000) return planned;
    const back = (minutesAgo == null ? 5 : minutesAgo) * 60000;
    return Math.max(dayAt(0, 0, 1), now - back);
  }

  const DEMO_PLAN = [
    { day: -6, items: [
      { meal: 'breakfast', foodId: 'congee', amount: 250, unit: '克', hh: 8, mm: 10, ago: 50 },
      { meal: 'lunch', foodId: 'rice', amount: 150, unit: '克', hh: 12, mm: 20, ago: 40 },
      { meal: 'dinner', foodId: 'fish', amount: 120, unit: '克', hh: 18, mm: 40, ago: 30 }
    ] },
    { day: -5, items: [
      { meal: 'breakfast', foodId: 'bread', amount: 35, unit: '克', hh: 8, mm: 5, ago: 50 },
      { meal: 'lunch', foodId: 'beefnoodle', amount: 450, unit: '克', hh: 12, mm: 15, ago: 40, note: '外卖' },
      { meal: 'dinner', foodId: 'tomatoegg', amount: 80, unit: '克', hh: 19, mm: 5, ago: 30 }
    ] },
    { day: -4, items: [
      { meal: 'breakfast', foodId: 'egg', amount: 50, unit: '克', hh: 7, mm: 55, ago: 50 },
      { meal: 'lunch', foodId: 'chicken', amount: 100, unit: '克', hh: 12, mm: 30, ago: 40 },
      { meal: 'dinner', foodId: 'broccoli', amount: 100, unit: '克', hh: 18, mm: 20, ago: 30 }
    ] },
    { day: -3, items: [
      { meal: 'breakfast', foodId: 'sweetpotato', amount: 150, unit: '克', hh: 8, mm: 20, ago: 50 },
      { meal: 'lunch', foodId: 'salad', amount: 220, unit: '克', hh: 12, mm: 10, ago: 40 },
      { meal: 'dinner', foodId: 'brownrice', amount: 150, unit: '克', hh: 18, mm: 30, ago: 30 },
      { meal: 'snack', foodId: 'milktea', amount: 500, unit: '毫升', hh: 21, mm: 40, ago: 20, note: '夜宵' }
    ] },
    { day: -2, items: [
      { meal: 'breakfast', foodId: 'soymilk', amount: 250, unit: '毫升', hh: 8, mm: 0, ago: 50 },
      { meal: 'lunch', foodId: 'salmon', amount: 120, unit: '克', hh: 12, mm: 25, ago: 40 },
      { meal: 'dinner', foodId: 'tofu', amount: 120, unit: '克', hh: 18, mm: 50, ago: 30 },
      { meal: 'snack', foodId: 'beefnoodle', amount: 450, unit: '克', hh: 21, mm: 55, ago: 20, note: '夜宵' }
    ] },
    { day: -1, items: [
      { meal: 'breakfast', foodId: 'milk', amount: 250, unit: '毫升', hh: 8, mm: 15, ago: 50 },
      { meal: 'lunch', foodId: 'dumpling', amount: 200, unit: '克', hh: 12, mm: 5, ago: 40 },
      { meal: 'dinner', foodId: 'salmon', amount: 120, unit: '克', hh: 19, mm: 10, ago: 30, note: '外卖' }
    ] },
    { day: 0, items: [
      { meal: 'breakfast', foodId: 'congee', amount: 250, unit: '克', hh: 8, mm: 10, ago: 50 },
      { meal: 'lunch', foodId: 'rice', amount: 150, unit: '克', hh: 12, mm: 20, ago: 40 },
      { meal: 'lunch', foodId: 'broccoli', amount: 100, unit: '克', hh: 12, mm: 21, ago: 30 },
      { meal: 'dinner', foodId: 'chicken', amount: 100, unit: '克', hh: 18, mm: 40, ago: 20 }
    ] }
  ];

  const DEMO_WEIGHTS = [
    { day: -6, kg: 62.5, hh: 7, mm: 30, ago: 60 },
    { day: -4, kg: 62.2, hh: 7, mm: 30, ago: 60 },
    { day: -2, kg: 62.0, hh: 7, mm: 30, ago: 60 },
    { day: 0, kg: 61.8, hh: 7, mm: 30, ago: 60 }
  ];

  // 一键注入路演数据：清空 records / weights，生成近 7 天数据
  function seedDemoData() {
    state.records = [];
    state.weights = [];
    state.filterState = '';
    state.highlightWeight = null;

    DEMO_PLAN.forEach(function (d) {
      d.items.forEach(function (item) {
        addFoodRecord({
          foodId: item.foodId,
          amount: item.amount,
          unit: item.unit,
          meal: item.meal,
          ts: demoTs(d.day, item.hh, item.mm, item.ago),
          source: 'ai',
          note: item.note || ''
        });
      });
    });

    DEMO_WEIGHTS.forEach(function (w) {
      state.weights.push({
        id: uid('w'),
        ts: demoTs(w.day, w.hh, w.mm, w.ago),
        kg: w.kg,
        state: '起床后',
        note: ''
      });
    });
    state.weights.sort(function (a, b) { return a.ts - b.ts; });

    if (state.profile) {
      state.profile.weight = DEMO_WEIGHTS[DEMO_WEIGHTS.length - 1].kg;
      state.budget = calcBudget(state.profile);
    }
    state.team = demoTeam();
    state.leaderboard = demoLeaderboard();
    state.seeded = true;
    save();
    return { records: state.records.length, weights: state.weights.length };
  }

  function ensureProfileDefaults(profile) {
    const p = Object.assign({
      gender: 'female', birth: '1995-01-01', height: 165, weight: 60,
      targetWeight: 55, speed: 0.5, activity: 1.3,
      prefs: [], allergens: [], dislikes: []
    }, profile || {});
    return p;
  }

  function finishOnboarding(profile) {
    state.profile = ensureProfileDefaults(profile);
    state.budget = calcBudget(state.profile);
    state.loggedIn = true;
    state.guest = false;
    if (!state.user.nickname || state.user.nickname === '减重用户' || state.user.nickname === '吃饭的人') {
      state.user.nickname = '小满';
    }
    seedForProfile();
    state.privacyAgreed = true;
    save();
  }

  /* ---------- 日期格式 ---------- */
  function fmtDate(ts) {
    const d = new Date(ts);
    return (d.getMonth() + 1) + '月' + d.getDate() + '日';
  }
  function fmtDateFull(ts) {
    const d = new Date(ts);
    return d.getFullYear() + '年' + (d.getMonth() + 1) + '月' + d.getDate() + '日';
  }
  function fmtTime(ts) {
    const d = new Date(ts);
    return pad(d.getHours()) + ':' + pad(d.getMinutes());
  }
  function fmtDateTime(ts) { return fmtDate(ts) + ' ' + fmtTime(ts); }
  function weekday(ts) {
    const names = ['周日', '周一', '周二', '周三', '周四', '周五', '周六'];
    return names[new Date(ts).getDay()];
  }
  function todayLabel() {
    const d = new Date();
    return (d.getMonth() + 1) + '月' + d.getDate() + '日 ' + weekday(d.getTime());
  }
  function isoToCn(iso) {
    if (!iso) return '';
    const p = iso.split('-');
    return Number(p[1]) + '月' + Number(p[2]) + '日';
  }
  function daysBetween(a, b) { return Math.round((b - a) / DAY); }

  function recalcBudget() {
    if (state.profile) state.budget = calcBudget(state.profile);
    save();
  }

  /** 后端灌入数据后替换整个 state（不改默认值逻辑） */
  function replaceState(next) {
    state = Object.assign(defaultState(), next || {});
    state.settings = Object.assign(defaultState().settings, (next && next.settings) || {});
    state.user = Object.assign(defaultState().user, (next && next.user) || {});
    save();
    return state;
  }

  return {
    KEY, DAY, dateKey, isoDay, dayAt, uid, round, replaceState,
    get state() { return state; },
    load, save, reset, touchQuota,
    UNITS, unitInfo, toDisplay, fromDisplay, weightLabel, weightNum,
    ageFromBirth, calcBudget, bmiOf, bmiBand,
    foodById, dietCategoryOf, nutritionOf, hiddenOf, pagodaStats, resolveFoodTraits, inferFromName, mealByHour, mealLabel, mealEmoji,
    todayMealSummary, mealSummaryFor, addFoodRecord,
    getFrequentFoods, getWeeklySummary, getUserStreak, getWeeklyStructureDays,
    getBadgeState, getCurrentBadge, getTeam, ensureDemoTeam, seedTeamDemo,
    getLeaderboard, ensureDemoLeaderboard,
    latestWeight, weightDiff, addWeight, bodyFatLatest,
    activeGoal, goalProgress,
    isVip, quotaRemaining, useQuota, expireLabel, startMembership,
    seedForProfile, seedDemoData, ensureProfileDefaults, finishOnboarding,
    fmtDate, fmtDateFull, fmtTime, fmtDateTime, weekday, todayLabel, isoToCn, daysBetween,
    recalcBudget
  };
})();
