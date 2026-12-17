/* =========================================================
   UNHEARD — 纯前端交互原型
   无后端：所有数据来自本地 mock + localStorage
   ========================================================= */

const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];

/* ---------------- 数据 ---------------- */
const GRADS = [
  ['#8f7fd6', '#4b3e86', 'LAX'],
  ['#2d3a52', '#0d1119', 'SATURN'],
  ['#c98a6b', '#5c3324', 'SOLE'],
  ['#1a4f8a', '#0a1a30', 'STRING'],
  ['#6f62b8', '#2c2560', 'ENSEMBLE'],
  ['#3d6fb8', '#101c33', 'BLUE'],
  ['#9db4b0', '#4a5a58', 'COAST'],
  ['#3a3430', '#121010', 'EMOTION'],
];

const RECORDS = [
  { id: 'r1', title: 'Groove of the Heartbeat', artist: 'Quasar', year: '2023', label: 'Blue Note', genre: 'Jazz / Fusion',
    rpm: '33⅓ RPM', tracks: 10, price: '¥1,224.23起', press: '110g', match: 98, grad: GRADS[1],
    desc: '一张在中速摇摆里藏了电子脉冲的作品。铜管铺底，鼓组像心跳一样推进，第二面明显更自由。',
    list: ['Speakers', 'Hesper', 'Groove of the Heartbeat', 'Swing Back', 'No Measure'] },
  { id: 'r2', title: 'Saturn Return', artist: 'Quasar', year: '2021', label: 'Stones Throw', genre: 'Soul',
    rpm: '33⅓ RPM', tracks: 9, price: '¥438.00起', press: '180g', match: 96, grad: GRADS[0],
    desc: '低保真灵魂乐的教科书：暖噪、碎拍、某个人在雨里坐着。适合夜里一个人听完。',
    list: ['Enter', 'Saturn Return', 'Rains', 'Loop 04', 'All Good'] },
  { id: 'r3', title: 'Ensemble', artist: 'Ai Aso', year: '2019', label: 'Smalltown Supersound', genre: 'Ambient / Folk',
    rpm: '45 RPM', tracks: 8, price: '¥680.00起', press: '180g', match: 94, grad: GRADS[4],
    desc: '简洁到只有呼吸的民谣。大提琴与人声叠在一起，像两个人说着说着就不说了。',
    list: ['Ensemble I', 'Ensemble II', 'Encounter', 'Dusk'] },
  { id: 'r4', title: 'Emotion Tracks', artist: 'Marlow', year: '2022', label: 'Ninja Tune', genre: 'Electronic',
    rpm: '33⅓ RPM', tracks: 12, price: '¥318.00起', press: '140g', match: 91, grad: GRADS[7],
    desc: '适合通勤的城市电子：采样自地铁、键盘、便利店收银声，听起来居然很浪漫。',
    list: ['Hate to Say', 'Emotion Tracks', 'City 07', 'Untitled Night'] },
  { id: 'r5', title: 'Blue Drift', artist: 'Kaito', year: '2020', label: 'Kompakt', genre: 'Techno / Ambient',
    rpm: '33⅓ RPM', tracks: 10, price: '¥520.00起', press: '180g', match: 89, grad: GRADS[5],
    desc: '清透的蓝色漂移。合成器像水草一样慢慢摆动，混音空间给得很奢侈。',
    list: ['Blue Drift', 'Interlace', 'Reef', 'Tide'] },
  { id: 'r6', title: 'Coastline', artist: 'Beach House', year: '2015', label: 'Sub Pop', genre: 'Dream Pop',
    rpm: '33⅓ RPM', tracks: 9, price: '¥260.00起', press: '140g', match: 87, grad: GRADS[6],
    desc: '海岸线一样的慢节奏。适合周五下午把窗帘拉开时播放。',
    list: ['Coastline', 'Sand', 'Slow Tide'] },
];

const USERS = [
  { name: '声纹收集器', avatar: '声', cls: 'mint' },
  { name: '针尖上的雨', avatar: '雨', cls: '' },
  { name: 'B面是空的', avatar: 'B', cls: 'plum' },
];

const POSTS = [
  { id: 'p1', u: 0, time: '12 分钟前', text: '在暴雨里听 Saturn Return，唱针走到底那一下，突然觉得整间屋子都安静了。', rid: 'r2', likes: 128, notes: 24 },
  { id: 'p2', u: 1, time: '1 小时前', text: '推一张很久没翻出来的旧片，第二面第三首是整张的心跳。', rid: 'r1', likes: 86, notes: 11 },
  { id: 'p3', u: 2, time: '3 小时前', text: '第一次用扫封面找片，在店里对着背面扫了半天，居然真找出来了。', rid: 'r4', likes: 302, notes: 57 },
];

const STORES = [
  { id: 's1', name: '经典黑胶唱片', type: 'store', x: 62, y: 30, city: '上海', count: 1, tags: ['二手', '爵士', '可试听'], desc: '开了 12 年的老店，架子按厂牌排，老板会递给你耳机。' },
  { id: 's2', name: '100-Points', type: 'event', x: 22, y: 22, city: '北京', count: 1, tags: ['限时活动', '现场'], desc: '限时唱片市集，本周六 13:00–19:00，可带自己的唱片换。' },
  { id: 's3', name: '黑胶咖啡', type: 'cafe', x: 10, y: 32, city: '成都', count: 1, tags: ['咖啡', '可点播'], desc: '点一杯手冲可以自己挑一张听，店里 3000 张。' },
  { id: 's4', name: '胶流汇黑胶唱片店', type: 'store', x: 66, y: 34, city: '上海', count: 2, tags: ['新碟', '试听室'], desc: '新碟到货快，二层有独立试听室，需要预约。' },
  { id: 's5', name: '星动力唱片馆', type: 'store', x: 70, y: 46, city: '上海', count: 15, tags: ['连锁', '流行', '价好'], desc: '上海 15 家门店，最全的流行与华语黑胶。' },
  { id: 's6', name: '不快进唱片', type: 'store', x: 36, y: 44, city: '南京', count: 1, tags: ['另类', '独立'], desc: '小到只有一条走道，但独立厂牌很全。' },
  { id: 's7', name: '离岛唱片', type: 'store', x: 62, y: 62, city: '广州', count: 1, tags: ['电子', '二手'], desc: '电子乐与二手混合，价格标签手写。' },
  { id: 's8', name: '参拾叁赫兹唱片行', type: 'store', x: 30, y: 60, city: '深圳', count: 3, tags: ['爵士', '试听'], desc: '店名就来自 33⅓ 转速，爵士分区非常细。' },
  { id: 's9', name: 'LOFI STORE', type: 'cafe', x: 26, y: 68, city: '香港', count: 1, tags: ['咖啡', '氛围'], desc: '咖啡馆里摆着唱机，周末有 DJ 放碟。' },
  { id: 's10', name: 'RE CORD', type: 'store', x: 46, y: 50, city: '杭州', count: 3, tags: ['新碟', '限定'], desc: '主打新碟和限定版，RSD 会排长队。' },
];

const SHELF_SEED = [
  { rid: 'r1', state: 'own' }, { rid: 'r2', state: 'own' }, { rid: 'r5', state: 'own' },
  { rid: 'r3', state: 'wish' }, { rid: 'r6', state: 'wish' },
];

/* ---------------- 存储 ---------------- */
const KEY = 'unheard.v1';
const state = {
  page: 'feed',
  history: [],
  likes: {},
  shelf: [],
  feedTab: '推荐',
  shelfTab: 'all',
  mapFilter: 'all',
  activeStore: null,
};

function load() {
  try {
    const s = JSON.parse(localStorage.getItem(KEY) || '{}');
    Object.assign(state, s.page ? {} : {}, {
      likes: s.likes || {},
      shelf: s.shelf || SHELF_SEED.slice(),
    });
  } catch (e) { state.shelf = SHELF_SEED.slice(); }
}
function save() {
  // 演示模式：不写入浏览器存储，刷新后仍是初始数据
}
const rec = id => RECORDS.find(r => r.id === id);
const onShelf = rid => state.shelf.some(s => s.rid === rid);

/* ---------------- 视觉工具 ---------------- */
// 生成唱片封面的背景样式（纯 CSS 渐变，无外部图片）
function coverStyle(g) {
  const [a, b] = g;
  return `background:
     radial-gradient(circle at 26% 20%, ${a}66, transparent 58%),
     radial-gradient(circle at 70% 78%, ${b}cc, transparent 60%),
     linear-gradient(160deg, ${a}, ${b} 82%)`;
}
function coverHTML(r, cls = '') {
  return `<div class="cover ${cls}" style="${coverStyle(r.grad)}"><span>${r.grad[2]}</span></div>`;
}
function toast(msg) {
  const t = $('#toast');
  t.textContent = msg;
  t.classList.add('is-on');
  clearTimeout(toast._t);
  toast._t = setTimeout(() => t.classList.remove('is-on'), 1800);
}
// 触感反馈
function haptic(ms = 8) { navigator.vibrate?.(ms); }

/* ---------------- 路由 ---------------- */
const TAB_PAGES = ['feed', 'map', 'scan', 'shelf', 'me'];

function go(page, opts = {}) {
  if (state.page === page && !opts.force) return;
  const from = state.page;
  if (!opts.replace && from) state.history.push(from);
  state.page = page;

  $$('.page').forEach(p => p.classList.toggle('is-active', p.dataset.page === page));
  $$('.tab').forEach(t => t.classList.toggle('is-on', t.dataset.tab === page));

  const app = $('#app');
  $('#tabbar').classList.toggle('is-hidden', page === 'scan' || page === 'detail');

  // 状态栏颜色

  const pg = $(`.page[data-page="${page}"]`);
  if (pg) pg.scrollTop = opts.keepScroll ? pg.scrollTop : 0;

  if (page === 'feed') renderFeed();
  if (page === 'map') renderMap();
  if (page === 'shelf') renderShelf();
  if (page === 'me') renderMe();
  if (page === 'scan') resetScan();

  // 入场动画
  if (pg) {
    pg.style.animation = 'none';
    void pg.offsetWidth;
    pg.style.animation = 'pageIn .3s cubic-bezier(.2,.9,.2,1)';
  }
}
function back() {
  const prev = state.history.pop() || 'feed';
  go(prev, { replace: true, keepScroll: true });
}
function gotoDetail(rid, fromCurrent = true) {
  renderDetail(rid);
  go('detail');
}

/* ---------------- 首页 feed ---------------- */
function postHTML(p) {
  const r = rec(p.rid), u = USERS[p.u];
  const liked = !!state.likes[p.id];
  return `
  <article class="post" data-post="${p.id}">
    <div class="post-head">
      <div class="avatar ${u.cls}">${u.avatar}</div>
      <div>
        <div class="post-user">${u.name}</div>
        <div class="post-meta">${p.time} · 上海</div>
      </div>
    </div>
    <p class="post-text">${p.text}</p>
    <div class="record-strip" data-open-rec="${r.id}">
      ${coverHTML(r)}
      <div class="rs-info">
        <div class="rs-title">${r.title}</div>
        <div class="rs-artist">${r.artist} · ${r.year}<span class="rs-badge">${r.genre.split(' / ')[0]}</span></div>
      </div>
    </div>
    <div class="post-actions">
      <button class="pa ${liked ? 'is-on' : ''}" data-like="${p.id}">${liked ? '♥' : '♡'} <b>${p.likes + (liked ? 1 : 0)}</b></button>
      <button class="pa" data-act="note">✎ ${p.notes}</button>
      <button class="pa" data-act="share">↗ 分享</button>
    </div>
  </article>`;
}

function renderFeed() {
  const list = $('#feedList');
  let posts = POSTS.slice();
  if (state.feedTab === '关注') posts = posts.filter(p => p.u !== 2);
  if (state.feedTab === '附近') posts = posts.filter(p => p.u === 0 || p.u === 1);
  if (state.feedTab === '新片速递') posts = posts.filter(p => rec(p.rid).year >= '2022');
  list.innerHTML = posts.length
    ? posts.map(postHTML).join('')
    : `<div class="empty">这里还空着<br>去社区里认识几位同好，就有内容了</div>`;
}

/* ---------------- 扫描识别 ---------------- */
let scanBusy = false;

function resetScan() {
  scanBusy = false;
  $('#scanSheet').className = 'scan-sheet';
  $('#scanSheet').setAttribute('inert','');
  $('#scanFrame').classList.remove('scanning', 'locked');
  $('#scanHint').textContent = '将取景框对准唱片封面，或扫条形码';
}

function startScan(mode = 'cover') {
  if (scanBusy) return;
  scanBusy = true;
  haptic(12);
  const frame = $('#scanFrame');
  frame.classList.add('scanning');
  $('#scanHint').textContent = mode === 'barcode' ? '正在读取条形码…' : '正在对焦…';
  $('#scanSheet').classList.add('is-open', 'is-loading');
  $('#scanSheet').removeAttribute('inert');

  // 模拟识别：本地随机挑一张（封面识别命中更高匹配度）
  const pool = mode === 'barcode' ? RECORDS : RECORDS;
  const pick = pool[Math.floor(Math.random() * Math.min(4, pool.length))];
  const match = mode === 'barcode' ? 99 : 88 + Math.floor(Math.random() * 11);

  setTimeout(() => {
    frame.classList.remove('scanning');
    frame.classList.add('locked');
    $('#scanHint').textContent = '识别完成';
    showRecognized({ ...pick, match });
  }, 1200);
}

function showRecognized(r) {
  const sheet = $('#scanSheet');
  sheet.classList.remove('is-loading');
  sheet.classList.add('is-done');

  const tabs = [
    { k: '综合', n: '' },
    { k: '评价', n: 99 },
    { k: '笔记', n: 61 },
    { k: '唱片箱', n: 93 },
  ];
  const ratings = [
    ['声音', '4.8', '低噪压片'],
    ['版本', '首版', '2023 复刻'],
    ['价格', r.price, '近 30 天'],
  ];

  $('#recResult').innerHTML = `
    <div class="rec-main">
      ${coverHTML(r)}
      <div class="rec-titles">
        <h3>${r.title}</h3>
        <p>${r.artist} · ${r.year} · ${r.label}</p>
        <span class="match">✓ 匹配 ${r.match}%</span>
      </div>
    </div>
    <div class="rec-specs">
      ${ratings.map(([a, b, c]) => `<div class="spec"><b>${b}</b><span>${a}</span><span style="opacity:.6">${c}</span></div>`).join('')}
    </div>
    <div class="rec-tabs">
      ${tabs.map((t, i) => `<button class="rt ${i ? '' : 'is-on'}" data-rectab="${t.k}">${t.k}${t.n ? `<b>${t.n}</b>` : ''}</button>`).join('')}
    </div>
    <div class="rec-pane" id="recPane">
      发行于 ${r.year}，${r.genre}。${r.desc}
      <div class="rec-more" style="margin-top:8px;font-size:12px;color:#8a8a92">点击「查看完整信息」进入唱片页</div>
    </div>
    <div class="sheet-actions">
      <button class="btn btn-ghost" data-shelf-add="${r.id}" id="recShelfBtn">${onShelf(r.id) ? '已在唱片箱' : '＋ 加入唱片箱'}</button>
      <button class="btn btn-primary" data-open-rec="${r.id}">查看完整信息</button>
    </div>`;

  // 分页切换
  $$('#recResult .rt').forEach(btn => {
    btn.onclick = () => {
      $$('#recResult .rt').forEach(b => b.classList.toggle('is-on', b === btn));
      const k = btn.dataset.rectab;
      const pane = $('#recPane');
      if (k === '综合') pane.innerHTML = `发行于 ${r.year}，${r.genre}。${r.desc}
        <div style="margin-top:8px;font-size:12px;color:#8a8a92">点击「查看完整信息」进入唱片页</div>`;
      if (k === '评价') pane.innerHTML = `<b>4.8 / 5</b> · 来自 99 条评价<br>
        大家最爱提的三点：<br>· 压片安静，几乎没有底噪<br>· 封套印刷比旧版耐看<br>· 二手价偏高，建议等复刻`;
      if (k === '笔记') pane.innerHTML = `音乐博主「针尖上的雨」写过一条长笔记：<br>
        「第二面第 3 首是全张的心跳，建议戴耳机听那一段鼓的空间。」`;
      if (k === '唱片箱') pane.innerHTML = `93 位用户把它放进了唱片箱，其中 41 位标注为「反复听」。`;
    };
  });

  const addBtn = $('#recShelfBtn');
  addBtn.onclick = () => {
    toggleShelf(r.id);
    addBtn.textContent = onShelf(r.id) ? '已在唱片箱' : '＋ 加入唱片箱';
    haptic();
  };
}

/* 关闭扫描结果 */
function closeScan() {
  $('#scanSheet').classList.remove('is-open');
  $('#scanSheet').setAttribute('inert','');
  $('#scanFrame').classList.remove('locked', 'scanning');
  $('#scanHint').textContent = '将取景框对准唱片封面，或扫条形码';
  scanBusy = false;
}

/* ---------------- 唱片详情 ---------------- */
function renderDetail(rid) {
  const r = rec(rid);
  const owned = onShelf(rid);
  const bars = Array.from({ length: 40 }, () => {
    const h = 8 + Math.round(Math.random() * 26);
    return `<i style="height:${h}px;opacity:${0.35 + Math.random() * 0.65}"></i>`;
  }).join('');

  $('#detailScroll').innerHTML = `
    <div class="detail-hero">
      <div class="bg" style="${coverStyle(r.grad)}"></div>
      <div class="dh-row">
        ${coverHTML(r, 'dh-cover')}
        <div class="dh-meta">
          <h1>${r.title}</h1>
          <p class="artist">${r.artist} · ${r.year} · ${r.label}</p>
          <span class="dh-badge">${r.genre}</span>
        </div>
      </div>
      <div class="detail-specs">
        <div class="spec"><b>${r.rpm}</b><span>转速</span></div>
        <div class="spec"><b>${r.press}</b><span>重量</span></div>
        <div class="spec"><b>${r.tracks}</b><span>曲目</span></div>
      </div>
    </div>

    <div class="detail-tabs">
      <button class="rt is-on" data-dtab="info">综合</button>
      <button class="rt" data-dtab="tracks">曲目</button>
      <button class="rt" data-dtab="notes">笔记</button>
    </div>

    <div class="detail-body" id="detailBody"></div>

    <div style="padding:0 22px;display:flex;gap:10px">
      <button class="btn btn-mint" data-shelf-add="${r.id}" id="detailShelf">${owned ? '✓ 已在唱片箱' : '＋ 加入唱片箱'}</button>
      <button class="btn btn-primary" data-act="share">分享声纹</button>
    </div>`;

  const body = $('#detailBody');
  const panes = {
    info: () => `
      <p class="pane-title">关于这张唱片</p>
      <p class="pane-text">${r.desc}</p>
      <div class="price-row">
        <div><b>${r.price}</b><small>近期成交价 · 版本 ${r.press}</small></div>
        <button class="btn btn-ghost" style="flex:0 0 auto;padding:9px 14px;font-size:12px" data-act="buy">去看版本</button>
      </div>
      <p class="pane-title">共振声纹</p>
      <div class="wave">${bars}</div>
      <p class="pane-text" style="font-size:12.5px">低频密度偏高，适合大音量或耳机细听。这张的声纹与「Ambient / Soul」听众重合最多。</p>`,
    tracks: () => `
      <p class="pane-title">曲目 ${r.tracks} 首</p>
      ${r.list.map((t, i) => `
        <div class="track" data-act="track" data-name="${t}">
          <span class="no">${String(i + 1).padStart(2, '0')}</span>
          <span>${t}</span>
          <span class="dur">${3 + (i % 3)}:${String(10 + i * 7).slice(0, 2)}</span>
        </div>`).join('')}
      <p class="pane-text" style="font-size:11.5px;color:#9a9aa2;margin-top:12px">试听需接入音源服务，当前为前端原型。</p>`,
    notes: () => `
      <p class="pane-title">同好笔记</p>
      ${USERS.slice(0, 2).map(u => `
        <div style="display:flex;gap:10px;margin-bottom:14px">
          <div class="avatar ${u.cls}" style="width:30px;height:30px;font-size:12px">${u.avatar}</div>
          <div><div style="font-size:12.5px;font-weight:650">${u.name}</div>
          <div class="pane-text" style="font-size:12.5px;margin:4px 0 0">这张要按顺序听完，翻面那一下是最有仪式感的时刻。</div></div>
        </div>`).join('')}
      <button class="btn btn-ghost" style="width:100%" data-act="note">✎ 写一条我的笔记</button>`,
  };
  body.innerHTML = panes.info();

  $$('.detail-tabs .rt').forEach(btn => {
    btn.onclick = () => {
      $$('.detail-tabs .rt').forEach(b => b.classList.toggle('is-on', b === btn));
      body.innerHTML = panes[btn.dataset.dtab]();
      $('#detailScroll').scrollTo({ top: 200, behavior: 'smooth' });
    };
  });

  const sb = $('#detailShelf');
  sb.onclick = () => {
    toggleShelf(rid);
    sb.textContent = onShelf(rid) ? '✓ 已在唱片箱' : '＋ 加入唱片箱';
    haptic();
  };
}

/* ---------------- 唱片箱 ---------------- */
function toggleShelf(rid) {
  const i = state.shelf.findIndex(s => s.rid === rid);
  if (i >= 0) { state.shelf.splice(i, 1); toast('已移出唱片箱'); }
  else { state.shelf.unshift({ rid, state: 'own' }); toast('已加入唱片箱'); }
  save();
}

function renderShelf() {
  const own = state.shelf.filter(s => s.state === 'own').length;
  const wish = state.shelf.filter(s => s.state === 'wish').length;
  $('#shelfStats').innerHTML = `
    <div class="stat"><b>${own + wish}</b><span>张唱片</span></div>
    <div class="stat"><b>${own}</b><span>已有</span></div>
    <div class="stat"><b>${wish}</b><span>想要</span></div>`;

  let items = state.shelf.slice();
  if (state.shelfTab === 'own') items = items.filter(s => s.state === 'own');
  if (state.shelfTab === 'wish') items = items.filter(s => s.state === 'wish');

  $('#shelfGrid').innerHTML = items.length ? items.map(({ rid, state: st }) => {
    const r = rec(rid);
    return `<div class="shelf-item" data-open-rec="${r.id}">
      <div class="shelf-cover" style="${coverStyle(r.grad)}">
        <span class="shelf-state ${st}">${st === 'own' ? '已有' : '想要'}</span>
        ${r.grad[2]}
      </div>
      <div class="shelf-title">${r.title}</div>
      <div class="shelf-sub">${r.artist} · ${r.year}</div>
    </div>`;
  }).join('') : `<div class="empty">这个分类还空着<br>用「识别」扫一张封面，就能放进来</div>`;
}

/* ---------------- 地图 ---------------- */
const TYPE_LABEL = { store: '唱片店', cafe: '黑胶咖啡', event: '限时活动' };
const TYPE_ICON = { store: '◎', cafe: '☕', event: '✦' };

function renderMap() {
  const wrap = $('#mapPins');
  const list = STORES.filter(s => state.mapFilter === 'all' || s.type === state.mapFilter);
  wrap.innerHTML = list.map(s => `
    <div class="pin ${state.activeStore === s.id ? 'is-on' : ''}" style="left:${s.x}%;top:${s.y}%" data-store="${s.id}">
      <div class="pin-dot ${s.type}">${TYPE_ICON[s.type]}</div>
      ${s.count > 1 ? `<span class="pin-count">${s.count}</span>` : ''}
      <span class="pin-label">${s.name}</span>
    </div>`).join('');

  $$('#mapPins .pin').forEach(pin => {
    pin.onclick = (e) => {
      e.stopPropagation();
      state.activeStore = pin.dataset.store;
      haptic();
      renderMap();
    };
  });

  const active = STORES.find(s => s.id === state.activeStore);
  const card = $('#mapCard');
  if (active) {
    const c = active;
    card.innerHTML = `
      <div class="mc-head">
        <div class="mc-thumb ${c.type}">${TYPE_ICON[c.type]}</div>
        <div>
          <div class="mc-title">${c.name}</div>
          <div class="mc-sub">${c.city} · ${TYPE_LABEL[c.type]}${c.count > 1 ? ` · 共 ${c.count} 家门店` : ''}</div>
        </div>
      </div>
      <div class="mc-tags">${c.tags.map(t => `<span class="tag">${t}</span>`).join('')}</div>
      <p class="pane-text" style="margin:10px 0 0;font-size:12.5px">${c.desc}</p>
      <div class="mc-actions">
        <button class="btn btn-ghost" data-act="collect">☆ 收藏</button>
        <button class="btn btn-primary" data-act="navigate">导航前往</button>
      </div>`;
    card.classList.add('is-open');
  } else {
    card.classList.remove('is-open');
    card.innerHTML = '';
  }
}

/* 地图拖拽（示意：缩放 + 平移） */
function initMapGesture() {
  const stage = $('#mapStage');
  const pins = $('#mapPins');
  let scale = 1, tx = 0, ty = 0;
  let dragging = false, sx = 0, sy = 0, startTx = 0, startTy = 0, moved = false;
  let pinch = null;

  const apply = () => {
    stage.style.transform = `translate(${tx}px,${ty}px) scale(${scale})`;
  };
  stage.addEventListener('pointerdown', e => {
    dragging = true; moved = false;
    sx = e.clientX; sy = e.clientY; startTx = tx; startTy = ty;
    stage.setPointerCapture(e.pointerId);
  });
  stage.addEventListener('pointermove', e => {
    if (!dragging) return;
    const dx = e.clientX - sx, dy = e.clientY - sy;
    if (Math.abs(dx) + Math.abs(dy) > 4) moved = true;
    tx = startTx + dx; ty = startTy + dy;
    apply();
  });
  stage.addEventListener('pointerup', () => { dragging = false; });
  stage.addEventListener('pointercancel', () => { dragging = false; });

  stage.addEventListener('wheel', e => {
    e.preventDefault();
    scale = Math.min(2.4, Math.max(0.8, scale - e.deltaY * 0.0016));
    apply();
  }, { passive: false });

  // 双指缩放
  const dist = t => Math.hypot(t[0].clientX - t[1].clientX, t[0].clientY - t[1].clientY);
  stage.addEventListener('touchstart', e => {
    if (e.touches.length === 2) { pinch = { d: dist(e.touches), s: scale }; dragging = false; }
  }, { passive: true });
  stage.addEventListener('touchmove', e => {
    if (e.touches.length === 2 && pinch) {
      scale = Math.min(2.4, Math.max(0.8, pinch.s * dist(e.touches) / pinch.d));
      apply();
    }
  }, { passive: true });
  stage.addEventListener('touchend', () => { pinch = null; });

  // 点击空白处收起卡片
  stage.addEventListener('click', () => { if (!moved && state.activeStore) { state.activeStore = null; renderMap(); } });
  $('#mapWrap').dataset.reset = '1';
  window._resetMap = () => { scale = 1; tx = 0; ty = 0; apply(); };
}

/* ---------------- 我的 ---------------- */
function renderMe() {
  $('#meRecords').textContent = state.shelf.length;
}

/* ---------------- 搜索 ---------------- */
function openSearch() {
  $('#searchOverlay').classList.add('is-open');
  $('#searchInput').value = '';
  renderSearch('');
  setTimeout(() => $('#searchInput').focus(), 120);
}
function closeSearch() { $('#searchOverlay').classList.remove('is-open'); }

function renderSearch(q) {
  const body = $('#searchBody');
  const key = q.trim().toLowerCase();
  const hot = RECORDS.slice(0, 3);
  if (!key) {
    body.innerHTML = `<div class="sec-label">大家都在搜</div>
      ${hot.map(r => srRow(r, '热门')).join('')}
      <div class="sec-label">试试扫封面</div>
      <button class="btn btn-primary" style="width:100%" data-goto="scan">◎ 打开识别</button>`;
    return;
  }
  const hits = RECORDS.filter(r =>
    (r.title + r.artist + r.label + r.genre).toLowerCase().includes(key));
  const stores = STORES.filter(s => s.name.toLowerCase().includes(key));
  body.innerHTML = (hits.length || stores.length) ? `
    ${hits.length ? `<div class="sec-label">唱片 · ${hits.length}</div>${hits.map(r => srRow(r, r.artist)).join('')}` : ''}
    ${stores.length ? `<div class="sec-label">唱片店 · ${stores.length}</div>
      ${stores.map(s => `<div class="sr-item" data-store-jump="${s.id}">
        <div class="mc-thumb ${s.type}" style="width:44px;height:44px">${TYPE_ICON[s.type]}</div>
        <div><div class="sr-title">${s.name}</div><div class="sr-sub">${s.city} · ${TYPE_LABEL[s.type]}</div></div>
      </div>`).join('')}` : ''}`
    : `<div class="empty">没找到「${q}」<br>换成艺人名或厂牌试试</div>`;
}
function srRow(r, sub) {
  return `<div class="sr-item" data-open-rec="${r.id}">
    ${coverHTML(r)}
    <div><div class="sr-title">${r.title}</div><div class="sr-sub">${sub} · ${r.year}</div></div>
  </div>`;
}

/* ---------------- 全局事件委托 ---------------- */
document.addEventListener('click', e => {
  const t = e.target.closest('[data-goto],[data-back],[data-tab],[data-act],[data-open-rec],[data-like],[data-shelf-add],[data-feedtab],[data-shelftab],[data-filter],[data-store-jump]');
  if (!t) {
    // 点击搜索遮罩外空白
    return;
  }

  // 底部 tab
  if (t.dataset.tab) { state.history = []; go(t.dataset.tab, { replace: true }); return; }
  if (t.hasAttribute('data-goto')) {
    const p = t.dataset.goto;
    closeSearch();
    go(p, { replace: p === 'scan' });
    return;
  }
  if (t.hasAttribute('data-back')) { back(); return; }

  // 打开唱片
  if (t.dataset.openRec) {
    closeScan();
    closeSearch();
    gotoDetail(t.dataset.openRec);
    return;
  }

  // 点赞
  if (t.dataset.like) {
    const id = t.dataset.like;
    toast('演示模式：点赞不可操作');
    return;
  }

  // 唱片箱
  if (t.dataset.shelfAdd) {
    toast('演示模式：加入唱片箱不可操作');
    return;
    toggleShelf(t.dataset.shelfAdd);
    t.textContent = onShelf(t.dataset.shelfAdd) ? '✓ 已在唱片箱' : '＋ 加入唱片箱';
    return;
  }

  // feed 分类
  if (t.dataset.feedtab) {
    state.feedTab = t.dataset.feedtab;
    $$('#feedChips .chip').forEach(c => c.classList.toggle('is-on', c === t));
    renderFeed();
    return;
  }
  if (t.dataset.shelftab) {
    state.shelfTab = t.dataset.shelftab;
    $$('#shelfChips .chip').forEach(c => c.classList.toggle('is-on', c === t));
    renderShelf();
    return;
  }
  if (t.dataset.filter) {
    state.mapFilter = t.dataset.filter;
    state.activeStore = null;
    $$('#mapFilters .mf').forEach(b => b.classList.toggle('is-on', b === t));
    renderMap();
    return;
  }
  if (t.dataset.storeJump) {
    state.activeStore = t.dataset.storeJump;
    state.mapFilter = 'all';
    closeSearch();
    go('map');
    return;
  }

  // 动作
  const act = t.dataset.act;
  if (!act) return;
  const handle = {
    'open-search': openSearch,
    'close-search': closeSearch,
    'toggle-flash': () => toast('闪光灯已' + (handle._f = !handle._f ? '关闭' : '开启')),
    'barcode': () => startScan('barcode'),
    'album-input': () => $('#fileInput').click(),
    'share': () => toast('分享链接已复制（原型演示）'),
    'note': () => toast('笔记编辑器待接入后端后开放'),
    'buy': () => toast('版本比价待接入后端后开放'),
    'track': () => toast(`试听「${t.dataset.name}」需要音源服务`),
    'locate': () => { window._resetMap?.(); toast('已回到全国视图'); },
    'collect': () => toast('已收藏这家店'),
    'navigate': () => toast('导航需接入地图服务'),
    'reset': () => {
      localStorage.removeItem(KEY);
      state.likes = {}; state.shelf = SHELF_SEED.slice();
      save(); renderFeed(); renderShelf(); renderMe();
      toast('演示数据已重置');
    },
  }[act];
  if (handle) { haptic(); handle(); }
});

/* 扫描页交互 */
function initScan() {
  $('#shutter').onclick = () => startScan('cover');
  $('#scanFrame').onclick = () => startScan('cover');
  $('#scanSheet').addEventListener('click', e => {
    if (e.target.id === 'scanSheet') closeScan();
  });
  $('#fileInput').onchange = e => {
    if (e.target.files?.[0]) startScan('cover');
    e.target.value = '';
  };
}

/* 搜索输入 */
function initSearch() {
  $('#searchInput').addEventListener('input', e => renderSearch(e.target.value));
}

/* 启动 */
load();
initScan();
initSearch();
initMapGesture();
window._resetMap?.();
go('feed', { replace: true, force: true });
// 首页初始渲染（hero 需要 feed 数据）
renderFeed();

/* 页面入场动画 */
const style = document.createElement('style');
style.textContent = `@keyframes pageIn{from{opacity:0;transform:translateX(14px)}to{opacity:1;transform:none}}`;
document.head.appendChild(style);


/* =========================================================
   演示模式：只看不玩
   - 点按钮、切 Tab、点唱片、拖地图 → 照常显示（动画/界面变化）
   - 点完立刻弹回初始状态，不保存点赞、不加唱片箱、不写 localStorage
   - 任何用户操作都不会改变数据
   ========================================================= */
(function () {
  const bar = document.createElement('div');
  bar.className = 'demo-bar';
  bar.innerHTML = '<b>DEMO MODE</b> · 演示模式：只展示界面，点按会回到初始状态';
  (document.getElementById('device') || document.body).appendChild(bar);

  const dev = document.getElementById('device');
  let busy = false;

  function resetToFeed() {
    state.page = 'feed';
    state.history = [];
    state.feedTab = '推荐';
    state.shelfTab = 'all';
    state.mapFilter = 'all';
    state.activeStore = null;
    state.likes = {};
    state.shelf = SHELF_SEED.slice();
    $$('#feedChips .chip').forEach(c => c.classList.toggle('is-on', c.dataset.feedtab === '推荐'));
    $$('#shelfChips .chip').forEach(c => c.classList.toggle('is-on', c.dataset.shelftab === 'all'));
    $$('#mapFilters .mf').forEach(b => b.classList.toggle('is-on', b.dataset.filter === 'all'));
    window._resetMap?.();
    const pg = $('.page[data-page="feed"]');
    if (pg) pg.scrollTop = 0;
    go('feed', { replace: true, force: true, keepScroll: true });
    renderFeed();
  }

  function revert() {
    if (busy) return;
    busy = true;
    setTimeout(() => {
      resetToFeed();
      setTimeout(() => { busy = false; }, 220);
    }, 450);
  }

  dev.addEventListener('click', e => {
    const t = e.target;
    if (!t.closest) return;
    if (t.closest('button,[data-open-rec],[data-like],[data-shelf-add],[data-goto],[data-back],[data-filter],[data-feedtab],[data-shelftab],[data-store],.pin,.record-strip,.post,.map-card,#tabbar')) revert();
  }, true);
})();
