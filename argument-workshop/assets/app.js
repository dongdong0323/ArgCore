/* 构思台：只管“把想法变成结构” */
(function () {
  const COURSE = window.COURSE;
  const NEW_KEY = 'commentator-workshop-v2';
  const OLD_KEY = 'commentator-academy-v1';
  const THEME_KEY = 'argument-workshop-theme';
  const app = document.getElementById('app');

  function defaultState() {
    return { v: 2, workshop: null };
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
    cancelEdit: false
  };
  let history = [];
  let future = [];
  let theme = readTheme();
  let saveTimer = null;
  let toastTimer = null;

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
  function ensureWorkshop() {
    if (!S.workshop || typeof S.workshop !== 'object') {
      S.workshop = { mode: null, messages: [], nodes: [], thesis: '', createdAt: null, lastCheckAt: null };
    }
    const ws = S.workshop;
    ws.messages = Array.isArray(ws.messages) ? ws.messages : [];
    ws.nodes = Array.isArray(ws.nodes) ? ws.nodes : [];
    ws.nodes.forEach(function (n, i) {
      n.id = n.id || wsId('n');
      n.type = n.type || 'other';
      n.order = Number.isFinite(n.order) ? n.order : i + 1;
    });
    return ws;
  }
  function modeInfo(id) {
    return COURSE.modes.find(function (m) { return m.id === id; }) || COURSE.modes[0];
  }
  function initWorkshop(mode) {
    const info = modeInfo(mode);
    const first = info.id === 'thesis-first'
      ? '先写下你的中心论点：支持、反对、辩证都可以。用一句“我认为……”说说看。'
      : '先把脑子里零碎的想法一句一句倒出来，不用完整，也不用急着下结论。我会先把它们归归类。';
    S.workshop = {
      mode: info.id,
      messages: [{ id: wsId('m'), role: 'ai', text: first }],
      nodes: [],
      thesis: '',
      createdAt: Date.now(),
      lastCheckAt: null
    };
    ui.candidate = null;
    ui.editingNodeId = null;
    ui.selectedNodeId = null;
    ui.showExport = false;
    ui.chatDraft = '';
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
  function wsNode(ws, id) {
    return ws.nodes.find(function (n) { return n.id === id; });
  }
  function wsOrder(ws, type, parentId) {
    const same = ws.nodes.filter(function (n) {
      return n.type === type && (type !== 'evidence' || n.parentId === parentId);
    });
    return same.reduce(function (m, n) { return Math.max(m, n.order || 0); }, 0) + 1;
  }
  function wsCount(ws) {
    return {
      claim: ws.nodes.filter(function (n) { return n.type === 'claim'; }).length,
      reason: ws.nodes.filter(function (n) { return n.type === 'reason'; }).length,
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
    save();
    render();
    toast('已重做');
  }

  /* ---------------- 页面骨架 ---------------- */
  function headerHTML() {
    const ws = ensureWorkshop();
    const c = ws.mode ? wsCount(ws) : { claim: 0, reason: 0, evidence: 0 };
    return (
      '<header class="masthead">' +
      '<div class="masthead-inner">' +
      '<a class="brand" href="#/" aria-label="回到构思台">' +
      '<span class="brand-seal">评</span>' +
      '<span class="brand-text"><span class="brand-kicker">评论员养成计划</span><span class="brand-sub">IDEA WORKSHOP</span></span>' +
      '</a>' +
      '<div class="hud">' +
      '<div class="hud-item"><b>' + c.claim + '</b><span>论点</span></div>' +
      '<div class="hud-item"><b>' + c.reason + '</b><span>论证</span></div>' +
      '<div class="hud-item"><b>' + c.evidence + '</b><span>论据</span></div>' +
      '</div>' +
      themeButtonHTML() +
      '</div>' +
      '</header>'
    );
  }

  function footerHTML() {
    const onAdmin = ui.view === 'admin';
    return (
      '<footer class="site-foot"><span>评论员养成计划 · 构思台</span><span class="foot-right">' +
      '<span>本地规则演示</span>' +
      '<button type="button" class="text-btn" data-action="' + (onAdmin ? 'home' : 'admin') + '">' + (onAdmin ? '返回构思台' : '管理员模式') + '</button>' +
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
    const prevRects = captureCardRects();
    const content = ui.view === 'admin' ? adminHTML() : workshopHTML();
    app.innerHTML = headerHTML() +
      '<main class="main main--full">' + content + '</main>' +
      footerHTML() +
      (ui.showExport && ui.view === 'workshop' ? exportModalHTML() : '');
    if (ui.chatDraft) {
      const input = document.getElementById('chat-input');
      if (input) input.value = ui.chatDraft;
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
    document.body.classList.toggle('has-selection', ui.view === 'workshop' && !!ui.selectedNodeId && !ui.editingNodeId);
    requestAnimationFrame(function () {
      drawLinks();
      positionSelectionBar();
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

  function drawLinks() {
    const board = document.querySelector('.board-panel');
    if (!board) return;
    const canvas = board.querySelector('.mindmap-canvas');
    const svg = board.querySelector('.board-links');
    if (!canvas || !svg) return;
    const br = canvas.getBoundingClientRect();
    const width = canvas.scrollWidth;
    const height = canvas.scrollHeight;
    const paths = [];
    const mobile = window.innerWidth <= 760;
    const point = function (el, side) {
      const r = el.getBoundingClientRect();
      if (side === 'top' || side === 'bottom') {
        return {
          x: r.left - br.left + r.width / 2,
          y: (side === 'bottom' ? r.bottom : r.top) - br.top
        };
      }
      return {
        x: (side === 'right' ? r.right : r.left) - br.left,
        y: r.top - br.top + r.height / 2
      };
    };
    const line = function (a, b, cls) {
      let d;
      if (mobile) {
        const dy = Math.max(14, Math.abs(b.y - a.y) * 0.38);
        d = 'M' + a.x + ' ' + a.y + ' C' + a.x + ' ' + (a.y + dy) + ', ' + b.x + ' ' + (b.y - dy) + ', ' + b.x + ' ' + b.y;
      } else {
        const dx = Math.max(28, Math.abs(b.x - a.x) * 0.42);
        d = 'M' + a.x + ' ' + a.y + ' C' + (a.x + dx) + ' ' + a.y + ', ' + (b.x - dx) + ' ' + b.y + ', ' + b.x + ' ' + b.y;
      }
      paths.push('<path class="' + cls + '" d="' + d + '"/>');
      paths.push('<circle class="' + cls + '-dot" cx="' + b.x + '" cy="' + b.y + '" r="2"/>');
    };
    const claim = canvas.querySelector('.mindmap-root .node-card.type-claim');
    const branches = Array.prototype.slice.call(canvas.querySelectorAll('.mindmap-branch'));
    branches.forEach(function (branch) {
      const reason = branch.querySelector('.branch-reason .node-card.type-reason');
      if (!reason) return;
      if (claim) line(point(claim, mobile ? 'bottom' : 'right'), point(reason, mobile ? 'top' : 'left'), 'link-claim');
      Array.prototype.slice.call(branch.querySelectorAll('.branch-evidence .node-card')).forEach(function (ev) {
        line(point(reason, mobile ? 'bottom' : 'right'), point(ev, mobile ? 'top' : 'left'), 'link-evidence');
      });
    });
    svg.setAttribute('viewBox', '0 0 ' + width + ' ' + height);
    svg.setAttribute('width', width);
    svg.setAttribute('height', height);
    svg.innerHTML = paths.join('');
  }

  /* ---------------- 题目 ---------------- */
  function promptHTML() {
    return (
      '<section class="prompt-card" id="prompt">' +
      '<div class="prompt-head"><span>作文题目</span><small>材料就是材料，重点由你自己找</small></div>' +
      '<p class="prompt-text">' + COURSE.materialHtml + '</p>' +
      '</section>'
    );
  }

  /* ---------------- 构思台 ---------------- */
  function workshopHTML() {
    const ws = ensureWorkshop();
    if (!ws.mode) {
      return (
        '<header class="level-head level-head--simple"><h2 class="level-tag">构思台</h2></header>' +
        '<p class="workshop-deck">' + COURSE.deck + '</p>' +
        promptHTML() +
        modeSelectHTML()
      );
    }
    return (
      '<div class="workshop-titlebar"><h2>构思台</h2><span>' + COURSE.deck + '</span></div>' +
      promptHTML() +
      stepbarHTML(ws) +
      '<div class="workshop-bar">' +
      '<div><span class="mode-badge">' + modeInfo(ws.mode).tag + '</span><b>' + modeInfo(ws.mode).name + '</b></div>' +
      '<div class="workshop-bar-right">' +
      '<span class="workshop-count">论点 ' + wsCount(ws).claim + ' · 论证 ' + wsCount(ws).reason + ' · 论据 ' + wsCount(ws).evidence + '</span>' +
      '<div class="history-tools" aria-label="历史操作">' +
      '<button type="button" class="tool-btn" data-action="undo" title="撤销（⌘Z）" aria-label="撤销"' + (history.length ? '' : ' disabled') + '>↶</button>' +
      '<button type="button" class="tool-btn" data-action="redo" title="重做（⇧⌘Z）" aria-label="重做"' + (future.length ? '' : ' disabled') + '>↷</button>' +
      '</div>' +
      '<button type="button" class="tool-btn" data-action="help" title="操作说明" aria-label="操作说明">?</button>' +
      '<button type="button" class="text-btn" data-action="workshop-reset">重选方式</button>' +
      '</div>' +
      '</div>' +
      '<div class="workshop-actions">' +
      '<button type="button" class="btn btn-primary" data-action="check-structure">检查结构 / 找茬<span class="btn-arrow">→</span></button>' +
      '<button type="button" class="btn btn-ghost" data-action="synthesize">' + (ws.mode === 'ideas-first' ? '汇总成论点' : '查看 / 修改论点') + '</button>' +
      '<button type="button" class="btn btn-ghost" data-action="export">导出写作提纲</button>' +
      '</div>' +
      '<div class="workshop-grid">' + boardHTML(ws) + chatHTML(ws) + '</div>' +
      selectionBarHTML(ws) +
      '<p class="workshop-footnote">点卡片选中，页面底部出现操作条；拖左侧把手移动；双击卡片直接改。所有内容自动保存在本机。</p>' +
      (ui.helpOpen ? helpModalHTML() : '')
    );
  }

  function selectionBarHTML(ws) {
    const node = ui.selectedNodeId ? wsNode(ws, ui.selectedNodeId) : null;
    if (!node || ui.editingNodeId) return '';
    const reasons = wsReasons(ws);
    const typeSelect = '<label class="bar-field"><span>类型</span><select data-action="set-type" data-id="' + node.id + '">' +
      ['claim', 'reason', 'evidence', 'counter', 'other'].map(function (t) {
        return '<option value="' + t + '"' + (node.type === t ? ' selected' : '') + '>' + (window.Workshop.TYPE_LABEL[t] || t) + '</option>';
      }).join('') + '</select></label>';
    const parentSelect = node.type === 'evidence'
      ? '<label class="bar-field"><span>挂到</span><select data-action="set-parent" data-id="' + node.id + '">' +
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
    return (
      '<div class="selection-bar" role="toolbar" aria-label="选中卡片的操作">' +
      '<div class="selection-info"><span class="selection-type">' + (window.Workshop.TYPE_LABEL[node.type] || '想法') + '</span><span class="selection-text">' + esc(node.text) + '</span></div>' +
      '<div class="selection-actions">' + makeClaim + typeSelect + parentSelect + move +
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
      '<li><b>点卡片</b>：选中它，页面底部出现操作条，可以改类型、挂论据、编辑、删除。</li>' +
      '<li><b>拖左侧把手</b>：把想法拖进论证、把论据拖到某条论证下面。拖到目标上会高亮。</li>' +
      '<li><b>双击卡片</b>：直接在卡片里改文字；Esc 取消，⌘/Ctrl + Enter 保存。</li>' +
      '<li><b>拖不动时</b>：用操作条里的“类型 / 挂到”下拉框，效果一样。</li>' +
      '<li><b>撤销</b>：⌘Z / Ctrl+Z；重做：⇧⌘Z / Ctrl+Shift+Z。</li>' +
      '</ul>' +
      '<div class="help-shortcuts"><span><kbd>Tab</kbd> 切换卡片</span><span><kbd>Enter</kbd> 选中</span><span><kbd>E</kbd> 编辑</span><span><kbd>Delete</kbd> 删除</span></div>' +
      '<div class="export-actions"><button type="button" class="btn btn-primary" data-action="close-help">知道了</button></div>' +
      '</div>' +
      '</div>'
    );
  }

  function modeSelectHTML() {
    return (
      '<section class="mode-select">' +
      '<div class="mode-lede"><span>两种开始方式</span><p>没有标准顺序。你习惯先想清楚，还是先说出来再整理？</p></div>' +
      '<div class="mode-grid">' +
      COURSE.modes.map(function (m) {
        return (
          '<button type="button" class="mode-card" data-action="workshop-mode" data-mode="' + m.id + '">' +
          '<span class="mode-num">' + (m.id === 'thesis-first' ? 'A' : 'B') + '</span>' +
          '<h3>' + m.name + '</h3>' +
          '<p>' + m.desc + '</p>' +
          '<span class="mode-flow">' + m.flow + '</span>' +
          '<span class="mode-start">用这种方式开始 →</span>' +
          '</button>'
        );
      }).join('') +
      '</div>' +
      '<div class="landing-features">' +
      '<div><span class="feat-num">01</span><b>左图右聊</b><span>边说边把想法摆成一张图</span></div>' +
      '<div><span class="feat-num">02</span><b>拖拽归类</b><span>论点、论证、论据各就各位</span></div>' +
      '<div><span class="feat-num">03</span><b>一键导出</b><span>带走一份能继续写的提纲</span></div>' +
      '</div>' +
      '<p class="mode-note">助手会自动把每句话标成“论点 / 论证 / 论据 / 质疑”，但最后怎么摆，由你决定。</p>' +
      '</section>'
    );
  }

  function stepbarHTML(ws) {
    const c = wsCount(ws);
    const linked = wsEvidence(ws).some(function (e) {
      return wsReasons(ws).some(function (r) { return r.id === e.parentId; });
    });
    const raw = [
      ws.messages.some(function (m) { return m.role === 'user'; }),
      !!wsClaim(ws),
      c.reason >= 2 && linked,
      !!ws.lastCheckAt
    ];
    let ok = true;
    const done = raw.map(function (v) {
      ok = ok && v;
      return ok;
    });
    const current = done.indexOf(false);
    return (
      '<div class="stepbar" aria-label="构思进度">' +
      COURSE.stages.map(function (s, i) {
        return (
          '<div class="step-item' + (done[i] ? ' is-done' : '') + (i === current ? ' is-current' : '') + '">' +
          '<span class="step-dot">' + (done[i] ? '✓' : i + 1) + '</span>' +
          '<span class="step-body"><b>' + s.name + '</b><small>' + s.hint + '</small></span>' +
          (i < COURSE.stages.length - 1 ? '<span class="step-line"></span>' : '') +
          '</div>'
        );
      }).join('') +
      '</div>'
    );
  }

  /* ---------------- 思路图 ---------------- */
  function boardHTML(ws) {
    const claim = wsClaim(ws);
    const reasons = wsReasons(ws);
    const evidence = wsEvidence(ws);
    const unlinked = evidence.filter(function (e) {
      return !reasons.some(function (r) { return r.id === e.parentId; });
    });
    const counters = ws.nodes.filter(function (n) { return n.type === 'counter'; });
    const others = ws.nodes.filter(function (n) { return n.type === 'other'; });
    const branches = reasons.length
      ? reasons.map(function (r, i) {
          const children = evidence.filter(function (e) { return e.parentId === r.id; }).sort(function (a, b) { return a.order - b.order; });
          return (
            '<div class="mindmap-branch" data-drop="attach" data-reason-id="' + r.id + '">' +
            '<div class="branch-reason">' + nodeCardHTML(r, ws, i + 1) + '</div>' +
            '<div class="branch-evidence">' +
            (children.length ? children.map(function (e) { return nodeCardHTML(e, ws, 0, r); }).join('') : '<div class="branch-drop">把论据拖到这里</div>') +
            '</div>' +
            '</div>'
          );
        }).join('')
      : '<div class="branch-empty">还没有论证。在右边继续聊，或把“想法池”里的卡片拖到这里。</div>';

    return (
      '<section class="board-panel">' +
      '<div class="board-head"><div><b>思路图</b><small>点卡片选中 · 拖左侧把手移动 · 双击直接改</small></div><span class="board-tip">' + (claim ? '论点已就位' : '先找一句中心论点') + '</span></div>' +
      '<div class="mindmap-scroll">' +
      '<div class="mindmap-canvas">' +
      '<svg class="board-links" aria-hidden="true"></svg>' +
      '<div class="mindmap-root" data-drop="claim">' +
      (claim ? nodeCardHTML(claim, ws) : '<div class="claim-empty">在右侧写一句判断，或点“汇总成论点”。</div>') +
      '</div>' +
      '<div class="mindmap-branches" data-drop="reason">' + branches + '</div>' +
      '</div>' +
      '</div>' +
      '<div class="board-trays">' +
      '<div class="board-pool" data-drop="evidence"><div class="pool-head"><span>论据池</span><small>' + unlinked.length + ' 条未归位</small></div>' +
      (unlinked.length ? unlinked.sort(function (a, b) { return a.order - b.order; }).map(function (e) { return nodeCardHTML(e, ws); }).join('') : '<span class="pool-empty">暂时没有待归位的论据</span>') +
      '</div>' +
      '<div class="board-pool" data-drop="counter"><div class="pool-head"><span>质疑 / 反方</span><small>不是必须，但很有用</small></div>' +
      (counters.length ? counters.map(function (n) { return nodeCardHTML(n, ws); }).join('') : '<span class="pool-empty">可以写一句“有人可能会说……”</span>') +
      '</div>' +
      '<div class="board-pool" data-drop="other"><div class="pool-head"><span>想法池</span><small>还没归类的碎片</small></div>' +
      (others.length ? others.map(function (n) { return nodeCardHTML(n, ws); }).join('') : '<span class="pool-empty">零碎想法会先到这里</span>') +
      '</div>' +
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
      ? '<span class="node-suggested">AI 觉得像' + (window.Workshop.TYPE_LABEL[node.suggestedType] || '想法') + '</span>'
      : '';
    const parentLabel = node.type === 'evidence' && parent
      ? '<span class="node-parent">支撑：论证 ' + (wsReasons(ws).findIndex(function (r) { return r.id === parent.id; }) + 1) + '</span>'
      : '';
    const content = editing
      ? '<textarea id="node-edit" class="node-edit" data-id="' + node.id + '" rows="2">' + esc(node.text) + '</textarea>' +
        '<div class="edit-hint">⌘/Ctrl + Enter 保存 · Esc 取消 · 点外面也会保存</div>'
      : '<p class="node-text">' + esc(node.text) + '</p>';
    return (
      '<article class="node-card type-' + node.type + (selected ? ' is-selected' : '') + (editing ? ' is-editing' : '') + '" tabindex="0" data-node-id="' + node.id + '" aria-label="' + esc(typeLabel + '：' + node.text) + '">' +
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
    const chips = ws.mode === 'thesis-first'
      ? ['我认为……', '因为……', '比如……', '有人可能会说……']
      : ['我觉得……', '问题在于……', '比如说……', '但是……'];
    return (
      '<aside class="chat-panel">' +
      '<div class="chat-head"><div><b>AI 构思助手</b><small>本地演示</small></div><span class="chat-mode">' + modeInfo(ws.mode).tag + '</span></div>' +
      '<div class="chat-messages" id="chat-messages">' + ws.messages.map(chatMessageHTML).join('') + '</div>' +
      candidateHTML() +
      '<div class="chat-quick">' + chips.map(function (c) {
        return '<button type="button" class="chat-chip" data-action="chat-chip" data-text="' + esc(c) + '">' + c + '</button>';
      }).join('') + '</div>' +
      '<div class="chat-input"><textarea id="chat-input" rows="2" placeholder="写下你的想法，一句一句来……">' + esc(ui.chatDraft) + '</textarea><button type="button" class="btn btn-primary btn-send" data-action="chat-send">发送</button></div>' +
      '<div class="chat-foot">Enter 发送 · Shift + Enter 换行</div>' +
      '</aside>'
    );
  }

  function chatMessageHTML(m) {
    const report = m.report ? reportHTML(m.report) : '';
    return (
      '<div class="chat-msg ' + (m.role === 'ai' ? 'is-ai' : 'is-user') + '">' +
      '<span class="chat-avatar">' + (m.role === 'ai' ? 'AI' : '我') + '</span>' +
      '<div class="chat-bubble"><p>' + esc(m.text) + '</p>' + report + '</div>' +
      '</div>'
    );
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
      '<div class="report-stats">论点 ' + (report.stats.claim ? '1' : '0') + ' · 论证 ' + report.stats.reasons + ' · 论据 ' + report.stats.evidence + ' · 未归位 ' + report.stats.unlinked + '</div>' +
      '</div>'
    );
  }

  function candidateHTML() {
    if (!ui.candidate) return '';
    return (
      '<div class="candidate-panel">' +
      '<div class="candidate-head"><span>汇总成一句论点</span><small>可以直接改</small></div>' +
      '<textarea id="candidate-text" class="candidate-text">' + esc(ui.candidate.text) + '</textarea>' +
      '<div class="candidate-actions"><button type="button" class="btn btn-primary btn-mini" data-action="adopt-thesis">采用为中心论点</button><button type="button" class="btn btn-ghost btn-mini" data-action="cancel-candidate">再想想</button></div>' +
      '</div>'
    );
  }

  function addChat(ws, role, text, report) {
    ws.messages.push({ id: wsId('m'), role: role, text: text, report: report || null });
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
    pushHistory();
    const claim = wsClaim(ws);
    const type = window.Workshop.classify(text);
    const nodeText = window.Workshop.summarize(text, type);
    const node = {
      id: wsId('n'),
      text: nodeText,
      full: text,
      type: type,
      suggestedType: type,
      parentId: null,
      order: 0,
      createdAt: Date.now()
    };

    if (ws.mode === 'ideas-first' && !claim) {
      node.type = 'other';
      node.suggestedType = type;
    } else if (type === 'claim') {
      if (claim) {
        node.type = 'other';
        node.suggestedType = 'claim';
      } else {
        node.type = 'claim';
        ws.thesis = node.text;
      }
    } else if (type === 'reason') {
      node.type = claim ? 'reason' : 'other';
      node.suggestedType = 'reason';
    } else if (type === 'evidence') {
      node.type = 'evidence';
    } else if (type === 'counter') {
      node.type = 'counter';
    } else {
      node.type = 'other';
    }
    if (node.type === 'reason') node.parentId = claim ? claim.id : null;
    if (node.type === 'claim') node.order = 0;
    else node.order = wsOrder(ws, node.type, node.parentId);

    ws.nodes.push(node);
    ui.selectedNodeId = node.id;
    addChat(ws, 'user', text);
    addChat(ws, 'ai', window.Workshop.replyFor(type, { nodes: ws.nodes, mode: ws.mode, placement: node.type }));
    markDirty(ws);
    ui.candidate = null;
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
    } else if (type === 'evidence') {
      node.type = 'evidence';
      node.parentId = null;
      node.order = wsOrder(ws, 'evidence', null);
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
    pushHistory();
    ui.selectedNodeId = id;
    node.type = 'evidence';
    node.parentId = parentId || null;
    node.order = wsOrder(ws, 'evidence', node.parentId);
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

  function adoptThesis() {
    const ws = ensureWorkshop();
    const area = document.getElementById('candidate-text');
    if (!area) return;
    const text = area.value.trim();
    if (text.length < 8) {
      toast('论点太短了，至少写一句完整的话。');
      return;
    }
    pushHistory();
    let claim = wsClaim(ws);
    if (claim) {
      claim.text = text;
      claim.full = text;
    } else {
      claim = {
        id: wsId('n'),
        text: text,
        full: text,
        type: 'claim',
        suggestedType: 'claim',
        parentId: null,
        order: 0,
        createdAt: Date.now()
      };
      ws.nodes.push(claim);
    }
    ws.thesis = text;
    ui.selectedNodeId = claim.id;
    ui.candidate = null;
    addChat(ws, 'ai', '已采用为中心论点。现在把论证拖到它下面，或者继续在右边补理由。');
    markDirty(ws);
    save();
    ui.scrollChat = true;
    render();
  }

  function synthThesis() {
    const ws = ensureWorkshop();
    if (!ws.messages.some(function (m) { return m.role === 'user'; })) {
      toast('先在右边写几句想法，再来汇总。');
      return;
    }
    ui.candidate = window.Workshop.synthesize(ws);
    render();
    const area = document.getElementById('candidate-text');
    if (area) {
      area.focus();
      area.setSelectionRange(area.value.length, area.value.length);
    }
  }

  function checkStructure() {
    const ws = ensureWorkshop();
    pushHistory();
    const report = window.Workshop.check(ws);
    ws.lastCheckAt = Date.now();
    addChat(ws, 'ai', '结构体检完成：' + report.grade + '。下面是具体问题。', report);
    save();
    ui.scrollReport = true;
    render();
  }

  function openExport() {
    const ws = ensureWorkshop();
    if (!wsClaim(ws)) {
      toast('先有一个中心论点，再导出提纲。');
      return;
    }
    ui.exportText = '《' + COURSE.title + '》构思提纲\n\n' + window.Workshop.exportOutline(ws);
    ui.showExport = true;
    render();
    const area = document.getElementById('export-text');
    if (area) area.focus();
  }

  function closeExport() {
    ui.showExport = false;
    render();
  }

  function exportModalHTML() {
    return (
      '<div class="modal-backdrop" data-action="close-export">' +
      '<div class="export-modal" role="dialog" aria-modal="true" aria-label="写作提纲">' +
      '<div class="export-head"><div><b>写作提纲</b><small>可以继续改，再复制到作文纸上扩写</small></div><button type="button" class="modal-close" data-action="close-export">×</button></div>' +
      '<textarea id="export-text" class="export-text">' + esc(ui.exportText) + '</textarea>' +
      '<div class="export-actions"><button type="button" class="btn btn-primary" data-action="copy-export">复制提纲</button><button type="button" class="btn btn-ghost" data-action="download-export">下载 .md</button><button type="button" class="btn btn-ghost" data-action="close-export">关闭</button></div>' +
      '</div>' +
      '</div>'
    );
  }

  /* ---------------- 管理员总览 ---------------- */
  function adminHTML() {
    const ws = ensureWorkshop();
    const c = ws.mode ? wsCount(ws) : { claim: 0, reason: 0, evidence: 0 };
    const flow = ['选模式', '说想法', '自动归类', '收论点', '搭论证', '检查 / 找茬', '导出提纲'];
    return (
      '<div class="admin-head"><div class="admin-kicker">管理员模式 · 只读总览</div><h2 class="level-tag">构思台框架</h2>' +
      '<p class="admin-lede">这里不是闯关，也不要求一页页写。整个产品只围绕一件事：让学生把零散想法变成一条可检查、可导出的论证链。</p></div>' +
      '<div class="admin-stats">' +
      '<div><b>2</b><span>起步方式</span></div>' +
      '<div><b>5</b><span>卡片类型</span></div>' +
      '<div><b>4</b><span>构思阶段</span></div>' +
      '<div><b>1</b><span>作文题目</span></div>' +
      '<div><b>' + (ws.mode ? (c.claim + c.reason + c.evidence + c.counter + c.other) : '0') + '</b><span>当前卡片</span></div>' +
      '</div>' +
      '<div class="admin-flow">' + flow.map(function (f, i) {
        return '<span class="admin-flow-item">' + f + '</span>' + (i < flow.length - 1 ? '<span class="admin-flow-arrow">→</span>' : '');
      }).join('') + '</div>' +
      '<div class="admin-grid">' +
      '<section class="admin-card"><h3>两种起步方式</h3>' +
      COURSE.modes.map(function (m) { return '<p><b>' + m.tag + ' · ' + m.name + '</b><br>' + m.desc + '</p>'; }).join('') +
      '<p class="admin-muted">两条路最后都落到同一张图：中心论点 → 论证链 → 论据。</p></section>' +
      '<section class="admin-card"><h3>四个阶段</h3><ul>' +
      COURSE.stages.map(function (s, i) { return '<li><b>' + (i + 1) + '. ' + s.name + '</b>：' + s.hint + '</li>'; }).join('') +
      '</ul></section>' +
      '<section class="admin-card"><h3>自动归类规则</h3><ul>' +
      COURSE.classification.map(function (x) { return '<li><b>' + x.label + '</b>：' + x.rule + '</li>'; }).join('') +
      '</ul><p class="admin-muted">这是本地规则，遇到反讽、双重否定或长句可能误判；学生可以用下拉框手动改。</p></section>' +
      '<section class="admin-card"><h3>结构检查看什么</h3><ul>' +
      COURSE.checks.map(function (x) { return '<li>' + x + '</li>'; }).join('') +
      '</ul></section>' +
      '<section class="admin-card admin-card-wide"><h3>交互原则</h3><ul>' +
      '<li>点卡片选中，操作条按需出现；卡片不堆按钮。</li>' +
      '<li>拖把手移动，落点高亮；不拖拽也能用“类型 / 挂到”完成。</li>' +
      '<li>双击就地编辑，⌘Z 撤销，误操作可回退。</li>' +
      '<li>论点—论证—论据横向展开，SVG 曲线减少歧义。</li>' +
      '<li>日间 / 夜间双主题，内置书宋，正文 13–14px。</li>' +
      '</ul></section>' +
      '</div>' +
      '<section class="admin-section"><div class="admin-section-head"><h3>卡片类型</h3><small>自动归类后可以手动改</small></div>' +
      '<div class="admin-table-wrap"><table class="admin-table"><thead><tr><th>类型</th><th>作用</th></tr></thead><tbody>' +
      COURSE.types.map(function (t) { return '<tr><td>' + t.label + '</td><td>' + t.desc + '</td></tr>'; }).join('') +
      '</tbody></table></div></section>' +
      '<section class="admin-section"><div class="admin-section-head"><h3>导出提纲包含什么</h3><small>学生最后拿走的东西</small></div>' +
      '<div class="admin-card"><ul><li>中心论点</li><li>论证链（每条论证下面挂论据）</li><li>质疑 / 反方</li><li>还没归类的想法</li><li>一句话逻辑链</li><li>结构体检结果</li></ul></div></section>' +
      '<div class="admin-actions"><button type="button" class="btn btn-primary" data-action="home">打开构思台</button>' + (ws.mode ? '<span class="admin-muted">当前已有一次构思，打开会接着上次继续。</span>' : '') + '</div>'
    );
  }

  /* ---------------- 交互 ---------------- */
  function selectNode(id) {
    if (ui.selectedNodeId === id) return;
    if (ui.editingNodeId && ui.editingNodeId !== id) saveEdit(ui.editingNodeId);
    ui.selectedNodeId = id;
    render();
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
    const text = edit.value.trim();
    if (!text) {
      toast('卡片不能为空。');
      edit.focus();
      return;
    }
    if (text !== node.text) {
      pushHistory();
      node.text = text;
      node.full = text;
      if (node.type === 'claim') ws.thesis = text;
      markDirty(ws);
      save();
    }
    ui.editingNodeId = null;
    ui.cancelEdit = false;
    render();
  }

  function cancelEdit() {
    ui.cancelEdit = true;
    ui.editingNodeId = null;
    render();
    setTimeout(function () { ui.cancelEdit = false; }, 160);
  }

  function findDropZone(x, y, node) {
    const under = document.elementFromPoint(x, y);
    if (!under) return null;
    let zone = under.closest('[data-drop]');
    if (!zone) return null;
    if (zone.dataset.drop === 'attach' && node.type !== 'evidence') {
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
      attach: '挂到这条论证',
      claim: '设为中心论点',
      reason: '放到论证链',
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

    if (action === 'home') { navigate('#/'); return; }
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
    if (action === 'workshop-mode') { initWorkshop(el.dataset.mode); return; }
    if (action === 'workshop-reset') {
      if (!confirm('重选方式会清空当前聊天和思路图，确定吗？')) return;
      S.workshop = null;
      ui.candidate = null;
      ui.editingNodeId = null;
      ui.selectedNodeId = null;
      ui.chatDraft = '';
      ui.showExport = false;
      history = [];
      future = [];
      save();
      render();
      return;
    }
    if (action === 'reset') {
      if (!confirm('清空本次构思？聊天和思路图都会消失。')) return;
      S.workshop = null;
      ui.candidate = null;
      ui.editingNodeId = null;
      ui.selectedNodeId = null;
      ui.chatDraft = '';
      ui.showExport = false;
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
    if (action === 'synthesize') { synthThesis(); return; }
    if (action === 'adopt-thesis') { adoptThesis(); return; }
    if (action === 'cancel-candidate') { ui.candidate = null; render(); return; }
    if (action === 'export') { openExport(); return; }
    if (action === 'close-export') {
      if (e.target.closest('.export-modal') && !e.target.closest('[data-action="close-export"]')) return;
      closeExport();
      return;
    }
    if (action === 'copy-export') {
      const area = document.getElementById('export-text');
      if (!area) return;
      ui.exportText = area.value;
      const done = function () { toast('提纲已复制。'); };
      if (navigator.clipboard && navigator.clipboard.writeText) {
        navigator.clipboard.writeText(area.value).then(done).catch(function () {
          area.select();
          document.execCommand('copy');
          done();
        });
      } else {
        area.select();
        document.execCommand('copy');
        done();
      }
      return;
    }
    if (action === 'download-export') {
      const area = document.getElementById('export-text');
      if (!area) return;
      ui.exportText = area.value;
      const blob = new Blob([area.value], { type: 'text/markdown;charset=utf-8' });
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
    const el = e.target.closest('[data-action]');
    if (!el) return;
    if (el.dataset.action === 'set-type') setNodeType(el.dataset.id, el.value);
    else if (el.dataset.action === 'set-parent') setNodeParent(el.dataset.id, el.value);
  });

  document.addEventListener('input', function (e) {
    if (!e.target) return;
    if (e.target.id === 'chat-input') ui.chatDraft = e.target.value;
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
      if (ui.helpOpen) { ui.helpOpen = false; render(); return; }
      if (ui.editingNodeId) { cancelEdit(); return; }
      if (ui.selectedNodeId) { ui.selectedNodeId = null; render(); return; }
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

  function route() {
    const hash = location.hash || '';
    ui.showExport = false;
    if (hash === '#/admin') {
      ui.view = 'admin';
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
      drawLinks();
      positionSelectionBar();
    }, 120);
  });
  window.addEventListener('hashchange', route);
  window.addEventListener('beforeunload', save);
  route();
})();
