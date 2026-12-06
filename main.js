/**
 * Interactive Choreography:
 * - Scroll-driven Hero & Light-Ring Caption
 * - 3D Flipping & Tilting Executive Card + 3-Mode Spin Switcher
 * - Article Reader Modal & Toast Utilities
 */
(function () {
  /* ========================================================================
     1. Navigation & Scroll Choreography
     ======================================================================== */
  const nav = document.getElementById('site-nav');
  const heroStage = document.getElementById('hero-stage');
  const heroContent = document.getElementById('hero-content');
  const ringCaption = document.getElementById('ring-caption');
  const scrollCue = document.getElementById('scroll-cue');
  const navLinks = document.querySelectorAll('.nav-links a');
  const sections = ['card-section', 'experience-section', 'resume-section', 'articles-section']
    .map((id) => document.getElementById(id))
    .filter(Boolean);

  function handleScroll() {
    const y = window.scrollY;
    if (nav) {
      nav.classList.toggle('scrolled', y > 40);
    }

    if (heroStage && heroContent && ringCaption && scrollCue) {
      const maxScroll = Math.max(1, heroStage.offsetHeight - window.innerHeight);
      const p = Math.min(1, Math.max(0, y / maxScroll));

      // Hero fades out smoothly during first 35% of scroll
      const heroOpacity = Math.max(0, 1 - p * 3.1);
      heroContent.style.opacity = heroOpacity.toFixed(3);
      heroContent.style.transform = `translateY(${(-p * 60).toFixed(1)}px) scale(${(1 - p * 0.06).toFixed(3)})`;
      heroContent.style.pointerEvents = heroOpacity < 0.1 ? 'none' : 'auto';

      // Scroll cue fades out early
      scrollCue.style.opacity = Math.max(0, 1 - p * 5).toFixed(3);

      // Ring caption appears as the ring lights up and camera flies through (p: 0.35 -> 0.88)
      let capOpacity = 0;
      if (p > 0.3 && p < 0.92) {
        if (p < 0.52) {
          capOpacity = (p - 0.3) / 0.22;
        } else if (p < 0.72) {
          capOpacity = 1;
        } else {
          capOpacity = (0.92 - p) / 0.2;
        }
      }
      const capScale = 0.92 + Math.min(1, Math.max(0, (p - 0.3) / 0.62)) * 0.16;
      ringCaption.style.opacity = Math.max(0, Math.min(1, capOpacity)).toFixed(3);
      ringCaption.style.transform = `scale(${capScale.toFixed(3)})`;
    }

    // Active nav link highlight
    let currentId = '';
    const offset = window.innerHeight * 0.35;
    for (const sec of sections) {
      const rect = sec.getBoundingClientRect();
      if (rect.top <= offset && rect.bottom >= offset) {
        currentId = sec.id;
        break;
      }
    }
    navLinks.forEach((link) => {
      const href = link.getAttribute('href');
      link.classList.toggle('active', href === `#${currentId}`);
    });
  }

  window.addEventListener('scroll', handleScroll, { passive: true });
  handleScroll();

  /* ========================================================================
     2. 3D Flipping Card + Cursor Tilt + 3-Mode Spin Switcher
     ======================================================================== */
  const cardWrapper = document.getElementById('executive-card');
  const cardSheens = document.querySelectorAll('.card-sheen');
  const flipBtn = document.getElementById('btn-flip-card');
  const modeBtns = document.querySelectorAll('.mode-btn');

  const cardModeTag = document.getElementById('card-mode-tag');
  const cardMetric1Val = document.getElementById('card-m1-val');
  const cardMetric1Lbl = document.getElementById('card-m1-lbl');
  const cardMetric2Val = document.getElementById('card-m2-val');
  const cardMetric2Lbl = document.getElementById('card-m2-lbl');
  const narrativeTitle = document.getElementById('narrative-title');
  const narrativeDesc = document.getElementById('narrative-desc');

  const cardModes = {
    strategy: {
      tag: 'BI · DATA 0→1',
      m1Val: '120+',
      m1Lbl: '沉淀核心业务指标',
      m2Val: '15 min',
      m2Lbl: '报表制作从半天缩短',
      title: '把复杂企业数据与大模型能力，转化为一线真正好用的提效工具',
      desc: '2 年 AI 产品 0-1 落地经验，计算机科学与技术专业出身。主导过对话式 AI 数据分析平台与 95598 智能工单预警系统，熟悉企业复杂业务场景与内网安全部署。'
    },
    architecture: {
      tag: 'ACCURACY · EVAL',
      m1Val: '91%+',
      m1Lbl: 'AI 查数准确率',
      m2Val: '< 5s',
      m2Lbl: '平均查询响应',
      title: '以行业词典与规则约束防幻觉，让 AI 在严肃业务中稳准快',
      desc: '针对大模型查数易算错、易胡编的痛点，牵头搭建行业词典与统一数据计算标准，并结合“规则兜底 + 预测模型 + 大模型”混合策略，兼顾准确率与成本。'
    },
    growth: {
      tag: 'OPS · RISK CONTROL',
      m1Val: '93%+',
      m1Lbl: '工单自动分类准确率',
      m2Val: '-18%',
      m2Lbl: '试点区域投诉量下降',
      title: '强业务落地与结果导向，用数据闭环驱动降本增效',
      desc: '坚持深入一线网点与业务部门调研，推动两大核心产品共用底层数据规范与大模型底座，使新场景接入成本降低约 40%，支撑多个地市项目快速复制落地。'
    }
  };

  let isFlipped = false;

  function toggleFlip() {
    if (!cardWrapper) return;
    isFlipped = !isFlipped;
    cardWrapper.classList.toggle('is-flipped', isFlipped);
    cardWrapper.style.transform = isFlipped ? 'rotateY(180deg)' : 'rotateY(0deg)';
  }

  if (cardWrapper) {
    cardWrapper.addEventListener('click', toggleFlip);

    cardWrapper.addEventListener('pointermove', (e) => {
      const rect = cardWrapper.getBoundingClientRect();
      const px = (e.clientX - rect.left) / rect.width;
      const py = (e.clientY - rect.top) / rect.height;

      const rotY = (px - 0.5) * 18;
      const rotX = (0.5 - py) * 14;
      const baseY = isFlipped ? 180 : 0;

      cardWrapper.style.transition = 'transform 0.12s ease-out';
      cardWrapper.style.transform = `rotateY(${baseY + rotY}deg) rotateX(${rotX}deg)`;

      cardSheens.forEach((sheen) => {
        sheen.style.setProperty('--mx', `${(px * 100).toFixed(1)}%`);
        sheen.style.setProperty('--my', `${(py * 100).toFixed(1)}%`);
      });
    });

    cardWrapper.addEventListener('pointerleave', () => {
      cardWrapper.style.transition = 'transform 0.75s cubic-bezier(0.16, 1, 0.3, 1)';
      cardWrapper.style.transform = isFlipped ? 'rotateY(180deg)' : 'rotateY(0deg)';
    });
  }

  if (flipBtn) {
    flipBtn.addEventListener('click', toggleFlip);
  }

  modeBtns.forEach((btn) => {
    btn.addEventListener('click', () => {
      const modeKey = btn.dataset.mode;
      const data = cardModes[modeKey];
      if (!data) return;

      modeBtns.forEach((b) => b.classList.remove('active'));
      btn.classList.add('active');

      // Spin card on mode switch (Salar 3-plan spin feel)
      if (cardWrapper) {
        isFlipped = false;
        cardWrapper.classList.remove('is-flipped', 'is-spinning');
        void cardWrapper.offsetWidth; // trigger reflow
        cardWrapper.classList.add('is-spinning');
        setTimeout(() => {
          cardWrapper.classList.remove('is-spinning');
          cardWrapper.style.transform = 'rotateY(0deg)';
        }, 820);
      }

      if (cardModeTag) cardModeTag.textContent = data.tag;
      if (cardMetric1Val) cardMetric1Val.textContent = data.m1Val;
      if (cardMetric1Lbl) cardMetric1Lbl.textContent = data.m1Lbl;
      if (cardMetric2Val) cardMetric2Val.textContent = data.m2Val;
      if (cardMetric2Lbl) cardMetric2Lbl.textContent = data.m2Lbl;
      if (narrativeTitle) narrativeTitle.textContent = data.title;
      if (narrativeDesc) narrativeDesc.textContent = data.desc;
    });
  });

  /* ========================================================================
     3. Dynamic 20 Articles Grid + Category Filter + Reader Modal
     ======================================================================== */
  const articlesList = Array.isArray(window.ARTICLES_LIST) ? window.ARTICLES_LIST : [];
  const articlesGrid = document.getElementById('articles-grid');
  const filterBtns = document.querySelectorAll('.filter-btn');
  const moreWrap = document.getElementById('articles-more-wrap');
  const toggleArticlesBtn = document.getElementById('btn-toggle-articles');

  const modalOverlay = document.getElementById('article-modal');
  const modalMeta = document.getElementById('modal-meta');
  const modalTitle = document.getElementById('modal-title');
  const modalBody = document.getElementById('modal-body');
  const modalClose = document.getElementById('modal-close');

  let activeCategory = 'all';
  let showAllArticles = false;
  const INITIAL_VISIBLE = 6;

  function openArticle(article) {
    if (!article || !modalOverlay) return;
    modalMeta.textContent = `${article.category} · ${article.date} · 阅读约 ${article.readTime}`;
    modalTitle.textContent = article.title;
    modalBody.innerHTML = article.body;
    modalOverlay.classList.add('open');
    document.body.style.overflow = 'hidden';
  }

  function closeArticle() {
    if (!modalOverlay) return;
    modalOverlay.classList.remove('open');
    document.body.style.overflow = '';
  }

  function renderArticles() {
    if (!articlesGrid) return;
    const filtered = activeCategory === 'all'
      ? articlesList
      : articlesList.filter((item) => item.category === activeCategory);

    const visibleItems = showAllArticles ? filtered : filtered.slice(0, INITIAL_VISIBLE);
    articlesGrid.innerHTML = '';

    visibleItems.forEach((item) => {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'article-card';
      btn.innerHTML = `
        <div>
          <div class="article-meta">
            <span class="article-category">${item.category}</span>
            <span>${item.date} · ${item.readTime}</span>
          </div>
          <h3 class="article-title">${item.title}</h3>
          <p class="article-excerpt">${item.excerpt}</p>
        </div>
        <span class="article-read-more">阅读全文 →</span>
      `;
      btn.addEventListener('click', () => openArticle(item));
      articlesGrid.appendChild(btn);
    });

    if (moreWrap && toggleArticlesBtn) {
      if (filtered.length <= INITIAL_VISIBLE) {
        moreWrap.style.display = 'none';
      } else {
        moreWrap.style.display = 'flex';
        toggleArticlesBtn.textContent = showAllArticles
          ? '收起部分文章'
          : `展开全部 ${filtered.length} 篇文章`;
      }
    }
  }

  filterBtns.forEach((btn) => {
    btn.addEventListener('click', () => {
      activeCategory = btn.dataset.category || 'all';
      showAllArticles = activeCategory !== 'all';
      filterBtns.forEach((b) => b.classList.remove('active'));
      btn.classList.add('active');
      renderArticles();
    });
  });

  if (toggleArticlesBtn) {
    toggleArticlesBtn.addEventListener('click', () => {
      showAllArticles = !showAllArticles;
      renderArticles();
    });
  }

  renderArticles();

  if (modalClose) modalClose.addEventListener('click', closeArticle);
  if (modalOverlay) {
    modalOverlay.addEventListener('click', (e) => {
      if (e.target === modalOverlay) closeArticle();
    });
  }
  window.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') closeArticle();
  });

  /* ========================================================================
     4. Copy Contact & Print Resume + Toast
     ======================================================================== */
  const toast = document.getElementById('toast');
  let toastTimer = null;

  function showToast(msg) {
    if (!toast) return;
    toast.textContent = msg;
    toast.classList.add('show');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => toast.classList.remove('show'), 2600);
  }

  const copyButtons = document.querySelectorAll('[data-copy]');
  copyButtons.forEach((btn) => {
    btn.addEventListener('click', (e) => {
      e.stopPropagation();
      const text = btn.getAttribute('data-copy');
      if (navigator.clipboard && text) {
        navigator.clipboard.writeText(text).then(() => {
          showToast(`已复制：${text}`);
        }).catch(() => {
          showToast(`联系方式：${text}`);
        });
      }
    });
  });

  const printBtn = document.getElementById('btn-print-resume');
  if (printBtn) {
    printBtn.addEventListener('click', () => {
      window.print();
    });
  }
})();
