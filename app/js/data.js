/* ============================================================
   静态演示数据（全部为本地假数据 / 预设识别结果）
   ============================================================ */
window.DATA = (function () {
  const APP_NAME = '嚼两口';

  const MEALS = [
    { key: 'breakfast', label: '早餐', emoji: '🌅' },
    { key: 'lunch', label: '午餐', emoji: '☀️' },
    { key: 'dinner', label: '晚餐', emoji: '🌙' },
    { key: 'snack', label: '加餐', emoji: '🍪' }
  ];

  const STATES = ['进餐前', '进餐后', '运动前', '运动后', '睡眠前', '起床后', '如厕前', '如厕后', '无'];

  // 膳食宝塔分类顺序（常吃库 / 日报 / 周报共用）
  const DIET_CATEGORY_ORDER = ['谷薯', '蔬菜', '蛋白', '奶豆', '油盐', '其他'];

  // 食物库（每 100g / 100ml 营养值，来自演示用近似值）
  // dietCategory：谷薯 / 蔬菜 / 蛋白 / 奶豆 / 油盐 / 其他（按膳食宝塔归类）
  const FOODS = [
    { id: 'rice', name: '米饭', emoji: '🍚', kcal: 116, p: 2.6, c: 25.9, f: 0.3, fiber: 0.3, sodium: 2, unit: '碗', units: { '碗': 150, '克': 1, '勺': 15 }, amount: 150, cat: '主食', hiddenOil: 0.2, hiddenSalt: 2, isProcessedFood: false, dietCategory: '谷薯', aliases: ['白米饭', '大米饭'] },
    { id: 'noodle', name: '面条', emoji: '🍜', kcal: 109, p: 3.6, c: 22.4, f: 0.4, fiber: 0.8, sodium: 120, unit: '碗', units: { '碗': 250, '克': 1 }, amount: 250, cat: '主食', hiddenOil: 1.2, hiddenSalt: 180, isProcessedFood: false, dietCategory: '谷薯', aliases: ['面', '挂面', '汤面', '阳春面'] },
    { id: 'dumpling', name: '饺子', emoji: '🥟', kcal: 240, p: 9, c: 30, f: 8, fiber: 1.2, sodium: 420, unit: '个', units: { '个': 20, '份': 200, '克': 1 }, amount: 200, cat: '主食', hiddenOil: 3, hiddenSalt: 320, isProcessedFood: false, dietCategory: '谷薯', aliases: ['水饺', '饺子', '锅贴'] },
    { id: 'baozi', name: '包子', emoji: '🥟', kcal: 227, p: 7, c: 34, f: 6, fiber: 1, sodium: 380, unit: '个', units: { '个': 80, '克': 1 }, amount: 80, cat: '主食', hiddenOil: 2.5, hiddenSalt: 300, isProcessedFood: false, dietCategory: '谷薯', aliases: ['包子', '肉包', '菜包'] },
    { id: 'youtiao', name: '油条', emoji: '🥖', kcal: 386, p: 7, c: 51, f: 17, fiber: 0.9, sodium: 585, unit: '根', units: { '根': 60, '克': 1 }, amount: 60, cat: '主食', hiddenOil: 12, hiddenSalt: 400, isProcessedFood: true, dietCategory: '油盐', aliases: ['油条', '油饼'] },
    { id: 'congee', name: '白粥', emoji: '🥣', kcal: 46, p: 1.1, c: 9.9, f: 0.2, fiber: 0.2, sodium: 3, unit: '碗', units: { '碗': 300, '克': 1 }, amount: 300, cat: '主食', hiddenOil: 0, hiddenSalt: 2, isProcessedFood: false, dietCategory: '谷薯', aliases: ['稀饭', '大米粥', '白米粥', '燕麦粥', '小米粥', '粥'] },
    { id: 'egg', name: '鸡蛋', emoji: '🥚', kcal: 144, p: 13.3, c: 1.1, f: 8.8, fiber: 0, sodium: 131, unit: '个', units: { '个': 50, '克': 1 }, amount: 50, cat: '蛋白', hiddenOil: 0, hiddenSalt: 5, isProcessedFood: false, dietCategory: '蛋白', aliases: ['鸡蛋', '水煮蛋', '煎蛋', '蛋', '茶叶蛋', '荷包蛋'] },
    { id: 'milk', name: '牛奶', emoji: '🥛', kcal: 54, p: 3, c: 3.4, f: 3.2, fiber: 0, sodium: 37, unit: '杯', units: { '杯': 250, '盒': 250, '克': 1 }, amount: 250, cat: '奶豆', hiddenOil: 0, hiddenSalt: 10, isProcessedFood: false, dietCategory: '奶豆', aliases: ['纯牛奶', '牛奶', '鲜奶', '酸奶'] },
    { id: 'soymilk', name: '豆浆', emoji: '🥛', kcal: 31, p: 3, c: 1.2, f: 1.6, fiber: 1.1, sodium: 3, unit: '杯', units: { '杯': 250, '克': 1 }, amount: 250, cat: '奶豆', hiddenOil: 0, hiddenSalt: 2, isProcessedFood: false, dietCategory: '奶豆', aliases: ['豆浆', '无糖豆浆', '豆奶'] },
    { id: 'milktea', name: '奶茶', emoji: '🧋', kcal: 74, p: 1, c: 13.5, f: 1.9, fiber: 0, sodium: 30, unit: '杯', units: { '杯': 500, '克': 1 }, amount: 500, cat: '饮品', hiddenOil: 2, hiddenSalt: 20, isProcessedFood: true, dietCategory: '油盐', aliases: ['奶茶', '珍珠奶茶', '波霸奶茶'] },
    { id: 'beefnoodle', name: '牛肉面', emoji: '🍜', kcal: 132, p: 6.2, c: 19, f: 3.4, fiber: 0.9, sodium: 480, unit: '碗', units: { '碗': 400, '克': 1 }, amount: 400, cat: '主食', hiddenOil: 3, hiddenSalt: 380, isProcessedFood: false, dietCategory: '谷薯', aliases: ['牛肉面', '拉面', '牛肉拉面'] },
    { id: 'huangmenji', name: '黄焖鸡', emoji: '🍗', kcal: 145, p: 10, c: 8, f: 8.5, fiber: 0.6, sodium: 520, unit: '份', units: { '份': 350, '克': 1 }, amount: 350, cat: '蛋白', hiddenOil: 5, hiddenSalt: 400, isProcessedFood: false, dietCategory: '蛋白', aliases: ['黄焖鸡', '黄焖鸡米饭', '焖鸡'] },
    { id: 'malatang', name: '麻辣烫', emoji: '🍲', kcal: 120, p: 6, c: 9, f: 6.5, fiber: 1.5, sodium: 610, unit: '份', units: { '份': 400, '克': 1 }, amount: 400, cat: '混合', hiddenOil: 6, hiddenSalt: 500, isProcessedFood: false, dietCategory: '混合', aliases: ['麻辣烫', '冒菜'] },
    { id: 'hamburger', name: '汉堡', emoji: '🍔', kcal: 295, p: 12, c: 30, f: 14, fiber: 1.8, sodium: 470, unit: '个', units: { '个': 120, '克': 1 }, amount: 120, cat: '主食', hiddenOil: 6, hiddenSalt: 380, isProcessedFood: true, dietCategory: '油盐', aliases: ['汉堡', '汉堡包'] },
    { id: 'fries', name: '薯条', emoji: '🍟', kcal: 312, p: 3.4, c: 41, f: 15, fiber: 3.8, sodium: 210, unit: '份', units: { '份': 100, '克': 1 }, amount: 100, cat: '炸物', hiddenOil: 13, hiddenSalt: 150, isProcessedFood: true, dietCategory: '油盐', aliases: ['薯条', '炸薯条'] },
    { id: 'vegetable', name: '青菜', emoji: '🥬', kcal: 25, p: 1.8, c: 3.2, f: 0.4, fiber: 1.4, sodium: 60, unit: '份', units: { '份': 150, '克': 1 }, amount: 150, cat: '蔬菜', hiddenOil: 2.5, hiddenSalt: 180, isProcessedFood: false, dietCategory: '蔬菜', aliases: ['青菜', '小青菜', '菠菜', '生菜', '油麦菜', '白菜', '蔬菜', '炒青菜'] },
    { id: 'tomato', name: '西红柿', emoji: '🍅', kcal: 20, p: 0.9, c: 4, f: 0.2, fiber: 0.5, sodium: 5, unit: '个', units: { '个': 150, '克': 1 }, amount: 150, cat: '蔬菜', hiddenOil: 0, hiddenSalt: 2, isProcessedFood: false, dietCategory: '蔬菜', aliases: ['西红柿', '番茄'] },
    { id: 'apple', name: '苹果', emoji: '🍎', kcal: 53, p: 0.2, c: 13.5, f: 0.2, fiber: 1.7, sodium: 1, unit: '个', units: { '个': 200, '克': 1 }, amount: 200, cat: '水果', hiddenOil: 0, hiddenSalt: 1, isProcessedFood: false, dietCategory: '蔬菜', aliases: ['苹果', '红苹果'] },
    { id: 'banana', name: '香蕉', emoji: '🍌', kcal: 93, p: 1.4, c: 22, f: 0.2, fiber: 1.2, sodium: 1, unit: '根', units: { '根': 120, '克': 1 }, amount: 120, cat: '水果', hiddenOil: 0, hiddenSalt: 1, isProcessedFood: false, dietCategory: '蔬菜', aliases: ['香蕉'] },
    { id: 'rice_dish', name: '盖饭', emoji: '🍛', kcal: 158, p: 6, c: 22, f: 5, fiber: 0.8, sodium: 430, unit: '份', units: { '份': 400, '克': 1 }, amount: 400, cat: '混合', hiddenOil: 4, hiddenSalt: 350, isProcessedFood: false, dietCategory: '混合', aliases: ['盖饭', '盖浇饭', '蛋炒饭', '炒饭', '番茄炒蛋饭'] },
    { id: 'brownrice', name: '杂粮饭', emoji: '🍙', kcal: 110, p: 3.2, c: 22.8, f: 0.6, fiber: 1.6, sodium: 2, unit: '碗', units: { '碗': 150, '克': 1 }, amount: 150, cat: '主食', hiddenOil: 0.4, hiddenSalt: 2, isProcessedFood: false, dietCategory: '谷薯', aliases: ['糙米饭', '五谷饭'] },
    { id: 'fish', name: '清蒸鲈鱼', emoji: '🐟', kcal: 105, p: 19.0, c: 0, f: 3.0, fiber: 0, sodium: 62, unit: '份', units: { '份': 120, '克': 1 }, amount: 120, cat: '蛋白质', hiddenOil: 2.0, hiddenSalt: 60, isProcessedFood: false, dietCategory: '蛋白', aliases: ['鲈鱼', '清蒸鱼'] },
    { id: 'broccoli', name: '蒜蓉西兰花', emoji: '🥦', kcal: 34, p: 2.8, c: 6.6, f: 0.4, fiber: 2.6, sodium: 18, unit: '份', units: { '份': 100, '克': 1 }, amount: 100, cat: '蔬菜', hiddenOil: 1.5, hiddenSalt: 18, isProcessedFood: false, dietCategory: '蔬菜', aliases: ['西兰花', '西蓝花'] },
    { id: 'tomatoegg', name: '番茄炒蛋', emoji: '🍅', kcal: 120, p: 7.0, c: 6.3, f: 7.5, fiber: 0.8, sodium: 320, unit: '份', units: { '份': 80, '克': 1 }, amount: 80, cat: '家常菜', hiddenOil: 5.0, hiddenSalt: 320, isProcessedFood: false, dietCategory: '蛋白', aliases: ['西红柿炒鸡蛋', '番茄鸡蛋'] },
    { id: 'chicken', name: '鸡胸肉', emoji: '🍗', kcal: 133, p: 24.0, c: 0, f: 3.6, fiber: 0, sodium: 45, unit: '份', units: { '份': 100, '克': 1 }, amount: 100, cat: '蛋白质', hiddenOil: 1.0, hiddenSalt: 45, isProcessedFood: false, dietCategory: '蛋白', aliases: ['水煮鸡胸'] },
    { id: 'egg', name: '水煮蛋', emoji: '🥚', kcal: 144, p: 13.3, c: 2.8, f: 8.8, fiber: 0, sodium: 131, unit: '个', units: { '个': 50, '克': 1 }, amount: 50, cat: '蛋白质', hiddenOil: 0.0, hiddenSalt: 131, isProcessedFood: false, dietCategory: '蛋白', aliases: ['鸡蛋'] },
    { id: 'salmon', name: '香煎三文鱼', emoji: '🍣', kcal: 139, p: 20.0, c: 0, f: 6.3, fiber: 0, sodium: 58, unit: '份', units: { '份': 120, '克': 1 }, amount: 120, cat: '蛋白质', hiddenOil: 2.0, hiddenSalt: 58, isProcessedFood: false, dietCategory: '蛋白', aliases: ['三文鱼'] },
    { id: 'bread', name: '全麦面包', emoji: '🍞', kcal: 246, p: 9.9, c: 49.0, f: 3.3, fiber: 6.0, sodium: 380, unit: '片', units: { '片': 35, '克': 1 }, amount: 35, cat: '主食', hiddenOil: 1.5, hiddenSalt: 380, isProcessedFood: false, dietCategory: '谷薯', aliases: ['吐司', '全麦吐司'] },
    { id: 'sweetpotato', name: '蒸红薯', emoji: '🍠', kcal: 86, p: 1.6, c: 20.1, f: 0.1, fiber: 1.6, sodium: 28, unit: '个', units: { '个': 150, '克': 1 }, amount: 150, cat: '主食', hiddenOil: 0.0, hiddenSalt: 28, isProcessedFood: false, dietCategory: '谷薯', aliases: ['地瓜', '红薯'] },
    { id: 'congee', name: '小米粥', emoji: '🥣', kcal: 46, p: 1.1, c: 9.9, f: 0.2, fiber: 0.3, sodium: 4, unit: '碗', units: { '碗': 250, '克': 1 }, amount: 250, cat: '主食', hiddenOil: 0.0, hiddenSalt: 4, isProcessedFood: false, dietCategory: '谷薯', aliases: ['粥'] },
    { id: 'dumpling', name: '猪肉水饺', emoji: '🥟', kcal: 220, p: 7.0, c: 28.0, f: 8.5, fiber: 0.9, sodium: 450, unit: '个', units: { '个': 20, '份': 200, '克': 1 }, amount: 200, cat: '主食', hiddenOil: 4.0, hiddenSalt: 450, isProcessedFood: false, dietCategory: '谷薯', aliases: ['饺子', '水饺'] },
    { id: 'beefnoodle', name: '牛肉面', emoji: '🍜', kcal: 110, p: 4.5, c: 15.0, f: 3.2, fiber: 0.6, sodium: 680, unit: '碗', units: { '碗': 450, '克': 1 }, amount: 450, cat: '主食', hiddenOil: 2.5, hiddenSalt: 680, isProcessedFood: false, dietCategory: '谷薯', aliases: ['拉面', '汤面'] },
    { id: 'braisedpork', name: '红烧肉', emoji: '🥘', kcal: 478, p: 7.7, c: 5.0, f: 48.0, fiber: 0, sodium: 560, unit: '份', units: { '份': 80, '克': 1 }, amount: 80, cat: '家常菜', hiddenOil: 20.0, hiddenSalt: 560, isProcessedFood: false, dietCategory: '蛋白', aliases: ['东坡肉'] },
    { id: 'tofu', name: '麻婆豆腐', emoji: '🍲', kcal: 84, p: 8.1, c: 4.2, f: 3.7, fiber: 0.8, sodium: 620, unit: '份', units: { '份': 120, '克': 1 }, amount: 120, cat: '家常菜', hiddenOil: 4.0, hiddenSalt: 620, isProcessedFood: false, dietCategory: '奶豆', aliases: ['豆腐'] },
    { id: 'salad', name: '鸡胸沙拉', emoji: '🥗', kcal: 60, p: 4.2, c: 4.5, f: 2.8, fiber: 1.8, sodium: 210, unit: '份', units: { '份': 220, '克': 1 }, amount: 220, cat: '轻食', hiddenOil: 1.5, hiddenSalt: 210, isProcessedFood: false, dietCategory: '蛋白', aliases: ['沙拉'] },
    { id: 'apple', name: '苹果', emoji: '🍎', kcal: 53, p: 0.2, c: 13.5, f: 0.2, fiber: 1.7, sodium: 1, unit: '个', units: { '个': 200, '克': 1 }, amount: 200, cat: '水果', hiddenOil: 0.0, hiddenSalt: 1, isProcessedFood: false, dietCategory: '蔬菜', aliases: ['红富士'] },
    { id: 'banana', name: '香蕉', emoji: '🍌', kcal: 93, p: 1.4, c: 22.0, f: 0.2, fiber: 1.2, sodium: 1, unit: '根', units: { '根': 120, '克': 1 }, amount: 120, cat: '水果', hiddenOil: 0.0, hiddenSalt: 1, isProcessedFood: false, dietCategory: '蔬菜', aliases: [] },
    { id: 'soymilk', name: '无糖豆浆', emoji: '🥛', kcal: 31, p: 3.0, c: 1.2, f: 1.6, fiber: 0.6, sodium: 5, unit: '毫升', units: { '毫升': 1, '杯': 250 }, amount: 250, cat: '饮品', hiddenOil: 0.0, hiddenSalt: 5, isProcessedFood: false, dietCategory: '奶豆', aliases: ['豆浆'] },
    { id: 'milk', name: '纯牛奶', emoji: '🥛', kcal: 65, p: 3.3, c: 4.9, f: 3.6, fiber: 0, sodium: 44, unit: '毫升', units: { '毫升': 1, '盒': 250 }, amount: 250, cat: '饮品', hiddenOil: 0.0, hiddenSalt: 44, isProcessedFood: false, dietCategory: '奶豆', aliases: ['牛奶'] },
    { id: 'milktea', name: '珍珠奶茶', emoji: '🧋', kcal: 70, p: 0.9, c: 11.0, f: 2.4, fiber: 0, sodium: 35, unit: '毫升', units: { '毫升': 1, '杯': 500 }, amount: 500, cat: '饮品', hiddenOil: 2.4, hiddenSalt: 35, isProcessedFood: true, dietCategory: '油盐', aliases: ['奶茶'] },
    { id: 'cola', name: '可乐', emoji: '🥤', kcal: 43, p: 0, c: 10.6, f: 0, fiber: 0, sodium: 11, unit: '毫升', units: { '毫升': 1, '罐': 330 }, amount: 330, cat: '饮品', hiddenOil: 0.0, hiddenSalt: 11, isProcessedFood: true, dietCategory: '油盐', aliases: ['汽水'] },
    { id: 'avocado', name: '牛油果', emoji: '🥑', kcal: 171, p: 2.0, c: 7.4, f: 15.3, fiber: 6.7, sodium: 7, unit: '个', units: { '个': 150, '克': 1 }, amount: 150, cat: '水果', hiddenOil: 0.0, hiddenSalt: 7, isProcessedFood: false, dietCategory: '蔬菜', aliases: [] }
  ];

  // PRD M5-P3 预设识别结果（一张图 4 种食物）
  const DETECT = [
    { foodId: 'rice', amount: 150, unit: '碗', conf: 96 },
    { foodId: 'fish', amount: 120, unit: '份', conf: 92 },
    { foodId: 'broccoli', amount: 100, unit: '份', conf: 88 },
    { foodId: 'tomatoegg', amount: 80, unit: '份', conf: 73 }
  ];

  const PLANS = [
    { id: 'month', name: '月卡', price: 18, sub: '适合先试用', per: '18 元 / 月' },
    { id: 'quarter', name: '季卡', price: 45, sub: '约 15 元 / 月 · 约 7.5 折', per: '45 元 / 季' },
    { id: 'year', name: '年卡', price: 128, sub: '约 10.7 元 / 月 · 约 6 折', per: '128 元 / 年', flag: '最划算' }
  ];


  const BADGES = [
    { id: 'week_7', name: '一起吃了七天', desc: '有记录的第七天', days: 7, icon: 'flame', color: '#D99A2B' },
    { id: 'month_30', name: '习惯了有它', desc: '有记录的第三十天', days: 30, icon: 'shield', color: '#1C6B78' },
    { id: 'year_365', name: '一起走过一年', desc: '有记录的第三百六十五天', days: 365, icon: 'crown', color: '#8FD8C8' }
  ];
  const BENEFITS = [
    { icon: 'sparkle', name: '无限次餐盘结构扫描', sub: '拍照识别不限次数，随时看懂一餐' },
    { icon: 'refresh', name: '深度外卖平替诊断建议', sub: '高热量外卖，下一单怎么换' },
    { icon: 'chart', name: '专属营养师级周报与体重追踪', sub: '结构 + 体重关联的每周复盘' }
  ];

  const EXCEPTIONS = {
    fail: {
      art: 'fail', title: '这次没认出来', desc: '换个角度拍，或手动选择食物',
      primary: '重新拍摄', secondary: '手动搜索食物'
    },
    notfood: {
      art: 'notfood', title: '看起来不是食物', desc: '把餐盘、包装或食材放进取景框再试一次',
      primary: '重新拍摄', secondary: '手动搜索食物'
    },
    blurry: {
      art: 'blurry', title: '照片有点模糊', desc: '靠近一点，对焦后再拍',
      primary: '重新拍摄', secondary: '换图上传'
    },
    network: {
      art: 'network', title: '网络好像断开了', desc: '连上网络后重试，已拍的图片会保留',
      primary: '重试', secondary: '稍后再说'
    },
    permission: {
      art: 'permission', title: '需要相机权限才能拍照', desc: '也可以从相册选图识别',
      primary: '去开启权限', secondary: '从相册选择'
    }
  };

  const THEMES = [
    { id: 'teal', name: '青黛', vars: ['#0c2b35', '#134a58', '#1c6b78', '#175a6b'], free: true },
    { id: 'sea', name: '海盐', vars: ['#0f2a3d', '#174e6b', '#2a7d97', '#1b6580'], free: true },
    { id: 'pine', name: '松林', vars: ['#122d26', '#1d5142', '#2f7d63', '#216b55'], free: true },
    { id: 'sand', name: '砂岩', vars: ['#3a332b', '#6b5843', '#a08866', '#7d684d'], free: false },
    { id: 'berry', name: '莓果', vars: ['#2e1e2b', '#5c3349', '#945a76', '#7a465f'], free: false },
    { id: 'ink', name: '墨黑', vars: ['#14181a', '#2c363a', '#4d5c60', '#3a474b'], free: false }
  ];

  const EMOJIS = [
    { e: '☀️', n: '晴', premium: false }, { e: '⛅', n: '多云', premium: false }, { e: '🌧️', n: '雨', premium: false },
    { e: '❄️', n: '雪', premium: false }, { e: '🌈', n: '彩虹', premium: true },
    { e: '😀', n: '开心', premium: false }, { e: '😌', n: '放松', premium: false }, { e: '🥰', n: '喜欢', premium: false },
    { e: '😴', n: '困困', premium: false }, { e: '🤩', n: '发光', premium: true },
    { e: '🐱', n: '猫咪', premium: false }, { e: '🐶', n: '小狗', premium: false }, { e: '🐰', n: '兔子', premium: false },
    { e: '🦊', n: '狐狸', premium: true }, { e: '🐼', n: '熊猫', premium: true },
    { e: '🍑', n: '蜜桃', premium: false }, { e: '🍓', n: '草莓', premium: false }, { e: '🍋', n: '柠檬', premium: false },
    { e: '🌻', n: '向日葵', premium: true }, { e: '🌸', n: '樱花', premium: true }
  ];

  const DOCS = {
    privacy: {
      title: '隐私政策',
      version: 'V1.0 · 更新于 2026 年 11 月 28 日',
      sections: [
        ['我们收集什么', '账号信息（手机号）、你主动填写的身体数据（性别、生日、身高、体重、目标），以及你主动拍摄的食物照片。'],
        ['用来做什么', '识别你拍的食物、给你一个大概的参考量、陪你聊聊今天吃了什么，并保存你的记录。'],
        ['照片如何处理', '仅在点击快门后上传；上传前剥离 EXIF 地理位置；原图默认保留 30 天用于问题排查，到期自动删除。'],
        ['你的权利', '可在「我的 - 安全合规 - 撤回个人信息授权」撤回授权，可在「账号与安全」注销账号。'],
        ['第三方 SDK', '食物识别调用火山方舟豆包视觉模型，图片仅用于当次识别；不接入广告或其他第三方统计 SDK。']
      ]
    },
    terms: {
      title: '用户服务协议',
      version: 'V1.0 · 更新于 2026 年 11 月 28 日',
      sections: [
        ['服务说明', '本产品提供体重记录、AI 食物识别与饮食建议等健康管理辅助功能，不构成医疗、营养或诊断建议。'],
        ['账号', '手机号验证码登录，即注册即登录；请妥善保管账号，同一账号最多 3 台设备同时在线。'],
        ['AI 内容', 'AI 识别结果与建议可能存在误差，请在记录前核对食物名称与份量；所有 AI 内容均带「AI 生成」标识。'],
        ['订阅', '会员为自动续费订阅，iOS 通过 App Store 管理，安卓通过微信 / 支付宝管理，可在对应平台取消。']
      ]
    },
    collect: {
      title: '信息收集清单',
      rows: [
        ['手机号', '注册登录、账号找回', '登录时', '是', '账号存续期间'],
        ['性别 / 生日 / 身高 / 体重', '算一个大概的参考量（BMI、能量消耗）', '建档、身体档案修改时', '是', '账号存续期间'],
        ['食物照片', '识别食物与份量', '点击快门 / 选择图片时', '否', '30 天'],
        ['饮食记录', '当日汇总、周报、建议', '记录保存时', '否', '账号存续期间'],
        ['设备与日志', '安全风控、崩溃排查', '启动与请求时', '是', '180 天']
      ]
    },
    sdk: {
      title: '第三方 SDK 信息',
      rows: [
        ['火山方舟豆包视觉模型', '食物识别', '食物照片', '识别名称与营养估算', '不保留公开，仅当次识别'],
        ['（未接入）支付 SDK', '微信支付 / 支付宝', '订单号、金额', '完成支付', '官方隐私政策'],
        ['（未接入）推送 SDK', '厂商推送通道', '设备标识', '断食与打卡提醒', '官方隐私政策']
      ]
    }
  };

  const PRD_QUESTIONS = [
    '会员价格是否按 18 / 45 / 128 元执行（Demo 按 PRD 参考价展示）。',
    '《中国食物成分表》授权方式与费用。',
    'AI 识别使用境内还是境外模型服务。',
    '生成式 AI 的备案路径（已备案服务商 vs 自研）。'
  ];

  return {
    APP_NAME, MEALS, STATES, DIET_CATEGORY_ORDER, FOODS, DETECT, PLANS, BENEFITS, BADGES, EXCEPTIONS,
    THEMES, EMOJIS, DOCS, PRD_QUESTIONS
  };
})();
