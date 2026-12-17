/**
 * Brixly-Style Portfolio Interactive Logic:
 * - Interactive Hero Showcase Tabs
 * - Active Navigation Highlight
 * - 20 Articles Dynamic Filter, Expand & Reader Modal
 * - Copy Email Toast & Print PDF Resume
 */
(function () {
  /* ========================================================================
     1. Interactive Hero Showcase Tabs
     ======================================================================== */
  const stageTabs = document.querySelectorAll('.stage-tab');
  const stagePanels = document.querySelectorAll('.pixel-panel');
  const stagePill = document.getElementById('stage-pill');
  const stageDesc = document.getElementById('stage-desc');

  const stageData = {
    workspace: {
      pill: '0–1 PRODUCT ARCHITECTURE',
      desc: '<strong>全流程 AI 产品落地：</strong>从一线业务调研、指标口径梳理、防幻觉评测到客户内网安全部署。'
    },
    chatbi: {
      pill: 'BI AI 化升级 · 91% ACCURACY',
      desc: '<strong>BI 报表平台 AI 化升级：</strong>RAG 指标知识库 + Agent 流程，查数准确率 65% → 91%，报表制作从半天缩短至 15 分钟。'
    },
    ticket: {
      pill: '投诉预警 · -18% COMPLAINTS',
      desc: '<strong>智能客服投诉预警：</strong>规则 + 大模型分层预警与 Agent 派单，分类准确率 93%，高风险识别率 92%，试点投诉量下降 18%。'
    }
  };

  stageTabs.forEach((tab) => {
    tab.addEventListener('click', () => {
      const key = tab.dataset.stage;
      const item = stageData[key];
      if (!item) return;

      stageTabs.forEach((t) => t.classList.remove('active'));
      tab.classList.add('active');

      stagePanels.forEach((panel) => {
        panel.classList.toggle('active', panel.dataset.panel === key);
      });
      if (stagePill) stagePill.textContent = item.pill;
      if (stageDesc) stageDesc.innerHTML = item.desc;
    });
  });

  /* ========================================================================
     2. Active Navigation Highlight on Scroll
     ======================================================================== */
  const navLinks = document.querySelectorAll('.nav-links a');
  const sections = ['pillars-section', 'projects-section', 'demo-section', 'resume-section', 'articles-section']
    .map((id) => document.getElementById(id))
    .filter(Boolean);

  function handleScroll() {
    let currentId = '';
    const offset = window.innerHeight * 0.32;
    for (const sec of sections) {
      const rect = sec.getBoundingClientRect();
      if (rect.top <= offset && rect.bottom >= offset) {
        currentId = sec.id;
        break;
      }
    }
    navLinks.forEach((link) => {
      link.classList.toggle('active', link.getAttribute('href') === `#${currentId}`);
    });
  }

  window.addEventListener('scroll', handleScroll, { passive: true });
  handleScroll();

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

  document.querySelectorAll('[data-copy]').forEach((btn) => {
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
    printBtn.addEventListener('click', () => window.print());
  }

  // 数字说话：进入视口时从 0 数到目标值
  (function initCounters() {
    const counters = document.querySelectorAll('.num-count');
    if (!counters.length) return;
    const reduce = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const render = (el, val) => {
      const t = parseInt(el.dataset.target, 10) || 0;
      const prefix = el.dataset.prefix || '';
      const suffix = el.dataset.suffix || '';
      el.textContent = prefix + val + suffix;
    };
    const run = (el) => {
      const target = parseInt(el.dataset.target, 10) || 0;
      if (reduce || target === 0) { render(el, target); return; }
      const dur = 1200;
      const t0 = performance.now();
      const tick = (now) => {
        const p = Math.min(1, (now - t0) / dur);
        const eased = 1 - Math.pow(1 - p, 3);
        render(el, Math.round(target * eased));
        if (p < 1) requestAnimationFrame(tick);
        else render(el, target);
      };
      requestAnimationFrame(tick);
    };
    if (!('IntersectionObserver' in window)) { counters.forEach(run); return; }
    const io = new IntersectionObserver((entries) => {
      entries.forEach((entry) => {
        if (entry.isIntersecting) { run(entry.target); io.unobserve(entry.target); }
      });
    }, { threshold: 0.35 });
    counters.forEach((el) => io.observe(el));
  })();
})();
