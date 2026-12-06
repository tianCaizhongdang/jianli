/* ============================================================
   贴纸（表情包）
   ------------------------------------------------------------
   不是聊天软件那种静态表情，而是「角色突然做个小动作」：
   识别完成、今天吃得不错、好几天没来……都会冒一张贴纸出来。
   全部用内联 SVG 画，不依赖外部图片，离线也能用。
   ============================================================ */
window.Stickers = (function () {
  'use strict';

  /* 每张贴纸：id、名字、一句话、画法 */
  const SET = {
    cheer: {
      id: 'cheer', name: '举双手', mood: '恭喜',
      svg: `<svg viewBox="0 0 120 120" xmlns="http://www.w3.org/2000/svg">
        <circle cx="60" cy="62" r="40" fill="#FFE9A8"/>
        <circle cx="60" cy="62" r="40" fill="none" stroke="#F5C66B" stroke-width="3"/>
        <circle cx="47" cy="55" r="5.5" fill="#4A3A10"/>
        <circle cx="73" cy="55" r="5.5" fill="#4A3A10"/>
        <path d="M48 74q12 14 24 0" fill="none" stroke="#4A3A10" stroke-width="4.5" stroke-linecap="round"/>
        <ellipse cx="36" cy="68" rx="7" ry="4.5" fill="#FFB6A0" opacity=".75"/>
        <ellipse cx="84" cy="68" rx="7" ry="4.5" fill="#FFB6A0" opacity=".75"/>
        <path d="M28 44 18 28M92 44 102 28" stroke="#4A3A10" stroke-width="5" stroke-linecap="round"/>
        <path d="M14 26 10 16M22 22 20 12M106 26 110 16M98 22 100 12" stroke="#F5A623" stroke-width="4" stroke-linecap="round"/>
      </svg>`
    },
    yum: {
      id: 'yum', name: '好吃', mood: '馋了',
      svg: `<svg viewBox="0 0 120 120" xmlns="http://www.w3.org/2000/svg">
        <ellipse cx="60" cy="66" rx="42" ry="38" fill="#FFD86B"/>
        <ellipse cx="60" cy="66" rx="42" ry="38" fill="none" stroke="#F0B840" stroke-width="3"/>
        <path d="M42 56q6-8 12 0" fill="none" stroke="#4A3A10" stroke-width="4.5" stroke-linecap="round"/>
        <path d="M66 56q6-8 12 0" fill="none" stroke="#4A3A10" stroke-width="4.5" stroke-linecap="round"/>
        <path d="M46 76q14 12 28 0" fill="none" stroke="#4A3A10" stroke-width="4.5" stroke-linecap="round"/>
        <path d="M56 88q4 8 8 0" fill="#FF8A70"/>
        <circle cx="34" cy="72" r="6" fill="#FFB6A0" opacity=".8"/>
        <circle cx="86" cy="72" r="6" fill="#FFB6A0" opacity=".8"/>
        <path d="M96 28q10-6 12 4" stroke="#F5A623" stroke-width="4" fill="none" stroke-linecap="round"/>
      </svg>`
    },
    sleep: {
      id: 'sleep', name: '困了', mood: '夜晚',
      svg: `<svg viewBox="0 0 120 120" xmlns="http://www.w3.org/2000/svg">
        <circle cx="60" cy="64" r="38" fill="#FFF1C9"/>
        <circle cx="60" cy="64" r="38" fill="none" stroke="#F5C66B" stroke-width="3"/>
        <path d="M42 60q8 6 16 0" fill="none" stroke="#4A3A10" stroke-width="4.5" stroke-linecap="round"/>
        <path d="M64 60q8 6 16 0" fill="none" stroke="#4A3A10" stroke-width="4.5" stroke-linecap="round"/>
        <ellipse cx="60" cy="78" rx="7" ry="5" fill="#4A3A10"/>
        <path d="M84 22h16l-16 16h16" fill="none" stroke="#B8860B" stroke-width="4" stroke-linecap="round" stroke-linejoin="round"/>
        <path d="M96 46h10l-10 10h10" fill="none" stroke="#D9A93C" stroke-width="3.5" stroke-linecap="round" stroke-linejoin="round"/>
      </svg>`
    },
    hug: {
      id: 'hug', name: '抱抱', mood: '安慰',
      svg: `<svg viewBox="0 0 120 120" xmlns="http://www.w3.org/2000/svg">
        <path d="M60 100C34 82 18 68 18 50a19 19 0 0 1 33-12 19 19 0 0 1 33 12c0 18-16 32-24 50Z" fill="#FFC1A8" opacity=".55"/>
        <circle cx="60" cy="58" r="34" fill="#FFE9A8"/>
        <circle cx="60" cy="58" r="34" fill="none" stroke="#F0B840" stroke-width="3"/>
        <path d="M44 52q7-7 14 0" fill="none" stroke="#4A3A10" stroke-width="4.5" stroke-linecap="round"/>
        <path d="M62 52q7-7 14 0" fill="none" stroke="#4A3A10" stroke-width="4.5" stroke-linecap="round"/>
        <path d="M50 70q10 8 20 0" fill="none" stroke="#4A3A10" stroke-width="4.5" stroke-linecap="round"/>
        <circle cx="34" cy="64" r="5" fill="#FFB6A0" opacity=".85"/>
        <circle cx="86" cy="64" r="5" fill="#FFB6A0" opacity=".85"/>
      </svg>`
    },
    shy: {
      id: 'shy', name: '嘿嘿', mood: '被夸了',
      svg: `<svg viewBox="0 0 120 120" xmlns="http://www.w3.org/2000/svg">
        <circle cx="60" cy="62" r="40" fill="#FFF4D6"/>
        <circle cx="60" cy="62" r="40" fill="none" stroke="#F5C66B" stroke-width="3"/>
        <path d="M40 56q9 8 18 0" fill="none" stroke="#4A3A10" stroke-width="4.5" stroke-linecap="round"/>
        <path d="M64 56q9 8 18 0" fill="none" stroke="#4A3A10" stroke-width="4.5" stroke-linecap="round"/>
        <path d="M52 76q8 6 16 0" fill="none" stroke="#4A3A10" stroke-width="4.5" stroke-linecap="round"/>
        <ellipse cx="33" cy="70" rx="9" ry="5.5" fill="#FFA8A0" opacity=".8"/>
        <ellipse cx="87" cy="70" rx="9" ry="5.5" fill="#FFA8A0" opacity=".8"/>
        <path d="M30 30 26 20M90 30 94 20" stroke="#F5A623" stroke-width="4" stroke-linecap="round"/>
      </svg>`
    },
    think: {
      id: 'think', name: '想想', mood: '好奇',
      svg: `<svg viewBox="0 0 120 120" xmlns="http://www.w3.org/2000/svg">
        <circle cx="58" cy="64" r="36" fill="#FFF9EA"/>
        <circle cx="58" cy="64" r="36" fill="none" stroke="#F0D9A8" stroke-width="3"/>
        <circle cx="46" cy="58" r="5" fill="#4A3A10"/>
        <circle cx="70" cy="56" r="5" fill="#4A3A10"/>
        <path d="M48 80q10 4 20-2" fill="none" stroke="#4A3A10" stroke-width="4.5" stroke-linecap="round"/>
        <path d="M96 40q8 0 8 8t-8 8" fill="none" stroke="#B8860B" stroke-width="4" stroke-linecap="round"/>
        <circle cx="96" cy="66" r="3" fill="#B8860B"/>
        <circle cx="100" cy="26" r="5" fill="#FFD86B" opacity=".9"/>
      </svg>`
    },
    wow: {
      id: 'wow', name: '哇', mood: '惊讶',
      svg: `<svg viewBox="0 0 120 120" xmlns="http://www.w3.org/2000/svg">
        <circle cx="60" cy="62" r="40" fill="#FFE9A8"/>
        <circle cx="60" cy="62" r="40" fill="none" stroke="#F0B840" stroke-width="3"/>
        <circle cx="45" cy="54" r="7" fill="#4A3A10"/>
        <circle cx="75" cy="54" r="7" fill="#4A3A10"/>
        <circle cx="47" cy="52" r="2.4" fill="#fff"/>
        <circle cx="77" cy="52" r="2.4" fill="#fff"/>
        <ellipse cx="60" cy="78" rx="8" ry="10" fill="#4A3A10"/>
        <path d="M18 40 10 34M102 40 110 34" stroke="#F5A623" stroke-width="4" stroke-linecap="round"/>
        <path d="M30 20 24 12M90 20 96 12" stroke="#F5A623" stroke-width="4" stroke-linecap="round"/>
      </svg>`
    }
  };

  /* 什么时候冒哪张 */
  function pick(ctx) {
    const c = ctx || {};
    if (c.kind === 'meal') {
      if (c.count >= 4) return SET.wow;
      if (c.count >= 2) return SET.yum;
      return SET.cheer;
    }
    if (c.kind === 'gap') return SET.hug;
    if (c.kind === 'night') return SET.sleep;
    if (c.kind === 'praise') return SET.shy;
    return SET.cheer;
  }

  /** 弹出贴纸：自动消失，不打断操作 */
  function pop(sticker, ms) {
    const s = sticker || SET.cheer;
    let host = document.getElementById('stickerLayer');
    if (!host) {
      host = document.createElement('div');
      host.id = 'stickerLayer';
      host.className = 'sticker-layer';
      (document.getElementById('phone') || document.body).appendChild(host);
    }
    host.innerHTML =
      '<div class="sticker-pop" role="status">' +
        '<div class="st-emoji">' + s.svg + '</div>' +
        '<div class="st-name">' + s.name + '</div>' +
      '</div>';
    // 允许连点：先把上一个收起来
    window.clearTimeout(host._t);
    host._t = window.setTimeout(function () {
      host.innerHTML = '';
    }, ms || 1800);
    Sound.tap();
    return s;
  }

  /* 极轻的音效：不加载任何文件，用 WebAudio 合成一声「啵」 */
  const Sound = (function () {
    let ctx = null;
    let enabled = true;
    function on() {
      try {
        const s = window.Store && window.Store.state && window.Store.state.settings;
        if (s && s.stickerSound === false) return false;
      } catch (e) {}
      return enabled;
    }
    function tap() {
      if (!on()) return;
      try {
        ctx = ctx || new (window.AudioContext || window.webkitAudioContext)();
        const o = ctx.createOscillator();
        const g = ctx.createGain();
        o.type = 'sine';
        o.frequency.setValueAtTime(880, ctx.currentTime);
        o.frequency.exponentialRampToValueAtTime(1320, ctx.currentTime + 0.08);
        g.gain.setValueAtTime(0.0001, ctx.currentTime);
        g.gain.exponentialRampToValueAtTime(0.05, ctx.currentTime + 0.015);
        g.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + 0.18);
        o.connect(g); g.connect(ctx.destination);
        o.start(); o.stop(ctx.currentTime + 0.2);
      } catch (e) { /* 浏览器不给声音就算了 */ }
    }
    return { tap, on, setEnabled: (v) => { enabled = v; } };
  })();

  return { SET, pick, pop, Sound };
})();
