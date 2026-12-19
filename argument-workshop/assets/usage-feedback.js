/* 使用反馈 · 轻量收集模块（增量，不改动 app.js / workshop.js / feedback*.js 既有闭包）。
 *
 * 定位：学生用完之后，用最少的点按把「哪里顺手 / 哪里卡住 / 什么有用」留下，
 * 不要求写大段文字；同时尽量把记录带回 rdfz.ai 宿主，供后续迭代和项目汇报。
 *
 * 约束（与 AGENTS.md 一致）：
 * - 纯静态前端，无后端、无外部模型调用、无新增依赖；
 * - 记录先落本机 localStorage（键 argument-workshop-usage-feedback-v1）；
 * - 上报走两条与身份模块同一套的宿主通道：postMessage 到同源父窗口、
 *   在 iframe 元素上派发 CustomEvent；宿主未监听时不报错、不影响本机留存；
 * - 教师汇总页只在本机查看 / 导出，不授予平台教师权限。
 *
 * 记录结构：
 * { id, createdAt, view, rating, useful[], stuck[], note, author, identity }
 */
(function () {
  var STORE_KEY = 'argument-workshop-usage-feedback-v1';
  var MAX_RECORDS = 200;

  var RATING = [
    { id: 'easy', label: '顺手' },
    { id: 'ok', label: '一般' },
    { id: 'stuck', label: '卡壳' }
  ];
  var USEFUL = [
    { id: 'workshop', label: '构思台（搭分论证）' },
    { id: 'evidence', label: '联网找论据' },
    { id: 'library', label: '我的论据库' },
    { id: 'coach', label: '教练追问' },
    { id: 'article', label: '文章拆解' },
    { id: 'none', label: '暂时还没用到' }
  ];
  var STUCK = [
    { id: 'start', label: '不知从哪开始' },
    { id: 'evidence', label: '论据找不到' },
    { id: 'reason', label: '分论证不会搭' },
    { id: 'warrant', label: '阐释 / 分析接不上' },
    { id: 'ui', label: '页面操作不顺' },
    { id: 'none', label: '没卡住' }
  ];
  var VIEW_LABEL = {
    home: '首页',
    materials: '素材库',
    topic: '善行银行',
    share: '课前分享',
    workshop: '构思台',
    unknown: '其他'
  };

  /* ---------------- 工具 ---------------- */
  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, function (m) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[m];
    });
  }

  function loadAll() {
    try {
      var raw = localStorage.getItem(STORE_KEY);
      var list = raw ? JSON.parse(raw) : [];
      return Array.isArray(list) ? list : [];
    } catch (err) { return []; }
  }

  function saveAll(list) {
    try { localStorage.setItem(STORE_KEY, JSON.stringify(list.slice(0, MAX_RECORDS))); } catch (err) { /* 容量不足忽略 */ }
  }

  function currentView() {
    try {
      var q = new URLSearchParams(location.search).get('view');
      if (q === 'topic') return 'topic';
      if (q === 'read') return 'materials';
      if (q === 'share') return 'share';
    } catch (err) { /* ignore */ }
    if (location.hash === '#/workshop' || location.hash === '#/admin') return 'workshop';
    if (document.body.classList.contains('site-mode')) return 'home';
    return 'unknown';
  }

  function isTeacher() {
    return !!(window.ArgAuth && window.ArgAuth.isTeacher && window.ArgAuth.isTeacher());
  }

  /* 身份快照：来自 lesson-identity.js 派发的 rdfz:workshop-identity 事件。 */
  var identity = { confirmed: false, student: null };
  window.addEventListener('rdfz:workshop-identity', function (e) {
    var d = e && e.detail;
    if (d) identity = { confirmed: !!d.confirmed, student: d.student == null ? null : d.student };
  });

  /* ---------------- 上报 ---------------- */
  function report(record) {
    /* 1) 同源父窗口 postMessage（与身份模块同源校验一致）。 */
    try {
      if (window.parent && window.parent !== window) {
        window.parent.postMessage({ type: 'rdfz:lesson-feedback', kind: 'usage', payload: record }, location.origin);
      }
    } catch (err) { /* 宿主不可达时忽略 */ }
    /* 2) iframe 元素上的 CustomEvent，供宿主在帧节点上监听。 */
    try {
      var frame = window.frameElement;
      if (frame) {
        frame.dispatchEvent(new CustomEvent('rdfz:lesson-feedback', { detail: record }));
      }
    } catch (err) { /* ignore */ }
  }

  /* ---------------- 面板状态 ---------------- */
  var panel = null;          // overlay 根节点
  var mode = 'form';         // form | review
  var form = { rating: '', useful: [], stuck: [], note: '', author: '', submitted: false };

  function labelOf(list, id) {
    var hit = list.find(function (x) { return x.id === id; });
    return hit ? hit.label : id;
  }

  function toggle(list, id) {
    var i = list.indexOf(id);
    if (i >= 0) list.splice(i, 1); else list.push(id);
  }

  /* ---------------- 表单视图 ---------------- */
  function chipRow(group, list, selected) {
    return group.map(function (opt) {
      var on = selected.indexOf(opt.id) >= 0;
      return '<button type="button" class="ufb-chip' + (on ? ' is-on' : '') + '" data-ufb-chip="' + esc(group === RATING ? 'rating' : group === USEFUL ? 'useful' : 'stuck') + '" data-id="' + esc(opt.id) + '">' + esc(opt.label) + '</button>';
    }).join('');
  }

  function formHTML() {
    if (form.submitted) {
      return (
        '<div class="ufb-thanks">' +
        '<div class="ufb-thanks-mark">✓</div>' +
        '<h3>收到啦，谢谢反馈</h3>' +
        '<p>你的意见会用来调整构思台和论据助手；如果还想补充，可以再点一次。</p>' +
        '<div class="ufb-actions"><button type="button" class="btn btn-ghost" data-ufb-action="close">关闭</button></div>' +
        '</div>'
      );
    }
    return (
      '<header class="ufb-head"><div><span class="ufb-kicker">FEEDBACK</span><h3 class="ufb-title">用得怎么样？</h3></div>' +
      '<button type="button" class="ufb-x" data-ufb-action="close" aria-label="关闭">×</button></header>' +
      '<p class="ufb-lead">点几下就好，不用写长段；一句话建议可选。</p>' +
      '<section class="ufb-group"><h4>这次用下来</h4><div class="ufb-chips">' + chipRow(RATING, RATING, [form.rating]) + '</div></section>' +
      '<section class="ufb-group"><h4>哪些部分对你有用？<span>（可多选）</span></h4><div class="ufb-chips">' + chipRow(USEFUL, USEFUL, form.useful) + '</div></section>' +
      '<section class="ufb-group"><h4>卡在哪？<span>（可多选）</span></h4><div class="ufb-chips">' + chipRow(STUCK, STUCK, form.stuck) + '</div></section>' +
      '<section class="ufb-group"><label class="ufb-field"><span>一句建议（可选，100 字内）</span>' +
      '<textarea id="ufb-note" rows="2" maxlength="100" placeholder="例如：素材再多一点关于坚持的就好了。">' + esc(form.note) + '</textarea></label>' +
      '<label class="ufb-field"><span>署名（可选）</span><input id="ufb-author" type="text" maxlength="20" value="' + esc(form.author) + '" placeholder="例如：刘正东" /></label></section>' +
      '<div class="ufb-actions">' +
      '<button type="button" class="btn btn-ghost" data-ufb-action="close">取消</button>' +
      '<button type="button" class="btn btn-primary" data-ufb-action="submit">提交反馈</button>' +
      '</div>' +
      '<p class="ufb-warn">说明：记录先保存在这台浏览器，并会随页面同步给课程平台；跨同学汇总以平台后台为准。</p>'
    );
  }

  /* ---------------- 教师汇总视图 ---------------- */
  function countBy(list, key) {
    var out = {};
    list.forEach(function (r) {
      var v = r[key] || '—';
      out[v] = (out[v] || 0) + 1;
    });
    return out;
  }

  function reviewHTML() {
    var list = loadAll();
    if (!list.length) {
      return (
        '<header class="ufb-head"><div><span class="ufb-kicker">REVIEW</span><h3 class="ufb-title">使用反馈汇总</h3></div>' +
        '<button type="button" class="ufb-x" data-ufb-action="close" aria-label="关闭">×</button></header>' +
        '<p class="ufb-empty">还没有反馈记录。学生提交后会出现在这里。</p>'
      );
    }
    var ratingCount = countBy(list, 'rating');
    var usefulCount = {};
    var stuckCount = {};
    list.forEach(function (r) {
      (r.useful || []).forEach(function (id) { usefulCount[id] = (usefulCount[id] || 0) + 1; });
      (r.stuck || []).forEach(function (id) { stuckCount[id] = (stuckCount[id] || 0) + 1; });
    });
    var ratingBar = RATING.map(function (r) {
      var n = ratingCount[r.id] || 0;
      return '<span class="ufb-stat-pill">' + esc(r.label) + ' <b>' + n + '</b></span>';
    }).join('');
    function chipCount(count, group) {
      return group.map(function (g) {
        var n = count[g.id] || 0;
        return '<span class="ufb-chip-count">' + esc(g.label) + ' <b>' + n + '</b></span>';
      }).join('');
    }
    var cards = list.map(function (r) {
      var t = new Date(r.createdAt);
      var time = isNaN(t.getTime()) ? '' : t.toLocaleString('zh-CN');
      var rating = RATING.find(function (x) { return x.id === r.rating; });
      var tags = (r.useful || []).map(function (id) { return labelOf(USEFUL, id); })
        .concat((r.stuck || []).map(function (id) { return labelOf(STUCK, id); }));
      return (
        '<article class="ufb-record">' +
        '<header class="ufb-record-head"><b>' + esc(r.author || '未署名') + '</b><span>' + esc(VIEW_LABEL[r.view] || r.view) + ' · ' + esc(time) + '</span></header>' +
        '<div class="ufb-record-tags"><span class="ufb-rating">' + esc(rating ? rating.label : '—') + '</span>' + tags.map(esc).join('') + '</div>' +
        (r.note ? '<p class="ufb-record-note">' + esc(r.note) + '</p>' : '') +
        '</article>'
      );
    }).join('');
    return (
      '<header class="ufb-head"><div><span class="ufb-kicker">REVIEW</span><h3 class="ufb-title">使用反馈汇总（' + list.length + ' 条）</h3></div>' +
      '<button type="button" class="ufb-x" data-ufb-action="close" aria-label="关闭">×</button></header>' +
      '<section class="ufb-stats"><div class="ufb-stat-row">' + ratingBar + '</div>' +
      '<h4>有用项计数</h4><div class="ufb-count-row">' + chipCount(usefulCount, USEFUL) + '</div>' +
      '<h4>卡点计数</h4><div class="ufb-count-row">' + chipCount(stuckCount, STUCK) + '</div></section>' +
      '<div class="ufb-list">' + cards + '</div>' +
      '<div class="ufb-actions">' +
      '<button type="button" class="btn btn-ghost" data-ufb-action="export-md">导出 .md</button>' +
      '<button type="button" class="btn btn-ghost" data-ufb-action="export-json">导出 .json</button>' +
      '<button type="button" class="btn btn-ghost" data-ufb-action="clear">清空本机记录</button>' +
      '</div>'
    );
  }

  /* ---------------- 挂载 / 关闭 ---------------- */
  function mountPanel() {
    if (!panel) {
      panel = document.createElement('div');
      panel.className = 'ufb-overlay';
      panel.dataset.ufbOverlay = '1';
      panel.addEventListener('click', function (e) { if (e.target === panel) closePanel(); });
      document.body.appendChild(panel);
    }
    panel.innerHTML = '<div class="ufb-panel">' + (mode === 'review' ? reviewHTML() : formHTML()) + '</div>';
    panel.classList.add('is-show');
  }

  function closePanel() {
    if (panel) { panel.classList.remove('is-show'); panel.innerHTML = ''; }
  }

  function openForm() {
    mode = 'form';
    form = { rating: '', useful: [], stuck: [], note: '', author: '', submitted: false };
    mountPanel();
  }

  function openReview() {
    if (!isTeacher()) { toast('使用反馈汇总需要教师身份。'); return; }
    mode = 'review';
    mountPanel();
  }

  /* ---------------- 提交 ---------------- */
  function submitForm() {
    if (!form.rating) { toast('先点一下这次用下来的感受。'); return; }
    var note = (document.getElementById('ufb-note') ? document.getElementById('ufb-note').value : form.note).trim();
    var author = (document.getElementById('ufb-author') ? document.getElementById('ufb-author').value : form.author).trim();
    var record = {
      id: 'ufb' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6),
      createdAt: new Date().toISOString(),
      view: currentView(),
      rating: form.rating,
      useful: form.useful.slice(),
      stuck: form.stuck.slice(),
      note: note.slice(0, 100),
      author: author.slice(0, 20),
      identity: identity
    };
    var list = loadAll();
    list.unshift(record);
    saveAll(list);
    report(record);
    form.submitted = true;
    form.note = note;
    form.author = author;
    mountPanel();
    toast('反馈已提交。');
  }

  /* ---------------- 导出 ---------------- */
  function downloadText(filename, text, mime) {
    var blob = new Blob([text], { type: mime || 'text/markdown;charset=utf-8' });
    var a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    setTimeout(function () { URL.revokeObjectURL(a.href); }, 1000);
  }

  function exportMD() {
    var list = loadAll();
    if (!list.length) { toast('还没有记录可导出。'); return; }
    var text = list.map(function (r) {
      var rating = RATING.find(function (x) { return x.id === r.rating; });
      var useful = (r.useful || []).map(function (id) { return labelOf(USEFUL, id); }).join('、');
      var stuck = (r.stuck || []).map(function (id) { return labelOf(STUCK, id); }).join('、');
      return '## ' + (r.author || '未署名') + '（' + (new Date(r.createdAt).toLocaleString('zh-CN')) + '）\n' +
        '- 页面：' + (VIEW_LABEL[r.view] || r.view) + '\n' +
        '- 感受：' + (rating ? rating.label : '—') + '\n' +
        '- 有用项：' + (useful || '—') + '\n' +
        '- 卡点：' + (stuck || '—') + '\n' +
        (r.note ? '- 建议：' + r.note : '');
    }).join('\n\n---\n\n');
    downloadText('使用反馈-' + new Date().toISOString().slice(0, 10) + '.md', text);
  }

  function exportJSON() {
    var list = loadAll();
    if (!list.length) { toast('还没有记录可导出。'); return; }
    downloadText('使用反馈-' + new Date().toISOString().slice(0, 10) + '.json', JSON.stringify(list, null, 2), 'application/json;charset=utf-8');
  }

  /* ---------------- 入口注入 ---------------- */
  function injectEntries() {
    /* 浮动按钮：站点页与构思台都可见。 */
    if (!document.querySelector('[data-ufb-entry="float"]')) {
      var float = document.createElement('button');
      float.type = 'button';
      float.className = 'ufb-float';
      float.dataset.ufbEntry = 'float';
      float.textContent = '使用反馈';
      document.body.appendChild(float);
    }
    /* 构思台页脚：补一个文字入口；教师再补汇总入口。 */
    var foot = document.querySelector('.site-foot .foot-right');
    if (foot) {
      if (!foot.querySelector('[data-ufb-entry="form"]')) {
        var btn = document.createElement('button');
        btn.type = 'button';
        btn.className = 'text-btn ufb-foot-btn';
        btn.dataset.ufbEntry = 'form';
        btn.textContent = '使用反馈';
        foot.insertBefore(btn, foot.firstChild);
      }
      var review = foot.querySelector('[data-ufb-entry="review"]');
      if (isTeacher() && !review) {
        var r = document.createElement('button');
        r.type = 'button';
        r.className = 'text-btn';
        r.dataset.ufbEntry = 'review';
        r.textContent = '反馈汇总';
        foot.insertBefore(r, foot.firstChild);
      } else if (!isTeacher() && review) {
        review.remove();
      }
    }
  }

  /* ---------------- 事件委托 ---------------- */
  document.addEventListener('click', function (e) {
    var entry = e.target.closest('[data-ufb-entry]');
    if (entry) {
      if (entry.dataset.ufbEntry === 'review') openReview();
      else openForm();
      return;
    }
    if (!panel || !panel.contains(e.target)) return;
    var el = e.target.closest('[data-ufb-chip]');
    if (el) {
      var kind = el.dataset.ufbChip;
      var id = el.dataset.id;
      if (kind === 'rating') {
        form.rating = form.rating === id ? '' : id;
      } else if (kind === 'useful') {
        toggle(form.useful, id);
      } else if (kind === 'stuck') {
        toggle(form.stuck, id);
      }
      mountPanel();
      return;
    }
    var action = (e.target.closest('[data-ufb-action]') || {}).dataset;
    if (!action || !action.ufbAction) return;
    var act = action.ufbAction;
    if (act === 'close') closePanel();
    else if (act === 'submit') submitForm();
    else if (act === 'export-md') exportMD();
    else if (act === 'export-json') exportJSON();
    else if (act === 'clear') {
      if (!isTeacher()) return;
      if (!confirm('清空本机全部使用反馈？此操作不可恢复。')) return;
      saveAll([]);
      mountPanel();
      toast('已清空。');
    }
  });

  /* 点击遮罩关闭；Esc 关闭。 */
  document.addEventListener('keydown', function (e) {
    if (e.key === 'Escape') closePanel();
  });

  function toast(msg) {
    var t = document.getElementById('ufb-toast');
    if (!t) {
      t = document.createElement('div');
      t.id = 'ufb-toast';
      t.className = 'toast';
      document.body.appendChild(t);
    }
    t.textContent = msg;
    t.classList.add('is-show');
    clearTimeout(t._timer);
    t._timer = setTimeout(function () { t.classList.remove('is-show'); }, 2400);
  }

  injectEntries();
  setInterval(injectEntries, 1000);

  window.UsageFeedback = {
    KEY: STORE_KEY,
    loadAll: loadAll,
    report: report
  };
})();
