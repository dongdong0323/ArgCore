/* 构思台：只管“把想法变成结构” */
(function () {
  const COURSE = window.COURSE;
  const NEW_KEY = 'commentator-workshop-v2';
  const OLD_KEY = 'commentator-academy-v1';
  const THEME_KEY = 'argument-workshop-theme';
  const LIB_KEY = 'argument-workshop-evidence-library-v1';
  const RUBRIC_KEY = 'argument-workshop-rubric-v1';
  const TEACHER_PIN_KEY = 'argument-workshop-teacher-pin-v1';
  const TEACHER_SESSION_KEY = 'argument-workshop-teacher-session';
  const DRAFT_KEY = 'argument-workshop-chat-draft-v1';
  const USAGE_FEEDBACK_URL = 'https://v.wjx.cn/vm/mB7dKKS.aspx';
  const PLATFORM_TEACHER_ROUTE = /\/_teacher(?:\/|$)/.test(location.pathname);
  const app = document.getElementById('app');

  function defaultState() {
    return { v: 2, workshop: null };
  }
  function loadDraft() {
    try { return localStorage.getItem(DRAFT_KEY) || ''; } catch (err) { return ''; }
  }
  function loadState() {
    try {
      const raw = localStorage.getItem(NEW_KEY) || localStorage.getItem(OLD_KEY);
      if (!raw) return defaultState();
      const parsed = JSON.parse(raw);
      if (parsed && parsed.workshop) return { v: 2, workshop: parsed.workshop };
      return defaultState();
    } catch (err) {
      return defaultState();
    }
  }

  let S = loadState();
  let ui = {
    view: 'workshop',
    candidate: null,
    editingNodeId: null,
    dragId: null,
    drag: null,
    selectedNodeId: null,
    scrollChat: false,
    scrollReport: false,
    showExport: false,
    exportText: '',
    chatDraft: '',
    helpOpen: false,
    cancelEdit: false,
    reportOpen: false,
    report: null,
    titleOpen: false,
    materialReady: false,
    importOpen: false,
    importText: '',
    importPreview: null,
    evidenceOpen: false,
    evidenceTab: 'find',
    evidenceSelected: [],
    evidenceQuery: '',
    evidenceHints: null,
    evidenceFormOpen: false,
    evidenceUseId: null,
    evidenceUseSummary: '',
    evidenceUseTargets: [],
    evidenceDetailId: null,
    evidenceResults: [],
    evidenceWebResults: [],
    evidenceTargetId: null,
    evidenceLoading: false,
    evidenceError: '',
    evidenceSearchSeq: 0,
    scrollEvidence: false,
    scoreOpen: false,
    scoreResult: null
  };
  ui.materialReady = !!(S.workshop && S.workshop.material && !S.workshop.mode);
  ui.chatDraft = loadDraft();
  let teacherUnlocked = PLATFORM_TEACHER_ROUTE;
  if (!teacherUnlocked) {
    try { teacherUnlocked = sessionStorage.getItem(TEACHER_SESSION_KEY) === '1'; } catch (err) { /* ignore */ }
  }
  let history = [];
  let future = [];
  let theme = readTheme();
  let evidenceLibrary = loadEvidenceLibrary();
  let rubric = loadRubric();
  applyRubricFromUrl();
  let saveTimer = null;
  let toastTimer = null;
  let evidenceInputTimer = null;

  function loadEvidenceLibrary() {
    try {
      const raw = localStorage.getItem(LIB_KEY);
      const list = raw ? JSON.parse(raw) : [];
      return Array.isArray(list) ? list.filter(function (x) { return x && x.id && x.detail; }) : [];
    } catch (err) {
      return [];
    }
  }
  function saveEvidenceLibrary() {
    try { localStorage.setItem(LIB_KEY, JSON.stringify(evidenceLibrary)); } catch (err) { /* ignore */ }
  }
  function defaultRubric() {
    return {
      sample: '',
      bands: [
        { name: '一类卷', min: 42, base: 46, criteria: '符合题意、论点明确；论据恰当充实、论证合理；语言流畅、表达得体；结构严谨、层次分明。以46分为基准分浮动；有创意、有文采的作文可得48分以上。' },
        { name: '二类卷', min: 33, base: 37, criteria: '符合题意、论点明确；论据较恰当充实、论证合理；语言通顺、表达大致得体；结构完整、条理清楚。以37分为基准分浮动；其中某一方面比较突出可得39分以上。' },
        { name: '三类卷', min: 25, base: 29, criteria: '基本符合题意、论点基本明确；论据较恰当充实、论证基本合理；语言基本通顺、有少量语病；结构基本完整、条理基本清楚。以29分为基准分浮动；某一方面较好可得31分以上。' },
        { name: '四类卷', min: 0, base: 20, criteria: '偏离题意、立意不当；论点不明确、内容空洞；语言不通顺、语病多；结构不完整、条理混乱。以20分为基准分浮动。' }
      ]
    };
  }
  function loadRubric() {
    try {
      const raw = localStorage.getItem(RUBRIC_KEY);
      if (!raw) return defaultRubric();
      const parsed = JSON.parse(raw);
      if (!parsed || typeof parsed.sample !== 'string' || !Array.isArray(parsed.bands)) return defaultRubric();
      const defaults = defaultRubric().bands;
      const bands = parsed.bands.filter(function (b) {
        return b && typeof b.name === 'string' && typeof b.criteria === 'string' && Number.isFinite(Number(b.min));
      }).map(function (b, i) {
        return {
          name: b.name, min: Number(b.min), criteria: b.criteria,
          base: Number.isFinite(Number(b.base)) ? Number(b.base) : (defaults[i] ? defaults[i].base : 0)
        };
      });
      if (bands.length !== defaults.length) return { sample: parsed.sample, bands: defaults };
      return { sample: parsed.sample, bands: bands };
    } catch (err) {
      return defaultRubric();
    }
  }
  function saveRubric(next) {
    rubric = next;
    try { localStorage.setItem(RUBRIC_KEY, JSON.stringify(rubric)); } catch (err) { /* ignore */ }
  }
  function encodeRubric(next) {
    return btoa(unescape(encodeURIComponent(JSON.stringify(next))));
  }
  function decodeRubric(raw) {
    const parsed = JSON.parse(decodeURIComponent(escape(atob(raw))));
    if (!parsed || typeof parsed.sample !== 'string' || !Array.isArray(parsed.bands)) throw new Error('invalid');
    return parsed;
  }
  function applyRubricFromUrl() {
    try {
      const raw = new URLSearchParams(location.search).get('rubric');
      if (!raw) return;
      saveRubric(decodeRubric(raw));
    } catch (err) { /* ignore malformed shared link */ }
  }

  function readTheme() {
    try {
      const stored = localStorage.getItem(THEME_KEY);
      if (stored === 'light' || stored === 'dark') return stored;
    } catch (err) { /* ignore */ }
    return document.documentElement.getAttribute('data-theme') === 'light' ? 'light' : 'dark';
  }

  function applyTheme(next) {
    document.documentElement.setAttribute('data-theme', next);
    document.documentElement.style.colorScheme = next;
    try { localStorage.setItem(THEME_KEY, next); } catch (err) { /* ignore */ }
  }

  function themeButtonHTML() {
    const toDay = theme === 'dark';
    const icon = toDay
      ? '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="4.2"></circle><path d="M12 2.5v2.4M12 19.1v2.4M2.5 12h2.4M19.1 12h2.4M5.3 5.3l1.7 1.7M17 17l1.7 1.7M18.7 5.3 17 7M7 17l-1.7 1.7"></path></svg>'
      : '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M20.5 15.2A8.6 8.6 0 0 1 8.8 3.5 8.7 8.7 0 1 0 20.5 15.2Z"></path></svg>';
    return '<button type="button" class="theme-toggle" data-action="toggle-theme" aria-label="' + (toDay ? '切换到日间模式' : '切换到夜间模式') + '" title="' + (toDay ? '日间模式' : '夜间模式') + '">' +
      icon + '<span>' + (toDay ? '日间' : '夜间') + '</span></button>';
  }
  applyTheme(theme);

  function save() {
    try {
      localStorage.setItem(NEW_KEY, JSON.stringify(S));
      if (ui.chatDraft) localStorage.setItem(DRAFT_KEY, ui.chatDraft);
      else localStorage.removeItem(DRAFT_KEY);
    } catch (err) { /* ignore */ }
  }
  function toast(msg) {
    const el = document.getElementById('toast');
    if (!el) return;
    el.textContent = msg;
    el.classList.add('is-show');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(function () { el.classList.remove('is-show'); }, 2400);
  }
  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, function (m) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[m];
    });
  }
  function navigate(hash) {
    if (location.hash === hash) route();
    else location.hash = hash;
  }
  function scrollTop() {
    window.scrollTo({ top: 0, behavior: 'auto' });
  }

  /* ---------------- 状态 ---------------- */
  function wsId(prefix) {
    return prefix + Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
  }
  function blankWorkshop(material, title) {
    return { mode: null, material: material || '', title: title || '', messages: [], nodes: [], thesis: '', createdAt: null, lastCheckAt: null, articleAnalysis: null, askedQuestions: {} };
  }
  function ensureWorkshop() {
    if (!S.workshop || typeof S.workshop !== 'object') {
      S.workshop = blankWorkshop('');
    }
    const ws = S.workshop;
    ws.material = typeof ws.material === 'string' ? ws.material : (typeof ws.topic === 'string' ? ws.topic : '');
    ws.title = typeof ws.title === 'string' ? ws.title : '';
    ws.messages = Array.isArray(ws.messages) ? ws.messages : [];
    ws.nodes = Array.isArray(ws.nodes) ? ws.nodes : [];
    ws.nodes.forEach(function (n, i) {
      n.id = n.id || wsId('n');
      n.type = n.type || 'other';
      n.order = Number.isFinite(n.order) ? n.order : i + 1;
    });
    ws.articleAnalysis = ws.articleAnalysis || null;
    ws.askedQuestions = (ws.askedQuestions && typeof ws.askedQuestions === 'object' && !Array.isArray(ws.askedQuestions)) ? ws.askedQuestions : {};
    if (!ws.articleAnalysis && ws.material && ws.messages.some(function (m) { return m && /我从文章里先拆出中心论点/.test(String(m.text || '')); })) {
      const legacy = analyzeArticle(ws.material);
      if (legacy) {
        ws.articleAnalysis = {
          structure: legacy.structure, claim: legacy.claim, reasons: legacy.reasons, evidence: legacy.evidence,
          warrants: legacy.warrants, qualifiers: legacy.qualifiers, counters: legacy.counters,
          conclusion: legacy.conclusion, diagnostics: legacy.diagnostics, stats: legacy.stats,
          ruleNote: legacy.ruleNote, title: legacy.title
        };
        ws.messages.push({ id: wsId('m'), role: 'ai', text: '检测到旧版文章梳理结果，已切换为 Toulmin 论证图。' });
        save();
      }
    }
    return ws;
  }
  function modeInfo(id) {
    return COURSE.modes.find(function (m) { return m.id === id; }) || COURSE.modes[0];
  }
  function initWorkshop() {
    const current = ensureWorkshop();
    const material = current.material.trim();
    if (!material) {
      toast('先输入作文材料。');
      const input = document.getElementById('material-input');
      if (input) input.focus();
      return;
    }
    const first = '左边是你的论证结构：先点“＋ 中心论点”写一句你愿意被反驳的判断，再新建分论证，把“分论点 → 阐释 → 论据（可选）→ 分析”一层层走完。我不替你放卡片；只负责追问。';
    S.workshop = blankWorkshop(material);
    S.workshop.mode = 'free';
    S.workshop.messages = [{ id: wsId('m'), role: 'ai', text: first }];
    S.workshop.createdAt = Date.now();
    ui.candidate = null;
    ui.editingNodeId = null;
    ui.selectedNodeId = null;
    ui.showExport = false;
    ui.chatDraft = '';
    ui.materialReady = false;
    history = [];
    future = [];
    save();
    ui.scrollChat = true;
    render();
    const input = document.getElementById('chat-input');
    if (input) input.focus();
  }
  function wsClaim(ws) {
    return ws.nodes.find(function (n) { return n.type === 'claim'; });
  }
  function wsReasons(ws) {
    return ws.nodes.filter(function (n) { return n.type === 'reason'; }).sort(function (a, b) { return a.order - b.order; });
  }
  function wsEvidence(ws) {
    return ws.nodes.filter(function (n) { return n.type === 'evidence'; });
  }
  function wsWarrants(ws) {
    return ws.nodes.filter(function (n) { return n.type === 'warrant'; });
  }
  function wsAnalyses(ws) {
    return ws.nodes.filter(function (n) { return n.type === 'analysis'; });
  }
  function wsNode(ws, id) {
    return ws.nodes.find(function (n) { return n.id === id; });
  }
  function wsOrder(ws, type, parentId) {
    const childType = type === 'evidence' || type === 'warrant' || type === 'analysis';
    const same = ws.nodes.filter(function (n) {
      return n.type === type && (!childType || n.parentId === parentId);
    });
    return same.reduce(function (m, n) { return Math.max(m, n.order || 0); }, 0) + 1;
  }
  function wsCount(ws) {
    return {
      claim: ws.nodes.filter(function (n) { return n.type === 'claim'; }).length,
      reason: ws.nodes.filter(function (n) { return n.type === 'reason'; }).length,
      warrant: ws.nodes.filter(function (n) { return n.type === 'warrant'; }).length,
      analysis: ws.nodes.filter(function (n) { return n.type === 'analysis'; }).length,
      evidence: ws.nodes.filter(function (n) { return n.type === 'evidence'; }).length,
      counter: ws.nodes.filter(function (n) { return n.type === 'counter'; }).length,
      other: ws.nodes.filter(function (n) { return n.type === 'other'; }).length
    };
  }
  function markDirty(ws) {
    ws.lastCheckAt = null;
  }
  function snapshotWorkshop() {
    return JSON.parse(JSON.stringify(S.workshop));
  }
  function pushHistory() {
    if (!S.workshop) return;
    ui.reportOpen = false;
    ui.report = null;
    history.push(snapshotWorkshop());
    if (history.length > 40) history.shift();
    future = [];
  }
  function undo() {
    if (!history.length) return;
    future.push(snapshotWorkshop());
    S.workshop = history.pop();
    ui.selectedNodeId = null;
    ui.editingNodeId = null;
    ui.candidate = null;
    ui.reportOpen = false;
    ui.report = null;
    save();
    render();
    toast('已撤销');
  }
  function redo() {
    if (!future.length) return;
    history.push(snapshotWorkshop());
    S.workshop = future.pop();
    ui.selectedNodeId = null;
    ui.editingNodeId = null;
    ui.candidate = null;
    ui.reportOpen = false;
    ui.report = null;
    save();
    render();
    toast('已重做');
  }

  /* ---------------- 页面骨架 ---------------- */
  function headerHTML() {
    return (
      '<header class="masthead">' +
      '<div class="masthead-inner">' +
      '<a class="brand" href="#/workshop" aria-label="回到构思台">' +
      '<span class="brand-seal">论</span>' +
      '<span class="brand-text"><span class="brand-kicker">论核</span><span class="brand-sub">高中议论文论证研习</span></span>' +
      '</a>' +
      '<nav class="site-nav masthead-nav" aria-label="主要入口">' +
      '<a class="site-nav-btn' + (ui.view === 'workshop' ? ' is-on' : '') + '" href="#/workshop">构思台</a>' +
      '<a class="site-nav-btn" href="?view=read">素材库</a>' +
      '</nav>' +
      '<div class="masthead-tools">' + (ui.view === 'article' ? '' : '') + themeButtonHTML() + '</div>' +
      '</div>' +
      '</header>'
    );
  }

  function footerHTML() {
    const onAdmin = ui.view === 'admin';
    const inWorkshop = ui.view === 'workshop' && !!(S.workshop && S.workshop.mode);
    return (
      '<footer class="site-foot"><span>议论文构思台</span><span class="foot-right">' +
      (onAdmin ? '<button type="button" class="text-btn" data-action="home">返回构思台</button>' : (inWorkshop ? '<button type="button" class="text-btn foot-library" data-action="open-library">论据库</button>' : '')) +
      (onAdmin ? '' : '<button type="button" class="text-btn" data-action="reset">清空构思</button>') +
      '</span></footer>' +
      '<div id="toast" class="toast" role="status" aria-live="polite"></div>'
    );
  }

  function captureCardRects() {
    const map = {};
    document.querySelectorAll('.node-card[data-node-id]').forEach(function (card) {
      map[card.dataset.nodeId] = card.getBoundingClientRect();
    });
    return map;
  }

  function animateCardPositions(prevRects) {
    if (!prevRects || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    document.querySelectorAll('.node-card[data-node-id]').forEach(function (card) {
      const prev = prevRects[card.dataset.nodeId];
      const now = card.getBoundingClientRect();
      if (!prev) {
        card.animate(
          [{ opacity: 0, transform: 'translateY(5px)' }, { opacity: 1, transform: 'translateY(0)' }],
          { duration: 180, easing: 'cubic-bezier(.2,.8,.2,1)' }
        );
        return;
      }
      const dx = prev.left - now.left;
      const dy = prev.top - now.top;
      if (Math.abs(dx) > 0.5 || Math.abs(dy) > 0.5) {
        card.animate(
          [{ transform: 'translate(' + dx + 'px,' + dy + 'px)' }, { transform: 'translate(0,0)' }],
          { duration: 240, easing: 'cubic-bezier(.2,.8,.2,1)' }
        );
      }
    });
  }

  function render() {
    document.querySelectorAll('body > .evidence-fab').forEach(function (n) { n.remove(); });
    const activeEvidence = document.activeElement && document.activeElement.id === 'evidence-request';
    const evidenceSel = activeEvidence ? [document.activeElement.selectionStart, document.activeElement.selectionEnd] : null;
    const prevRects = captureCardRects();
    const content = ui.view === 'admin' ? adminHTML() : (ui.view === 'article' ? articleHTML() : workshopHTML());
    const landing = ui.view === 'workshop' && !(S.workshop && S.workshop.mode);
    const workspace = ui.view === 'workshop' && !!(S.workshop && S.workshop.mode);
    app.innerHTML = headerHTML() +
      '<main class="main main--full' + (landing ? ' main--landing' : '') + (workspace ? ' main--workspace' : '') + '">' + content + '</main>' +
      footerHTML() +
      (ui.importOpen ? importModalHTML() : '') +
      scoreModalHTML() +
      (ui.showExport && ui.view === 'workshop' ? exportModalHTML() : '') +
      (ui.view === 'workshop' && S.workshop && S.workshop.mode ? '<div class="print-root" aria-hidden="true">' + outlineSheetHTML(S.workshop) + '</div>' : '');
    const evidenceFab = app.querySelector('.evidence-fab');
    if (evidenceFab) document.body.appendChild(evidenceFab);
    if (ui.chatDraft) {
      const input = document.getElementById('chat-input');
      if (input) input.value = ui.chatDraft;
    }
    if (activeEvidence && ui.evidenceOpen) {
      const input = document.getElementById('evidence-request');
      if (input) {
        input.focus();
        if (evidenceSel && evidenceSel[0] != null) {
          try { input.setSelectionRange(evidenceSel[0], evidenceSel[1]); } catch (err) { /* ignore */ }
        }
      }
    }
    if (ui.scrollChat) {
      const chat = document.getElementById('chat-messages');
      if (chat) chat.scrollTop = chat.scrollHeight;
      ui.scrollChat = false;
    }
    if (ui.scrollReport) {
      const chat = document.getElementById('chat-messages');
      const report = chat && chat.querySelector('.chat-report:last-of-type');
      if (chat && report) {
        chat.scrollTop = report.getBoundingClientRect().top - chat.getBoundingClientRect().top + chat.scrollTop - 6;
      }
      ui.scrollReport = false;
    }
    if (ui.scrollEvidence) {
      const panel = document.getElementById('evidence-inline');
      if (panel) panel.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
      ui.scrollEvidence = false;
    }
    document.body.classList.toggle('has-selection', ui.view === 'workshop' && !!ui.selectedNodeId && !ui.editingNodeId && !ui.reportOpen && !ui.evidenceOpen);
    requestAnimationFrame(function () {
      positionSelectionBar();
      positionReportDock();
      animateCardPositions(prevRects);
    });
  }

  function positionSelectionBar() {
    const bar = document.querySelector('.selection-bar');
    const board = document.querySelector('.board-panel');
    if (!bar || !board) return;
    if (window.innerWidth <= 760) {
      bar.style.left = '0';
      bar.style.width = '100%';
      bar.style.bottom = '0';
      return;
    }
    const r = board.getBoundingClientRect();
    bar.style.left = r.left + 'px';
    bar.style.width = r.width + 'px';
    bar.style.bottom = '16px';
  }

  function positionReportDock() {
    const dock = document.querySelector('.report-dock');
    const grid = document.querySelector('.workshop-grid');
    if (!dock || !grid) return;
    if (window.innerWidth <= 760) {
      dock.style.left = '0';
      dock.style.width = '100%';
      dock.style.bottom = '0';
      return;
    }
    const r = grid.getBoundingClientRect();
    dock.style.left = r.left + 'px';
    dock.style.width = r.width + 'px';
    dock.style.bottom = '16px';
  }

  function reportDockHTML() {
    const report = ui.report;
    if (!ui.reportOpen || !report) return '';
    return (
      '<div class="report-dock" role="dialog" aria-label="结构体检">' +
      '<div class="report-dock-head"><div><span class="report-dock-kicker">结构体检</span><b>' + esc(report.grade) + '</b><small>' + report.score + ' / 100</small></div><button type="button" class="report-dock-close" data-action="close-report" aria-label="关闭">×</button></div>' +
      '<ul class="report-issues">' + report.issues.map(function (issue) {
        return '<li class="issue-' + issue.level + '">' + esc(issue.text) + '</li>';
      }).join('') + '</ul>' +
      reportStatsHTML(report) +
      '</div>'
    );
  }

  function evidenceFabHTML(ws) {
    if (!ws.mode || ui.evidenceOpen) return '';
    return '<button type="button" class="evidence-fab" data-action="open-evidence" aria-label="打开论据助手" title="论据助手">' +
      '<span class="evidence-fab-label">论据助手</span>' +
      '<span class="evidence-orb" aria-hidden="true">' +
        '<span class="ev-orb-shine"></span>' +
        '<span class="ev-orbit"></span>' +
        '<span class="ev-eye ev-eye--left"></span>' +
        '<span class="ev-eye ev-eye--right"></span>' +
        '<span class="ev-smile"></span>' +
      '</span>' +
      '</button>';
  }

  function evidenceById(id) {
    return evidenceLibrary.find(function (x) { return x.id === id; }) || null;
  }

  function selectedEvidenceReasons(ws) {
    return wsReasons(ws).filter(function (r) { return ui.evidenceSelected.indexOf(r.id) !== -1; });
  }

  let exemplarEvidenceCache = null;

  function splitEvidenceSentences(paragraph) {
    return String(paragraph || '').match(/[^。！？!?]+[。！？!?]?/g) || [];
  }

  function exemplarEvidenceBank() {
    if (exemplarEvidenceCache) return exemplarEvidenceCache;
    const essays = (window.ArgExemplars && Array.isArray(window.ArgExemplars.essays)) ? window.ArgExemplars.essays : [];
    const marker = /(据报道|据闻|例如|比如|譬如|曾|说过|曾说|古人云|古语|有言|记载|研究|实验|调查|数据|统计|心理学|效应|张桂梅|陶行知|苏霍姆林斯基|孔子|孟子|荀子|培根|商鞅|子路|子贡|达摩|梁武帝|蚂蚁森林|西部计划|青年志愿者|志愿者|浙江某高校|某高校|某中学|李国色|杨茶生|毛主席|雷锋|《吕氏春秋》)/;
    const seen = {};
    const out = [];
    essays.forEach(function (essay) {
      (essay.paragraphs || []).forEach(function (paragraph, pi) {
        if (pi === 0) return;
        splitEvidenceSentences(paragraph).forEach(function (raw) {
          const text = String(raw || '').trim().replace(/^[”’」』"']+/, '');
          if (text.length < 22 || text.length > 220) return;
          if (!marker.test(text)) return;
          if (/(作文题|不少于700字|对此，你有怎样的看法|年级例文|练习三)/.test(text)) return;
          if (/^(具体而言|具体来说|为此|对此|建议|不妨|学校可以|我们可以)/.test(text)) return;
          if (/(一是|二是|三是).{0,50}(建议|可以|应该|不妨|搭建|建立|开展|设立)/.test(text)) return;
          if (/^(我认为|在我看来|我觉得|因此|所以|总之|综上所述|由此可见|最后|首先|其次)/.test(text) && !/(据报道|据闻|曾|研究|实验|调查|数据|例如|比如|记载)/.test(text)) return;
          const key = text.replace(/[^\u4e00-\u9fa5A-Za-z0-9]/g, '').slice(0, 30);
          if (seen[key]) return;
          seen[key] = true;
          out.push({ id: essay.id + '-p' + pi, essayId: essay.id, essayTitle: essay.title, text: text });
        });
      });
    });
    exemplarEvidenceCache = out;
    return out;
  }

  function activeEvidenceTarget(ws) {
    const selected = ui.selectedNodeId ? wsNode(ws, ui.selectedNodeId) : null;
    if (selected && selected.type === 'reason') return selected;
    if (selected && ['evidence', 'warrant', 'analysis'].indexOf(selected.type) !== -1 && selected.parentId) {
      const parent = wsNode(ws, selected.parentId);
      if (parent && parent.type === 'reason') return parent;
    }
    const reasons = wsReasons(ws);
    const evidence = wsEvidence(ws);
    return reasons.find(function (r) {
      return !evidence.some(function (e) { return e.parentId === r.id; });
    }) || reasons[reasons.length - 1] || null;
  }

  function evidenceQueryText(ws, target, request) {
    const claim = wsClaim(ws);
    const focus = [request || '', target ? target.text : '', claim ? claim.text : ''].filter(Boolean).join(' ');
    return focus || ws.material || '';
  }

  function buildEvidenceResults(ws, target, request) {
    const claim = wsClaim(ws);
    const query = evidenceQueryText(ws, target, request);
    const querySet = bigramSet(query);
    const targetSet = target ? bigramSet(target.text) : new Set();
    const claimSet = claim ? bigramSet(claim.text) : new Set();
    const materialSet = bigramSet(ws.material || '');
    const scoreText = function (text) {
      const set = bigramSet(text);
      const t = targetSet.size ? overlapOf(targetSet, set) : 0;
      const c = claimSet.size ? overlapOf(claimSet, set) : 0;
      const m = materialSet.size ? overlapOf(materialSet, set) : 0;
      const base = target ? (t * 0.8 + c * 0.2) : (c || overlapOf(querySet, set));
      if (target && m > 0.34 && t < 0.18) return 0;
      return Math.max(0, base - m * 0.08);
    };
    const raw = [];
    exemplarEvidenceBank().forEach(function (item) {
      const score = scoreText(item.text);
      if (score > 0.055) {
        raw.push({
          kind: 'exemplar',
          id: item.id,
          essayId: item.essayId,
          title: item.essayTitle,
          text: item.text,
          url: '',
          score: score
        });
      }
    });
    raw.sort(function (a, b) {
      if (b.score !== a.score) return b.score - a.score;
      return a.text.length - b.text.length;
    });
    const picked = [];
    const perSource = {};
    raw.forEach(function (item) {
      const key = item.kind === 'library' ? 'lib:' + item.id : item.kind + ':' + item.id;
      if ((perSource[key] || 0) >= 2) return;
      perSource[key] = (perSource[key] || 0) + 1;
      picked.push(item);
    });
    return { query: query, results: picked.slice(0, 3) };
  }

  /* ---------------- 联网论据检索 ---------------- */
  function cleanWebQuery(text) {
    return String(text || '')
      .replace(/^(我想要|我要|请给我|给我|帮我找|帮我|找一?|来一?|要)?(一条|一个|一些|点)?(关于|有关)?[，,\s]*/, '')
      .replace(/^(关于|有关)[，,\s]*/, '')
      .replace(/^(因为|由于|所以|因此|如果|一旦)[，,\s]*/, '')
      .replace(/(吗|呢|吧)?[。.!！?？]*$/g, '')
      .replace(/(的)?(论据|证据)(吗|呢|吧)?$/g, '')
      .replace(/\s+/g, ' ')
      .trim();
  }

  function coreWebQuery(text) {
    const q = String(text || '').replace(/(的)?(实验|数据|案例|例子|名言|研究|调查|统计)(吗|呢|吧)?$/g, '').trim();
    return q || String(text || '').trim();
  }

  function webQueryText(ws, target, request) {
    const claim = wsClaim(ws);
    const req = cleanWebQuery(request || '');
    const focus = target ? cleanWebQuery(target.text) : '';
    const base = req || focus || (claim ? cleanWebQuery(claim.text) : '') || ws.material || '';
    if (req && focus && req.length <= 8) return (req + ' ' + focus).slice(0, 140);
    return base.slice(0, 140);
  }

  function webWords(text) {
    const stop = new Set(['的','了','会','是','在','和','与','及','或','被','把','对','从','到','为','以','而','就','都','也','很','更','最','这','那','一个','一种','一些','我们','你','他','她','它','他们','可以','可能','应该','需要','因为','所以','但是','然而','如果','吗','呢','吧','啊','实验','案例','例子','数据','名言','论据','证据','研究','调查','统计','想要','关于','有关','有没有','给我','帮我','找','来','要','请','一条','能否','能不能']);
    try {
      if (window.Intl && window.Intl.Segmenter) {
        const seg = new Intl.Segmenter('zh', { granularity: 'word' });
        return Array.from(seg.segment(text || ''))
          .filter(function (x) { return x.isWordLike; })
          .map(function (x) { return String(x.segment || '').trim(); })
          .filter(function (x) { return x.length >= 2 && !stop.has(x); });
      }
    } catch (e) { /* fall through */ }
    return (String(text || '').match(/[\u4e00-\u9fa5]{2,}/g) || []).filter(function (x) { return !stop.has(x); });
  }

  function baikeTerms(query, localResults) {
    const out = [];
    const add = function (term) {
      const t = String(term || '').replace(/[“”"'‘’《》]/g, '').replace(/\s+/g, '').trim();
      if (t.length >= 2 && t.length <= 18 && out.indexOf(t) === -1) out.push(t);
    };
    (localResults || []).forEach(function (r) {
      const text = String(r && r.text || '');
      const m = text.match(/[“"《]([^”"》]{2,18})[”"》]/g) || [];
      m.forEach(function (x) { add(x.replace(/^[“"《]|[”"》]$/g, '')); });
    });
    if (query.length >= 2 && query.length <= 14) add(query);
    const words = webWords(query);
    for (let i = 0; i < words.length - 1; i += 1) add(words[i] + words[i + 1]);
    words.forEach(add);
    return out.slice(0, 4);
  }

  let jsonpSeq = 0;
  function jsonpRequest(url, timeout) {
    return new Promise(function (resolve, reject) {
      const cb = '__argcoreJsonp' + (++jsonpSeq);
      const script = document.createElement('script');
      let done = false;
      const cleanup = function () {
        try { delete window[cb]; } catch (e) { window[cb] = undefined; }
        if (script.parentNode) script.parentNode.removeChild(script);
      };
      const finish = function (fn, value) {
        if (done) return;
        done = true;
        cleanup();
        fn(value);
      };
      window[cb] = function (data) { finish(resolve, data); };
      script.async = true;
      script.onerror = function () { finish(reject, new Error('jsonp error')); };
      script.src = url + (url.indexOf('?') === -1 ? '?' : '&') + 'callback=' + cb;
      document.head.appendChild(script);
      setTimeout(function () { finish(reject, new Error('jsonp timeout')); }, timeout || 9000);
    });
  }

  function fetchJsonTimeout(url, timeout) {
    return new Promise(function (resolve, reject) {
      const controller = window.AbortController ? new AbortController() : null;
      const timer = setTimeout(function () {
        if (controller) controller.abort();
        reject(new Error('timeout'));
      }, timeout || 9000);
      fetch(url, {
        signal: controller ? controller.signal : undefined,
        headers: { Accept: 'application/json' }
      }).then(function (res) {
        if (!res.ok) throw new Error('http ' + res.status);
        return res.json();
      }).then(function (data) {
        clearTimeout(timer);
        resolve(data);
      }).catch(function (err) {
        clearTimeout(timer);
        reject(err);
      });
    });
  }

  function trimEvidence(text, max) {
    const t = String(text || '').replace(/\s+/g, ' ').trim();
    return t.length > max ? t.slice(0, max - 1) + '…' : t;
  }

  function openAlexAbstract(inv) {
    if (!inv || typeof inv !== 'object') return '';
    const parts = [];
    Object.keys(inv).forEach(function (word) {
      (inv[word] || []).forEach(function (pos) { parts.push([Number(pos), word]); });
    });
    parts.sort(function (a, b) { return a[0] - b[0]; });
    return parts.map(function (p) { return p[1]; }).join(' ');
  }

  function webScore(query, title, text) {
    return overlapOf(bigramSet(query), bigramSet(String(title || '') + ' ' + String(text || '')));
  }

  function searchBaiduEvidence(query, localResults) {
    const terms = baikeTerms(query, localResults);
    return Promise.all(terms.map(function (term) {
      const url = 'https://baike.baidu.com/api/openapi/BaikeLemmaCardApi?scope=103&format=json&appid=379020&bk_length=800&bk_key=' + encodeURIComponent(term);
      return jsonpRequest(url, 9000).then(function (d) {
        if (!d || !d.title || !d.abstract) return null;
        return {
          kind: 'web', provider: '百度百科', title: String(d.title),
          text: trimEvidence(d.abstract, 420),
          url: d.url ? String(d.url).replace(/^http:/, 'https:') : (d.wapUrl ? String(d.wapUrl).replace(/^http:/, 'https:') : ''),
          score: webScore(query, d.title, d.abstract)
        };
      }).catch(function () { return null; });
    })).then(function (list) {
      return list.filter(Boolean).sort(function (a, b) { return b.score - a.score; }).slice(0, 2);
    });
  }

  function searchWikipediaEvidence(query) {
    const url = 'https://zh.wikipedia.org/w/api.php?action=query&generator=search&gsrsearch=' + encodeURIComponent(query) +
      '&gsrlimit=2&prop=extracts&exintro=1&explaintext=1&exlimit=2&format=json&origin=*&redirects=1';
    return fetchJsonTimeout(url, 9000).then(function (data) {
      const pages = data && data.query && data.query.pages ? Object.keys(data.query.pages).map(function (k) { return data.query.pages[k]; }) : [];
      return pages.filter(function (p) { return p && p.extract; }).map(function (p) {
        return {
          kind: 'web', provider: '维基百科', title: String(p.title || ''),
          text: trimEvidence(p.extract, 380),
          url: 'https://zh.wikipedia.org/wiki/' + encodeURIComponent(String(p.title || '').replace(/ /g, '_')),
          score: webScore(query, p.title, p.extract)
        };
      }).sort(function (a, b) { return b.score - a.score; }).slice(0, 1);
    }).catch(function () { return []; });
  }

  function searchOpenAlexEvidence(query) {
    const url = 'https://api.openalex.org/works?search=' + encodeURIComponent(query) +
      '&per-page=2&select=id,display_name,publication_year,doi,abstract_inverted_index';
    return fetchJsonTimeout(url, 9000).then(function (data) {
      const items = (data && data.results) || [];
      return items.filter(function (x) { return x.abstract_inverted_index; }).map(function (x) {
        const abstract = openAlexAbstract(x.abstract_inverted_index);
        return {
          kind: 'web', provider: 'OpenAlex', title: String(x.display_name || ''),
          text: trimEvidence(abstract, 380),
          url: x.doi ? 'https://doi.org/' + String(x.doi).replace(/^https?:\/\/doi.org\//, '') : String(x.id || ''),
          score: webScore(query, x.display_name, abstract)
        };
      }).slice(0, 1);
    }).catch(function () { return []; });
  }

  function searchDuckDuckGoEvidence(query) {
    const url = 'https://api.duckduckgo.com/?q=' + encodeURIComponent(query) + '&format=json&no_html=1&skip_disambig=1&t=argcore';
    return fetchJsonTimeout(url, 9000).then(function (data) {
      const out = [];
      if (data && data.AbstractText) {
        out.push({
          kind: 'web', provider: 'DuckDuckGo', title: String(data.Heading || data.AbstractText.slice(0, 40)),
          text: trimEvidence(data.AbstractText, 360),
          url: String(data.AbstractURL || ''),
          score: webScore(query, data.Heading, data.AbstractText)
        });
      }
      (data && data.RelatedTopics || []).forEach(function (r) {
        if (r && r.Text && r.FirstURL && out.length < 1) {
          out.push({
            kind: 'web', provider: 'DuckDuckGo', title: r.Text.slice(0, 48),
            text: trimEvidence(r.Text, 320), url: r.FirstURL, score: webScore(query, r.Text, r.Text)
          });
        }
      });
      return out.sort(function (a, b) { return b.score - a.score; }).slice(0, 1);
    }).catch(function () { return []; });
  }

  function searchWebEvidence(ws, target, request, localResults) {
    const rawQuery = webQueryText(ws, target, request);
    const query = coreWebQuery(rawQuery);
    if (!query) return Promise.resolve({ query: '', results: [] });
    return Promise.all([
      searchBaiduEvidence(query, localResults),
      searchWikipediaEvidence(query),
      searchOpenAlexEvidence(query),
      searchDuckDuckGoEvidence(query)
    ]).then(function (groups) {
      const merged = [];
      groups.forEach(function (group) { (group || []).forEach(function (x) { merged.push(x); }); });
      const seen = {};
      const results = merged.filter(function (x) {
        const min = x.provider === '百度百科' ? 0.15 : (x.provider === '维基百科' ? 0.55 : (x.provider === 'OpenAlex' ? 0.3 : 0.4));
        if ((x.score || 0) < min) return false;
        const key = String(x.url || '') + '|' + String(x.title || '');
        if (seen[key]) return false;
        seen[key] = true;
        return true;
      }).sort(function (a, b) { return b.score - a.score; }).slice(0, 4);
      return { query: query, results: results };
    }).catch(function () { return { query: query, results: [] }; });
  }

  function beginWebEvidence(ws, target, request, localResults) {
    const seq = ++ui.evidenceSearchSeq;
    ui.evidenceError = '';
    searchWebEvidence(ws, target, request, localResults).then(function (out) {
      if (seq !== ui.evidenceSearchSeq || !ui.evidenceOpen) return;
      ui.evidenceLoading = false;
      ui.evidenceWebResults = out.results || [];
      if (!ui.evidenceWebResults.length) ui.evidenceError = '联网检索暂时没有找到合适论据。';
      render();
    }).catch(function () {
      if (seq !== ui.evidenceSearchSeq || !ui.evidenceOpen) return;
      ui.evidenceLoading = false;
      ui.evidenceError = '联网检索失败，先看本地语料。';
      render();
    });
  }

  function autoAttachEvidence(ws, target, result) {
    if (!target || !result) return false;
    const existing = ws.nodes.some(function (n) {
      return n.type === 'evidence' && n.parentId === target.id && ((n.full || n.text) === result.text);
    });
    if (existing) {
      result.added = true;
      return false;
    }
    pushHistory();
    const library = result.kind === 'library';
    ws.nodes.push({
      id: wsId('n'),
      text: library ? result.title : result.text,
      full: result.text,
      source: library ? result.sourceLabel : '匿名一类文 ' + result.sourceLabel,
      url: result.url || '',
      year: result.year || '',
      libraryId: result.libraryId || '',
      type: 'evidence',
      suggestedType: 'evidence',
      parentId: target.id,
      order: wsOrder(ws, 'evidence', target.id),
      createdAt: Date.now(),
      autoEvidence: true
    });
    markDirty(ws);
    save();
    result.added = true;
    return true;
  }

  function openEvidenceFind(ws, request) {
    const target = activeEvidenceTarget(ws);
    const built = buildEvidenceResults(ws, target, request || '');
    const claim = wsClaim(ws);
    ui.evidenceOpen = true;
    ui.evidenceTab = 'find';
    ui.evidenceTargetId = target ? target.id : null;
    ui.evidenceSelected = target ? [target.id] : [];
    ui.evidenceQuery = request || (target ? target.text : (claim ? claim.text : (ws.material || '')));
    ui.evidenceResults = built.results;
    ui.evidenceWebResults = [];
    ui.evidenceError = '';
    ui.evidenceLoading = true;
    ui.scrollEvidence = true;
    render();
    beginWebEvidence(ws, target, request || '', built.results);
  }

  function buildEvidenceHints(ws) {
    const reasons = selectedEvidenceReasons(ws);
    const material = (ws.material || '').trim();
    const query = ui.evidenceQuery.trim();
    return reasons.map(function (r) {
      const base = [material, r.text, query].filter(Boolean).join(' ');
      const encoded = encodeURIComponent(base);
      return {
        claim: r.text,
        types: [
          '数据：找官方统计、调查或实验数据；记录样本、时间、机构。',
          '案例：找具体事件、人物或机构案例；写清时间、经过、结果。',
          '研究：找同行评议论文或权威报告；记录作者、年份、DOI / URL。',
          '边界：找反例或限定条件；说明分论点在什么范围内成立。'
        ],
        links: [
          { label: 'Google', url: 'https://www.google.com/search?q=' + encoded },
          { label: 'Google Scholar', url: 'https://scholar.google.com/scholar?q=' + encoded },
          { label: 'Bing', url: 'https://www.bing.com/search?q=' + encoded },
          { label: '百度学术', url: 'https://xueshu.baidu.com/s?wd=' + encoded }
        ]
      };
    });
  }

  function evidenceFormHTML() {
    return (
      '<div class="ev-form">' +
      '<div class="ev-form-title">新增一条论据</div>' +
      '<label>一句话标题（可选）<input id="ev-title" type="text" placeholder="例如：过度辩护效应实验" /></label>' +
      '<label>论据内容<textarea id="ev-detail" rows="4" placeholder="写下事实、数据、案例或你读到的一句话。"></textarea></label>' +
      '<div class="ev-form-row"><label>来源 / 作者（可选）<input id="ev-source" type="text" placeholder="不填也能存" /></label><label>链接（可选）<input id="ev-url" type="url" placeholder="https://" /></label></div>' +
      '<label>适用方向（可选）<textarea id="ev-note" rows="2" placeholder="适合放在哪种分论证里？有什么边界？"></textarea></label>' +
      '<div class="ev-form-actions"><button type="button" class="ev-btn ev-btn-primary" data-action="evidence-save">存入我的论据库</button><button type="button" class="ev-btn" data-action="evidence-cancel-form">取消</button></div>' +
      '</div>'
    );
  }

  function evidenceUseHTML(ws, item) {
    if (!item) return '';
    return (
      '<div class="ev-use">' +
      '<div class="ev-use-title">用这条论据支撑分论证</div>' +
      '<p class="ev-use-source">' + esc(item.title) + ' · ' + esc(item.source) + '</p>' +
      '<label>用你自己的话概括（必填，最多 60 字）<textarea id="ev-use-summary" rows="3" maxlength="60" placeholder="不要复制全文。只写这张卡片要显示的一句概括。">' + esc(ui.evidenceUseSummary) + '</textarea></label>' +
      '<div class="ev-label">放到哪些分论证下</div>' +
      (wsReasons(ws).length
        ? '<div class="ev-targets">' + wsReasons(ws).map(function (r, i) {
            return '<label class="ev-check"><input type="checkbox" data-evidence-target="' + r.id + '"' + (ui.evidenceUseTargets.indexOf(r.id) !== -1 ? ' checked' : '') + ' /><span>分论证 ' + (i + 1) + ' · ' + esc(r.text.slice(0, 28)) + '</span></label>';
          }).join('') + '</div>'
        : '<p class="ev-empty">还没有分论证。先在论证结构里建一条。</p>') +
      '<div class="ev-form-actions"><button type="button" class="ev-btn ev-btn-primary" data-action="evidence-use-save">加入论证结构</button><button type="button" class="ev-btn" data-action="evidence-use-cancel">取消</button></div>' +
      '</div>'
    );
  }

  function evidenceLibraryHTML(ws) {
    const useItem = evidenceById(ui.evidenceUseId);
    if (useItem) return evidenceUseHTML(ws, useItem);
    return (
      '<div class="ev-lib-head"><span>我的论据库</span><small>小模块：保存 / 取用自己的论据，不会自动写入结构</small><button type="button" class="ev-btn" data-action="evidence-add-form">＋ 新增</button></div>' +
      (ui.evidenceFormOpen ? evidenceFormHTML() : '') +
      (evidenceLibrary.length
        ? evidenceLibrary.map(function (item) {
            const open = ui.evidenceDetailId === item.id;
            return '<article class="ev-item">' +
              '<div class="ev-item-head"><b>' + esc(item.title || item.detail.slice(0, 24)) + '</b><small>' + esc(item.source || '自记') + (item.year ? ' · ' + esc(item.year) : '') + '</small></div>' +
              '<p class="ev-item-preview">' + esc(item.detail.slice(0, open ? 1400 : 110)) + (item.detail.length > (open ? 1400 : 110) ? '…' : '') + '</p>' +
              (open && item.note ? '<p class="ev-item-note">适用方向：' + esc(item.note) + '</p>' : '') +
              (open && item.url ? '<a class="ev-link" href="' + esc(item.url) + '" target="_blank" rel="noopener">打开来源 ↗</a>' : '') +
              '<div class="ev-item-actions"><button type="button" class="ev-btn ev-btn-primary" data-action="evidence-use" data-id="' + item.id + '">用于分论证</button><button type="button" class="ev-btn" data-action="evidence-detail" data-id="' + item.id + '">' + (open ? '收起' : '展开') + '</button><button type="button" class="ev-btn ev-btn-danger" data-action="evidence-delete" data-id="' + item.id + '">删除</button></div>' +
              '</article>';
          }).join('')
        : '<p class="ev-empty">还没有自己的论据。可以点“＋ 新增”记一条，也可以先去联网找。</p>')
    );
  }

  function evidenceFindHTML(ws) {
    const web = ui.evidenceWebResults || [];
    const local = ui.evidenceResults || [];
    const reasons = wsReasons(ws);
    const target = ui.evidenceTargetId ? wsNode(ws, ui.evidenceTargetId) : null;
    const targetIndex = target ? reasons.findIndex(function (r) { return r.id === target.id; }) + 1 : 0;
    const context = target
      ? '<div class="ev-context"><span>正在为</span><b>分论证 ' + targetIndex + ' · ' + esc(target.text.slice(0, 60)) + '</b></div>'
      : '<div class="ev-context"><span>按材料和中心论点</span><b>还没有分论证；先把分论点写清楚。</b></div>';
    const status = ui.evidenceLoading
      ? '<div class="ev-web-status is-loading"><span class="ev-spinner"></span>正在上网找论据，并和当前分论证匹配……</div>'
      : (ui.evidenceError
        ? '<div class="ev-web-status is-error">' + esc(ui.evidenceError) + '</div>'
        : (web.length ? '<div class="ev-web-status">已联网找到 ' + web.length + ' 条参考论据</div>' : ''));
    const webCards = web.length
      ? '<div class="ev-section-label">联网结果<small>来自公开网页 / 百科 / 论文</small></div>' +
        '<div class="ev-found-grid">' + web.map(function (r) {
          const source = r.url
            ? '<a class="ev-source-link" href="' + esc(r.url) + '" target="_blank" rel="noopener">' + esc(r.provider || '网页') + ' ↗</a>'
            : '<span>' + esc(r.provider || '网页') + '</span>';
          return '<article class="ev-found-card ev-found-card--web" data-provider="' + esc(r.provider || '') + '" data-score="' + esc(String(Math.round((r.score || 0) * 1000) / 1000)) + '">' +
            '<div class="ev-found-meta"><span>联网</span>' + source + '</div>' +
            (r.title ? '<b class="ev-found-title">' + esc(r.title) + '</b>' : '') +
            '<p class="ev-found-text">' + esc(r.text) + '</p>' +
            '</article>';
        }).join('') + '</div>'
      : '';
    const localCards = local.length
      ? '<div class="ev-section-label">本地语料<small>26 篇匿名一类文</small></div>' +
        '<div class="ev-found-grid">' + local.map(function (r) {
          return '<article class="ev-found-card">' +
            '<div class="ev-found-meta"><span>本地</span></div>' +
            '<p class="ev-found-text">' + esc(r.text) + '</p>' +
            '</article>';
        }).join('') + '</div>'
      : '';
    const empty = (!ui.evidenceLoading && !web.length && !local.length)
      ? '<p class="ev-empty">暂时没有匹配到。把想要的例子 / 数据 / 名言说得更具体一点。</p>'
      : '';
    return context +
      '<label class="ev-request-label" for="evidence-request">你想要什么样的论据？</label>' +
      '<textarea id="evidence-request" class="ev-request" rows="2" placeholder="例如：一个关于外部奖励削弱内在动机的实验、一个真实案例，或一句名言">' + esc(ui.evidenceQuery || '') + '</textarea>' +
      '<div class="ev-form-actions"><button type="button" class="ev-btn ev-btn-primary" data-action="evidence-request">立即联网</button><span class="ev-auto-hint">输入后会自动联网，按 Enter 立即查找</span></div>' +
      status + webCards + localCards + empty +
      '<p class="ev-warning">论据助手会按当前分论证和你的要求联网查找，结果直接回到这里，不打开外部搜索页，也不会自动写进结构。联网结果只是参考；需要核对时点来源即可。</p>';
  }

  function evidenceInlineHTML(ws) {
    if (!ui.evidenceOpen) return '';
    const tab = ui.evidenceTab === 'library' ? 'library' : 'find';
    return (
      '<section id="evidence-inline" class="evidence-inline" aria-label="论据助手">' +
      '<div class="ev-head"><div><b>论据助手</b><small>联网找，也能保存自己的小论据库</small></div><button type="button" class="ev-close" data-action="close-evidence" aria-label="关闭">×</button></div>' +
      '<div class="ev-tabs">' +
      '<button type="button" class="ev-tab' + (tab === 'find' ? ' is-active' : '') + '" data-action="evidence-tab" data-tab="find">联网找</button>' +
      '<button type="button" class="ev-tab' + (tab === 'library' ? ' is-active' : '') + '" data-action="evidence-tab" data-tab="library">我的论据库 <span>' + evidenceLibrary.length + '</span></button>' +
      '</div>' +
      '<div class="ev-body">' + (tab === 'library' ? evidenceLibraryHTML(ws) : evidenceFindHTML(ws)) + '</div>' +
      '</section>'
    );
  }

  function titleSuggestions(ws) {
    const material = (ws.material || '').trim();
    const claim = wsClaim(ws);
    const first = material.split(/[。！？!?\n]/)[0].trim();
    const core = claim ? claim.text.replace(/[。！？!?]+$/g, '') : '';
    const key = (core || first).replace(/^(我认为|我觉得|在我看来|我以为)[，,\s]*/, '').slice(0, 18);
    const list = [];
    if (first && first.length >= 6) list.push(first.replace(/[。！？!?]+$/g, ''));
    if (core && core.length >= 6) list.push(core.slice(0, 28));
    if (key) list.push('重思' + key);
    if (key) list.push(key + '：一个待回答的问题');
    return list.filter(function (x, i, arr) { return x && arr.indexOf(x) === i; }).slice(0, 4);
  }

  function titleModalHTML(ws) {
    if (!ui.titleOpen) return '';
    const suggestions = titleSuggestions(ws);
    return (
      '<div class="modal-backdrop" data-action="close-title">' +
      '<div class="title-modal" role="dialog" aria-modal="true" aria-label="拟标题">' +
      '<div class="export-head"><div><b>拟标题</b></div><button type="button" class="modal-close" data-action="close-title">×</button></div>' +
      '<label class="title-field">标题<input id="title-input" type="text" value="' + esc(ws.title || '') + '" placeholder="写一个标题，或从下面选一个" /></label>' +
      '<div class="title-suggestions">' + suggestions.map(function (x) {
        return '<button type="button" data-action="title-suggestion" data-title="' + esc(x) + '">' + esc(x) + '</button>';
      }).join('') + '</div>' +
      '<div class="export-actions"><button type="button" class="btn btn-primary" data-action="save-title">保存标题</button><button type="button" class="btn btn-ghost" data-action="close-title">关闭</button></div>' +
      '</div>' +
      '</div>'
    );
  }

  function importModalHTML() {
    const preview = ui.importPreview;
    return (
      '<div class="modal-backdrop" data-action="close-import">' +
      '<div class="import-modal" role="dialog" aria-modal="true" aria-label="从文章梳理">' +
      '<div class="export-head"><div><b>从一篇文章梳理</b><small>' + (preview ? 'Toulmin 结构初抽 · 先核对再生成' : '先有文章，再把它拆成结构') + '</small></div><button type="button" class="modal-close" data-action="close-import">×</button></div>' +
      (preview ? articlePreviewHTML(preview) :
        '<label class="import-field">文章正文<textarea id="import-article" rows="10" placeholder="粘贴文章正文……">' + esc(ui.importText || '') + '</textarea></label>' +
        '<div class="export-actions"><button type="button" class="btn btn-primary" data-action="import-article">先看 Toulmin 结构</button><button type="button" class="btn btn-ghost" data-action="close-import">取消</button></div>') +
      '</div>' +
      '</div>'
    );
  }

  function reasonSection(text) {
    if (/(现象|代价|后果|问题|风险|越来越|习惯|失去|不再|被投喂|情绪|碎片|注意力|盲区|局限)/.test(text)) return '现象与代价';
    if (/(原因|机制|本质|前提|逻辑|根源)/.test(text)) return '原因与机制';
    if (/(应该|需要|只有|才能|行动|做法|怎么办|对策)/.test(text)) return '做法与行动';
    return '分论点';
  }

  function splitArticle(text) {
    const lines = String(text || '').split(/\r?\n/).map(function (x) { return x.trim(); }).filter(Boolean);
    let title = '';
    let body = lines.join('\n');
    if (lines.length > 1 && lines[0].length <= 32 && !/[。！？!?；;：:]$/.test(lines[0])) {
      title = lines[0];
      body = lines.slice(1).join('\n');
    }
    const paragraphs = body.split(/\n+/).map(function (x) { return x.trim(); }).filter(Boolean);
    const sentences = body
      .split(/(?<=[。！？!?；;])|\n+/)
      .map(function (x) { return x.trim().replace(/[；;]+$/, ''); })
      .filter(function (x) { return x.length >= 8; });
    return { title: title, body: body.trim() || text.trim(), paragraphs: paragraphs, sentences: sentences };
  }

  function isEvidenceSentence(text) {
    return /(\d|%|％|研究|调查|数据|统计|实验|报告|显示|表明|例如|比如|据报道|新闻|案例|《|》|曾|当时|世纪|年代)/.test(text);
  }

  function conciseClaim(text) {
    let t = String(text || '').replace(/\s+/g, ' ').trim();
    t = t.replace(/^(因此|所以|可见|总之|综上|归根结底|由此可见)[，,：:]\s*/, '');
    t = t.split(/——|—/)[0].trim();
    t = t.replace(/[。！？!?]$/, '');
    if (t.length > 64) {
      const clauses = t.split(/[，,]/).map(function (x) { return x.trim(); }).filter(Boolean);
      t = clauses.slice(0, 2).join('，');
    }
    return t;
  }

  function conciseReason(text) {
    let t = String(text || '').replace(/\s+/g, ' ').trim();
    t = t.replace(/^(但若|但是|然而|不过|可是)[，,]?\s*/, '');
    t = t.replace(/[。；;]+$/, '');
    if (t.length > 64) t = t.slice(0, 63) + '…';
    return t;
  }

  function articleUnits(split) {
    const units = [];
    split.sentences.forEach(function (sentence, i) {
      let parts = [sentence];
      if (sentence.length > 24 && /[；;：:]/.test(sentence)) {
        parts = sentence.split(/(?<=[；;：:])/).map(function (x) { return x.trim(); }).filter(Boolean);
      }
      parts.forEach(function (part) {
        if (part.length >= 8) units.push({ text: part, sourceIndex: i });
      });
    });
    return units;
  }

  function relationForReason(text) {
    if (/^首先/.test(text)) return '首先';
    if (/^其次/.test(text)) return '其次';
    if (/^再次/.test(text)) return '再次';
    if (/^(进一步的|更进一步|更重要的是)/.test(text)) return '递进';
    if (/(因为|由于)/.test(text)) return '因为';
    if (/(如果|一旦)/.test(text)) return '如果';
    if (/(但是|然而|不过|却)/.test(text)) return '转折';
    if (/(因此|所以|可见)/.test(text)) return '所以';
    return '理由';
  }

  function relationForEvidence(text) {
    if (/(例如|比如|譬如|诸如)/.test(text)) return '例如';
    if (/(调查|研究|数据|统计|实验|报告|显示|表明)/.test(text)) return '数据';
    if (/《|》|曾说|写道|指出/.test(text)) return '引文';
    if (/年|世纪|年代/.test(text)) return '史实';
    return '论据';
  }

  function relationForCounter(text) {
    if (/(诚然|固然|有人认为|有人会|反对者|反方|不能一概)/.test(text)) return '让步';
    return '反驳';
  }

  function extractQualifiers(text) {
    const found = [];
    const re = /(诚然|固然|不能一概[^。；，,]{0,8}|并非所有|大多数|多数|许多|很多|部分|少数|往往|通常|一般|一定程度上|在一定条件下|在[^。；，,]{1,18}?条件[^。；，,]{0,8}|未必|可能|有时|至少|哪怕)/g;
    let m;
    while ((m = re.exec(String(text || ''))) && found.length < 6) {
      const value = String(m[1] || '').trim();
      if (value && found.indexOf(value) === -1) found.push(value);
    }
    return found;
  }

  function warrantBank(text, reasonText) {
    const combined = String(text || '') + ' ' + String(reasonText || '');
    if (/(善行|积分|道德|奖励|银行|操行|善意|慈善|志愿)/.test(combined)) {
      return {
        bank: [
          '外在奖励会改写行为动机；善意一旦可以兑换，就可能从“我想做”变成“为了得分”。',
          '能被记录和兑换的，只是可见的善行；真正的善意常常发生在无人看见处，不能直接用积分代表。',
          '善行一旦被排名、比较，就会从道德选择变成竞争；竞争越细，善意越容易变成表演。',
          '长期用积分评价一个人，会把品格成长简化成交易；外部奖励退出后，行为能否持续取决于是否内化。',
          '学校德育的目标是形成稳定的道德认同，而不是制造短期的行善数量；把善行变成任务，可能把手段当成了目的。'
        ],
        preferred: /(动机|奖励|兑换|功利|为了得分|外在)/.test(reasonText) ? 0 :
          /(量化|记录|公平|数字|看见|不可见|评价标准)/.test(reasonText) ? 1 :
          /(排名|比较|竞争|攀比|表演|形式)/.test(reasonText) ? 2 :
          /(长期|习惯|内化|持续|退出|依赖)/.test(reasonText) ? 3 :
          /(学校|德育|教育|目的|手段|制度)/.test(reasonText) ? 4 : -1
      };
    }
    if (/(注意力|阅读|刷屏|短视频|算法|深度|专注)/.test(combined)) {
      return {
        bank: [
          '注意力是理解的前提；持续的、完整的阅读，才可能形成独立判断。',
          '判断力来自追问论据；长期被动接收观点，会让人失去核对理由的习惯。',
          '完整论证需要耐心；情绪化表达容易让人绕过理由、只追结论。',
          '阅读不是把信息装进脑子，而是把信息变成自己的判断；碎片化的“看过”不等于“读懂”。'
        ],
        preferred: /(被投喂|追问论据|观点|盲目|被动)/.test(reasonText) ? 1 :
          /(情绪|耐心|完整论证|表达)/.test(reasonText) ? 2 :
          /(碎片|刷屏|算法|短视频|注意力|切碎)/.test(reasonText) ? 3 : 0
      };
    }
    if (/(AI|人工智能|工具|技术|写作|搜索|独立思考)/.test(combined)) {
      return {
        bank: [
          '思考和写作的过程本身会塑造能力；把过程交给工具，也可能改变能力本身。',
          '工具改变的不只是效率，还有做事的路径；路径被外包之后，使用者的判断力也会被重塑。',
          '独立判断需要亲自经历追问、试错和修改；跳过过程直接拿结果，能力很难真正长出来。',
          '评价一篇文章，不能只看成品是否顺滑，还要看作者是否经历了形成判断的过程。'
        ],
        preferred: /(过程|能力|塑造|写作)/.test(reasonText) ? 0 :
          /(工具|效率|路径|外包|搜索)/.test(reasonText) ? 1 :
          /(判断|独立思考|追问|试错)/.test(reasonText) ? 2 :
          /(评价|成品|结果|作者)/.test(reasonText) ? 3 : -1
      };
    }
    if (/(规则|量化|评价|标准|考核|指标)/.test(combined)) {
      return {
        bank: [
          '能被计量的通常是指标，不一定是目标；指标变成目的后，行为会围着数字转。',
          '量化会让复杂价值被压成单一数字；数字一旦成为标准，没被计量的价值就会消失。',
          '短期的指标改善不等于长期的目标达成；用同一套指标评价所有人，会误伤长期价值。',
          '评价标准会反过来塑造被评价者的行为；只奖励可量化的部分，就会得到更多可量化但并不真实的结果。'
        ],
        preferred: /(指标|目标|数字|计量)/.test(reasonText) ? 0 :
          /(复杂|单一|标准|价值|消失)/.test(reasonText) ? 1 :
          /(短期|长期|所有人|误伤)/.test(reasonText) ? 2 :
          /(行为|奖励|结果|真实|被评价)/.test(reasonText) ? 3 : -1
      };
    }
    return {
      bank: [
        '这条理由要推出中心论点，中间还需要默认一个可检验的前提。',
        '理由本身只描述了一个事实；从事实走到价值判断，还需要补上“为什么这个事实重要”的前提。',
        '这条理由成立，需要默认“a 情况下会推出 b”的条件；请把条件写出来。',
        '这条理由和中心论点之间还缺一座桥：这个变化为什么会导向那个结论？'
      ],
      preferred: -1
    };
  }

  function briefWarrant(reasonText, claimText, index, used) {
    const selected = [];
    const bankData = warrantBank(claimText, reasonText);
    const bank = bankData.bank || [];
    const usedList = Array.isArray(used) ? used : [];
    if (bankData.preferred >= 0 && bank[bankData.preferred]) selected.push(bank[bankData.preferred]);
    bank.forEach(function (x) { if (selected.indexOf(x) === -1) selected.push(x); });
    for (let i = 0; i < selected.length; i += 1) {
      if (usedList.indexOf(selected[i]) === -1) {
        usedList.push(selected[i]);
        return selected[i];
      }
    }
    const fallback = '这条理由要推出中心论点，还需要补一个隐含前提：……（分论点 ' + ((index || 0) + 1) + '；请补成一句可检验的判断）';
    usedList.push(fallback);
    return fallback;
  }

  function detectArticleStructure(body, reasons, counters, qualifiers) {
    const text = String(body || '');
    if (/(诚然|固然|不能一概|哪怕|虽然)/.test(text) && /(但是|然而|不过|但若|但如果|却)/.test(text)) {
      return { id: 'dialectic', name: '思辨式', hint: '让步—转折—限定：先承认局部，再指出条件与代价。' };
    }
    if (counters.length && /(有人认为|有人会|反对者|反方|质疑|反驳)/.test(text)) {
      return { id: 'rebuttal', name: '驳论式', hint: '先破后立：把对方判断摆出来，再反驳并立论。' };
    }
    if (/(首先|其次|再次|进一步|更重要的是|甚至)/.test(text)) {
      return { id: 'progressive', name: '递进式', hint: '一条主干逐层深入：后一层回答前一层。' };
    }
    if (/(一方面|另一方面|相比|相较|相反|正面|反面)/.test(text)) {
      return { id: 'compare', name: '对比式', hint: '两翼对照：用正面与反面的差异逼出判断。' };
    }
    return { id: 'classic', name: '总—分—总', hint: '先立判断，再分证，最后回扣。' };
  }

  function analyzeArticle(text) {
    const split = splitArticle(text);
    const units = articleUnits(split);
    if (!units.length) return null;
    const body = split.body;
    const items = units.map(function (u, i) {
      return { text: u.text, order: i, sourceIndex: u.sourceIndex, type: window.Workshop.classify(u.text) };
    });
    const evidenceFlag = items.map(function (x) { return isEvidenceSentence(x.text); });
    let claimIndex = 0;
    let best = -999;
    items.forEach(function (it, i) {
      let n = 0;
      if (/^(因此|所以|可见|总之|综上|归根结底|由此可见)/.test(it.text)) n += 4;
      if (/(我认为|我以为|在我看来|应该|应当|必须|不能|不是.*而是|关键在于|真正|需要|值得|反对|支持)/.test(it.text)) n += 3;
      if (i === items.length - 1) n += 3;
      if (i === 0) n += 1;
      if (evidenceFlag[i]) n -= 5;
      if (/(诚然|固然|有人认为|有人会|反对者|反方|质疑|难道|会不会)/.test(it.text)) n -= 4;
      if (it.text.length >= 12 && it.text.length <= 110) n += 1;
      if (n > best) { best = n; claimIndex = i; }
    });
    const claimItem = items[claimIndex];
    const counterRe = /(诚然|固然|有人认为|有人会|反对者|反方|质疑|难道|会不会|不能一概|但若|但是|然而|不过|可是|但如果)/;
    const counterItems = items.filter(function (x, i) {
      return i !== claimIndex && counterRe.test(x.text);
    }).slice(0, 4);
    const counterOrders = new Set(counterItems.map(function (x) { return x.order; }));
    const evidenceItems = items.filter(function (x, i) {
      return i !== claimIndex && !counterOrders.has(x.order) && isEvidenceSentence(x.text);
    }).slice(0, 6);
    const evidenceOrders = new Set(evidenceItems.map(function (x) { return x.order; }));
    const reasonCandidates = items.filter(function (x, i) {
      return i !== claimIndex && !counterOrders.has(x.order) && !evidenceOrders.has(x.order) && x.text.length >= 12;
    }).map(function (x) {
      let n = 0;
      if (/(首先|其次|再次|最后|进一步|一方面|另一方面|其一|其二)/.test(x.text)) n += 6;
      if (/(却|但|因为|由于|如果|一旦|就会|意味着|说明|导致|需要|应该|不能|只有|才|习惯|代价|越来越|不再)/.test(x.text)) n += 3;
      if (/(代价|后果|问题|风险|盲区|局限|本质|原因|机制|前提|盲点)/.test(x.text)) n += 2;
      if (/(我们|人们|学生|读者|社会|学校|青年)/.test(x.text)) n += 1;
      if (/(诚然|有人认为|反对|质疑|反方)/.test(x.text)) n -= 5;
      if (/(例如|比如|数据显示|调查|研究)/.test(x.text)) n -= 2;
      return { item: x, score: n };
    }).sort(function (a, b) { return b.score - a.score; });
    let selectedReasons = reasonCandidates.filter(function (x) { return x.score > 0; }).slice(0, 4).map(function (x) { return x.item; });
    if (selectedReasons.length < 2) {
      selectedReasons = selectedReasons.concat(items.filter(function (x, i) {
        return i !== claimIndex && !counterOrders.has(x.order) && !evidenceOrders.has(x.order) && selectedReasons.indexOf(x) === -1;
      }).slice(0, 2));
    }
    selectedReasons = selectedReasons.slice(0, 4).sort(function (a, b) { return a.order - b.order; });
    const reasonOrderSet = new Set(selectedReasons.map(function (x) { return x.order; }));
    const evidence = evidenceItems.filter(function (x) { return !reasonOrderSet.has(x.order); }).map(function (x) {
      let reasonIndex = -1;
      let nextReason = -1;
      selectedReasons.forEach(function (r, i) {
        if (r.order < x.order) reasonIndex = i;
        if (nextReason === -1 && r.order > x.order) nextReason = i;
      });
      if (reasonIndex === -1) reasonIndex = nextReason;
      return {
        text: window.Workshop.summarize(x.text, 'evidence') || x.text,
        full: x.text,
        order: x.order,
        reasonIndex: reasonIndex,
        relation: relationForEvidence(x.text)
      };
    });
    const usedWarrants = [];
    const reasons = selectedReasons.map(function (x, i) {
      return {
        text: conciseReason(x.text) || window.Workshop.summarize(x.text, 'reason') || x.text,
        full: x.text,
        order: i + 1,
        relation: relationForReason(x.text),
        section: reasonSection(x.text),
        warrant: briefWarrant(x.text, claimItem.text, i, usedWarrants)
      };
    });
    const counters = counterItems.map(function (x) {
      return { text: window.Workshop.summarize(x.text, 'counter') || x.text, full: x.text, relation: relationForCounter(x.text) };
    });
    const qualifiers = extractQualifiers(body);
    const structure = detectArticleStructure(body, reasons, counters, qualifiers);
    const claim = {
      text: conciseClaim(claimItem.text) || window.Workshop.summarize(claimItem.text, 'claim') || claimItem.text,
      full: claimItem.text
    };
    const claimParts = claimItem.text.split(/——|—/);
    const conclusion = {
      text: claim.text,
      action: claimParts[1] ? claimParts[1].replace(/^[，,、\s]+/, '').replace(/[。！？!?]$/, '') : ''
    };
    const warrants = reasons.map(function (r, i) { return { reasonIndex: i, text: r.warrant }; });
    const diagnostics = [];
    if (reasons.length < 2) diagnostics.push({ level: 'warn', text: '只识别到一条分论点；论证还撑不起全文，请补第二条不同角度的理由。' });
    if (!evidence.length) {
      diagnostics.push({ level: 'tip', text: '没有识别到具体数据、人物或事例。论据不是必需项；如果文章的阐释和分析足以支撑论点，也可以成立。' });
    } else {
      const bareReasons = reasons.filter(function (r, i) { return !evidence.some(function (e) { return e.reasonIndex === i; }); });
      if (bareReasons.length) diagnostics.push({ level: 'tip', text: '有 ' + bareReasons.length + ' 条分论点没有配论据；不是必须补，先看阐释和分析能否独立撑住。' });
    }
    if (!qualifiers.length) diagnostics.push({ level: 'tip', text: '没有识别到限定词或让步（如“往往”“在一定程度上”“诚然”）。结论容易说得太满。' });
    if (!counters.length) diagnostics.push({ level: 'tip', text: '没有反方或让步；论证是单边的。加一句“有人可能会说……”并回应，会更稳。' });
    if (/(\d|二十分钟|每天|分钟|百分比|倍)/.test(claimItem.text)) {
      diagnostics.push({ level: 'tip', text: '中心论点里出现了具体数字或行动时长；它们不是数据论据，若作为建议，要说明条件，不能当成证明。' });
    }
    diagnostics.push({ level: 'tip', text: '隐含前提按关键词和衔接词推测，必须人工核对：它是论据通向论点的“桥”，也最容易被跳过。' });
    if (!diagnostics.length) diagnostics.push({ level: 'good', text: '中心论点、分论点、论据、限定和反驳都已识别，结构基本完整。' });
    const stats = {
      claim: 1, reasons: reasons.length, evidence: evidence.length, warrants: warrants.length,
      qualifiers: qualifiers.length, counters: counters.length
    };
    return {
      title: split.title,
      body: body,
      claim: claim,
      reasons: reasons,
      evidence: evidence,
      warrants: warrants,
      qualifiers: qualifiers,
      counters: counters,
      conclusion: conclusion,
      structure: structure,
      diagnostics: diagnostics.slice(0, 7),
      stats: stats,
      ruleNote: '本地规则初抽 · 请人工核对'
    };
  }

  function toulminEvidenceHTML(a, preview) {
    const warrants = a.warrants || [];
    const qualifiers = a.qualifiers || [];
    const counters = a.counters || [];
    const diagnostics = a.diagnostics || [];
    const claim = a.claim || {};
    const structure = a.structure || {};
    const head = '<div class="toulmin-head"><div><span class="toulmin-kicker">TOULMIN · 论证初抽</span><b>' + esc(structure.name || '总—分—总') + '</b><small>' + esc(structure.hint || '') + '</small></div>' +
      (preview ? '<button type="button" class="btn btn-ghost btn-mini" data-action="copy-mermaid">复制 Mermaid</button>' : '') + '</div>';
    const claimHTML = preview ? '<div class="toulmin-claim"><span>中心论点</span><p>' + esc(claim.text || '') + '</p></div>' : '';
    const reasonsHTML = (preview && (a.reasons || []).length)
      ? '<div class="toulmin-reasons">' + a.reasons.map(function (r, i) {
          return '<div class="toulmin-reason"><span>分论点 ' + (i + 1) + ' · ' + esc(r.section || r.relation || '理由') + '</span><p>' + esc(r.text) + '</p></div>';
        }).join('') + '</div>'
      : '';
    const grid = '<div class="toulmin-grid">' +
      '<div class="toulmin-cell"><span>隐含前提</span>' + (warrants.length ? warrants.map(function (w) {
        return '<p><em>分论点 ' + (w.reasonIndex + 1) + '</em>' + esc(w.text) + '</p>';
      }).join('') : '<p>暂未识别。</p>') + '</div>' +
      '<div class="toulmin-cell"><span>限定 / 让步</span>' + (qualifiers.length ? '<p>' + esc(qualifiers.join('；')) + '</p>' : '<p>暂未识别。</p>') + '</div>' +
      '<div class="toulmin-cell"><span>反驳 / 让步</span>' + (counters.length ? counters.map(function (c) {
        return '<p><em>' + esc(c.relation || '反驳') + '</em>' + esc(c.text) + '</p>';
      }).join('') : '<p>暂未识别。</p>') + '</div>' +
      '</div>';
    const diags = diagnostics.length ? '<ul class="toulmin-diagnostics">' + diagnostics.map(function (d) { return '<li class="issue-' + esc(d.level) + '">' + esc(d.text) + '</li>'; }).join('') + '</ul>' : '';
    const note = '<p class="toulmin-note">' + esc(a.ruleNote || '本地规则初抽 · 请人工核对') + '</p>';
    if (preview) {
      return '<section class="toulmin-panel toulmin-panel--preview">' + head + claimHTML + reasonsHTML + grid + diags + note + '</section>';
    }
    return '<details class="toulmin-panel toulmin-details">' +
      '<summary class="toulmin-summary"><span class="toulmin-kicker">TOULMIN</span><b>' + esc(structure.name || '总—分—总') + '</b><span class="toulmin-summary-stats">隐含前提 ' + warrants.length + ' · 限定 ' + qualifiers.length + ' · 反驳 ' + counters.length + '</span><span class="toulmin-expand">展开核对</span></summary>' +
      '<div class="toulmin-detail-body">' + head + grid + diags + note + '<div class="toulmin-actions"><button type="button" class="btn btn-ghost btn-mini" data-action="copy-mermaid">复制 Mermaid</button></div></div>' +
      '</details>';
  }

  function groupReasons(reasons) {
    const groups = [];
    (reasons || []).forEach(function (r, i) {
      const section = r.section || '分论点';
      let group = groups.find(function (g) { return g.section === section; });
      if (!group) { group = { section: section, items: [] }; groups.push(group); }
      group.items.push({ reason: r, index: i });
    });
    return groups;
  }

  function argumentMapHTML(a, titleOverride) {
    const groups = groupReasons(a.reasons);
    const evidence = a.evidence || [];
    const counters = a.counters || [];
    const warrants = a.warrants || [];
    const qualifiers = a.qualifiers || [];
    const diagnostics = a.diagnostics || [];
    const structure = a.structure || {};
    const conclusion = a.conclusion || { text: a.claim ? a.claim.text : '', action: '' };
    const branch = function (no, title, body, extraClass) {
      return '<section class="argument-branch' + (extraClass ? ' ' + extraClass : '') + '">' +
        '<div class="argument-branch-head"><span class="am-no">' + no + '</span><b>' + esc(title) + '</b></div>' +
        '<div class="argument-branch-body">' + body + '</div>' +
        '</section>';
    };
    const no = function (n) { return (n < 10 ? '0' : '') + n; };
    const reasonHTML = function (item) {
      const evs = evidence.filter(function (e) { return e.reasonIndex === item.index; });
      return '<article class="am-reason">' +
        '<div class="am-reason-head"><span class="am-tag">分论点 ' + (item.index + 1) + '</span><span class="am-relation">' + esc(item.reason.relation || '理由') + '</span></div>' +
        '<p>' + esc(item.reason.text) + '</p>' +
        '<div class="am-evidence-list">' + (evs.length ? evs.map(function (e) {
          return '<div class="am-evidence"><span>' + esc(e.relation || '论据') + '</span>' + esc(e.text) + '</div>';
        }).join('') : '<span class="am-empty">缺具体论据（可补事实 / 数据 / 引文）</span>') + '</div>' +
        '</article>';
    };
    const centerHTML = branch('01', '中心论点', '<div class="am-claim">' + esc((a.claim || {}).text || '') + '</div>');
    const groupsHTML = groups.map(function (group, gi) {
      return branch(no(gi + 2), '分论点 ' + (gi + 1) + ' · ' + group.section, group.items.map(reasonHTML).join(''), 'argument-branch--reasons');
    }).join('');
    const countersHTML = counters.length ? counters.map(function (c) {
      return '<div class="am-counter"><span>' + esc(c.relation || '反驳') + '</span>' + esc(c.text) + '</div>';
    }).join('') : '<div class="am-empty">未识别到反方 / 让步</div>';
    const conclusionHTML = '<div class="am-conclusion">' +
      '<p><span>结论</span>' + esc(conclusion.text || '') + '</p>' +
      (conclusion.action ? '<p><span>行动</span>' + esc(conclusion.action) + '</p>' : '') +
      '</div>';
    const warrantsHTML = warrants.length ? warrants.map(function (w) {
      return '<div class="am-warrant"><span>分论点 ' + (w.reasonIndex + 1) + '</span>' + esc(w.text) + '</div>';
    }).join('') : '<div class="am-empty">暂未识别到隐含前提</div>';
    const qualifiersHTML = qualifiers.length ? '<div class="am-qualifiers">' + qualifiers.map(function (q) { return '<span>' + esc(q) + '</span>'; }).join('') + '</div>' : '<div class="am-empty">未识别到限定词</div>';
    return '<section class="argument-map" aria-label="Toulmin 论证图">' +
      '<div class="argument-root"><span class="am-kicker">TOULMIN · 论证图</span><b>' + esc(titleOverride || a.title || '文章论证结构') + '</b><small>' + esc(structure.name || '') + (structure.hint ? ' · ' + esc(structure.hint) : '') + '</small></div>' +
      '<div class="argument-branches">' +
      centerHTML +
      groupsHTML +
      branch(no(groups.length + 2), '让步与反驳', countersHTML) +
      branch(no(groups.length + 3), '结论与行动', conclusionHTML) +
      branch(no(groups.length + 4), '隐含前提', warrantsHTML) +
      branch(no(groups.length + 5), '限定 / 让步', qualifiersHTML) +
      '</div>' +
      (diagnostics.length ? '<ul class="toulmin-diagnostics">' + diagnostics.map(function (d) { return '<li class="issue-' + esc(d.level) + '">' + esc(d.text) + '</li>'; }).join('') + '</ul>' : '') +
      '<p class="toulmin-note">' + esc(a.ruleNote || '本地规则初抽 · 请人工核对') + '</p>' +
      '</section>';
  }

  function articleBoardHTML(ws) {
    return '<section class="board-panel board-panel--argument">' +
      '<div class="board-head"><div><b>论证图</b><small>Toulmin · 从文章抽取</small></div><div class="board-head-actions"><button type="button" class="btn btn-ghost btn-mini" data-action="copy-mermaid">复制 Mermaid</button></div></div>' +
      argumentMapHTML(ws.articleAnalysis, ws.title) +
      '</section>';
  }

  function articlePreviewHTML(a) {
    return '<div class="import-preview">' +
      '<p class="import-note">这是一张按 Toulmin 抽取的论证图，不是“段落加框”。先核对结构、隐含前提和缺口，再采用。</p>' +
      argumentMapHTML(a) +
      '<div class="export-actions"><button type="button" class="btn btn-primary" data-action="apply-article">采用这张论证图</button><button type="button" class="btn btn-ghost" data-action="copy-mermaid">复制 Mermaid</button><button type="button" class="btn btn-ghost" data-action="back-import">重新粘贴</button><button type="button" class="btn btn-ghost" data-action="close-import">取消</button></div>' +
      '</div>';
  }

  function applyArticleAnalysis(a) {
    if (!a || !a.claim) return;
    if (S.workshop && S.workshop.mode && !confirm('从文章梳理会替换当前聊天和论证结构，确定吗？')) return;
    const nodes = [];
    const claimId = wsId('n');
    const claimNode = {
      id: claimId, type: 'claim', text: a.claim.text, full: a.claim.full,
      suggestedType: 'claim', parentId: null, order: 0, relation: '中心论点', createdAt: Date.now()
    };
    nodes.push(claimNode);
    const reasonIds = [];
    (a.reasons || []).forEach(function (r, i) {
      const id = wsId('n');
      reasonIds.push(id);
      nodes.push({ id: id, type: 'reason', text: r.text, full: r.full, suggestedType: 'reason', parentId: claimId, order: i + 1, relation: r.relation || '理由', createdAt: Date.now() });
    });
    (a.evidence || []).forEach(function (e, i) {
      const parentId = e.reasonIndex >= 0 && reasonIds[e.reasonIndex] ? reasonIds[e.reasonIndex] : null;
      nodes.push({ id: wsId('n'), type: 'evidence', text: e.text, full: e.full, suggestedType: 'evidence', parentId: parentId, order: i + 1, relation: e.relation || '论据', createdAt: Date.now() });
    });
    (a.counters || []).forEach(function (c, i) {
      nodes.push({ id: wsId('n'), type: 'counter', text: c.text, full: c.full, suggestedType: 'counter', parentId: null, order: i + 1, relation: c.relation || '反驳', createdAt: Date.now() });
    });
    S.workshop = blankWorkshop(a.body, a.title);
    S.workshop.mode = 'thesis-first';
    S.workshop.thesis = claimNode.text;
    S.workshop.nodes = nodes;
    S.workshop.articleAnalysis = {
      structure: a.structure, claim: a.claim, reasons: a.reasons, evidence: a.evidence,
      warrants: a.warrants, qualifiers: a.qualifiers, counters: a.counters,
      conclusion: a.conclusion, diagnostics: a.diagnostics, stats: a.stats, ruleNote: a.ruleNote, title: a.title
    };
    S.workshop.messages = [{
      id: wsId('m'), role: 'ai',
      text: '我按 Toulmin 先抽了一版：' + (a.structure ? a.structure.name : '总分总') + '。论证图不是“段落加框”：中心论点、分论点与论据、让步与反驳、结论与行动、隐含前提和限定都单独成支。请重点核对隐含前提、论据来源和结构分组。'
    }];
    S.workshop.createdAt = Date.now();
    ui.importOpen = false;
    ui.importText = '';
    ui.importPreview = null;
    ui.materialReady = false;
    ui.selectedNodeId = null;
    ui.chatDraft = '';
    history = [];
    future = [];
    save();
    render();
    toast('已按 Toulmin 生成论证图。');
  }

  function mermaidSafe(text) {
    return String(text || '').replace(/["|]/g, ' ').replace(/[()（）\[\]]/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 100);
  }

  function mermaidForAnalysis(a, titleOverride) {
    if (!a || !a.claim) return '';
    const lines = ['flowchart TB'];
    lines.push('  C["中心论点：' + mermaidSafe((a.claim || {}).text || '') + '"]');
    const groups = groupReasons(a.reasons);
    let evidenceNo = 0;
    groups.forEach(function (group, gi) {
      const gid = 'G' + (gi + 1);
      lines.push('  ' + gid + '["分论点' + (gi + 1) + ' · ' + mermaidSafe(group.section) + '"]');
      lines.push('  C --> ' + gid);
      group.items.forEach(function (item) {
        const rid = 'R' + (item.index + 1);
        lines.push('  ' + rid + '["' + mermaidSafe(item.reason.text) + '"]');
        lines.push('  ' + gid + ' --> ' + rid);
        (a.evidence || []).filter(function (e) { return e.reasonIndex === item.index; }).forEach(function (e) {
          evidenceNo += 1;
          const eid = 'E' + evidenceNo;
          lines.push('  ' + eid + '["' + mermaidSafe(e.text) + '"]');
          lines.push('  ' + rid + ' --> ' + eid);
        });
        const w = (a.warrants || []).find(function (x) { return x.reasonIndex === item.index; });
        if (w) {
          const wid = 'W' + (item.index + 1);
          lines.push('  ' + wid + '["隐含前提：' + mermaidSafe(w.text) + '"]');
          lines.push('  ' + rid + ' -.-> ' + wid);
        }
      });
    });
    const conclusion = a.conclusion || { text: (a.claim || {}).text || '', action: '' };
    if (conclusion.text) {
      lines.push('  J["结论与行动：' + mermaidSafe(conclusion.text) + (conclusion.action ? ' / ' + mermaidSafe(conclusion.action) : '') + '"]');
      lines.push('  C --> J');
    }
    (a.counters || []).forEach(function (c, i) {
      const cid = 'K' + (i + 1);
      lines.push('  ' + cid + '["' + mermaidSafe((c.relation || '反驳') + '：' + c.text) + '"]');
      lines.push('  C -.-> ' + cid);
    });
    (a.qualifiers || []).forEach(function (q, i) {
      const qid = 'Q' + (i + 1);
      lines.push('  ' + qid + '["限定：' + mermaidSafe(q) + '"]');
      lines.push('  C -.-> ' + qid);
    });
    return lines.join('\n');
  }

  function mermaidForWorkshop(ws) {
    if (!ws) return '';
    if (ws.articleAnalysis) return mermaidForAnalysis(ws.articleAnalysis, ws.title);
    const claim = wsClaim(ws);
    if (!claim) return '';
    const lines = ['flowchart TB'];
    lines.push('  C["中心论点：' + mermaidSafe(claim.text) + '"]');
    let evidenceNo = 0;
    wsReasons(ws).forEach(function (r, i) {
      const rid = 'R' + (i + 1);
      lines.push('  ' + rid + '["分论点' + (i + 1) + '：' + mermaidSafe(r.text) + '"]');
      lines.push('  C --> ' + rid);
      wsEvidence(ws).filter(function (e) { return e.parentId === r.id; }).forEach(function (e) {
        evidenceNo += 1;
        const eid = 'E' + evidenceNo;
        lines.push('  ' + eid + '["' + mermaidSafe(e.text) + '"]');
        lines.push('  ' + rid + ' --> ' + eid);
      });
    });
    ws.nodes.filter(function (n) { return n.type === 'counter'; }).forEach(function (n, i) {
      const cid = 'K' + (i + 1);
      lines.push('  ' + cid + '["质疑：' + mermaidSafe(n.text) + '"]');
      lines.push('  C -.-> ' + cid);
    });
    return lines.join('\n');
  }

  function importArticle(text) {
    const analysis = analyzeArticle(text);
    if (!analysis) {
      toast('没有识别到可拆分的句子。');
      return;
    }
    ui.importText = text;
    ui.importPreview = analysis;
    render();
  }

  function articleScoreState(a) {
    const nodes = [];
    const claimId = wsId('n');
    if (a.claim) nodes.push({ id: claimId, type: 'claim', text: a.claim.text, full: a.claim.full, suggestedType: 'claim', parentId: null, order: 0, relation: '中心论点', createdAt: Date.now() });
    const reasonIds = [];
    (a.reasons || []).forEach(function (r, i) {
      const id = wsId('n');
      reasonIds.push(id);
      nodes.push({ id: id, type: 'reason', text: r.text, full: r.full, suggestedType: 'reason', parentId: claimId, order: i + 1, relation: r.relation || '理由', createdAt: Date.now() });
    });
    (a.evidence || []).forEach(function (e, i) {
      const parentId = e.reasonIndex >= 0 && reasonIds[e.reasonIndex] ? reasonIds[e.reasonIndex] : null;
      nodes.push({ id: wsId('n'), type: 'evidence', text: e.text, full: e.full, suggestedType: 'evidence', parentId: parentId, order: i + 1, relation: e.relation || '论据', createdAt: Date.now() });
    });
    (a.counters || []).forEach(function (c, i) {
      nodes.push({ id: wsId('n'), type: 'counter', text: c.text, full: c.full, suggestedType: 'counter', parentId: null, order: i + 1, relation: c.relation || '反驳', createdAt: Date.now() });
    });
    return {
      mode: 'free', material: '', title: a.title || '', messages: [], nodes: nodes,
      thesis: a.claim ? a.claim.text : '', createdAt: Date.now(), lastCheckAt: null,
      articleAnalysis: a, askedQuestions: {}
    };
  }

  function articleResultHTML(a) {
    return (
      '<div class="import-preview article-result">' +
      '<p class="import-note">这张图只属于这篇文章，不会进入你的作文材料或论证结构。只是借它的论证方式来对照。</p>' +
      argumentMapHTML(a) +
      '<div class="export-actions">' +
      '<button type="button" class="btn btn-ghost" data-action="copy-mermaid">复制 Mermaid</button>' +
      '<button type="button" class="btn btn-ghost" data-action="article-score">整篇快速定档</button>' +
      '<button type="button" class="btn btn-ghost" data-action="article-reset">重新粘贴</button>' +
      '<button type="button" class="btn btn-primary" data-action="home">回到构思台</button>' +
      '</div>' +
      '</div>'
    );
  }

  function articleHTML() {
    const preview = ui.importPreview;
    return (
      '<section class="article-tool">' +
      '<div class="article-head">' +
      '<button type="button" class="article-back" data-action="home"><span>←</span> 构思台</button>' +
      '<span class="article-kicker">文章拆解</span>' +
      '</div>' +
      '<h1 class="article-title">拆解一篇文章</h1>' +
      '<p class="article-lead">文章是别人的论证，不是你的作文材料。这里只看它的 Toulmin 结构：论点、理由、论据、让步和隐含前提。</p>' +
      (preview
        ? articleResultHTML(preview)
        : '<label class="article-label" for="article-input">文章正文</label>' +
          '<textarea id="article-input" class="article-input" rows="14" placeholder="粘贴文章第一行标题，空一行后贴正文……">' + esc(ui.importText || '') + '</textarea>' +
          '<div class="article-actions"><button type="button" class="btn btn-primary" data-action="article-analyze">拆成论证图</button><span>不保存为作文材料</span></div>') +
      '</section>'
    );
  }

  /* ---------------- 构思台 ---------------- */
  function workshopHTML() {
    const ws = ensureWorkshop();
    if (!ws.mode) {
      return landingHTML(ws);
    }
    return (
      '<div class="workshop-bar">' +
      '<div class="workshop-bar-right">' +
      '<div class="history-tools" aria-label="历史操作">' +
      '<button type="button" class="tool-btn" data-action="undo" title="撤销（⌘Z）" aria-label="撤销"' + (history.length ? '' : ' disabled') + '>↶</button>' +
      '<button type="button" class="tool-btn" data-action="redo" title="重做（⇧⌘Z）" aria-label="重做"' + (future.length ? '' : ' disabled') + '>↷</button>' +
      '</div>' +
      '<button type="button" class="tool-btn tool-btn--help" data-action="help" title="操作说明" aria-label="操作说明">?</button>' +
      '<button type="button" class="back-btn" data-action="workshop-reset" title="回到选择开始方式那一步（会清空当前思路）" aria-label="返回选择方式"><span class="back-arrow">←</span><span>返回</span></button>' +
      '</div>' +
      '</div>' +
      '<div class="workshop-titleline"><button type="button" class="workshop-title-center" data-action="open-title" title="拟标题 / 改标题"><span>标题</span><b>' + esc(ws.title || '点击拟标题') + '</b></button></div>' +
      '<div class="material-banner"><span class="material-label">作文材料</span><p class="material-text">' + esc(ws.material || '') + '</p></div>' +
      '<div class="workshop-actions">' +
      '<button type="button" class="btn btn-primary" data-action="check-structure">检查结构 / 找茬<span class="btn-arrow">→</span></button>' +
      (teacherUnlocked ? '' : '<button type="button" class="btn btn-ghost" data-action="quick-score">快速定档</button>') +
      '<button type="button" class="btn btn-ghost" data-action="export">导出写作提纲</button>' +
      '</div>' +
      evidenceInlineHTML(ws) +
      '<div class="workshop-grid">' + boardHTML(ws) + chatHTML(ws) + '</div>' +
      evidenceFabHTML(ws) +
      reportDockHTML() +
      selectionBarHTML(ws) +
      titleModalHTML(ws) +
      (ui.helpOpen ? helpModalHTML() : '')
    );
  }

  function selectionBarHTML(ws) {
    if (ui.reportOpen || ui.evidenceOpen) return '';
    const node = ui.selectedNodeId ? wsNode(ws, ui.selectedNodeId) : null;
    if (!node || ui.editingNodeId) return '';
    const reasons = wsReasons(ws);
    const typeSelect = '<label class="bar-field"><span>类型</span><select data-action="set-type" data-id="' + node.id + '">' +
      ['claim', 'reason', 'warrant', 'analysis', 'evidence', 'counter', 'other'].map(function (t) {
        return '<option value="' + t + '"' + (node.type === t ? ' selected' : '') + '>' + (window.Workshop.TYPE_LABEL[t] || t) + '</option>';
      }).join('') + '</select></label>';
    const parentSelect = ['evidence', 'warrant', 'analysis'].indexOf(node.type) !== -1
      ? '<label class="bar-field"><span>所属</span><select data-action="set-parent" data-id="' + node.id + '">' +
        '<option value="">未归位</option>' +
        reasons.map(function (r) {
          return '<option value="' + r.id + '"' + (node.parentId === r.id ? ' selected' : '') + '>' + esc(r.text.slice(0, 22)) + '</option>';
        }).join('') + '</select></label>'
      : '';
    const makeClaim = node.type === 'claim' ? '' :
      '<button type="button" class="bar-btn bar-claim" data-action="make-claim" data-id="' + node.id + '">设为论点</button>';
    const move = node.type === 'claim' ? '' :
      '<button type="button" class="bar-btn" data-action="node-up" data-id="' + node.id + '" title="上移">↑</button>' +
      '<button type="button" class="bar-btn" data-action="node-down" data-id="' + node.id + '" title="下移">↓</button>';
    const evidenceBtn = node.type === 'reason'
      ? '<button type="button" class="bar-btn bar-evidence" data-action="find-evidence" data-id="' + node.id + '">查找论据</button>'
      : '';
    return (
      '<div class="selection-bar" role="toolbar" aria-label="选中卡片的操作">' +
      '<div class="selection-info"><span class="selection-type">' + (window.Workshop.TYPE_LABEL[node.type] || '想法') + '</span><span class="selection-text">' + esc(node.text) + '</span></div>' +
      '<div class="selection-actions">' + makeClaim + typeSelect + parentSelect + move + evidenceBtn +
      '<button type="button" class="bar-btn bar-edit" data-action="edit-node" data-id="' + node.id + '">编辑</button>' +
      '<button type="button" class="bar-btn bar-delete" data-action="delete-node" data-id="' + node.id + '">删除</button>' +
      '<button type="button" class="bar-close" data-action="deselect" aria-label="取消选择">×</button>' +
      '</div>' +
      '</div>'
    );
  }

  function helpModalHTML() {
    return (
      '<div class="modal-backdrop" data-action="close-help">' +
      '<div class="help-modal" role="dialog" aria-modal="true" aria-label="操作说明">' +
      '<div class="export-head"><div><b>怎么摆这张图</b><small>点选、拖动、双击，就够了</small></div><button type="button" class="modal-close" data-action="close-help">×</button></div>' +
      '<ul class="help-list">' +
      '<li><b>点卡片</b>：选中它，页面底部出现操作条，可以改类型、改所属分论证、编辑、删除。</li>' +
      '<li><b>一条分论证</b>：按“分论点 → 阐释 → 论据（可选）→ 分析 / 回扣”补完整；没有论据，讲透道理也可以。</li>' +
      '<li><b>拖左侧把手</b>：把论据拖到某条分论证下面；阐释、分析可在各自的卡片里补。</li>' +
      '<li><b>双击卡片</b>：直接在卡片里改文字；Esc 取消，⌘/Ctrl + Enter 保存。</li>' +
      '<li><b>拖不动时</b>：用操作条里的“类型 / 所属”下拉框，效果一样。</li>' +
      '<li><b>撤销</b>：⌘Z / Ctrl+Z；重做：⇧⌘Z / Ctrl+Shift+Z。</li>' +
      '</ul>' +
      '<div class="help-shortcuts"><span><kbd>Tab</kbd> 切换卡片</span><span><kbd>Enter</kbd> 选中</span><span><kbd>E</kbd> 编辑</span><span><kbd>Delete</kbd> 删除</span></div>' +
      '<div class="export-actions"><button type="button" class="btn btn-primary" data-action="close-help">知道了</button></div>' +
      '</div>' +
      '</div>'
    );
  }

  function landingHTML(ws) {
    return (
      '<section class="landing">' +
      '<div class="landing-head">' +
      '<span class="landing-kicker">构思台</span>' +
      '<h1>把材料放上来，<br>自己写，我来追问。</h1>' +
      '</div>' +
      '<label class="landing-label" for="material-input">作文材料</label>' +
      '<textarea id="material-input" class="landing-input" rows="6" placeholder="粘贴作文材料、题目要求，或你想讨论的现象……">' + esc(ws.material || '') + '</textarea>' +
      '<div class="landing-actions">' +
      '<button type="button" class="btn btn-primary" data-action="confirm-material">开始构思<span class="btn-arrow">→</span></button>' +
      '<button type="button" class="landing-article" data-action="open-article">已经有一篇文章？去拆解它<span>→</span></button>' +
      '</div>' +
      '<p class="landing-note">左边自己写中心论点、分论证和反方；右边只提问，不替你搭结构。</p>' +
      '</section>'
    );
  }

  function materialStepHTML(ws) {
    return (
      '<section class="mode-select material-step">' +
      '<div class="topic-card">' +
      '<label class="topic-label" for="material-input"><span>作文材料</span></label>' +
      '<textarea id="material-input" class="topic-input" rows="8" placeholder="粘贴作文材料、题目要求，或你想讨论的现象……">' + esc(ws.material || '') + '</textarea>' +
      '</div>' +
      '<div class="material-step-actions">' +
      '<button type="button" class="btn btn-primary" data-action="confirm-material">继续，选择开始方式<span class="btn-arrow">→</span></button>' +
      '<button type="button" class="btn btn-ghost" data-action="open-import">从一篇文章梳理</button>' +
      '</div>' +
      '</section>'
    );
  }

  function modeSelectHTML(ws) {
    if (!ui.materialReady) return materialStepHTML(ws);
    const material = (ws.material || '').trim();
    return (
      '<section class="mode-select mode-step">' +
      '<div class="material-recap">' +
      '<div class="material-recap-head"><span>本次材料</span><button type="button" class="text-btn" data-action="edit-material">修改材料</button></div>' +
      '<p>' + esc(material) + '</p>' +
      '</div>' +
      '<div class="mode-lede"><span>选一种开始方式</span></div>' +
      '<div class="mode-grid">' +
      COURSE.modes.map(function (m) {
        return (
          '<button type="button" class="mode-card" data-action="workshop-mode" data-mode="' + m.id + '">' +
          '<span class="mode-num">' + (m.id === 'thesis-first' ? 'A' : 'B') + '</span>' +
          '<h3>' + m.name + '</h3>' +
          '</button>'
        );
      }).join('') +
      '</div>' +
      '</section>'
    );
  }

  /* ---------------- 论证结构 ------------------ */
  function boardHTML(ws) {
    if (ws.articleAnalysis) return articleBoardHTML(ws);
    const claim = wsClaim(ws);
    const reasons = wsReasons(ws);
    const warrants = ws.nodes.filter(function (n) { return n.type === 'warrant'; });
    const analyses = ws.nodes.filter(function (n) { return n.type === 'analysis'; });
    const evidence = wsEvidence(ws);
    const unlinked = ws.nodes.filter(function (n) {
      return ['evidence', 'warrant', 'analysis'].indexOf(n.type) !== -1 &&
        !reasons.some(function (r) { return r.id === n.parentId; });
    });
    const counters = ws.nodes.filter(function (n) { return n.type === 'counter'; });
    const others = ws.nodes.filter(function (n) { return n.type === 'other'; });
    const stageHead = function (no, title, hint) {
      return '<div class="subarg-step-head"><span class="subarg-step-no">' + no + '</span><b>' + title + '</b><small>' + hint + '</small></div>';
    };
    const branches = reasons.length
      ? reasons.map(function (r, i) {
          const children = evidence.filter(function (e) { return e.parentId === r.id; }).sort(function (a, b) { return a.order - b.order; });
          const wsFor = warrants.filter(function (w) { return w.parentId === r.id; }).sort(function (a, b) { return a.order - b.order; });
          const asFor = analyses.filter(function (a) { return a.parentId === r.id; }).sort(function (a, b) { return a.order - b.order; });
          const missing = [];
          if (!wsFor.length) missing.push('阐释');
          if (!asFor.length) missing.push('分析');
          const status = missing.length ? '缺' + missing.join(' / ') : '链条完整';
          const warrantBody = wsFor.length
            ? wsFor.map(function (w) { return nodeCardHTML(w, ws, 0, r); }).join('')
            : '<div class="subarg-placeholder"><b>还缺阐释</b><span>为什么这条分论点成立？先把“为什么”说出来，不要只把例子贴上来。</span><button type="button" class="arg-add-inline" data-action="add-card" data-type="warrant" data-parent-id="' + r.id + '">＋ 阐释</button></div>';
          const evidenceBody = children.length
            ? children.map(function (e) { return nodeCardHTML(e, ws, 0, r); }).join('') +
              '<button type="button" class="arg-add-inline" data-action="add-card" data-type="evidence" data-parent-id="' + r.id + '">＋ 论据</button>'
            : '<div class="subarg-placeholder"><b>论据（可选）</b><span>有合适的事实、数据或案例就用；没有论据，只要阐释和分析把道理讲透，也可以成立。</span><button type="button" class="arg-add-inline" data-action="add-card" data-type="evidence" data-parent-id="' + r.id + '">＋ 论据</button></div>';
          const analysisBody = asFor.length
            ? asFor.map(function (a) { return nodeCardHTML(a, ws, 0, r); }).join('')
            : '<div class="subarg-placeholder"><b>还缺分析</b><span>这条论据怎么证明分论点？把推理写出来，并回扣中心论点。</span><button type="button" class="arg-add-inline" data-action="add-card" data-type="analysis" data-parent-id="' + r.id + '">＋ 分析</button></div>';
          return (
            '<article class="subarg" data-drop="attach" data-reason-id="' + r.id + '">' +
            '<div class="subarg-head"><span class="subarg-no">分论证 ' + (i + 1) + '</span><small class="subarg-status' + (missing.length ? '' : ' is-complete') + '">' + status + '</small></div>' +
            '<div class="subarg-step">' +
            stageHead('①', '分论点', '你要别人相信什么') +
            '<div class="subarg-step-body">' + nodeCardHTML(r, ws, i + 1) + '</div>' +
            '</div>' +
            '<div class="subarg-step">' +
            stageHead('②', '阐释', '为什么成立') +
            '<div class="subarg-step-body">' + warrantBody + '</div>' +
            '</div>' +
            '<div class="subarg-step">' +
            stageHead('③', '论据（可选）', '凭什么支持') +
            '<div class="subarg-step-body">' + evidenceBody + '</div>' +
            '</div>' +
            '<div class="subarg-step">' +
            stageHead('④', '分析 / 回扣', '怎么证明分论点') +
            '<div class="subarg-step-body">' + analysisBody + '</div>' +
            '</div>' +
            '</article>'
          );
        }).join('')
      : '<div class="arg-empty">先写中心论点，再点“＋ 分论证”开始。<br>每条分论证都要走完：分论点 → 阐释 →（可选论据）→ 分析。</div>';
    const legacy = (unlinked.length || others.length)
      ? '<section class="arg-block arg-block--pools">' +
        '<div class="arg-block-head"><span>其他</span><b>还没归位</b></div>' +
        '<div class="board-trays">' +
        (unlinked.length ? '<div class="board-pool"><div class="pool-head"><span>未归位卡片</span></div>' + unlinked.map(function (e) { return nodeCardHTML(e, ws); }).join('') + '</div>' : '') +
        (others.length ? '<div class="board-pool"><div class="pool-head"><span>其他想法</span></div>' + others.map(function (n) { return nodeCardHTML(n, ws); }).join('') + '</div>' : '') +
        '</div></section>'
      : '';
    return (
      '<section class="board-panel board-panel--structure">' +
      '<div class="board-head"><div><b>论证结构</b><small>你自己改，AI 只提问</small></div></div>' +
      '<div class="arg-editor">' +
      '<section class="arg-block arg-block--claim">' +
      '<div class="arg-block-head"><span>01</span><b>中心论点</b>' +
      (!claim ? '<button type="button" class="arg-add-btn" data-action="add-card" data-type="claim">＋ 中心论点</button>' : '') +
      '</div>' +
      '<div class="arg-block-body arg-claim-slot focus-ring" data-drop="claim">' +
      (claim ? nodeCardHTML(claim, ws) : '<div class="claim-empty">写下你愿意被反驳的那句话。</div>') +
      '</div>' +
      '</section>' +
      '<section class="arg-block arg-block--reasons">' +
      '<div class="arg-block-head"><span>02</span><b>分论证</b>' +
      '<button type="button" class="arg-add-btn" data-action="add-card" data-type="reason">＋ 分论证</button></div>' +
      '<div class="subarg-guide"><span>一条完整分论证</span><b>分论点</b><i>→</i><b>阐释</b><i>→</i><b>论据（可选）</b><i>→</i><b>分析 / 回扣</b></div>' +
      '<p class="subarg-lede">不是把“分论点”和“论据”并排放；论据可用可不用，关键是把“为什么”和“怎么证明”写出来。</p>' +
      '<div class="arg-reason-list" data-drop="reason">' + branches + '</div>' +
      '</section>' +
      '<section class="arg-block arg-block--counters">' +
      '<div class="arg-block-head"><span>03</span><b>质疑 / 反方</b>' +
      '<button type="button" class="arg-add-btn" data-action="add-card" data-type="counter">＋ 质疑</button></div>' +
      (counters.length ? counters.sort(function (a, b) { return (a.order || 0) - (b.order || 0); }).map(function (n) { return nodeCardHTML(n, ws); }).join('') : '<div class="arg-empty arg-empty--small">还没有反方。自己写一句“有人可能会说……”。</div>') +
      '</section>' +
      legacy +
      '</div>' +
      '</section>'
    );
  }

  function nodeCardHTML(node, ws, index, parent) {
    const editing = ui.editingNodeId === node.id;
    const selected = ui.selectedNodeId === node.id;
    let typeLabel = window.Workshop.TYPE_LABEL[node.type] || '想法';
    if (node.type === 'reason' && index) typeLabel += ' ' + index;
    const suggested = node.type === 'other' && node.suggestedType && node.suggestedType !== 'other'
      ? '<span class="node-suggested">规则判为' + (window.Workshop.TYPE_LABEL[node.suggestedType] || '想法') + '</span>'
      : '';
    const parentLabel = ['evidence', 'warrant', 'analysis'].indexOf(node.type) !== -1 && parent
      ? '<span class="node-parent">' + (node.type === 'evidence' ? '支撑：分论证 ' : '属于：分论证 ') + (wsReasons(ws).findIndex(function (r) { return r.id === parent.id; }) + 1) + '</span>'
      : '';
    const content = editing
      ? '<textarea id="node-edit" class="node-edit" data-id="' + node.id + '" rows="2">' + esc(node.text) + '</textarea>' +
        '<div class="edit-hint">⌘/Ctrl + Enter 保存 · Esc 取消 · 点外面也会保存</div>'
      : '<p class="node-text">' + esc(node.text) + '</p>';
    return (
      '<article class="node-card type-' + node.type + (selected ? ' is-selected' : '') + (editing ? ' is-editing' : '') + '" tabindex="0" data-node-id="' + node.id + '" data-relation="' + esc(node.relation || '') + '" aria-label="' + esc(typeLabel + '：' + node.text) + '">' +
      '<span class="drag-handle" data-drag-handle="true" title="拖动卡片" aria-label="拖动卡片">⠿</span>' +
      '<div class="node-content">' +
      '<div class="node-meta"><span class="node-type">' + typeLabel + '</span>' + parentLabel + suggested + '</div>' +
      content +
      '</div>' +
      '</article>'
    );
  }

  /* ---------------- 聊天 ---------------- */
  function chatHTML(ws) {
    const chips = ['这条分论证缺什么？', '帮我想一个反方', '我想要一条论据', '我卡住了'];
    return (
      '<aside class="chat-panel">' +
      '<div class="chat-head"><div><b>质疑助手</b><small>不替你搭结构，只追问</small></div></div>' +
      '<div class="chat-messages" id="chat-messages">' + ws.messages.map(function (m) { return chatMessageHTML(m, ws); }).join('') + '</div>' +
      '<div class="chat-quick">' + chips.map(function (c) {
        return '<button type="button" class="chat-chip" data-action="chat-chip" data-text="' + esc(c) + '">' + c + '</button>';
      }).join('') + '</div>' +
      '<div class="chat-input"><textarea id="chat-input" rows="2" placeholder="说一句你的判断，或问我缺哪一环……">' + esc(ui.chatDraft) + '</textarea><button type="button" class="btn btn-primary btn-send" data-action="chat-send">发送</button></div>' +
      '</aside>'
    );
  }

  function chatMessageHTML(m, ws) {
    const report = m.report ? reportHTML(m.report) : '';
    const candidate = m.claimCandidate && !wsClaim(ws)
      ? '<div class="chat-candidate"><button type="button" class="btn btn-primary btn-mini" data-action="adopt-claim" data-text="' + esc(m.claimCandidate) + '">放为中心论点</button><small>也可以在左侧“＋ 中心论点”自己写</small></div>'
      : '';
    return (
      '<div class="chat-msg ' + (m.role === 'ai' ? 'is-ai' : 'is-user') + '">' +
      '<span class="chat-avatar">' + (m.role === 'ai' ? '问' : '我') + '</span>' +
      '<div class="chat-bubble"><p>' + esc(m.text) + '</p>' + report + candidate + '</div>' +
      '</div>'
    );
  }

  function reportStatsHTML(report) {
    const st = report.stats || {};
    return '<div class="report-stats">论点 ' + (st.claim ? '1' : '0') +
      ' · 分论证 ' + (st.reasons || 0) + '（完整 ' + (st.complete || 0) + '）' +
      ' · 阐释 ' + (st.warrants || 0) +
      ' · 论据 ' + (st.evidence || 0) +
      ' · 分析 ' + (st.analyses || 0) +
      ' · 未归位 ' + (st.unlinked || 0) + '</div>';
  }

  function reportHTML(report) {
    return (
      '<div class="chat-report">' +
      '<div class="report-top"><span class="report-score">' + report.score + '</span><div><b>' + report.grade + '</b><span>结构完整度</span></div></div>' +
      '<ul class="report-issues">' +
      report.issues.map(function (issue) {
        return '<li class="issue-' + issue.level + '">' + esc(issue.text) + '</li>';
      }).join('') +
      '</ul>' +
      reportStatsHTML(report) +
      '</div>'
    );
  }

  function addChat(ws, role, text, report) {
    ws.messages.push({ id: wsId('m'), role: role, text: text, report: report || null });
  }

  function isHelpRequest(text) {
    return /(帮我想|帮我|想不出|没想法|不知道(写|怎么|该)|给点(提示|方向)|提示一下|怎么(写|开头|搭|论证)|接下来(写|做)|你能|可以帮|有什么(角度|方向)|聊聊|说说看|卡住|卡在|没思路|没有思路)/.test(text) && text.length < 80;
  }

  function helpReply(ws) {
    return socraticReply(ws, 'help', '');
  }

  function socraticReply(ws, type, latestText) {
    const claim = wsClaim(ws);
    const reasons = wsReasons(ws);
    const warrants = ws.nodes.filter(function (n) { return n.type === 'warrant'; });
    const analyses = ws.nodes.filter(function (n) { return n.type === 'analysis'; });
    const evidence = wsEvidence(ws);
    const counters = ws.nodes.filter(function (n) { return n.type === 'counter'; });
    const asked = ws.askedQuestions || (ws.askedQuestions = {});
    const list = [];
    const add = function (key, text) { list.push({ key: key, text: text }); };
    if (!claim) {
      const claimQuestions = [
        '先别急着证明。你到底想让别人相信哪一句？用“我认为……”写一句你愿意被反驳的判断。',
        '还没有中心论点。不要先想例子；先说你到底赞成或反对什么，哪怕这句话还不完善。',
        '先把立场放上来。支持、反对，或有条件地支持——你现在更接近哪一种？直接写成“我认为……”。'
      ];
      const count = Number(asked.claimCount || 0);
      asked.claimCount = count + 1;
      return claimQuestions[count % claimQuestions.length];
    }
    {
      if (type === 'claim') {
        add('claim_test', '先找一个反例：在什么情况下，你这句话会不成立？这个反例不解决，结论就还不稳。');
        const negative = /(弊大于利|不该|不能|反对|不可行|有害|警惕|取消|不应)/.test(claim.text || '');
        add('claim_counter', (negative
          ? '先别列理由。支持者会说：“它至少能带来短期效果，为什么不算好？”'
          : '先别列理由。反对者会说：“它可能只是形式主义，甚至伤害本来的目的。”') + '你准备承认哪一部分、反驳哪一部分？');
        add('claim_scope', '你的结论是说所有学校、所有学生，还是只说眼前这一类？范围一变，结论还成立吗？');
        add('claim_definition', '你这句话里的关键词——比如“利 / 弊 / 关键”——具体指什么？先把定义说清楚，不然后面会各说各的。');
      } else if (type === 'reason') {
        add('reason_warrant', '分论证不能只有分论点。先补“阐释”：它为什么成立？不要先列举子，把中间那一步道理说出来。');
        add('reason_counterexample', '有没有一种情况：这条分论点成立，但你的结论不成立？如果有，这条分论点还缺一个边界。');
      } else if (type === 'warrant') {
        add('warrant_evidence', '这一步已经把“为什么”说出来了。有合适的事实、数据或案例就找；没有，也可以继续把分析写透。');
        add('warrant_assumption', '这句阐释是不是还藏着一个没说的前提？如果别人不承认这个前提，你的论证会从哪里断掉？');
      } else if (type === 'analysis') {
        add('analysis_link', '分析不是复述例子。请把它写成一句推理：论据的哪一个细节，推出了分论点的哪一层？');
        add('analysis_center', '这条分论证又怎么回到中心论点？它证明的是中心论点的哪一部分？');
      } else if (type === 'evidence') {
        add('evidence_scope', '这个例子能证明到哪一步？它和你的结论对象一致吗？');
        add('evidence_link', '它只能证明“发生过”。它怎么证明“所以应该 / 所以弊大于利”？中间那一步呢？');
      } else if (type === 'counter') {
        add('counter_reply', '现在回应它：你准备承认它哪一半、反驳哪一半？别只说“不一定”。');
        add('counter_strongest', '这是它最强的一点吗？如果对方再强一点，会怎么说？');
      } else {
        add('weak_spot', '现在最弱的一环是理由、证据，还是对反方的回应？你先挑一个，我继续追问。');
      }
      if (reasons.length < 2) add('reason', '再建一条不同角度的分论证；别只是把刚才那句换个说法。');
      if (reasons.length && !warrants.length) add('warrant', '现在只有分论点，中间还缺一座桥：阐释。补一句“为什么这个分论点成立”；有没有例子都可以。');
      if (reasons.length && !analyses.length) add('analysis', '分论点已经有了，但还没有分析：它到底怎么证明分论点？把推理写出来，再回扣中心论点。');
      if (!counters.length) add('counter', '如果我是反方，我会问：这件事有没有你没看到的代价？你准备怎么回应？');
      add('qualifier', '你的结论在什么条件下成立？试着加上“大多数 / 在一定条件下 / 短期看”，看看边界会不会更清楚。');
      add('weak_spot', '现在最弱的一环是理由、证据，还是对反方的回应？你先挑一个，我继续追问。');
      add('fallback', '我不替你总结。你先回答一个最不舒服的问题：如果别人不同意你，他最有力的理由是什么？');
    }
    const found = list.find(function (x) { return !asked[x.key]; });
    const pick = found || { key: 'fallback', text: '换一个角度：把你最不愿承认的那个反例说出来。你敢面对它，论证才开始变强。' };
    asked[pick.key] = true;
    return pick.text;
  }

  function isEvidenceRequest(text) {
    return (/(想要|要|给我|找|找一|来一|有没有|帮我).{0,24}(论据|证据|例子|案例|数据|名言|研究|实验|调查|统计|史例|引用|学者)/.test(text) || /(论据|证据|例子|案例|数据).{0,8}(给我|来一|想要)/.test(text)) && text.length < 160;
  }

  function sendChat() {
    const ws = ensureWorkshop();
    if (!ws.mode) return;
    const input = document.getElementById('chat-input');
    const text = (input ? input.value : ui.chatDraft).trim();
    if (!text) {
      toast('先写一句，再发送。');
      return;
    }
    if (isEvidenceRequest(text)) {
      addChat(ws, 'user', text);
      addChat(ws, 'ai', '我直接在页面里整理给你。');
      ui.evidenceOpen = true;
      ui.evidenceTab = 'find';
      ui.evidenceQuery = text;
      const target = activeEvidenceTarget(ws);
      const local = buildEvidenceResults(ws, target, text).results;
      ui.evidenceTargetId = target ? target.id : null;
      ui.evidenceResults = local;
      ui.evidenceWebResults = [];
      ui.evidenceError = '';
      ui.evidenceLoading = true;
      ui.chatDraft = '';
      if (input) input.value = '';
      save();
      ui.scrollEvidence = true;
      ui.scrollChat = true;
      render();
      beginWebEvidence(ws, target, text, local);
      return;
    }
    if (isHelpRequest(text)) {
      addChat(ws, 'user', text);
      addChat(ws, 'ai', helpReply(ws));
      ui.chatDraft = '';
      if (input) input.value = '';
      save();
      ui.scrollChat = true;
      render();
      return;
    }
    pushHistory();
    const type = window.Workshop.classify(text);
    const noClaimYet = !wsClaim(ws);
    addChat(ws, 'user', text);
    if (noClaimYet && type === 'claim') {
      ws.messages.push({
        id: wsId('m'), role: 'ai', report: null, claimCandidate: text,
        text: '这句已经是中心论点了，不是没写。只是它还在聊天里，左侧结构还是空的；我不会自动替你搭。点下面可以放进中心论点，也可以在左边自己写。放好后我再追问它的反例和证据。'
      });
    } else {
      addChat(ws, 'ai', socraticReply(ws, type, text));
    }
    ui.chatDraft = '';
    if (input) input.value = '';
    save();
    ui.scrollChat = true;
    render();
    const next = document.getElementById('chat-input');
    if (next) next.focus();
  }

  function setNodeType(id, type) {
    const ws = ensureWorkshop();
    const node = wsNode(ws, id);
    if (!node) return;
    pushHistory();
    const claim = wsClaim(ws);
    ui.selectedNodeId = id;
    if (type === 'claim') {
      if (claim && claim.id !== node.id) {
        claim.type = 'other';
        claim.suggestedType = 'claim';
        claim.parentId = null;
      }
      node.type = 'claim';
      node.parentId = null;
      node.order = 0;
      ws.thesis = node.text;
    } else if (type === 'reason') {
      node.type = 'reason';
      node.parentId = claim ? claim.id : null;
      node.order = wsOrder(ws, 'reason', null);
    } else if (type === 'evidence' || type === 'warrant' || type === 'analysis') {
      let parent = node.parentId ? wsNode(ws, node.parentId) : null;
      if (!parent || parent.type !== 'reason') {
        const rs = wsReasons(ws).filter(function (r) { return r.id !== id; });
        if (!rs.length) {
          toast('先有分论点，再放到分论证里。');
          return;
        }
        parent = rs[rs.length - 1];
      }
      node.type = type;
      node.parentId = parent.id;
      node.order = wsOrder(ws, type, parent.id);
    } else if (type === 'counter') {
      node.type = 'counter';
      node.parentId = null;
      node.order = wsOrder(ws, 'counter', null);
    } else {
      node.type = 'other';
      node.parentId = null;
      node.order = wsOrder(ws, 'other', null);
    }
    ws.thesis = wsClaim(ws) ? wsClaim(ws).text : '';
    markDirty(ws);
    save();
    render();
  }

  function setNodeParent(id, parentId) {
    const ws = ensureWorkshop();
    const node = wsNode(ws, id);
    if (!node) return;
    if (['evidence', 'warrant', 'analysis'].indexOf(node.type) === -1) return;
    pushHistory();
    ui.selectedNodeId = id;
    const parent = parentId ? wsNode(ws, parentId) : null;
    node.parentId = parent && parent.type === 'reason' ? parentId : null;
    node.order = wsOrder(ws, node.type, node.parentId);
    markDirty(ws);
    save();
    render();
  }

  function moveNode(id, dir) {
    const ws = ensureWorkshop();
    const node = wsNode(ws, id);
    if (!node) return;
    const siblings = ws.nodes
      .filter(function (n) {
        return n.type === node.type && (node.type !== 'evidence' || n.parentId === node.parentId);
      })
      .sort(function (a, b) { return a.order - b.order; });
    const index = siblings.findIndex(function (n) { return n.id === id; });
    const swap = index + dir;
    if (index < 0 || swap < 0 || swap >= siblings.length) return;
    pushHistory();
    const a = siblings[index];
    const b = siblings[swap];
    const t = a.order;
    a.order = b.order;
    b.order = t;
    markDirty(ws);
    save();
    render();
  }

  function deleteNode(id) {
    const ws = ensureWorkshop();
    const node = wsNode(ws, id);
    if (!node) return;
    pushHistory();
    ws.nodes = ws.nodes.filter(function (n) { return n.id !== id; });
    if (ui.selectedNodeId === id) ui.selectedNodeId = null;
    ws.nodes.forEach(function (n) {
      if (n.parentId === id) n.parentId = null;
    });
    ws.thesis = wsClaim(ws) ? wsClaim(ws).text : '';
    ui.candidate = null;
    markDirty(ws);
    save();
    render();
  }

  function checkStructure() {
    const ws = ensureWorkshop();
    pushHistory();
    const report = window.Workshop.check(ws);
    ws.lastCheckAt = Date.now();
    ui.report = report;
    ui.reportOpen = true;
    ui.evidenceOpen = false;
    ui.selectedNodeId = null;
    save();
    render();
  }

  function openExport() {
    const ws = ensureWorkshop();
    if (!wsClaim(ws)) {
      toast('先有一个中心论点，再导出提纲。');
      return;
    }
    const material = (ws.material || '').trim();
    const title = (ws.title || '').trim();
    ui.exportText = (material ? '材料：' + material + '\n\n' : '') + (title ? '标题：' + title + '\n\n' : '标题：待拟\n\n') + '议论文构思提纲\n\n' + window.Workshop.exportOutline(ws);
    ui.showExport = true;
    render();
  }

  function closeExport() {
    ui.showExport = false;
    render();
  }

  function outlineSheetHTML(ws) {
    const claim = wsClaim(ws);
    const reasons = wsReasons(ws);
    const warrants = ws.nodes.filter(function (n) { return n.type === 'warrant'; });
    const analyses = ws.nodes.filter(function (n) { return n.type === 'analysis'; });
    const evidence = wsEvidence(ws);
    const counters = ws.nodes.filter(function (n) { return n.type === 'counter'; });
    const others = ws.nodes.filter(function (n) { return n.type === 'other'; });
    const report = window.Workshop.check(ws);
    const title = (ws.title || '').trim() || '（待拟标题）';
    const material = (ws.material || '').trim();
    let sectionNo = 0;
    const nextNo = function () { sectionNo += 1; return String(sectionNo).padStart(2, '0'); };
    const materialNo = material ? nextNo() : '';
    const claimNo = nextNo();
    const subNo = nextNo();
    const counterNo = counters.length ? nextNo() : '';
    const otherNo = others.length ? nextNo() : '';
    const reportNo = nextNo();
    const evidenceHTML = function (e) {
      return '<div class="outline-evidence">' +
        '<p class="outline-evidence-sum">' + esc(e.text) + '</p>' +
        (e.full && e.full !== e.text ? '<p class="outline-detail">' + esc(e.full) + '</p>' : '') +
        '</div>';
    };
    return (
      '<article class="outline-sheet">' +
      '<header class="outline-sheet-head"><div class="outline-kicker">ARGUMENT OUTLINE / 议论文构思提纲</div><h1>' + esc(title) + '</h1><p>中心论点 · 分论证 · 阐释 · 论据 · 分析</p></header>' +
      (material ? '<section class="outline-sec"><span class="outline-no">' + materialNo + '</span><h2>作文材料</h2><p class="outline-material">' + esc(material) + '</p></section>' : '' ) +
      '<section class="outline-sec"><span class="outline-no">' + claimNo + '</span><h2>中心论点</h2><p class="outline-claim">' + (claim ? esc(claim.text) : '（还没有中心论点）') + '</p></section>' +
      '<section class="outline-sec"><span class="outline-no">' + subNo + '</span><h2>分论证</h2>' +
      (reasons.length ? reasons.map(function (r, i) {
        const children = evidence.filter(function (e) { return e.parentId === r.id; }).sort(function (a, b) { return a.order - b.order; });
        const w = warrants.filter(function (x) { return x.parentId === r.id; })[0];
        const a = analyses.filter(function (x) { return x.parentId === r.id; })[0];
        return '<div class="outline-sub"><h3>分论证 ' + (i + 1) + '　' + esc(r.text) + '</h3>' +
          '<p class="outline-line"><b>阐释：</b>' + esc(w ? w.text : '（待补）') + '</p>' +
          (children.length ? children.map(evidenceHTML).join('') : '<p class="outline-empty">（可选，未填论据）</p>') +
          '<p class="outline-line"><b>分析 / 回扣：</b>' + esc(a ? a.text : '（待补）') + '</p>' +
          '</div>';
      }).join('') : '<p class="outline-empty">（还没有分论证）</p>') +
      '</section>' +
      (counters.length ? '<section class="outline-sec"><span class="outline-no">' + counterNo + '</span><h2>质疑 / 反方</h2>' + counters.map(function (c) { return '<p class="outline-line">· ' + esc(c.text) + '</p>'; }).join('') + '</section>' : '') +
      (others.length ? '<section class="outline-sec"><span class="outline-no">' + otherNo + '</span><h2>想法池</h2>' + others.map(function (o) { return '<p class="outline-line">· ' + esc(o.text) + '</p>'; }).join('') + '</section>' : '') +
      '<section class="outline-sec"><span class="outline-no">' + reportNo + '</span><h2>结构体检</h2><p class="outline-score">' + esc(report.grade) + ' · ' + report.score + ' / 100</p><ul class="outline-issues">' + report.issues.map(function (x) { return '<li>' + esc(x.text) + '</li>'; }).join('') + '</ul></section>' +
      '<footer class="outline-foot">议论文构思台 · ' + new Date().toLocaleDateString('zh-CN') + '</footer>' +
      '</article>'
    );
  }

  function exportModalHTML() {
    const ws = ensureWorkshop();
    return (
      '<div class="modal-backdrop" data-action="close-export">' +
      '<div class="export-modal export-modal--paper" role="dialog" aria-modal="true" aria-label="写作提纲">' +
      '<div class="export-head"><div><b>写作提纲</b><small>在打印对话框里选择“存储为 PDF”</small></div><button type="button" class="modal-close" data-action="close-export">×</button></div>' +
      '<div class="outline-preview">' + outlineSheetHTML(ws) + '</div>' +
      '<div class="export-actions"><button type="button" class="btn btn-primary" data-action="print-outline">打印 / 存为 PDF</button><button type="button" class="btn btn-ghost" data-action="copy-export">复制文字</button><button type="button" class="btn btn-ghost" data-action="download-export">下载 .md</button><button type="button" class="btn btn-ghost" data-action="close-export">关闭</button></div>' +
      '</div>' +
      '</div>'
    );
  }

  function bigramSet(text) {
    const clean = String(text || '').replace(/[^\u4e00-\u9fa5A-Za-z0-9]/g, '');
    const set = new Set();
    for (let i = 0; i < clean.length - 1; i += 1) {
      const pair = clean.slice(i, i + 2);
      if (/^[\u4e00-\u9fa5]{2}$/.test(pair)) set.add(pair);
    }
    (clean.match(/[A-Za-z0-9]+/g) || []).forEach(function (x) { if (x.length >= 2) set.add(x.toLowerCase()); });
    return set;
  }
  function overlapOf(a, b) {
    const small = a.size < b.size ? a : b;
    const large = a.size < b.size ? b : a;
    if (!small.size) return 0;
    let hit = 0;
    small.forEach(function (x) { if (large.has(x)) hit += 1; });
    return hit / small.size;
  }
  function scoreWorkshop(ws) {
    const report = window.Workshop.check(ws);
    const body = ws.nodes.map(function (n) { return (n.text || '') + ' ' + (n.full || ''); }).join(' ') + ' ' + (ws.title || '');
    const sample = (rubric.sample || '').trim();
    const hasSample = !!sample;
    const bodySet = bigramSet(body);
    const sampleSet = bigramSet(sample);
    const sampleSim = overlapOf(bodySet, sampleSet);
    const claim = wsClaim(ws);
    const reasons = wsReasons(ws);
    const counters = ws.nodes.filter(function (n) { return n.type === 'counter'; });
    const warrantIds = {};
    const analysisIds = {};
    ws.nodes.forEach(function (n) {
      if (n.type === 'warrant') warrantIds[n.parentId] = true;
      if (n.type === 'analysis') analysisIds[n.parentId] = true;
    });
    const completeCount = reasons.filter(function (r) { return warrantIds[r.id] && analysisIds[r.id]; }).length;
    const allComplete = reasons.length > 0 && completeCount === reasons.length;
    const rubricText = rubric.bands.map(function (b) { return b.criteria; }).join(' ');
    const checks = [
      { label: '中心论点', word: /论点|判断/, pass: !!claim },
      { label: '论证', word: /论证|阐释|分析/, pass: allComplete },
      { label: '结构', word: /结构|层次|条理/, pass: reasons.length >= 2 }
    ];
    const active = checks.filter(function (c) { return c.word.test(rubricText); });
    const coverage = (active.length ? active.filter(function (c) { return c.pass; }).length / active.length : 0);
    const materialSet = bigramSet(ws.material || '');
    const claimSet = bigramSet(claim ? claim.text : '');
    const topicSim = claimSet.size ? overlapOf(claimSet, materialSet) : 0;
    const onTopic = !!claim && (!(ws.material || '').trim() || topicSim >= 0.05);
    const raw = hasSample
      ? report.score * 0.70 + sampleSim * 100 * 0.15 + coverage * 100 * 0.15
      : report.score * 0.82 + coverage * 100 * 0.18;
    // 官方 50 分四档：一类 42–50、二类 33–41、三类 25–32、四类 0–24。
    // 一类卷基准 46。论据数量不进入公式；没有论据、阐释和分析充分，同样可入一类。
    let score;
    if (raw >= 50) score = 42 + (raw - 50) * 0.16;
    else score = 20 + raw * 0.44;
    score = Math.round(Math.max(0, Math.min(50, score)));
    if (!onTopic) score = Math.min(24, score);
    else score = Math.max(25, score);
    const bands = rubric.bands.slice().sort(function (a, b) { return b.min - a.min; });
    const band = bands.find(function (b) { return score >= b.min; }) || bands[bands.length - 1];
    return {
      score: score, band: band, structure: report.score, sampleSim: sampleSim,
      coverage: coverage, onTopic: onTopic, topicSim: topicSim, hasSample: hasSample,
      fullArticle: !!ws.articleAnalysis, completeArguments: completeCount
    };
  }

  function scoreModalHTML() {
    if (!ui.scoreOpen) return '';
    const r = ui.scoreResult || {};
    const body = r.error
      ? '<p class="score-error">' + esc(r.error) + '</p>'
      : '<div class="score-band"><span>' + esc(r.band.name) + '</span><b>' + r.score + '</b><small>/ 50</small></div>' +
        '<div class="score-metrics">' +
        '<div><span>结构</span><b>' + r.structure + '</b></div>' +
        '<div><span>范文贴合</span><b>' + (r.hasSample ? Math.round(r.sampleSim * 100) + '%' : '—') + '</b></div>' +
        '<div><span>标准覆盖</span><b>' + Math.round(r.coverage * 100) + '%</b></div>' +
        '<div><span>切题</span><b>' + (r.onTopic ? '是' : '否') + '</b></div>' +
        '</div>' +
        '<p class="score-criteria">' + esc(r.band.criteria) + '</p>' +
        '<p class="score-note">' + (r.fullArticle ? '整篇范文按 26 篇匿名一类文校准 · 本地规则初判' : '本地规则初判 · 老师最终评分') + '（不判语言与思辨深度；论据数量不加分，论证充分、逻辑成立，没有论据同样可按一类考虑）</p>';
    return (
      '<div class="modal-backdrop">' +
      '<div class="score-modal" role="dialog" aria-modal="true" aria-label="快速定档">' +
      '<div class="export-head"><div><b>快速定档</b></div><button type="button" class="modal-close" data-action="close-score">×</button></div>' +
      body +
      '<div class="export-actions"><button type="button" class="btn btn-primary" data-action="close-score">知道了</button></div>' +
      '</div>' +
      '</div>'
    );
  }

  function rubricEditorHTML() {
    const exemplars = (window.ArgExemplars && Array.isArray(window.ArgExemplars.essays)) ? window.ArgExemplars.essays : [];
    return (
      '<section class="admin-section rubric-editor">' +
      '<div class="admin-section-head"><h3>课堂评分标准</h3><div class="rubric-actions"><button type="button" class="btn btn-ghost btn-mini" data-action="copy-rubric-link">复制课堂链接</button><button type="button" class="btn btn-primary btn-mini" data-action="save-rubric">保存标准</button></div></div>' +
      (exemplars.length
        ? '<label class="rubric-field">一类文范文库（' + exemplars.length + ' 篇，已匿名）<select id="rubric-sample-pick"><option value="">选择一篇作为快速定档参考……</option>' + exemplars.map(function (e) {
            return '<option value="' + esc(e.id) + '">' + esc(e.title) + '</option>';
          }).join('') + '</select></label>'
        : '') +
      '<label class="rubric-field">范文<textarea id="rubric-sample" rows="6" placeholder="粘贴一篇教师范文……">' + esc(rubric.sample || '') + '</textarea></label>' +
      '<div class="rubric-bands">' + rubric.bands.map(function (b, i) {
        return '<div class="rubric-band">' +
          '<div class="rubric-band-top"><input id="rubric-name-' + i + '" type="text" value="' + esc(b.name) + '" aria-label="档位名称" /><input id="rubric-min-' + i + '" type="number" min="0" max="100" value="' + esc(String(b.min)) + '" aria-label="最低分" /></div>' +
          '<textarea id="rubric-criteria-' + i + '" rows="3" placeholder="这一档的标准……">' + esc(b.criteria) + '</textarea>' +
          '</div>';
      }).join('') + '</div>' +
      '</section>'
    );
  }

  /* ---------------- 管理员总览 ---------------- */
  function backupPayload() {
    let feedback = [];
    try { feedback = JSON.parse(localStorage.getItem('argument-workshop-feedback-v1') || '[]'); } catch (err) { feedback = []; }
    return {
      version: 1,
      exportedAt: new Date().toISOString(),
      theme: theme,
      workshop: S.workshop || null,
      evidenceLibrary: evidenceLibrary,
      rubric: rubric,
      feedback: Array.isArray(feedback) ? feedback : []
    };
  }
  function downloadBackup() {
    const blob = new Blob([JSON.stringify(backupPayload(), null, 2)], { type: 'application/json;charset=utf-8' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = 'argcore-backup-' + new Date().toISOString().slice(0, 10) + '.json';
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    setTimeout(function () { URL.revokeObjectURL(a.href); }, 1000);
    toast('备份已下载。');
  }
  function importBackupFile(file) {
    if (!file) return;
    const reader = new FileReader();
    reader.onload = function () {
      try {
        const data = JSON.parse(String(reader.result || '{}'));
        if (!data || data.version !== 1) throw new Error('version');
        if (data.workshop) S.workshop = data.workshop;
        if (Array.isArray(data.evidenceLibrary)) {
          evidenceLibrary = data.evidenceLibrary.filter(function (x) { return x && x.id && x.detail; });
          saveEvidenceLibrary();
        }
        if (data.rubric && Array.isArray(data.rubric.bands)) saveRubric(data.rubric);
        if (Array.isArray(data.feedback)) {
          try { localStorage.setItem('argument-workshop-feedback-v1', JSON.stringify(data.feedback)); } catch (err) { /* ignore */ }
        }
        if (data.theme === 'light' || data.theme === 'dark') { theme = data.theme; applyTheme(theme); }
        ensureWorkshop();
        save();
        render();
        toast('备份已导入。');
      } catch (err) {
        toast('备份文件无法识别。');
      }
    };
    reader.readAsText(file);
  }

  function hashPin(pin) {
    let h = 2166136261;
    for (let i = 0; i < pin.length; i += 1) {
      h ^= pin.charCodeAt(i);
      h = Math.imul(h, 16777619);
    }
    return String(h >>> 0);
  }
  function teacherPinHash() {
    try { return localStorage.getItem(TEACHER_PIN_KEY) || ''; } catch (err) { return ''; }
  }
  function teacherGateHTML() {
    const hasPin = !!teacherPinHash();
    return (
      '<div class="admin-head"><div class="admin-kicker">教师入口</div><h2 class="level-tag">教师设置</h2></div>' +
      '<section class="admin-section teacher-gate">' +
      '<label class="rubric-field">' + (hasPin ? '输入教师 PIN' : '首次使用：设置教师 PIN（至少 4 位）') +
      '<input id="teacher-pin" type="password" inputmode="numeric" autocomplete="off" placeholder="教师 PIN" /></label>' +
      '<div class="admin-actions"><button type="button" class="btn btn-primary" data-action="unlock-teacher">进入</button><button type="button" class="btn btn-ghost" data-action="home">返回构思台</button></div>' +
      '<p class="teacher-gate-note">PIN 只保存在本机浏览器，用于课堂软隔离。</p>' +
      '</section>'
    );
  }

  function adminHTML() {
    if (!teacherUnlocked) return teacherGateHTML();
    const platform = PLATFORM_TEACHER_ROUTE;
    return (
      '<div class="admin-head"><div class="admin-kicker">' + (platform ? '平台教师视图' : '教师设置') + '</div><h2 class="level-tag">' + (platform ? '管理后台' : '课堂设置') + '</h2></div>' +
      '<section class="admin-section teacher-note"><h3>使用反馈</h3><p>学生反馈现在通过问卷星收集；收到的结果请用发布账号登录问卷星后台查看。本页不再保存本地使用反馈。</p><div class="admin-actions"><a class="btn btn-primary" href="' + USAGE_FEEDBACK_URL + '" target="_blank" rel="noopener noreferrer">打开反馈问卷</a></div></section>' +
      '<section class="admin-section"><h3>本机备份</h3><p>快速定档是学生功能，不需要教师配置。这里保留本机备份和导入。</p></section>' +
      '<div class="admin-actions"><button type="button" class="btn btn-primary" data-action="home">打开构思台</button><button type="button" class="btn btn-ghost" data-action="export-backup">下载全部备份</button><button type="button" class="btn btn-ghost" data-action="choose-backup">导入备份</button><input id="backup-file" type="file" accept="application/json,.json" hidden /></div>'
    );
  }

  /* ---------------- 交互 ---------------- */
  function selectNode(id) {
    if (ui.selectedNodeId === id) return;
    if (ui.editingNodeId && ui.editingNodeId !== id) saveEdit(ui.editingNodeId);
    ui.selectedNodeId = id;
    render();
  }

  function addCard(type, parentId) {
    const ws = ensureWorkshop();
    const claim = wsClaim(ws);
    if (type === 'claim' && claim) {
      startEdit(claim.id);
      return;
    }
    if (type === 'reason' && !claim) {
      toast('先写中心论点。');
      return;
    }
    let parent = null;
    if (type === 'evidence' || type === 'warrant' || type === 'analysis') {
      parent = parentId ? wsNode(ws, parentId) : null;
      if (!parent || parent.type !== 'reason') {
        toast('先点一条分论证里的“＋ ' + (type === 'warrant' ? '阐释' : (type === 'analysis' ? '分析' : '论据')) + '”。');
        return;
      }
    }
    if (type === 'reason') parent = claim;
    pushHistory();
    const templates = {
      claim: '在这里写中心论点',
      reason: '在这里写分论点',
      warrant: '写一句：这条分论点为什么成立？',
      analysis: '写一句：这条论据怎样证明分论点，并回扣中心论点？',
      evidence: '在这里写论据',
      counter: '在这里写质疑或反方'
    };
    const node = {
      id: wsId('n'),
      text: templates[type] || '',
      full: '',
      type: type,
      suggestedType: type,
      parentId: parent ? parent.id : null,
      order: type === 'claim' ? 0 : wsOrder(ws, type, parent ? parent.id : null),
      createdAt: Date.now(),
      isNew: true
    };
    ws.nodes.push(node);
    if (type === 'claim') ws.thesis = node.text;
    markDirty(ws);
    ui.selectedNodeId = node.id;
    ui.editingNodeId = node.id;
    save();
    render();
    const edit = document.getElementById('node-edit');
    if (edit) {
      edit.focus();
      edit.setSelectionRange(0, edit.value.length);
    }
  }

  function startEdit(id) {
    if (ui.editingNodeId === id) return;
    if (ui.editingNodeId) saveEdit(ui.editingNodeId);
    ui.selectedNodeId = id;
    ui.editingNodeId = id;
    ui.cancelEdit = false;
    render();
    const edit = document.getElementById('node-edit');
    if (edit) {
      edit.focus();
      edit.setSelectionRange(edit.value.length, edit.value.length);
      edit.style.height = 'auto';
      edit.style.height = edit.scrollHeight + 'px';
    }
  }

  function saveEdit(id) {
    const ws = ensureWorkshop();
    const node = wsNode(ws, id);
    const edit = document.getElementById('node-edit');
    if (!node) { ui.editingNodeId = null; return; }
    if (!edit) { ui.editingNodeId = null; render(); return; }
    const wasNew = !!node.isNew;
    const text = edit.value.trim();
    if (!text) {
      toast('卡片不能为空。');
      edit.focus();
      return;
    }
    if (text !== node.text) {
      if (!node.isNew) pushHistory();
      node.text = text;
      node.full = text;
      if (node.type === 'claim') ws.thesis = text;
      delete node.isNew;
      markDirty(ws);
      save();
      if (wasNew) {
        addChat(ws, 'ai', socraticReply(ws, node.type, text));
        ui.scrollChat = true;
        save();
      }
    } else if (node.isNew) {
      delete node.isNew;
      save();
    }
    ui.editingNodeId = null;
    ui.cancelEdit = false;
    render();
  }

  function cancelEdit() {
    const id = ui.editingNodeId;
    const ws = ensureWorkshop();
    const node = id ? wsNode(ws, id) : null;
    ui.cancelEdit = true;
    ui.editingNodeId = null;
    if (node && node.isNew) {
      ws.nodes = ws.nodes.filter(function (n) { return n.id !== node.id; });
      if (node.type === 'claim') ws.thesis = '';
      ui.selectedNodeId = null;
      save();
    }
    render();
    setTimeout(function () { ui.cancelEdit = false; }, 160);
  }

  function findDropZone(x, y, node) {
    const under = document.elementFromPoint(x, y);
    if (!under) return null;
    let zone = under.closest('[data-drop]');
    if (!zone) return null;
    if (zone.dataset.drop === 'attach' && ['evidence', 'warrant', 'analysis'].indexOf(node.type) === -1) {
      return zone.closest('.board-panel').querySelector('[data-drop="reason"]');
    }
    return zone;
  }

  function setDropHighlight(zone) {
    document.querySelectorAll('[data-drop].is-drop').forEach(function (z) {
      z.classList.remove('is-drop');
      delete z.dataset.dropLabel;
    });
    if (!zone) return;
    const labels = {
      attach: '挂到这条分论证',
      claim: '设为中心论点',
      reason: '放到分论证区',
      evidence: '放回论据池',
      counter: '放到质疑区',
      other: '放到想法池'
    };
    zone.dataset.dropLabel = labels[zone.dataset.drop] || '放到这里';
    zone.classList.add('is-drop');
  }

  function cleanupDrag(drag) {
    if (!drag) return;
    if (drag.ghost && drag.ghost.parentNode) drag.ghost.parentNode.removeChild(drag.ghost);
    if (drag.card) drag.card.classList.remove('is-drag-source');
    document.body.classList.remove('is-dragging');
    document.querySelectorAll('[data-drop].is-drop').forEach(function (z) {
      z.classList.remove('is-drop');
      delete z.dataset.dropLabel;
    });
    ui.drag = null;
  }

  function applyDrop(zone, id) {
    const kind = zone.dataset.drop;
    if (kind === 'attach') setNodeParent(id, zone.dataset.reasonId);
    else if (kind === 'claim') setNodeType(id, 'claim');
    else if (kind === 'reason') setNodeType(id, 'reason');
    else if (kind === 'evidence') setNodeType(id, 'evidence');
    else if (kind === 'counter') setNodeType(id, 'counter');
    else if (kind === 'other') setNodeType(id, 'other');
  }

  document.addEventListener('click', function (e) {
    const card = e.target.closest('.node-card');
    if (card && !e.target.closest('[data-drag-handle]') && !e.target.closest('textarea') && !e.target.closest('select') && !e.target.closest('button')) {
      if (Date.now() < (ui.suppressClickUntil || 0)) return;
      selectNode(card.dataset.nodeId);
      return;
    }
    if (e.target.closest('.board-panel') && !e.target.closest('.node-card') && !e.target.closest('[data-action]')) {
      if (ui.selectedNodeId) {
        ui.selectedNodeId = null;
        render();
      }
      return;
    }

    const el = e.target.closest('[data-action]');
    if (!el || el.disabled) return;
    const action = el.dataset.action;

    if (action === 'home') { ui.importOpen = false; ui.importPreview = null; navigate('#/workshop'); return; }
    if (action === 'admin') { navigate('#/admin'); return; }
    if (action === 'toggle-theme') {
      theme = theme === 'dark' ? 'light' : 'dark';
      applyTheme(theme);
      if (el && el.outerHTML) el.outerHTML = themeButtonHTML();
      return;
    }
    if (action === 'undo') { undo(); return; }
    if (action === 'redo') { redo(); return; }
    if (action === 'help') { ui.helpOpen = true; render(); return; }
    if (action === 'close-help') {
      if (e.target.closest('.help-modal') && !e.target.closest('[data-action="close-help"]')) return;
      ui.helpOpen = false;
      render();
      return;
    }
    if (action === 'deselect') {
      ui.selectedNodeId = null;
      render();
      return;
    }
    if (action === 'close-report') {
      ui.reportOpen = false;
      ui.report = null;
      render();
      return;
    }
    if (action === 'confirm-material') {
      const input = document.getElementById('material-input');
      const ws = ensureWorkshop();
      ws.material = (input ? input.value : ws.material || '').trim();
      if (!ws.material) {
        toast('先贴一段作文材料。');
        if (input) input.focus();
        return;
      }
      save();
      initWorkshop();
      return;
    }
    if (action === 'edit-material') {
      ui.materialReady = false;
      render();
      const input = document.getElementById('material-input');
      if (input) input.focus();
      return;
    }
    if (action === 'open-library') {
      ui.evidenceOpen = true;
      ui.evidenceTab = 'library';
      ui.evidenceFormOpen = false;
      ui.evidenceUseId = null;
      ui.evidenceResults = [];
      ui.scrollEvidence = true;
      render();
      return;
    }
    if (action === 'open-article') {
      ui.view = 'article';
      ui.importPreview = null;
      navigate('#/article');
      return;
    }
    if (action === 'article-analyze') {
      const input = document.getElementById('article-input');
      const text = (input ? input.value : ui.importText || '').trim();
      if (!text) {
        toast('先粘贴一篇文章。');
        return;
      }
      const analysis = analyzeArticle(text);
      if (!analysis) {
        toast('没有识别到可拆分的句子。');
        return;
      }
      ui.importText = text;
      ui.importPreview = analysis;
      render();
      return;
    }
    if (action === 'article-score') {
      if (!ui.importPreview) return;
      ui.scoreResult = scoreWorkshop(articleScoreState(ui.importPreview));
      ui.scoreOpen = true;
      render();
      return;
    }
    if (action === 'article-reset') {
      ui.importPreview = null;
      render();
      return;
    }
    if (action === 'open-import') {
      ui.importOpen = true;
      ui.importText = '';
      ui.importPreview = null;
      render();
      const input = document.getElementById('import-article');
      if (input) input.focus();
      return;
    }
    if (action === 'close-import') {
      if (e.target.closest('.import-modal') && !e.target.closest('[data-action="close-import"]')) return;
      ui.importOpen = false;
      ui.importPreview = null;
      render();
      return;
    }
    if (action === 'import-article') {
      const input = document.getElementById('import-article');
      const text = (input ? input.value : '').trim();
      if (text.length < 40) {
        toast('文章太短，至少贴一段。');
        if (input) input.focus();
        return;
      }
      importArticle(text);
      return;
    }
    if (action === 'apply-article') {
      if (ui.importPreview) applyArticleAnalysis(ui.importPreview);
      return;
    }
    if (action === 'back-import') {
      ui.importPreview = null;
      render();
      const input = document.getElementById('import-article');
      if (input) input.focus();
      return;
    }
    if (action === 'copy-mermaid') {
      const code = ui.importPreview ? mermaidForAnalysis(ui.importPreview) : mermaidForWorkshop(ensureWorkshop());
      if (!code) {
        toast('还没有可导出的论证图。');
        return;
      }
      const done = function () { toast('Mermaid 代码已复制，可粘贴到支持 Mermaid 的工具。'); };
      if (navigator.clipboard && navigator.clipboard.writeText) {
        navigator.clipboard.writeText(code).then(done).catch(function () { toast('复制失败，请重试。'); });
      } else {
        toast('当前浏览器不支持自动复制。');
      }
      return;
    }
    if (action === 'quick-score') {
      if (teacherUnlocked) {
        toast('快速定档是学生功能；教师请在学生入口查看。');
        return;
      }
      if (!wsClaim(ensureWorkshop())) {
        toast('先有中心论点，再快速定档。');
        return;
      }
      ui.scoreResult = scoreWorkshop(ensureWorkshop());
      ui.scoreOpen = true;
      render();
      return;
    }
    if (action === 'close-score') {
      ui.scoreOpen = false;
      render();
      return;
    }
    if (action === 'save-rubric') {
      const sample = (document.getElementById('rubric-sample')?.value || '').trim();
      if (!sample) {
        toast('先粘贴一篇范文。');
        return;
      }
      const bands = rubric.bands.map(function (b, i) {
        return {
          name: (document.getElementById('rubric-name-' + i)?.value || '').trim() || b.name,
          min: Math.max(0, Math.min(100, Number(document.getElementById('rubric-min-' + i)?.value || 0))),
          base: b.base || 0,
          criteria: (document.getElementById('rubric-criteria-' + i)?.value || '').trim() || b.criteria
        };
      });
      saveRubric({ sample: sample, bands: bands });
      render();
      toast('评分标准已保存。');
      return;
    }
    if (action === 'copy-rubric-link') {
      const sample = (document.getElementById('rubric-sample')?.value || '').trim();
      const bands = rubric.bands.map(function (b, i) {
        return {
          name: (document.getElementById('rubric-name-' + i)?.value || '').trim() || b.name,
          min: Math.max(0, Math.min(100, Number(document.getElementById('rubric-min-' + i)?.value || 0))),
          criteria: (document.getElementById('rubric-criteria-' + i)?.value || '').trim() || b.criteria
        };
      });
      if (!sample) { toast('先粘贴一篇范文。'); return; }
      const next = { sample: sample, bands: bands };
      saveRubric(next);
      const base = location.origin === 'null' ? location.href.split('?')[0] : location.origin + location.pathname;
      const link = base + '?rubric=' + encodeURIComponent(encodeRubric(next)) + '#/workshop';
      if (navigator.clipboard && navigator.clipboard.writeText) {
        navigator.clipboard.writeText(link).then(function () { toast('课堂链接已复制。'); });
      } else {
        window.prompt('复制课堂链接', link);
      }
      return;
    }
    if (action === 'export-backup') { downloadBackup(); return; }
    if (action === 'choose-backup') {
      const input = document.getElementById('backup-file');
      if (input) input.click();
      return;
    }
    if (action === 'unlock-teacher') {
      const input = document.getElementById('teacher-pin');
      const pin = (input ? input.value : '').trim();
      if (pin.length < 4) { toast('教师 PIN 至少 4 位。'); if (input) input.focus(); return; }
      const stored = teacherPinHash();
      if (stored && stored !== hashPin(pin)) { toast('教师 PIN 不正确。'); if (input) input.focus(); return; }
      if (!stored) {
        try { localStorage.setItem(TEACHER_PIN_KEY, hashPin(pin)); } catch (err) { /* ignore */ }
        toast('教师 PIN 已设置。');
      }
      teacherUnlocked = true;
      try { sessionStorage.setItem(TEACHER_SESSION_KEY, '1'); } catch (err) { /* ignore */ }
      ui.view = 'admin';
      if (location.hash !== '#/admin') { location.hash = '#/admin'; }
      else { render(); }
      return;
    }
    if (action === 'open-title') {
      ui.titleOpen = true;
      render();
      const input = document.getElementById('title-input');
      if (input) input.focus();
      return;
    }
    if (action === 'close-title') {
      if (e.target.closest('.title-modal') && !e.target.closest('.modal-close')) return;
      ui.titleOpen = false;
      render();
      return;
    }
    if (action === 'title-suggestion') {
      const input = document.getElementById('title-input');
      if (input) { input.value = el.dataset.title || ''; input.focus(); }
      return;
    }
    if (action === 'save-title') {
      const input = document.getElementById('title-input');
      const ws = ensureWorkshop();
      ws.title = (input ? input.value : '').trim();
      ui.titleOpen = false;
      save();
      render();
      toast(ws.title ? '标题已保存。' : '标题先留空，稍后再拟。');
      return;
    }
    if (action === 'open-evidence') {
      openEvidenceFind(ensureWorkshop());
      return;
    }
    if (action === 'find-evidence') {
      ui.selectedNodeId = el.dataset.id;
      openEvidenceFind(ensureWorkshop());
      return;
    }
    if (action === 'close-evidence') {
      ui.evidenceOpen = false;
      ui.evidenceSearchSeq += 1;
      ui.evidenceLoading = false;
      ui.evidenceWebResults = [];
      ui.evidenceError = '';
      ui.evidenceUseId = null;
      ui.evidenceDetailId = null;
      ui.evidenceResults = [];
      ui.evidenceTargetId = null;
      render();
      return;
    }
    if (action === 'evidence-tab') {
      const tab = el.dataset.tab;
      if (tab === 'find' && !ui.evidenceResults.length) {
        openEvidenceFind(ensureWorkshop());
        return;
      }
      ui.evidenceTab = tab;
      ui.evidenceUseId = null;
      render();
      return;
    }
    if (action === 'evidence-find') {
      openEvidenceFind(ensureWorkshop());
      return;
    }
    if (action === 'evidence-request') {
      const input = document.getElementById('evidence-request');
      const request = (input ? input.value : ui.evidenceQuery || '').trim();
      if (evidenceInputTimer) { clearTimeout(evidenceInputTimer); evidenceInputTimer = null; }
      if (!request) {
        toast('先写下你想要什么论据。');
        if (input) input.focus();
        return;
      }
      const ws = ensureWorkshop();
      const target = activeEvidenceTarget(ws);
      const local = buildEvidenceResults(ws, target, request).results;
      ui.evidenceQuery = request;
      ui.evidenceTargetId = target ? target.id : null;
      ui.evidenceResults = local;
      ui.evidenceWebResults = [];
      ui.evidenceError = '';
      ui.evidenceLoading = true;
      ui.evidenceTab = 'find';
      render();
      beginWebEvidence(ws, target, request, local);
      return;
    }
    if (action === 'evidence-add-form') {
      ui.evidenceOpen = true;
      ui.evidenceTab = 'library';
      ui.evidenceFormOpen = true;
      ui.evidenceUseId = null;
      render();
      return;
    }
    if (action === 'evidence-cancel-form') {
      ui.evidenceFormOpen = false;
      render();
      return;
    }
    if (action === 'evidence-save') {
      const title = (document.getElementById('ev-title')?.value || '').trim();
      const source = (document.getElementById('ev-source')?.value || '').trim();
      const detail = (document.getElementById('ev-detail')?.value || '').trim();
      if (!detail) {
        toast('先写下论据内容。');
        return;
      }
      evidenceLibrary.unshift({
        id: wsId('ev'),
        title: title || detail.slice(0, 24),
        source: source || '自记',
        url: (document.getElementById('ev-url')?.value || '').trim(),
        year: '',
        detail: detail,
        note: (document.getElementById('ev-note')?.value || '').trim(),
        verified: false,
        createdAt: Date.now()
      });
      saveEvidenceLibrary();
      ui.evidenceFormOpen = false;
      render();
      toast('已存入我的论据库。');
      return;
    }
    if (action === 'evidence-use') {
      const item = evidenceById(el.dataset.id);
      if (!item) return;
      ui.evidenceUseId = item.id;
      ui.evidenceUseSummary = '';
      ui.evidenceUseTargets = ui.evidenceSelected.slice();
      render();
      return;
    }
    if (action === 'evidence-use-cancel') {
      ui.evidenceUseId = null;
      ui.evidenceUseSummary = '';
      ui.evidenceUseTargets = [];
      render();
      return;
    }
    if (action === 'evidence-use-save') {
      const item = evidenceById(ui.evidenceUseId);
      const summary = (document.getElementById('ev-use-summary')?.value || '').trim();
      const targets = Array.prototype.slice.call(document.querySelectorAll('[data-evidence-target]:checked')).map(function (x) { return x.dataset.evidenceTarget; });
      if (!item) return;
      if (!summary) {
        toast('先用你自己的话写一句概括。');
        return;
      }
      if (summary.length > 60) {
        toast('概括控制在 60 字以内。');
        return;
      }
      if (!targets.length) {
        toast('至少选择一个分论证。');
        return;
      }
      const ws = ensureWorkshop();
      pushHistory();
      targets.forEach(function (parentId) {
        ws.nodes.push({
          id: wsId('n'),
          text: summary,
          full: item.detail,
          source: item.source,
          url: item.url,
          year: item.year,
          libraryId: item.id,
          type: 'evidence',
          suggestedType: 'evidence',
          parentId: parentId,
          order: wsOrder(ws, 'evidence', parentId),
          createdAt: Date.now()
        });
      });
      markDirty(ws);
      addChat(ws, 'ai', '已从我的论据库加入 ' + targets.length + ' 条论据。卡片上是你的概括，详细内容留在论据库。');
      ui.evidenceUseId = null;
      ui.evidenceUseSummary = '';
      ui.evidenceUseTargets = [];
      ui.evidenceSelected = targets;
      ui.evidenceOpen = false;
      save();
      render();
      toast('论据已加入论证结构。');
      return;
    }
    if (action === 'evidence-delete') {
      const item = evidenceById(el.dataset.id);
      if (!item || !confirm('从我的论据库删除这条论据？')) return;
      evidenceLibrary = evidenceLibrary.filter(function (x) { return x.id !== item.id; });
      saveEvidenceLibrary();
      if (ui.evidenceDetailId === item.id) ui.evidenceDetailId = null;
      if (ui.evidenceUseId === item.id) ui.evidenceUseId = null;
      render();
      toast('已从论据库删除。');
      return;
    }
    if (action === 'evidence-detail') {
      ui.evidenceDetailId = ui.evidenceDetailId === el.dataset.id ? null : el.dataset.id;
      render();
      return;
    }
    if (action === 'add-card') {
      addCard(el.dataset.type, el.dataset.parentId || null);
      return;
    }
    if (action === 'adopt-claim') {
      const ws = ensureWorkshop();
      if (wsClaim(ws)) {
        toast('已经有中心论点了。');
        return;
      }
      const text = (el.dataset.text || '').trim();
      if (!text) return;
      pushHistory();
      const node = {
        id: wsId('n'), text: text, full: text, type: 'claim', suggestedType: 'claim',
        parentId: null, order: 0, createdAt: Date.now()
      };
      ws.nodes.push(node);
      ws.thesis = text;
      markDirty(ws);
      save();
      ui.selectedNodeId = node.id;
      addChat(ws, 'ai', '放进中心论点了。' + socraticReply(ws, 'claim', text));
      ui.scrollChat = true;
      save();
      render();
      return;
    }
    if (action === 'workshop-mode') { initWorkshop(el.dataset.mode); return; }
    if (action === 'workshop-reset') {
      if (!confirm('返回选择方式会清空当前聊天和论证结构，确定吗？')) return;
      const material = (S.workshop && S.workshop.material) || '';
      const title = (S.workshop && S.workshop.title) || '';
      S.workshop = blankWorkshop(material, title);
      ui.candidate = null;
      ui.editingNodeId = null;
      ui.selectedNodeId = null;
      ui.chatDraft = '';
      ui.showExport = false;
      ui.reportOpen = false;
      ui.report = null;
      ui.materialReady = true;
      history = [];
      future = [];
      save();
      render();
      return;
    }
    if (action === 'reset') {
      if (!confirm('清空本次构思？聊天和论证结构都会消失。')) return;
      S.workshop = null;
      ui.candidate = null;
      ui.editingNodeId = null;
      ui.selectedNodeId = null;
      ui.chatDraft = '';
      ui.showExport = false;
      ui.reportOpen = false;
      ui.report = null;
      ui.materialReady = false;
      history = [];
      future = [];
      save();
      render();
      return;
    }
    if (action === 'chat-send') { sendChat(); return; }
    if (action === 'chat-chip') {
      ui.chatDraft = (ui.chatDraft + ' ' + el.dataset.text).trim();
      const input = document.getElementById('chat-input');
      if (input) {
        input.value = ui.chatDraft;
        input.focus();
      }
      return;
    }
    if (action === 'check-structure') { checkStructure(); return; }
    if (action === 'export') { openExport(); return; }
    if (action === 'close-export') {
      if (e.target.closest('.export-modal') && !e.target.closest('[data-action="close-export"]')) return;
      closeExport();
      return;
    }
    if (action === 'copy-export') {
      ui.exportText = ((ensureWorkshop().material || '').trim() ? '材料：' + ensureWorkshop().material.trim() + '\n\n' : '') + ((ensureWorkshop().title || '').trim() ? '标题：' + ensureWorkshop().title.trim() + '\n\n' : '标题：待拟\n\n') + '议论文构思提纲\n\n' + window.Workshop.exportOutline(ensureWorkshop());
      const done = function () { toast('提纲已复制。'); };
      if (navigator.clipboard && navigator.clipboard.writeText) {
        navigator.clipboard.writeText(ui.exportText).then(done).catch(function () { toast('复制失败，请重试。'); });
      } else {
        toast('复制失败，请重试。');
      }
      return;
    }
    if (action === 'print-outline') {
      window.print();
      return;
    }
    if (action === 'download-export') {
      const blob = new Blob([ui.exportText], { type: 'text/markdown;charset=utf-8' });
      const a = document.createElement('a');
      a.href = URL.createObjectURL(blob);
      a.download = '构思提纲-' + new Date().toISOString().slice(0, 10) + '.md';
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      setTimeout(function () { URL.revokeObjectURL(a.href); }, 1000);
      toast('提纲已下载。');
      return;
    }
    if (action === 'make-claim') { setNodeType(el.dataset.id, 'claim'); return; }
    if (action === 'node-up') { moveNode(el.dataset.id, -1); return; }
    if (action === 'node-down') { moveNode(el.dataset.id, 1); return; }
    if (action === 'edit-node') { startEdit(el.dataset.id); return; }
    if (action === 'save-node') { saveEdit(el.dataset.id); return; }
    if (action === 'cancel-edit') { cancelEdit(); return; }
    if (action === 'delete-node') { deleteNode(el.dataset.id); return; }
  });

  document.addEventListener('dblclick', function (e) {
    const card = e.target.closest('.node-card');
    if (!card || e.target.closest('[data-drag-handle]') || e.target.closest('textarea')) return;
    startEdit(card.dataset.nodeId);
  });

  document.addEventListener('focusout', function (e) {
    if (!e.target || e.target.id !== 'node-edit') return;
    const id = e.target.dataset.id;
    setTimeout(function () {
      if (ui.editingNodeId === id && !ui.cancelEdit) saveEdit(id);
    }, 100);
  });

  document.addEventListener('change', function (e) {
    const target = e.target;
    if (target.id === 'node-edit') {
      saveEdit(target.dataset.id);
      return;
    }
    if (target.id === 'rubric-sample-pick') {
      const list = (window.ArgExemplars && window.ArgExemplars.essays) || [];
      const item = list.find(function (e) { return e.id === target.value; });
      const sample = document.getElementById('rubric-sample');
      if (item && sample) {
        sample.value = item.paragraphs.join('\n\n');
        sample.dispatchEvent(new Event('input', { bubbles: true }));
      }
      return;
    }
    if (target.id === 'backup-file') {
      const file = target.files && target.files[0];
      importBackupFile(file);
      target.value = '';
      return;
    }
    if (target.dataset.evidenceClaim) {
      const id = target.dataset.evidenceClaim;
      const index = ui.evidenceSelected.indexOf(id);
      if (target.checked && index === -1) ui.evidenceSelected.push(id);
      if (!target.checked && index !== -1) ui.evidenceSelected.splice(index, 1);
      return;
    }
    if (target.dataset.evidenceTarget) {
      const id = target.dataset.evidenceTarget;
      const index = ui.evidenceUseTargets.indexOf(id);
      if (target.checked && index === -1) ui.evidenceUseTargets.push(id);
      if (!target.checked && index !== -1) ui.evidenceUseTargets.splice(index, 1);
      return;
    }
    const el = target.closest('[data-action]');
    if (!el) return;
    if (el.dataset.action === 'set-type') setNodeType(el.dataset.id, el.value);
    else if (el.dataset.action === 'set-parent') setNodeParent(el.dataset.id, el.value);
  });

  document.addEventListener('input', function (e) {
    if (!e.target) return;
    if (e.target.id === 'evidence-query' || e.target.id === 'evidence-request') {
      ui.evidenceQuery = e.target.value;
      if (e.target.id === 'evidence-request') {
        if (evidenceInputTimer) clearTimeout(evidenceInputTimer);
        ui.evidenceSearchSeq += 1;
        const typed = e.target.value.trim();
        if (typed.length < 2) return;
        evidenceInputTimer = setTimeout(function () {
          evidenceInputTimer = null;
          if (!ui.evidenceOpen) return;
          const ws = ensureWorkshop();
          const target = activeEvidenceTarget(ws);
          const request = (ui.evidenceQuery || '').trim();
          if (!request) return;
          const local = buildEvidenceResults(ws, target, request).results;
          ui.evidenceTargetId = target ? target.id : null;
          ui.evidenceResults = local;
          ui.evidenceWebResults = [];
          ui.evidenceError = '';
          ui.evidenceLoading = true;
          render();
          beginWebEvidence(ws, target, request, local);
        }, 700);
      }
      return;
    }
    if (e.target.id === 'ev-use-summary') {
      ui.evidenceUseSummary = e.target.value;
      return;
    }
    if (e.target.id === 'material-input') {
      const ws = ensureWorkshop();
      ws.material = e.target.value;
      save();
      const hasTopic = e.target.value.trim().length > 0;
      document.querySelectorAll('.mode-card').forEach(function (card) {
        card.classList.toggle('is-locked', !hasTopic);
      });
      return;
    }
    if (e.target.id === 'chat-input') {
      ui.chatDraft = e.target.value;
      try {
        if (ui.chatDraft) localStorage.setItem(DRAFT_KEY, ui.chatDraft);
        else localStorage.removeItem(DRAFT_KEY);
      } catch (err) { /* ignore */ }
    }
    else if (e.target.id === 'candidate-text' && ui.candidate) ui.candidate.text = e.target.value;
    else if (e.target.id === 'export-text') ui.exportText = e.target.value;
    else if (e.target.id === 'node-edit') {
      e.target.style.height = 'auto';
      e.target.style.height = e.target.scrollHeight + 'px';
    }
  });

  document.addEventListener('keydown', function (e) {
    const typing = e.target && (e.target.tagName === 'INPUT' || e.target.tagName === 'TEXTAREA' || e.target.tagName === 'SELECT');
    if (e.target && e.target.id === 'node-edit') {
      if (e.key === 'Escape') {
        e.preventDefault();
        cancelEdit();
        return;
      }
      if (e.key === 'Enter' && (e.metaKey || e.ctrlKey)) {
        e.preventDefault();
        saveEdit(e.target.dataset.id);
        return;
      }
    }
    if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'z' && !typing) {
      e.preventDefault();
      if (e.shiftKey) redo();
      else undo();
      return;
    }
    if (e.key === 'Escape') {
      if (ui.showExport) { closeExport(); return; }
      if (ui.titleOpen) { ui.titleOpen = false; render(); return; }
      if (ui.importOpen) { ui.importOpen = false; ui.importPreview = null; render(); return; }
      if (ui.scoreOpen) { ui.scoreOpen = false; render(); return; }
      if (ui.helpOpen) { ui.helpOpen = false; render(); return; }
      if (ui.editingNodeId) { cancelEdit(); return; }
      if (ui.selectedNodeId) { ui.selectedNodeId = null; render(); return; }
    }
    if (e.target && e.target.id === 'evidence-request' && e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      const btn = document.querySelector('[data-action="evidence-request"]');
      if (btn) btn.click();
      return;
    }
    if (e.target && e.target.id === 'chat-input' && e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      sendChat();
      return;
    }
    const card = e.target.closest && e.target.closest('.node-card');
    if (!card || typing || e.target.closest('button')) return;
    const id = card.dataset.nodeId;
    if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault();
      selectNode(id);
    } else if (e.key.toLowerCase() === 'e') {
      e.preventDefault();
      startEdit(id);
    } else if (e.key === 'Delete' || e.key === 'Backspace') {
      e.preventDefault();
      deleteNode(id);
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      moveNode(id, -1);
    } else if (e.key === 'ArrowDown') {
      e.preventDefault();
      moveNode(id, 1);
    }
  });

  document.addEventListener('pointerdown', function (e) {
    const handle = e.target.closest('[data-drag-handle]');
    if (!handle) return;
    const card = handle.closest('.node-card');
    if (!card || card.classList.contains('is-editing')) return;
    e.preventDefault();
    const rect = card.getBoundingClientRect();
    ui.drag = {
      id: card.dataset.nodeId,
      card: card,
      handle: handle,
      pointerId: e.pointerId,
      startX: e.clientX,
      startY: e.clientY,
      offsetX: e.clientX - rect.left,
      offsetY: e.clientY - rect.top,
      width: rect.width,
      active: false,
      ghost: null,
      zone: null
    };
    try { handle.setPointerCapture(e.pointerId); } catch (err) { /* ignore */ }
  });

  document.addEventListener('pointermove', function (e) {
    const drag = ui.drag;
    if (!drag) return;
    if (!drag.active) {
      if (Math.abs(e.clientX - drag.startX) + Math.abs(e.clientY - drag.startY) < 6) return;
      drag.active = true;
      const ghost = drag.card.cloneNode(true);
      ghost.classList.add('drag-ghost');
      ghost.classList.remove('is-selected');
      ghost.removeAttribute('tabindex');
      ghost.style.width = drag.width + 'px';
      document.body.appendChild(ghost);
      drag.ghost = ghost;
      drag.card.classList.add('is-drag-source');
      document.body.classList.add('is-dragging');
    }
    if (drag.ghost) {
      drag.ghost.style.left = '0';
      drag.ghost.style.top = '0';
      drag.ghost.style.transform = 'translate3d(' + (e.clientX - drag.offsetX) + 'px,' + (e.clientY - drag.offsetY) + 'px,0) rotate(1.2deg) scale(1.02)';
    }
    if (e.clientY < 90) window.scrollBy(0, -10);
    else if (e.clientY > window.innerHeight - 90) window.scrollBy(0, 10);
    const node = wsNode(ensureWorkshop(), drag.id);
    if (node) {
      drag.zone = findDropZone(e.clientX, e.clientY, node);
      setDropHighlight(drag.zone);
    }
  });

  function endPointerDrag(e) {
    const drag = ui.drag;
    if (!drag) return;
    const wasActive = drag.active;
    const dragNode = wsNode(ensureWorkshop(), drag.id);
    const zone = wasActive && dragNode ? (findDropZone(e.clientX, e.clientY, dragNode) || drag.zone) : null;
    cleanupDrag(drag);
    if (!wasActive) {
      selectNode(drag.id);
      return;
    }
    ui.suppressClickUntil = Date.now() + 300;
    if (zone) applyDrop(zone, drag.id);
    else render();
  }

  document.addEventListener('pointerup', endPointerDrag);
  document.addEventListener('pointercancel', function (e) {
    const drag = ui.drag;
    if (!drag) return;
    cleanupDrag(drag);
    render();
  });

  window.ArgAuth = {
    isTeacher: function () { return teacherUnlocked; },
    hasPin: function () { return !!teacherPinHash(); }
  };

  function route() {
    const hash = location.hash || '';
    ui.showExport = false;
    if (hash === '#/admin') {
      ui.view = 'admin';
      render();
      scrollTop();
      return;
    }
    if (hash === '#/article') {
      ui.view = 'article';
      render();
      scrollTop();
      return;
    }
    if (hash && hash !== '#/' && hash !== '#/workshop') {
      try {
        history.replaceState(null, '', location.pathname + location.search + '#/');
      } catch (err) {
        location.hash = '#/';
        return;
      }
    }
    ui.view = 'workshop';
    render();
    scrollTop();
  }

  let resizeTimer = null;
  window.addEventListener('resize', function () {
    clearTimeout(resizeTimer);
    resizeTimer = setTimeout(function () {
      positionSelectionBar();
      positionReportDock();
    }, 120);
  });
  window.addEventListener('hashchange', route);
  window.addEventListener('beforeunload', save);
  if (PLATFORM_TEACHER_ROUTE) {
    teacherUnlocked = true;
    try { sessionStorage.setItem(TEACHER_SESSION_KEY, '1'); } catch (err) { /* ignore */ }
    if (location.hash !== '#/admin') {
      try {
        window.history.replaceState(null, '', location.pathname + location.search + '#/admin');
      } catch (err) {
        location.hash = '#/admin';
      }
    }
  }
  route();
})();
