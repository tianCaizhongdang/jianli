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
     3. Articles Reader Modal
     ======================================================================== */
  const articlesData = {
    agentic: {
      meta: 'AI 产品架构 · 2026.02 · 阅读约 6 分钟',
      title: '从 Prompt 到 Agentic Workflow：企业级 AI 产品的交互范式演进',
      body: `
        <p>过去两年，绝大多数 AI 产品都停留在“对话框（Chat UI）”的舒适区里。但当我们将大模型真正引入企业级复杂业务流时，很快会发现：对话框对探索性问题很友好，却极不适合高频、确定性要求高的生产任务。</p>
        <h4>一、为什么纯对话交互会在生产环境碰壁？</h4>
        <p>用户在处理审批、数据分析、研报撰写或工单流转时，并不想每次都重新组织一段 300 字的 Prompt。他们需要的是<strong>可预测的输入边界、可视化的中间状态，以及随时可介入的人机协同节点（Human-in-the-loop）</strong>。</p>
        <h4>二、从“单轮生成”到“任务编排”的三层设计</h4>
        <p>在主导企业级 Agent 平台重构时，我们将交互拆解为三层：意图路由层（自动识别任务类型并匹配标准 SOP）、执行透明层（实时展示工具调用、检索来源与置信度）、结果交付层（直接生成可编辑的结构化文档或触发下游 API）。</p>
        <h4>三、产品经理的新职责：定义“确定性边界”</h4>
        <p>优秀的 AI 产品经理不是追求让模型无所不能，而是精准划定哪些环节交给模型发散，哪些环节用规则引擎和强约束 Schema 兜底。只有把不确定性关进可控的笼子里，企业客户才敢把核心业务交给 AI。</p>
      `
    },
    evals: {
      meta: '评测与数据飞轮 · 2025.11 · 阅读约 5 分钟',
      title: 'AI 产品的评测护城河：如何构建可量化的 Eval 体系',
      body: `
        <p>在传统软件时代，功能上线前跑通单元测试和集成测试就能保证 99% 的稳定性；但在大模型时代，改一句 System Prompt 或升级一次基座模型，都可能导致原本表现良好的高频场景出现隐蔽退化。</p>
        <h4>一、告别“肉眼抽查（Vibe Check）”</h4>
        <p>很多团队在早期依赖产品经理凭感觉测 10 条 Case 就决定发版。这种方式在冷启动阶段很快，但一旦进入规模化迭代，就会陷入“修好 A 问题、破坏 B 场景”的死循环。</p>
        <h4>二、三层黄金评测集（Golden Dataset）</h4>
        <p>我们在实践中沉淀了三层评测集：第一层是 200 条核心红线 Case（每次提交必跑，覆盖安全、格式与核心事实）；第二层是 1500 条真实线上脱敏 Bad Case 回流集；第三层是 LLM-as-a-Judge 配合人工盲测的体验打分体系。</p>
        <h4>三、让评测指标直接挂钩业务北极星</h4>
        <p>Eval 的终点不是离线的准确率数字，而是与线上“采纳率”“二次编辑率”建立强相关性。当离线分数提升 3% 能够稳定预测线上采纳率提升 1.5% 时，团队就拥有了真正的迭代加速度。</p>
      `
    },
    multimodal: {
      meta: '多模态体验 · 2025.08 · 阅读约 4 分钟',
      title: '多模态时代的产品直觉：延迟、成本与体验的三角博弈',
      body: `
        <p>当语音、图像与实时视频流同时成为输入模态，AI 产品的交互上限被彻底打开，但工程约束也随之成倍放大。</p>
        <h4>一、感知延迟比绝对延迟更重要</h4>
        <p>在实时语音与视觉辅助场景中，首字响应时间（TTFT）超过 800ms 就会让用户产生明显的“卡顿感”。通过流式分段渲染、意图预判以及轻量级小模型前置路由，我们可以在不牺牲最终回答质量的前提下，把用户的体感等待压缩一半以上。</p>
        <h4>二、分级路由（Model Routing）控制单位经济模型</h4>
        <p>并非每个请求都需要调用最昂贵的旗舰模型。将 70% 的常规分类、抽取与改写任务分流至微调后的轻量模型，把旗舰模型留给高价值复杂推理，往往能让单次会话成本下降 60% 以上，同时显著提升响应速度。</p>
      `
    },
    copilot: {
      meta: '0→1 复盘 · 2025.04 · 阅读约 5 分钟',
      title: '0→1 落地 AI Copilot 的 5 个反直觉教训',
      body: `
        <p>从立项到突破百万活跃用户，我们在打造垂直领域 AI Copilot 的过程中踩过不少坑，其中有几个结论与最初的直觉截然相反。</p>
        <h4>1. 用户不需要“空白输入框”，需要“一键触发的上下文动作”</h4>
        <p>把 Copilot 藏在侧边栏里等用户提问，渗透率往往不到 8%；但当我们将高频能力直接嵌入用户选中文本、查看表格或切换状态的瞬间，使用率立刻跃升了 4 倍。</p>
        <h4>2. 适度展示“思考过程”能显著提升信任感</h4>
        <p>当模型给出关键结论时，附带可点击溯源的引用片段和简短推理路径，即使偶尔出现偏差，用户也更愿意修正而非直接放弃产品。</p>
        <h4>3. 留存的关键不是“第一次惊艳”，而是“第十次依然省心”</h4>
        <p>决定 AI 产品生死的，永远是它能否无缝融入用户原有的工作习惯，成为像水电一样稳定、安静、随时待命的生产力底座。</p>
      `
    }
  };

  const modalOverlay = document.getElementById('article-modal');
  const modalMeta = document.getElementById('modal-meta');
  const modalTitle = document.getElementById('modal-title');
  const modalBody = document.getElementById('modal-body');
  const modalClose = document.getElementById('modal-close');
  const articleCards = document.querySelectorAll('.article-card');

  function openArticle(key) {
    const data = articlesData[key];
    if (!data || !modalOverlay) return;
    modalMeta.textContent = data.meta;
    modalTitle.textContent = data.title;
    modalBody.innerHTML = data.body;
    modalOverlay.classList.add('open');
    document.body.style.overflow = 'hidden';
  }

  function closeArticle() {
    if (!modalOverlay) return;
    modalOverlay.classList.remove('open');
    document.body.style.overflow = '';
  }

  articleCards.forEach((card) => {
    card.addEventListener('click', () => openArticle(card.dataset.article));
  });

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
