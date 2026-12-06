/* ============================================================
   一起吃吧 · 组队（team）
   依赖：DATA / Store / UI
   ============================================================ */
(function () {
  'use strict';

  var lbTab = 'team';

  function st() { return Store.state; }
  function esc(v) { return UI.esc(v); }
  function ic(n, s, c) { return UI.icon(n, s, c); }
  function A(name, v) {
    return ' data-act="' + name + '"' + (v == null ? '' : ' data-v="' + esc(v) + '"');
  }

  function deltaText(v) {
    // 体重数字在「一起吃吧」里不再出现，只保留一条兼容函数
    return '';
  }

  function avatarColor(id) {
    var map = {
      me: '#1C6B78',
      xiaoman: '#D99A2B',
      aqiang: '#C4543D',
      lili: '#5B8C7A',
      daxiong: '#7A6A9B'
    };
    return map[id] || '#1C6B78';
  }

  function memberRow(m, weekly, selfStruct, selfStreak) {
    var isSelf = !!m.self;
    var kicked = m.status === 'kicked';
    var warning = m.status === 'warning';
    var delta = isSelf ? weekly.weightChange : m.deltaKg;
    var structDays = isSelf ? selfStruct : (m.structDays == null ? 0 : m.structDays);
    var streak = isSelf ? selfStreak : null;
    var dTxt = deltaText(delta);
    var dCls = delta == null ? '' : (Number(delta) < 0 ? 'good' : Number(delta) > 0 ? 'bad' : '');
    var tags = '';
    if (isSelf) tags += '<span class="tm-tag you">你</span>';
    if (m.role === '队长') tags += '<span class="tm-crown">' + ic('crown', 10) + '队长</span>';
    if (warning) tags += '<span class="tm-tag danger">淘汰边缘</span>';
    if (kicked) tags += '<span class="tm-tag gray">已离开</span>';
    var note = m.note || '';
    if (isSelf && streak != null) note = '连续坚持 ' + streak + ' 天';
    var noteCls = warning ? ' danger' : '';
    var right = '';
    if (warning && m.kickable) {
      right = '<button type="button" class="tm-kick" data-act="team.kick" data-v="' + esc(m.id) + '">请出小队</button>';
    } else if (kicked) {
      right = '<span class="tm-status">已离队</span>';
    } else {
      right = '<span class="tm-status ok">正常</span>';
    }
    return '<div class="team-row' + (isSelf ? ' is-self' : '') + (kicked ? ' is-kicked' : '') + '">' +
      '<div class="tm-avatar" style="background:' + avatarColor(m.id) + '">' + esc(m.avatar || m.name.slice(0, 1)) + '</div>' +
      '<div class="tm-main">' +
      '<div class="tm-line1"><b>' + esc(m.name) + '</b>' + tags + '</div>' +
      '<div class="tm-line2">这周记了 ' + structDays + '/7 天 <b class="' + dCls + '">' + esc(dTxt) + '</b></div>' +
      (note ? '<div class="tm-note' + noteCls + '">' + esc(note) + '</div>' : '') +
      '</div>' +
      '<div class="tm-right">' + right + '</div>' +
      '</div>';
  }

  /* ============================================================
     一起吃吧（真实后端）：建队 / 邀请码分享 / 邀请码加入
     ------------------------------------------------------------
     这里不排名、不看体重、不设淘汰。只回答两件事：
     这周一起吃了几天、大家最近吃了些什么。
     ============================================================ */
  var teamCache = null;      // 当前队伍（来自 /api/team）
  var teamState = 'idle';    // idle | loading | ready | error | offline
  var teamErr = '';
  var joinCode = '';
  var joinPreview = null;
  var joinErr = '';
  var nameDraft = '';

  function apiOn() { return !!(window.API && API.enabled && API.token && !st().guest); }

  function loadTeam(force) {
    if (!apiOn()) { teamState = 'offline'; teamCache = null; return Promise.resolve(); }
    if (teamState === 'ready' && !force && teamCache !== undefined) { /* 有缓存也允许刷新 */ }
    teamState = 'loading';
    if (!teamCache) UI.refresh();
    return API.teamGet().then(function (r) {
      if (!r.ok) {
        teamState = 'error';
        teamErr = r.message || '读取队伍失败';
      } else {
        teamState = 'ready';
        teamCache = r.team;
        teamErr = '';
      }
      UI.refresh();
    });
  }

  function fmtDelta(v) {
    return '';
  }

  function realMemberRow(m) {
    var days = m.recordDays || 0;
    var tags = '';
    if (m.self) tags += '<span class="tm-tag you">你</span>';
    if (m.role === '队长') tags += '<span class="tm-crown">' + ic('crown', 10) + '队长</span>';
    var right = '';
    if (teamCache && teamCache.isOwner && !m.self) {
      right = '<button type="button" class="tm-kick" data-act="team.kick" data-v="' + esc(m.userId) + '">移出</button>';
    } else {
      right = '<span class="tm-status ok">' + (days ? '这周来过 ' + days + ' 天' : '这周还没来') + '</span>';
    }
    // 不比较、不排名：只把各自这周的状态摆出来
    var line2 = days >= 6 ? '这周几乎每天都在' : days >= 3 ? '这周来了 ' + days + ' 天' : days > 0 ? '这周来过 ' + days + ' 天' : '这周还没来过，也不催';
    return '<div class="team-row' + (m.self ? ' is-self' : '') + '">' +
      '<div class="tm-avatar" style="background:' + avatarColor(String(m.userId % 5)) + '">' + esc((m.nickname || m.name || '队').slice(0, 1)) + '</div>' +
      '<div class="tm-main">' +
        '<div class="tm-line1"><b>' + esc(m.name) + '</b>' + tags + '</div>' +
        '<div class="tm-line2">' + esc(line2) + '</div>' +
        (m.lastMeal ? '<div class="tm-note">最近吃了 ' + esc(m.lastMeal) + '</div>' : '') +
      '</div>' +
      '<div class="tm-right">' + right + '</div>' +
      '</div>';
  }

  /* ---------- 未加入任何队伍 ---------- */
  function noTeamHtml(head) {
    var joinBlock =
      '<div class="card team-join">' +
        '<div class="team-join-t">用邀请码加入</div>' +
        '<div class="tm-line2" style="margin:4px 0 10px">向队长要 6 位邀请码，输进去即可入队</div>' +
        '<div class="code-row">' +
          '<input class="input" id="joinCodeInput" type="text" maxlength="6" placeholder="例如 A3K9PZ" value="' + esc(joinCode) + '" autocapitalize="characters" autocomplete="off" />' +
          '<button class="btn soft" data-act="team.preview">查询</button>' +
        '</div>' +
        (joinErr ? '<div class="form-error">' + esc(joinErr) + '</div>' : '') +
        (joinPreview
          ? ('<div class="team-preview">' +
              '<div><b>' + esc(joinPreview.name) + '</b></div>' +
              '<div class="tm-line2">队长 ' + esc(joinPreview.owner || '—') + ' · 已有 ' + joinPreview.memberCount + '/' + joinPreview.memberMax + ' 人</div>' +
              '<button class="btn primary block" style="margin-top:10px" data-act="team.join">确认加入</button>' +
            '</div>')
          : '') +
      '</div>';

    return '<div class="screen">' + head + '<div class="scroll">' +
      '<div class="team-hero team-hero-new">' +
        '<div class="team-hero-top"><span class="team-season">一直开着 · 随时能来</span></div>' +
        '<div class="team-name">还没有加入队伍</div>' +
        '<div class="team-gap" style="margin-top:6px"><span>拉上几个朋友，一起记记今天吃了什么，不排先后</span></div>' +
      '</div>' +
      '<div class="card team-create">' +
        '<div class="team-join-t">创建队伍</div>' +
        '<div class="tm-line2" style="margin:4px 0 10px">创建后你自动成为队长，会拿到一个 6 位邀请码</div>' +
        '<div class="phone-input"><input id="teamNameInput" type="text" maxlength="20" placeholder="给队伍起个名字（2–20 字）" value="' + esc(nameDraft) + '" /></div>' +
        '<button class="btn primary block" style="margin-top:10px" data-act="team.create">创建队伍</button>' +
      '</div>' +
      joinBlock +
      '<div class="team-footnote">这里不排名、不比体重。谁这周来过几天、最近吃了什么，都摆在这儿。</div>' +
      '</div></div>';
  }

  /* ---------- 已在队伍中 ---------- */
  function inTeamHtml(head, team) {
    var members = (team.members || []).map(realMemberRow).join('');
    // 全队这周来过几天：不按人比较，只报一个总数
    var totalDays = (team.members || []).reduce(function (a, m) { return a + (m.recordDays || 0); }, 0);

    var hero = '<div class="team-hero">' +
      '<div class="team-hero-top"><span class="team-season">一直开着 · 随时能来</span>' +
      '<span class="team-live">一起吃着</span></div>' +
      '<div class="team-name">' + esc(team.name) + '</div>' +
      '<div class="team-rank-row"><div><span>队员</span><b>' + team.memberCount + ' / ' + team.memberMax + ' 人</b></div>' +
      '<span class="team-pct">' + (team.isOwner ? '你是队长' : '你是队员') + '</span></div>' +
      '<div class="team-power"><span>这周大家一起吃了</span><b>' + totalDays + '</b><em>天</em></div>' +
      '</div>';

    var invite = '<div class="card team-invite">' +
      '<div class="between"><div class="team-join-t">队伍邀请码</div>' +
      '<span class="tm-tag you">' + team.memberCount + '/' + team.memberMax + ' 人</span></div>' +
      '<div class="team-code-box"><span class="team-code" id="teamCodeText">' + esc(team.code) + '</span></div>' +
      '<div class="team-invite-acts">' +
        '<button class="btn soft" data-act="team.copy">复制邀请码</button>' +
        '<button class="btn soft" data-act="team.share">分享给朋友</button>' +
      '</div>' +
      (team.isOwner ? '<div style="margin-top:10px"><button class="text-btn" data-act="team.renew">换一个邀请码</button></div>' : '') +
      '<div class="tm-note" style="margin-top:8px">朋友在「组队」页输入这个码就能加入，最多 ' + team.memberMax + ' 人</div>' +
      '</div>';

    var body = hero + invite +
      '<div class="section-title"><span>大家在干嘛</span><span class="link">' + team.memberCount + ' 人</span></div>' +
      '<div class="card team-list">' + (members || '<div class="empty" style="padding:20px 0">还没有队员</div>') + '</div>' +
      '<div class="card">' +
        '<button class="btn block" data-act="team.leave">' + (team.isOwner ? '解散队伍' : '退出队伍') + '</button>' +
      '</div>' +
      '<div class="team-footnote">比的是这周一起吃了几顿、记了几天，不看体重。</div>';

    return '<div class="screen">' + head + '<div class="scroll">' + body + '</div></div>';
  }

  UI.register('team', function () {
    var head = UI.header('一起吃吧', {
      back: false,
      right: '<button type="button" class="team-rank-btn" data-act="team.leaderboard"><span class="team-rank-trophy">🧾</span> 这周谁来了</button>'
    });

    if (teamCache == null && teamState === 'idle') { maybeLoad(); }
    if (teamCache == null && teamState === 'loading') {
      return { html: '<div class="screen">' + head + '<div class="scroll"><div class="empty" style="padding:60px 0">正在读取队伍…</div></div></div>', tab: 'team' };
    }
    if (teamState === 'offline') {
      return {
        html: '<div class="screen">' + head + '<div class="scroll"><div class="team-empty">' +
          '<div class="team-empty-ic">' + ic('shield', 38) + '</div>' +
          '<h3>组队需要登录</h3><p>队伍数据保存在服务器上，<br>登录后才能创建或加入。</p>' +
          '</div></div></div>', tab: 'team'
      };
    }
    if (teamState === 'error') {
      return {
        html: '<div class="screen">' + head + '<div class="scroll"><div class="team-empty">' +
          '<div class="team-empty-ic">' + ic('shield', 38) + '</div>' +
          '<h3>读取失败</h3><p>' + esc(teamErr || '网络异常') + '</p>' +
          '<button class="btn primary block" data-act="team.reload">重试</button>' +
          '</div></div></div>', tab: 'team'
      };
    }

    var html = teamCache ? inTeamHtml(head, teamCache) : noTeamHtml(head);
    return { html: html, tab: 'team' };
  });

  /** 没有缓存时拉取一次；loadTeam 内部只在必要时 refresh，避免死循环 */
  function maybeLoad() {
    if (teamState === 'loading') return;
    if (!apiOn()) { teamState = 'offline'; return; }
    loadTeam(true);
  }

  UI.action('team.reload', function () { loadTeam(true); });

  UI.action('team.create', function () {
    var el = document.getElementById('teamNameInput');
    if (el) nameDraft = el.value.trim();
    if (nameDraft.length < 2) { UI.toast('队伍名称至少 2 个字'); return; }
    UI.toast('正在创建…');
    API.teamCreate(nameDraft).then(function (r) {
      if (!r.ok) { UI.toast(r.message || '创建失败'); return; }
      teamCache = r.team; teamState = 'ready'; nameDraft = '';
      UI.toast('队伍创建成功');
      UI.refresh();
    });
  });

  UI.action('team.preview', function () {
    var el = document.getElementById('joinCodeInput');
    if (el) joinCode = el.value.trim().toUpperCase();
    joinErr = ''; joinPreview = null;
    if (!joinCode) { joinErr = '请输入邀请码'; UI.refresh(); return; }
    API.teamPreview(joinCode).then(function (r) {
      if (!r.ok) { joinErr = r.message || '查询失败'; joinPreview = null; UI.refresh(); return; }
      joinPreview = r.data;
      UI.refresh();
    });
  });

  UI.action('team.join', function () {
    if (!joinPreview) { UI.toast('请先查询邀请码'); return; }
    UI.toast('正在加入…');
    API.teamJoin(joinCode).then(function (r) {
      if (!r.ok) { joinErr = r.message || '加入失败'; joinPreview = null; UI.refresh(); return; }
      teamCache = r.team; teamState = 'ready'; joinCode = ''; joinPreview = null; joinErr = '';
      UI.toast('已加入「' + teamCache.name + '」');
      UI.refresh();
    });
  });

  UI.action('team.copy', function () {
    var code = teamCache && teamCache.code;
    if (!code) return;
    var done = function () { UI.toast('邀请码已复制：' + code); };
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(code).then(done).catch(function () {
        window.prompt('长按复制邀请码', code);
      });
    } else {
      window.prompt('长按复制邀请码', code);
    }
  });

  UI.action('team.share', function () {
    if (!teamCache) return;
    var text = '我在「嚼两口」建了个一起吃饭的小队「' + teamCache.name + '」，邀请码 ' + teamCache.code + '，一起来记记今天吃了什么。';
    if (navigator.share) {
      navigator.share({ title: '嚼两口 · 组队邀请', text: text }).catch(function () {});
      return;
    }
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(text).then(function () { UI.toast('邀请文字已复制，去粘贴给朋友'); })
        .catch(function () { window.prompt('长按复制邀请文字', text); });
      return;
    }
    window.prompt('长按复制邀请文字', text);
  });

  UI.action('team.renew', function () {
    UI.confirm({ title: '换一个邀请码？', text: '旧邀请码会立即失效，已经加入的队员不受影响。', ok: '换一个' })
      .then(function (yes) {
        if (!yes) return;
        API.teamRenewCode().then(function (r) {
          if (!r.ok) { UI.toast(r.message || '操作失败'); return; }
          teamCache = r.team;
          UI.toast('新邀请码：' + teamCache.code);
          UI.refresh();
        });
      });
  });

  UI.action('team.leave', function () {
    if (!teamCache) return;
    var owner = teamCache.isOwner;
    UI.confirm({
      title: owner ? '解散「' + teamCache.name + '」？' : '退出「' + teamCache.name + '」？',
      text: owner ? '解散后所有队员都会被移出，队伍不能恢复。' : '退出后需要新的邀请码才能重新加入。',
      ok: owner ? '解散队伍' : '退出队伍',
      danger: true
    }).then(function (yes) {
      if (!yes) return;
      API.teamLeave().then(function (r) {
        if (!r.ok) { UI.toast(r.message || '操作失败'); return; }
        teamCache = null; teamState = 'ready';
        UI.toast(owner ? '队伍已解散' : '已退出队伍');
        UI.refresh();
      });
    });
  });

  UI.action('team.kick', function (v) {
    if (!teamCache || !teamCache.isOwner) return;
    var m = (teamCache.members || []).filter(function (x) { return String(x.userId) === String(v); })[0];
    if (!m) return;
    UI.confirm({ title: '把「' + m.name + '」移出队伍？', text: '移出后他可以凭新的邀请码重新加入。', ok: '移出', danger: true })
      .then(function (yes) {
        if (!yes) return;
        API.teamKick(v).then(function (r) {
          if (!r.ok) { UI.toast(r.message || '操作失败'); return; }
          teamCache = r.team;
          UI.toast('已移出');
          UI.refresh();
        });
      });
  });

  /* ============================================================
     全服排行榜
     ============================================================ */

  var LB_TABS = [
    { k: 'team', label: '这周大家' }
  ];

  function lbMedal(rank) {
    return String(rank);
  }

  function lbColor(name) {
    var colors = ['#1C6B78', '#D99A2B', '#5B8C7A', '#7A6A9B', '#C4543D'];
    var sum = 0;
    for (var i = 0; i < String(name || '').length; i++) sum += String(name).charCodeAt(i);
    return colors[sum % colors.length];
  }

  function lbTeamRows(lb) {
    if (!lb.teams.length) {
      return '<div class="empty" style="padding:26px 0">还没有小队上榜，<br>去组队页创建一个吧</div>';
    }
    return lb.teams.map(function (t) {
      var self = !!t.self;
      return '<div class="lb-row' + (self ? ' is-self' : '') + '">' +
        '<div class="lb-rank">' + lbMedal(t.rank) + '</div>' +
        '<div class="lb-main"><div class="lb-name">' + esc(t.name) +
        (self ? ' <span class="lb-you">我的小队</span>' : '') + '</div>' +
        '<div class="lb-sub">' + t.memberCount + ' 个人一起吃着</div></div>' +
        '<div class="lb-value">' + UI.fmtInt(t.days || 0) + '<span>天</span></div></div>';
    }).join('');
  }

  function lbSelfBar(active, self) {
    var label = '我的小队';
    var value = self.teamRank ? '第 ' + self.teamRank + ' 个' : '还没组队';
    var sub = self.teamDays != null ? '这周一起吃了 ' + self.teamDays + ' 天' : '去组队页创建一个';
    return '<div class="lb-selfbar">' +
      '<div class="lb-self-label">' + label + '</div>' +
      '<div class="lb-self-main"><b>' + value + '</b><span>' + sub + '</span></div>' +
      '<div class="lb-self-dot"></div>' +
      '</div>';
  }

  /* ---------- 排行榜：真实数据 ---------- */
  var lbCache = null;
  var lbState = 'idle'; // idle | loading | ready | error | offline
  var lbErr = '';

  function lbApiOn() { return !!(window.API && API.enabled && API.token && !st().guest); }

  function loadLeaderboard() {
    if (!lbApiOn()) { lbState = 'offline'; return; }
    lbState = 'loading';
    if (!lbCache) UI.refresh();
    API.leaderboardGet().then(function (r) {
      if (!r.ok) { lbState = 'error'; lbErr = r.message || '读取榜单失败'; }
      else { lbState = 'ready'; lbCache = r.data; lbErr = ''; }
      UI.refresh();
    });
  }

  UI.register('leaderboard', function (params) {
    var p = params || {};
    lbTab = 'team';
    var head = UI.header('谁在吃', { right: '<span class="lb-season">这周</span>' });

    if (lbCache == null && lbState === 'idle') loadLeaderboard();
    if (lbCache == null) {
      var msg = lbState === 'offline' ? '这个页面需要登录后才能看'
        : lbState === 'error' ? (lbErr || '网络异常')
          : '正在读取榜单…';
      return {
        html: '<div class="screen">' + head + '<div class="scroll"><div class="team-empty">' +
          '<div class="team-empty-ic">' + ic('chart', 38) + '</div>' +
          '<h3>' + (lbState === 'loading' ? '加载中' : '暂时无法显示') + '</h3>' +
          '<p>' + esc(msg) + '</p>' +
          (lbState === 'error' ? '<button class="btn primary block" data-act="lb.reload">重试</button>' : '') +
          '</div></div></div>', tabs: false
      };
    }

    var lb = lbCache;
    var self = lb.self || {};

    var tabs = '<div class="lb-tabs">' + LB_TABS.map(function (t) {
      return '<button type="button" class="lb-tab' + (lbTab === t.k ? ' on' : '') + '"' +
        ' data-act="lb.tab" data-v="' + t.k + '" aria-selected="' + (lbTab === t.k ? 'true' : 'false') + '">' + t.label + '</button>';
    }).join('') + '</div>';

    var rows = lbTeamRows(lb);
    var title = '这周谁来得最多';
    var note = '<div class="lb-note">这里只数「这周有几天来过」，不排名次、不看体重、不比热量。' +
      '来得少不代表做得差，只是这几天没空。目前共 ' + (lb.teams.length || 0) + ' 个小队。</div>';

    var body = tabs +
      '<div class="section-title" style="margin-top:2px"><span>' + title + '</span>' +
      '<span class="link">' + (lb.updated || '实时') + '</span></div>' +
      '<div class="lb-list">' + rows + '</div>' + note;

    return {
      html: '<div class="screen">' + head + '<div class="scroll lb-scroll">' + body + '</div>' + lbSelfBar(lbTab, self) + '</div>',
      tabs: false
    };
  });

  UI.action('team.leaderboard', function () {
    lbTab = 'team';
    UI.go('leaderboard');
  });

  UI.action('lb.tab', function () {
    lbTab = 'team';
    UI.refresh({ preserveScroll: false, resetScroll: true });
  });

  UI.action('lb.reload', function () { lbCache = null; lbState = 'idle'; loadLeaderboard(); });
})();
