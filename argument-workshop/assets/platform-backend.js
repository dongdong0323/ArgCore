/* ArgCore · rdfz.ai 服务端桥接前端层
 *
 * 职责：
 * 1. 基于 location.pathname 动态推导 API 前缀，兼容原链接、教师短链与 /_teacher/<scope>/。
 * 2. 严格遵守宿主身份协议：启动静默读取 api/session，不自动弹登录；
 *    仅在用户点击「学生登录」或未登录点击提交时派发 rdfz:lesson-identity；
 *    监听同源父窗口 rdfz:lesson-identity-changed 消息，去重后无刷新重读会话并清理旧个人记录。
 * 3. 学生端提供「提交构思」（含我的提交记录）与服务端「使用反馈」弹窗；
 *    无后端（独立静态预览）时自动退回原问卷星入口，不破坏既有行为。
 * 4. 教师入口（api/session 返回 role === 'teacher'）自动挂载「教师管理后台」，
 *    支持查看与筛选使用反馈、构思作业、导出 CSV / Markdown、删除记录及一键预览学生端。
 */
(function () {
  var SURVEY_URL = 'https://v.wjx.cn/vm/mB7dKKS.aspx';

  var RATING_OPTIONS = [
    { id: 'easy', label: '顺手' },
    { id: 'ok', label: '一般' },
    { id: 'stuck', label: '卡壳' }
  ];
  var USEFUL_OPTIONS = [
    { id: 'workshop', label: '构思台（搭分论证）' },
    { id: 'evidence', label: '联网找论据' },
    { id: 'library', label: '我的论据库' },
    { id: 'article', label: '文章拆解' },
    { id: 'materials', label: '素材库' },
    { id: 'none', label: '暂时还没用到' }
  ];
  var STUCK_OPTIONS = [
    { id: 'start', label: '不知从哪开始' },
    { id: 'evidence', label: '论据找不到' },
    { id: 'reason', label: '分论证不会搭' },
    { id: 'warrant', label: '阐释 / 分析接不上' },
    { id: 'ui', label: '页面操作不顺' },
    { id: 'none', label: '没卡住' }
  ];
  var VIEW_LABELS = {
    home: '首页',
    materials: '素材库',
    topic: '善行银行',
    share: '课前分享',
    workshop: '构思台',
    article: '文章拆解',
    admin: '教师设置',
    unknown: '其他'
  };

  function labelFrom(options, id) {
    for (var i = 0; i < options.length; i += 1) {
      if (options[i].id === id) return options[i].label;
    }
    return id || '';
  }

  function esc(value) {
    return String(value == null ? '' : value).replace(/[&<>"']/g, function (ch) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[ch];
    });
  }

  function csvCell(value) {
    var s = String(value == null ? '' : value);
    if (/^[=+\-@\t\r]/.test(s)) s = "'" + s;
    if (/[",\r\n]/.test(s)) return '"' + s.replace(/"/g, '""') + '"';
    return s;
  }

  function formatTime(iso) {
    if (!iso) return '';
    var d = new Date(iso);
    if (isNaN(d.getTime())) return String(iso);
    var pad = function (n) { return n < 10 ? '0' + n : String(n); };
    return d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate()) +
      ' ' + pad(d.getHours()) + ':' + pad(d.getMinutes());
  }

  function apiBase() {
    var p = location.pathname || '/';
    if (p.endsWith('/')) return p;
    if (/\.html?$/i.test(p)) return p.replace(/[^/]+$/, '');
    return p + '/';
  }

  function apiUrl(relPath) {
    return apiBase() + 'api/' + relPath.replace(/^\/+/, '');
  }

  function canonical(value) {
    if (Array.isArray(value)) return value.map(canonical);
    if (value && typeof value === 'object') {
      var out = {};
      Object.keys(value).sort().forEach(function (key) {
        out[key] = canonical(value[key]);
      });
      return out;
    }
    return value;
  }

  function toast(msg) {
    var el = document.getElementById('ptb-toast');
    if (!el) {
      el = document.createElement('div');
      el.id = 'ptb-toast';
      el.className = 'toast';
      el.setAttribute('role', 'status');
      document.body.appendChild(el);
    }
    el.textContent = msg;
    el.classList.add('is-show');
    clearTimeout(el._timer);
    el._timer = setTimeout(function () { el.classList.remove('is-show'); }, 2600);
  }

  function copyText(text, onOk) {
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(text).then(function () {
        if (onOk) onOk();
        else toast('已复制到剪贴板。');
      }).catch(function () {
        window.prompt('请手动复制以下内容：', text);
      });
    } else {
      window.prompt('请手动复制以下内容：', text);
    }
  }

  function downloadFile(filename, content, mime) {
    var blob = new Blob([content], { type: mime });
    var url = URL.createObjectURL(blob);
    var a = document.createElement('a');
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    setTimeout(function () { URL.revokeObjectURL(url); }, 1000);
  }

  function currentViewKey() {
    try {
      var q = new URLSearchParams(location.search).get('view');
      if (q === 'topic') return 'topic';
      if (q === 'read') return 'materials';
      if (q === 'share') return 'share';
    } catch (_) { /* ignore */ }
    if (location.hash === '#/article') return 'article';
    if (location.hash === '#/admin') return 'admin';
    if (location.hash === '#/workshop') return 'workshop';
    if (document.body.classList.contains('site-mode')) return 'home';
    return 'workshop';
  }

  function getWorkshop() {
    try {
      var raw = localStorage.getItem('commentator-workshop-v2') || localStorage.getItem('commentator-academy-v1');
      if (!raw) return null;
      var parsed = JSON.parse(raw);
      return parsed && parsed.workshop ? parsed.workshop : null;
    } catch (_) {
      return null;
    }
  }

  function formatOutline(ws) {
    if (!ws) return '';
    if (window.Workshop && typeof window.Workshop.exportOutline === 'function') {
      try {
        var text = window.Workshop.exportOutline(ws);
        if (text && text.trim()) return '议论文构思提纲\n\n' + text.trim();
      } catch (_) { /* fallback below */ }
    }
    var lines = [];
    if (ws.title) lines.push('题目：' + ws.title);
    var nodes = Array.isArray(ws.nodes) ? ws.nodes : [];
    nodes.forEach(function (n) {
      if (!n || !n.text) return;
      var label = { claim: '中心论点', reason: '分论点', evidence: '论据', warrant: '阐释', analysis: '分析', counter: '质疑' }[n.type] || n.type;
      lines.push(label + '：' + n.text);
    });
    return lines.join('\n');
  }

  function studentDisplay(s) {
    if (!s) return '未登录';
    var name = s.name || s.studentName || (s.kind === 'guest' || s.studentKind === 'guest' ? '访客' : '学生');
    var cls = s.className ? ' · ' + s.className : '';
    return name + cls;
  }

  /* ---------------- 状态 ---------------- */
  var state = {
    hosted: false,
    sessionLoaded: false,
    mode: null,
    role: 'anonymous',
    student: null,
    teacher: null,
    generation: 0,
    sessionAbort: null,
    recordsAbort: null,
    teacherAbort: null,
    lastSnapshot: undefined,
    myRecords: null,
    myRecordsLoading: false,
    myRecordsError: '',
    // modals
    modal: null, // 'feedback' | 'submit' | 'outline' | null
    fbDraft: { rating: 'easy', useful: [], stuck: [], note: '' },
    fbDone: false,
    fbError: '',
    fbBusy: false,
    subNote: '',
    subError: '',
    subDone: false,
    subBusy: false,
    subShowHistory: false,
    // teacher dashboard
    previewStudent: false,
    teacherTab: 'feedback', // 'feedback' | 'submissions'
    teacherLoading: false,
    teacherError: '',
    teacherData: null,
    filterRating: 'all',
    filterQuery: '',
    selectedSubmission: null
  };

  function requestLogin() {
    if (window.frameElement) {
      window.frameElement.dispatchEvent(new CustomEvent('rdfz:lesson-identity', { bubbles: true }));
    } else {
      toast('请在 rdfz.ai 平台页面中打开以使用学生登录。');
    }
  }

  function abortReq(controller) {
    if (controller) {
      try { controller.abort(); } catch (_) { /* ignore */ }
    }
  }

  function fetchJson(relPath, options, signal) {
    var init = Object.assign({ credentials: 'same-origin', cache: 'no-store' }, options || {});
    if (signal) init.signal = signal;
    return fetch(apiUrl(relPath), init).then(function (res) {
      return res.text().then(function (text) {
        var data = null;
        try { data = text ? JSON.parse(text) : null; } catch (_) { data = null; }
        if (!res.ok) {
          var err = new Error((data && data.message) || ('HTTP ' + res.status));
          err.status = res.status;
          err.code = data && data.error;
          throw err;
        }
        return data;
      });
    });
  }

  function loadSession() {
    var gen = ++state.generation;
    abortReq(state.sessionAbort);
    abortReq(state.recordsAbort);
    state.sessionAbort = new AbortController();
    state.myRecords = null;
    state.myRecordsError = '';
    return fetchJson('session', { method: 'GET' }, state.sessionAbort.signal).then(function (data) {
      if (gen !== state.generation) return;
      if (!data || data.ok !== true) throw new Error('invalid_session');
      state.hosted = true;
      state.sessionLoaded = true;
      state.mode = data.mode || null;
      state.role = data.role || 'anonymous';
      state.student = data.student || null;
      state.teacher = data.teacher || null;
      syncFooterEntries();
      syncFloatEntry();
      if (state.role === 'teacher') {
        document.documentElement.classList.add('ptb-is-teacher');
        renderTeacherDashboard();
        if (!state.teacherData && !state.teacherLoading) loadTeacherOverview();
      } else {
        document.documentElement.classList.remove('ptb-is-teacher');
        removeTeacherDashboard();
        if (state.modal === 'submit' && state.student && state.subShowHistory) loadMyRecords();
        if (state.modal) renderModal();
      }
      window.dispatchEvent(new CustomEvent('argcore:session', {
        detail: { hosted: state.hosted, role: state.role, student: state.student, teacher: state.teacher }
      }));
    }).catch(function (err) {
      if (gen !== state.generation || (err && err.name === 'AbortError')) return;
      state.hosted = false;
      state.sessionLoaded = true;
      state.role = 'anonymous';
      state.student = null;
      state.teacher = null;
    });
  }

  function loadMyRecords() {
    if (!state.hosted || !state.student) return;
    var gen = state.generation;
    abortReq(state.recordsAbort);
    state.recordsAbort = new AbortController();
    state.myRecordsLoading = true;
    state.myRecordsError = '';
    renderModal();
    fetchJson('my-records', { method: 'GET' }, state.recordsAbort.signal).then(function (data) {
      if (gen !== state.generation) return;
      state.myRecords = data;
      state.myRecordsLoading = false;
      if (state.modal === 'submit') renderModal();
    }).catch(function (err) {
      if (gen !== state.generation || (err && err.name === 'AbortError')) return;
      state.myRecordsLoading = false;
      state.myRecordsError = err.message || '加载失败';
      if (state.modal === 'submit') renderModal();
    });
  }

  function loadTeacherOverview() {
    if (!state.hosted || state.role !== 'teacher') return;
    abortReq(state.teacherAbort);
    state.teacherAbort = new AbortController();
    state.teacherLoading = true;
    state.teacherError = '';
    renderTeacherDashboard();
    fetchJson('teacher/overview', { method: 'GET' }, state.teacherAbort.signal).then(function (data) {
      state.teacherData = data;
      state.teacherLoading = false;
      state.teacherError = '';
      renderTeacherDashboard();
    }).catch(function (err) {
      if (err && err.name === 'AbortError') return;
      state.teacherLoading = false;
      state.teacherError = err.message || '读取后台数据失败';
      renderTeacherDashboard();
    });
  }

  /* ---------------- 宿主身份消息监听（同源 + 去重） ---------------- */
  window.addEventListener('message', function (event) {
    if (event.source !== window.parent || event.origin !== location.origin) return;
    var data = event.data;
    if (!data || data.type !== 'rdfz:lesson-identity-changed') return;
    var snap = JSON.stringify(canonical(data.student == null ? null : data.student));
    if (snap === state.lastSnapshot) return;
    state.lastSnapshot = snap;
    state.myRecords = null;
    loadSession();
  });

  /* ---------------- 学生页脚与悬浮入口 ---------------- */
  function syncFloatEntry() {
    if (!state.hosted || state.role === 'teacher') return;
    var float = document.querySelector('[data-ufb-entry="float"]');
    if (!float) {
      float = document.createElement('button');
      float.type = 'button';
      float.className = 'ufb-float';
      float.dataset.ufbEntry = 'float';
      float.textContent = '使用反馈';
      float.title = '提交使用反馈到教师后台';
      document.body.appendChild(float);
    } else if (float.tagName !== 'BUTTON') {
      var btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'ufb-float';
      btn.dataset.ufbEntry = 'float';
      btn.textContent = '使用反馈';
      btn.title = '提交使用反馈到教师后台';
      float.replaceWith(btn);
    }
  }

  function syncFooterEntries() {
    if (!state.hosted || state.role === 'teacher') return;
    var foot = document.querySelector('.site-foot .foot-right');
    if (!foot) return;

    // 使用反馈 button
    var fbFoot = foot.querySelector('[data-ufb-entry="foot"]');
    if (!fbFoot) {
      fbFoot = document.createElement('button');
      fbFoot.type = 'button';
      fbFoot.className = 'text-btn ufb-foot-btn';
      fbFoot.dataset.ufbEntry = 'foot';
      fbFoot.textContent = '使用反馈';
      foot.insertBefore(fbFoot, foot.firstChild);
    } else if (fbFoot.tagName !== 'BUTTON') {
      var fbBtn = document.createElement('button');
      fbBtn.type = 'button';
      fbBtn.className = 'text-btn ufb-foot-btn';
      fbBtn.dataset.ufbEntry = 'foot';
      fbBtn.textContent = '使用反馈';
      fbFoot.replaceWith(fbBtn);
    }

    // 提交构思 button
    if (!foot.querySelector('[data-ptb-action="open-submit"]')) {
      var subBtn = document.createElement('button');
      subBtn.type = 'button';
      subBtn.className = 'text-btn ptb-foot-btn';
      subBtn.dataset.ptbAction = 'open-submit';
      subBtn.textContent = '提交构思';
      var anchor = foot.querySelector('[data-ufb-entry="foot"]');
      if (anchor && anchor.nextSibling) foot.insertBefore(subBtn, anchor.nextSibling);
      else foot.insertBefore(subBtn, foot.firstChild);
    }

    // 身份入口 button
    var idBtn = foot.querySelector('[data-ptb-action="login"]');
    var idLabel = state.student ? studentDisplay(state.student) : '学生登录';
    if (!idBtn) {
      idBtn = document.createElement('button');
      idBtn.type = 'button';
      idBtn.className = 'text-btn ptb-id-btn';
      idBtn.dataset.ptbAction = 'login';
      idBtn.textContent = idLabel;
      idBtn.title = state.student ? '点击切换学生身份' : '登录以保存反馈与提交构思';
      foot.insertBefore(idBtn, foot.firstChild);
    } else {
      idBtn.textContent = idLabel;
      idBtn.classList.toggle('is-logged-in', !!state.student);
      idBtn.title = state.student ? '点击切换学生身份' : '登录以保存反馈与提交构思';
    }
  }

  /* ---------------- 弹窗（反馈 / 提交构思 / 查看提纲） ---------------- */
  function ensureModalRoot() {
    var root = document.getElementById('ptb-modal-root');
    if (!root) {
      root = document.createElement('div');
      root.id = 'ptb-modal-root';
      root.className = 'ptb-overlay';
      root.setAttribute('role', 'dialog');
      root.setAttribute('aria-modal', 'true');
      document.body.appendChild(root);
    }
    return root;
  }

  function closeModal() {
    state.modal = null;
    state.selectedSubmission = null;
    var root = document.getElementById('ptb-modal-root');
    if (root) {
      root.classList.remove('is-show');
      root.innerHTML = '';
    }
  }

  function identityBarHTML(hint) {
    if (state.student) {
      return '<div class="ptb-id-bar is-ok">' +
        '<span>当前身份：<b>' + esc(studentDisplay(state.student)) + '</b></span>' +
        '<button type="button" class="ptb-link-btn" data-ptb-action="login">切换身份</button>' +
      '</div>';
    }
    return '<div class="ptb-id-bar">' +
      '<span>' + esc(hint || '当前未登录：本地草稿仅存当前浏览器，登录后可提交到教师后台。') + '</span>' +
      '<button type="button" class="ptb-btn ptb-btn--gold" data-ptb-action="login">学生登录</button>' +
    '</div>';
  }

  function renderFeedbackModal() {
    var d = state.fbDraft;
    if (state.fbDone) {
      return '<div class="ptb-panel">' +
        '<div class="ptb-head"><div><span class="ptb-kicker">FEEDBACK</span><h3 class="ptb-title">已收到你的反馈</h3></div>' +
        '<button type="button" class="ptb-x" data-ptb-action="close-modal" aria-label="关闭">×</button></div>' +
        '<div class="ptb-thanks"><div class="ptb-thanks-mark">✓</div><p>感谢反馈！你的评价已保存至教师管理后台，便于持续改进 ArgCore。</p></div>' +
        '<div class="ptb-actions"><button type="button" class="ptb-btn ptb-btn--primary" data-ptb-action="close-modal">完成</button></div>' +
      '</div>';
    }
    var chipGroup = function (title, sub, key, options) {
      var list = d[key] || [];
      return '<div class="ptb-group"><h4>' + title + (sub ? ' <span>' + sub + '</span>' : '') + '</h4>' +
        '<div class="ptb-chips">' + options.map(function (o) {
          var active = list.indexOf(o.id) !== -1;
          return '<button type="button" class="ptb-chip' + (active ? ' is-on' : '') + '" data-ptb-toggle="' + key + '" data-value="' + esc(o.id) + '">' + esc(o.label) + '</button>';
        }).join('') + '</div></div>';
    };
    return '<div class="ptb-panel">' +
      '<div class="ptb-head"><div><span class="ptb-kicker">FEEDBACK</span><h3 class="ptb-title">使用反馈</h3></div>' +
      '<button type="button" class="ptb-x" data-ptb-action="close-modal" aria-label="关闭">×</button></div>' +
      '<p class="ptb-lead">点选即可提交，结果直接进入教师管理后台。</p>' +
      identityBarHTML('请先登录再提交反馈，以便老师汇总与跟进。') +
      '<div class="ptb-group"><h4>整体使用体验</h4><div class="ptb-chips">' +
      RATING_OPTIONS.map(function (o) {
        return '<button type="button" class="ptb-chip' + (d.rating === o.id ? ' is-on' : '') + '" data-ptb-rating="' + esc(o.id) + '">' + esc(o.label) + '</button>';
      }).join('') + '</div></div>' +
      chipGroup('觉得有用的功能', '（可多选）', 'useful', USEFUL_OPTIONS) +
      chipGroup('哪里卡壳了', '（可多选）', 'stuck', STUCK_OPTIONS) +
      '<label class="ptb-field"><span>补充说明（可选，500 字以内）</span>' +
      '<textarea id="ptb-fb-note" rows="3" maxlength="500" placeholder="例如：哪一步最难懂，或者希望增加什么功能…">' + esc(d.note) + '</textarea></label>' +
      (state.fbError ? '<p class="ptb-error">' + esc(state.fbError) + '</p>' : '') +
      '<div class="ptb-actions">' +
      '<button type="button" class="ptb-btn ptb-btn--ghost" data-ptb-action="close-modal">取消</button>' +
      '<button type="button" class="ptb-btn ptb-btn--primary" data-ptb-action="submit-feedback"' + (state.fbBusy ? ' disabled' : '') + '>' + (state.fbBusy ? '提交中…' : '提交反馈') + '</button>' +
      '</div></div>';
  }

  function renderSubmitModal() {
    var ws = getWorkshop();
    var nodes = ws && Array.isArray(ws.nodes) ? ws.nodes : [];
    var claimNode = nodes.find(function (n) { return n && n.type === 'claim'; });
    var reasonCount = nodes.filter(function (n) { return n && n.type === 'reason'; }).length;
    var evidenceCount = nodes.filter(function (n) { return n && n.type === 'evidence'; }).length;
    var outline = formatOutline(ws);

    var historyHTML = '';
    if (state.subShowHistory) {
      if (!state.student) {
        historyHTML = '<div class="ptb-history"><p class="ptb-empty">登录后可查看你的提交记录。</p></div>';
      } else if (state.myRecordsLoading) {
        historyHTML = '<div class="ptb-history"><p class="ptb-empty">正在读取提交记录…</p></div>';
      } else if (state.myRecordsError) {
        historyHTML = '<div class="ptb-history"><p class="ptb-error">' + esc(state.myRecordsError) + '</p></div>';
      } else {
        var subs = (state.myRecords && state.myRecords.submissions) || [];
        historyHTML = '<div class="ptb-history">' + (subs.length ? subs.map(function (r) {
          return '<div class="ptb-hist-item"><div><b>' + esc(r.title || r.claim || '未命名构思') + '</b><span>' + esc(formatTime(r.createdAt)) + '</span></div>' +
            '<p>' + esc(r.note || ('卡片 ' + (r.nodeCount || 0) + ' 张 · 分论点 ' + (r.reasonCount || 0) + ' · 论据 ' + (r.evidenceCount || 0))) + '</p></div>';
        }).join('') : '<p class="ptb-empty">还没有提交记录。</p>') + '</div>';
      }
    }

    return '<div class="ptb-panel ptb-panel--wide">' +
      '<div class="ptb-head"><div><span class="ptb-kicker">SUBMISSION</span><h3 class="ptb-title">提交构思</h3></div>' +
      '<button type="button" class="ptb-x" data-ptb-action="close-modal" aria-label="关闭">×</button></div>' +
      '<p class="ptb-lead">把当前构思台中的题目、论点卡片和提纲提交到教师管理后台。</p>' +
      identityBarHTML('匿名草稿仅保存在本机浏览器，不自动认领；请先登录再提交给老师。') +
      '<div class="ptb-summary">' +
        '<div class="ptb-summary-item"><b>' + esc((ws && ws.title) || '（未拟题目）') + '</b><span>题目</span></div>' +
        '<div class="ptb-summary-item"><b>' + esc(claimNode ? claimNode.text.slice(0, 36) : '（未写中心论点）') + '</b><span>中心论点</span></div>' +
        '<div class="ptb-summary-item"><b>' + reasonCount + ' / ' + evidenceCount + '</b><span>分论点 / 论据</span></div>' +
      '</div>' +
      '<details class="ptb-outline-preview"><summary>预览将要提交的提纲（' + outline.length + ' 字）</summary><pre>' + esc(outline || '（当前构思台还没有内容）') + '</pre></details>' +
      '<label class="ptb-field"><span>给老师的留言或疑问（可选，500 字以内）</span>' +
      '<textarea id="ptb-sub-note" rows="3" maxlength="500" placeholder="例如：第二个分论点和材料的衔接还不确定，请老师指点…">' + esc(state.subNote) + '</textarea></label>' +
      (state.subDone ? '<p class="ptb-ok">已成功提交给老师！你可以在下方「我的提交记录」中确认。</p>' : '') +
      (state.subError ? '<p class="ptb-error">' + esc(state.subError) + '</p>' : '') +
      '<div class="ptb-actions ptb-actions--spread">' +
        '<div class="ptb-actions-left">' +
          '<button type="button" class="ptb-btn ptb-btn--ghost" data-ptb-action="copy-outline">复制提纲</button>' +
          '<button type="button" class="ptb-btn ptb-btn--ghost" data-ptb-action="toggle-history">' + (state.subShowHistory ? '收起记录' : '我的提交记录') + '</button>' +
        '</div>' +
        '<div class="ptb-actions-right">' +
          '<button type="button" class="ptb-btn ptb-btn--ghost" data-ptb-action="close-modal">关闭</button>' +
          '<button type="button" class="ptb-btn ptb-btn--primary" data-ptb-action="submit-outline"' + (state.subBusy ? ' disabled' : '') + '>' + (state.subBusy ? '提交中…' : '提交给老师') + '</button>' +
        '</div>' +
      '</div>' +
      historyHTML +
    '</div>';
  }

  function renderOutlineModal() {
    var r = state.selectedSubmission;
    if (!r) return '';
    return '<div class="ptb-panel ptb-panel--wide">' +
      '<div class="ptb-head"><div><span class="ptb-kicker">SUBMISSION DETAIL</span><h3 class="ptb-title">' + esc(r.studentName || '未命名学生') + (r.className ? ' · ' + esc(r.className) : '') + '</h3></div>' +
      '<button type="button" class="ptb-x" data-ptb-action="close-modal" aria-label="关闭">×</button></div>' +
      '<p class="ptb-lead">提交时间：' + esc(formatTime(r.createdAt)) + (r.studentNumber ? ' · 学号：' + esc(r.studentNumber) : '') + (r.studentKind === 'guest' ? ' · 访客' : '') + '</p>' +
      '<div class="ptb-summary">' +
        '<div class="ptb-summary-item"><b>' + esc(r.title || '（未拟题目）') + '</b><span>题目</span></div>' +
        '<div class="ptb-summary-item"><b>' + (r.reasonCount || 0) + ' / ' + (r.evidenceCount || 0) + ' / ' + (r.nodeCount || 0) + '</b><span>分论点 / 论据 / 总卡片</span></div>' +
      '</div>' +
      (r.claim ? '<div class="ptb-detail-block"><h4>中心论点</h4><p>' + esc(r.claim) + '</p></div>' : '') +
      (r.note ? '<div class="ptb-detail-block"><h4>学生留言</h4><p>' + esc(r.note) + '</p></div>' : '') +
      '<div class="ptb-detail-block"><h4>完整提纲</h4><pre>' + esc(r.outline || '（无提纲文本）') + '</pre></div>' +
      (r.material ? '<details class="ptb-outline-preview"><summary>查看原始材料（' + r.material.length + ' 字）</summary><pre>' + esc(r.material) + '</pre></details>' : '') +
      '<div class="ptb-actions">' +
        '<button type="button" class="ptb-btn ptb-btn--ghost" data-ptb-action="copy-detail-outline">复制提纲</button>' +
        '<button type="button" class="ptb-btn ptb-btn--primary" data-ptb-action="close-modal">关闭</button>' +
      '</div></div>';
  }

  function renderModal() {
    if (!state.modal) return;
    var root = ensureModalRoot();
    if (state.modal === 'feedback') root.innerHTML = renderFeedbackModal();
    else if (state.modal === 'submit') root.innerHTML = renderSubmitModal();
    else if (state.modal === 'outline') root.innerHTML = renderOutlineModal();
    root.classList.add('is-show');
  }

  /* ---------------- 教师管理后台 ---------------- */
  function removeTeacherDashboard() {
    var dash = document.getElementById('arg-teacher-dashboard');
    if (dash) dash.remove();
    var bar = document.getElementById('ptb-preview-bar');
    if (bar) bar.remove();
  }

  function filteredList(items, type) {
    var q = (state.filterQuery || '').trim().toLowerCase();
    return (items || []).filter(function (item) {
      if (!item) return false;
      if (type === 'feedback' && state.filterRating !== 'all' && item.rating !== state.filterRating) {
        return false;
      }
      if (!q) return true;
      var hay = type === 'feedback'
        ? [item.studentName, item.className, item.studentNumber, item.note, item.view].join(' ')
        : [item.studentName, item.className, item.studentNumber, item.title, item.claim, item.note, item.outline].join(' ');
      return hay.toLowerCase().indexOf(q) !== -1;
    });
  }

  function scopeLabel() {
    if (state.mode === 'shared') return '全校共享数据';
    var classes = state.teacher && Array.isArray(state.teacher.classes) ? state.teacher.classes : [];
    if (classes.length) return classes.map(function (c) { return c.name || c.id; }).join('、');
    return '班级数据';
  }

  function renderTagCounts(counts, options) {
    var keys = Object.keys(counts || {}).sort(function (a, b) { return counts[b] - counts[a]; });
    if (!keys.length) return '<span class="ptb-muted">暂无统计数据</span>';
    return keys.map(function (k) {
      return '<span class="ptb-stat-chip">' + esc(labelFrom(options, k)) + ' <b>' + counts[k] + '</b></span>';
    }).join('');
  }

  function renderTeacherDashboard() {
    if (state.role !== 'teacher') return;

    var bar = document.getElementById('ptb-preview-bar');
    var dash = document.getElementById('arg-teacher-dashboard');

    if (state.previewStudent) {
      if (dash) dash.style.display = 'none';
      if (!bar) {
        bar = document.createElement('div');
        bar.id = 'ptb-preview-bar';
        bar.className = 'ptb-preview-bar';
        bar.innerHTML = '<span>当前正在预览学生端界面</span><button type="button" class="ptb-btn ptb-btn--gold" data-ptb-action="exit-preview">返回管理后台</button>';
        document.body.appendChild(bar);
      }
      return;
    }

    if (bar) bar.remove();
    if (!dash) {
      dash = document.createElement('div');
      dash.id = 'arg-teacher-dashboard';
      dash.className = 'ptb-dash';
      document.body.appendChild(dash);
    }
    dash.style.display = '';

    var data = state.teacherData;
    var stats = (data && data.stats) || {
      feedbackTotal: 0, feedbackStudents: 0,
      ratingCounts: { easy: 0, ok: 0, stuck: 0 },
      usefulCounts: {}, stuckCounts: {},
      submissionTotal: 0, submissionStudents: 0
    };
    var fbItems = filteredList(data && data.feedback, 'feedback');
    var subItems = filteredList(data && data.submissions, 'submissions');

    var bodyHTML = '';
    if (state.teacherLoading && !data) {
      bodyHTML = '<div class="ptb-state-card">正在读取教师后台数据…</div>';
    } else if (state.teacherError && !data) {
      bodyHTML = '<div class="ptb-state-card ptb-state-card--err"><p>' + esc(state.teacherError) + '</p><button type="button" class="ptb-btn ptb-btn--primary" data-ptb-action="refresh-teacher">重试</button></div>';
    } else if (state.teacherTab === 'feedback') {
      bodyHTML =
        '<div class="ptb-tag-summary">' +
          '<div><span class="ptb-tag-label">高频有用</span>' + renderTagCounts(stats.usefulCounts, USEFUL_OPTIONS) + '</div>' +
          '<div><span class="ptb-tag-label">高频卡壳</span>' + renderTagCounts(stats.stuckCounts, STUCK_OPTIONS) + '</div>' +
        '</div>' +
        '<div class="ptb-toolbar">' +
          '<div class="ptb-filter-pills">' +
            [['all', '全部'], ['easy', '顺手'], ['ok', '一般'], ['stuck', '卡壳']].map(function (p) {
              return '<button type="button" class="ptb-pill' + (state.filterRating === p[0] ? ' is-on' : '') + '" data-ptb-filter-rating="' + p[0] + '">' + p[1] + '</button>';
            }).join('') +
          '</div>' +
          '<input type="search" class="ptb-search" data-ptb-search placeholder="搜索姓名、班级、补充说明…" value="' + esc(state.filterQuery) + '" />' +
        '</div>' +
        (fbItems.length
          ? '<div class="ptb-table-wrap"><table class="ptb-table"><thead><tr>' +
              '<th>提交时间</th><th>学生 / 班级</th><th>体验评价</th><th>觉得有用</th><th>卡壳点</th><th>页面</th><th>补充说明</th><th>操作</th>' +
            '</tr></thead><tbody>' + fbItems.map(function (r) {
              var ratingLabel = labelFrom(RATING_OPTIONS, r.rating);
              var clsBadge = r.studentKind === 'guest' ? '访客' : (r.className || '—');
              var usefulTxt = (r.useful || []).map(function (id) { return labelFrom(USEFUL_OPTIONS, id); }).join('、') || '—';
              var stuckTxt = (r.stuck || []).map(function (id) { return labelFrom(STUCK_OPTIONS, id); }).join('、') || '—';
              return '<tr>' +
                '<td class="ptb-td-time">' + esc(formatTime(r.createdAt)) + '</td>' +
                '<td><b>' + esc(r.studentName || '未命名') + '</b><div class="ptb-sub">' + esc(clsBadge) + (r.studentNumber ? ' · ' + esc(r.studentNumber) : '') + '</div></td>' +
                '<td><span class="ptb-badge ptb-badge--' + esc(r.rating) + '">' + esc(ratingLabel) + '</span></td>' +
                '<td>' + esc(usefulTxt) + '</td>' +
                '<td>' + esc(stuckTxt) + '</td>' +
                '<td>' + esc(VIEW_LABELS[r.view] || r.view || '—') + '</td>' +
                '<td class="ptb-td-note">' + esc(r.note || '—') + '</td>' +
                '<td><button type="button" class="ptb-link-btn ptb-link-btn--danger" data-ptb-delete="feedback" data-id="' + esc(r.id) + '">删除</button></td>' +
              '</tr>';
            }).join('') + '</tbody></table></div>'
          : '<div class="ptb-state-card">暂无使用反馈记录。学生在前端点击「使用反馈」并提交后会实时汇总到这里。</div>');
    } else {
      bodyHTML =
        '<div class="ptb-toolbar">' +
          '<span class="ptb-muted">共显示 ' + subItems.length + ' 条构思作业</span>' +
          '<input type="search" class="ptb-search" data-ptb-search placeholder="搜索姓名、班级、题目、论点、留言…" value="' + esc(state.filterQuery) + '" />' +
        '</div>' +
        (subItems.length
          ? '<div class="ptb-table-wrap"><table class="ptb-table"><thead><tr>' +
              '<th>提交时间</th><th>学生 / 班级</th><th>题目与中心论点</th><th>分论点 / 论据</th><th>留言</th><th>操作</th>' +
            '</tr></thead><tbody>' + subItems.map(function (r) {
              var clsBadge = r.studentKind === 'guest' ? '访客' : (r.className || '—');
              return '<tr>' +
                '<td class="ptb-td-time">' + esc(formatTime(r.createdAt)) + '</td>' +
                '<td><b>' + esc(r.studentName || '未命名') + '</b><div class="ptb-sub">' + esc(clsBadge) + (r.studentNumber ? ' · ' + esc(r.studentNumber) : '') + '</div></td>' +
                '<td class="ptb-td-note"><b>' + esc(r.title || '（未拟题目）') + '</b><div class="ptb-sub">' + esc((r.claim || '').slice(0, 80) || '—') + '</div></td>' +
                '<td>' + (r.reasonCount || 0) + ' / ' + (r.evidenceCount || 0) + '<div class="ptb-sub">共 ' + (r.nodeCount || 0) + ' 张卡片</div></td>' +
                '<td class="ptb-td-note">' + esc(r.note || '—') + '</td>' +
                '<td class="ptb-td-ops">' +
                  '<button type="button" class="ptb-link-btn" data-ptb-view-sub="' + esc(r.id) + '">查看提纲</button>' +
                  '<button type="button" class="ptb-link-btn ptb-link-btn--danger" data-ptb-delete="submissions" data-id="' + esc(r.id) + '">删除</button>' +
                '</td>' +
              '</tr>';
            }).join('') + '</tbody></table></div>'
          : '<div class="ptb-state-card">暂无构思作业记录。学生在页脚点击「提交构思」后会实时汇总到这里。</div>');
    }

    dash.innerHTML =
      '<div class="ptb-dash-inner">' +
        '<header class="ptb-dash-head">' +
          '<div>' +
            '<span class="ptb-kicker">TEACHER CONSOLE</span>' +
            '<h1 class="ptb-dash-title">ArgCore 论核 · 教师管理后台 <span class="ptb-scope-pill">' + esc(scopeLabel()) + '</span></h1>' +
          '</div>' +
          '<div class="ptb-dash-actions">' +
            '<button type="button" class="ptb-btn ptb-btn--ghost" data-ptb-action="refresh-teacher">' + (state.teacherLoading ? '刷新中…' : '刷新') + '</button>' +
            '<button type="button" class="ptb-btn ptb-btn--ghost" data-ptb-action="export-csv">导出 CSV</button>' +
            '<button type="button" class="ptb-btn ptb-btn--ghost" data-ptb-action="export-md">导出 Markdown</button>' +
            '<button type="button" class="ptb-btn ptb-btn--primary" data-ptb-action="preview-student">预览学生端</button>' +
          '</div>' +
        '</header>' +
        '<section class="ptb-metrics">' +
          '<div class="ptb-metric"><span>使用反馈</span><b>' + stats.feedbackTotal + '</b><small>' + stats.feedbackStudents + ' 位学生/访客</small></div>' +
          '<div class="ptb-metric"><span>顺手</span><b>' + (stats.ratingCounts.easy || 0) + '</b><small>整体评价</small></div>' +
          '<div class="ptb-metric"><span>一般</span><b>' + (stats.ratingCounts.ok || 0) + '</b><small>整体评价</small></div>' +
          '<div class="ptb-metric"><span>卡壳</span><b>' + (stats.ratingCounts.stuck || 0) + '</b><small>需重点关注</small></div>' +
          '<div class="ptb-metric"><span>构思作业</span><b>' + stats.submissionTotal + '</b><small>' + stats.submissionStudents + ' 位已提交</small></div>' +
        '</section>' +
        '<nav class="ptb-tabs">' +
          '<button type="button" class="ptb-tab' + (state.teacherTab === 'feedback' ? ' is-on' : '') + '" data-ptb-tab="feedback">使用反馈 (' + stats.feedbackTotal + ')</button>' +
          '<button type="button" class="ptb-tab' + (state.teacherTab === 'submissions' ? ' is-on' : '') + '" data-ptb-tab="submissions">构思作业 (' + stats.submissionTotal + ')</button>' +
          '<a class="ptb-tab-link" href="' + SURVEY_URL + '" target="_blank" rel="noopener noreferrer">旧问卷星入口 ↗</a>' +
        '</nav>' +
        (state.teacherError && data ? '<p class="ptb-error">' + esc(state.teacherError) + '</p>' : '') +
        '<main class="ptb-dash-body">' + bodyHTML + '</main>' +
      '</div>';
  }

  function exportCsv() {
    var data = state.teacherData;
    if (!data) { toast('暂无数据可导出。'); return; }
    var dateStr = new Date().toISOString().slice(0, 10);
    if (state.teacherTab === 'feedback') {
      var rows = [['提交时间', '姓名', '身份', '班级', '学号', '体验评价', '觉得有用', '卡壳点', '页面', '补充说明']];
      (data.feedback || []).forEach(function (r) {
        rows.push([
          formatTime(r.createdAt),
          r.studentName || '',
          r.studentKind === 'guest' ? '访客' : '学生',
          r.className || '',
          r.studentNumber || '',
          labelFrom(RATING_OPTIONS, r.rating),
          (r.useful || []).map(function (id) { return labelFrom(USEFUL_OPTIONS, id); }).join(' / '),
          (r.stuck || []).map(function (id) { return labelFrom(STUCK_OPTIONS, id); }).join(' / '),
          VIEW_LABELS[r.view] || r.view || '',
          r.note || ''
        ]);
      });
      var csv = '\uFEFF' + rows.map(function (row) { return row.map(csvCell).join(','); }).join('\r\n');
      downloadFile('argcore-feedback-' + dateStr + '.csv', csv, 'text/csv;charset=utf-8');
    } else {
      var sRows = [['提交时间', '姓名', '身份', '班级', '学号', '题目', '中心论点', '分论点数', '论据数', '卡片总数', '留言', '提纲']];
      (data.submissions || []).forEach(function (r) {
        sRows.push([
          formatTime(r.createdAt),
          r.studentName || '',
          r.studentKind === 'guest' ? '访客' : '学生',
          r.className || '',
          r.studentNumber || '',
          r.title || '',
          r.claim || '',
          r.reasonCount || 0,
          r.evidenceCount || 0,
          r.nodeCount || 0,
          r.note || '',
          r.outline || ''
        ]);
      });
      var sCsv = '\uFEFF' + sRows.map(function (row) { return row.map(csvCell).join(','); }).join('\r\n');
      downloadFile('argcore-submissions-' + dateStr + '.csv', sCsv, 'text/csv;charset=utf-8');
    }
    toast('已导出 CSV。');
  }

  function exportMarkdown() {
    var data = state.teacherData;
    if (!data) { toast('暂无数据可导出。'); return; }
    var dateStr = new Date().toISOString().slice(0, 10);
    var parts = ['# ArgCore 论核 · 教师汇总（' + dateStr + '）', ''];
    if (state.teacherTab === 'feedback') {
      parts.push('## 使用反馈（共 ' + (data.feedback || []).length + ' 条）', '');
      (data.feedback || []).forEach(function (r) {
        parts.push('### ' + (r.studentName || '未命名') + (r.className ? ' · ' + r.className : '') + '（' + formatTime(r.createdAt) + '）');
        parts.push('- 体验评价：' + labelFrom(RATING_OPTIONS, r.rating));
        parts.push('- 觉得有用：' + ((r.useful || []).map(function (id) { return labelFrom(USEFUL_OPTIONS, id); }).join('、') || '无'));
        parts.push('- 卡壳点：' + ((r.stuck || []).map(function (id) { return labelFrom(STUCK_OPTIONS, id); }).join('、') || '无'));
        if (r.note) parts.push('- 补充说明：' + r.note);
        parts.push('');
      });
      downloadFile('argcore-feedback-' + dateStr + '.md', parts.join('\n'), 'text/markdown;charset=utf-8');
    } else {
      parts.push('## 构思作业（共 ' + (data.submissions || []).length + ' 条）', '');
      (data.submissions || []).forEach(function (r) {
        parts.push('### ' + (r.studentName || '未命名') + (r.className ? ' · ' + r.className : '') + '（' + formatTime(r.createdAt) + '）');
        if (r.title) parts.push('- 题目：' + r.title);
        if (r.claim) parts.push('- 中心论点：' + r.claim);
        parts.push('- 卡片统计：分论点 ' + (r.reasonCount || 0) + ' / 论据 ' + (r.evidenceCount || 0) + ' / 共 ' + (r.nodeCount || 0) + ' 张');
        if (r.note) parts.push('- 留言：' + r.note);
        if (r.outline) parts.push('', '```text', r.outline, '```');
        parts.push('');
      });
      downloadFile('argcore-submissions-' + dateStr + '.md', parts.join('\n'), 'text/markdown;charset=utf-8');
    }
    toast('已导出 Markdown。');
  }

  /* ---------------- 交互事件委托 ---------------- */
  function openFeedbackModal() {
    state.modal = 'feedback';
    state.fbDone = false;
    state.fbError = '';
    renderModal();
  }

  function openSubmitModal() {
    state.modal = 'submit';
    state.subDone = false;
    state.subError = '';
    renderModal();
    if (state.student && state.subShowHistory) loadMyRecords();
  }

  document.addEventListener('click', function (e) {
    // 截获已接入宿主时的「使用反馈」按钮
    if (state.hosted && state.role !== 'teacher') {
      var ufb = e.target.closest('[data-ufb-entry="float"], [data-ufb-entry="foot"]');
      if (ufb) {
        e.preventDefault();
        openFeedbackModal();
        return;
      }
    }

    // 点遮罩空白处关闭弹窗
    if (e.target && e.target.id === 'ptb-modal-root') {
      closeModal();
      return;
    }

    var ratingEl = e.target.closest('[data-ptb-rating]');
    if (ratingEl) {
      var noteEl = document.getElementById('ptb-fb-note');
      if (noteEl) state.fbDraft.note = noteEl.value;
      state.fbDraft.rating = ratingEl.dataset.ptbRating;
      renderModal();
      return;
    }

    var toggleEl = e.target.closest('[data-ptb-toggle]');
    if (toggleEl) {
      var nEl = document.getElementById('ptb-fb-note');
      if (nEl) state.fbDraft.note = nEl.value;
      var key = toggleEl.dataset.ptbToggle;
      var val = toggleEl.dataset.value;
      var arr = state.fbDraft[key] || [];
      var idx = arr.indexOf(val);
      if (idx === -1) {
        if (val === 'none') arr = ['none'];
        else {
          arr = arr.filter(function (x) { return x !== 'none'; });
          arr.push(val);
        }
      } else {
        arr.splice(idx, 1);
      }
      state.fbDraft[key] = arr;
      renderModal();
      return;
    }

    var tabEl = e.target.closest('[data-ptb-tab]');
    if (tabEl) {
      state.teacherTab = tabEl.dataset.ptbTab;
      state.filterQuery = '';
      renderTeacherDashboard();
      return;
    }

    var filterEl = e.target.closest('[data-ptb-filter-rating]');
    if (filterEl) {
      state.filterRating = filterEl.dataset.ptbFilterRating;
      renderTeacherDashboard();
      return;
    }

    var viewSubEl = e.target.closest('[data-ptb-view-sub]');
    if (viewSubEl) {
      var targetId = viewSubEl.dataset.ptbViewSub;
      var list = (state.teacherData && state.teacherData.submissions) || [];
      var found = list.find(function (x) { return x && x.id === targetId; });
      if (found) {
        state.selectedSubmission = found;
        state.modal = 'outline';
        renderModal();
      }
      return;
    }

    var delEl = e.target.closest('[data-ptb-delete]');
    if (delEl) {
      var kind = delEl.dataset.ptbDelete;
      var id = delEl.dataset.id;
      if (!confirm('确认删除这条记录？删除后无法恢复。')) return;
      delEl.disabled = true;
      fetchJson('teacher/' + kind + '/' + encodeURIComponent(id), { method: 'DELETE' }).then(function () {
        toast('已删除记录。');
        loadTeacherOverview();
      }).catch(function (err) {
        delEl.disabled = false;
        toast(err.message || '删除失败');
      });
      return;
    }

    var actEl = e.target.closest('[data-ptb-action]');
    if (!actEl) return;
    var act = actEl.dataset.ptbAction;

    if (act === 'close-modal') { closeModal(); return; }
    if (act === 'login') { requestLogin(); return; }
    if (act === 'open-submit') { openSubmitModal(); return; }
    if (act === 'refresh-teacher') { loadTeacherOverview(); return; }
    if (act === 'export-csv') { exportCsv(); return; }
    if (act === 'export-md') { exportMarkdown(); return; }

    if (act === 'preview-student') {
      state.previewStudent = true;
      if (location.hash === '#/admin') {
        try {
          window.history.replaceState(null, '', location.pathname + location.search + '#/workshop');
        } catch (_) { location.hash = '#/workshop'; }
        window.dispatchEvent(new HashChangeEvent('hashchange'));
      }
      renderTeacherDashboard();
      return;
    }

    if (act === 'exit-preview') {
      state.previewStudent = false;
      renderTeacherDashboard();
      return;
    }

    if (act === 'copy-outline') {
      copyText(formatOutline(getWorkshop()) || '（当前还没有构思内容）', function () { toast('提纲已复制。'); });
      return;
    }

    if (act === 'copy-detail-outline') {
      copyText((state.selectedSubmission && state.selectedSubmission.outline) || '', function () { toast('提纲已复制。'); });
      return;
    }

    if (act === 'toggle-history') {
      var sn = document.getElementById('ptb-sub-note');
      if (sn) state.subNote = sn.value;
      state.subShowHistory = !state.subShowHistory;
      renderModal();
      if (state.subShowHistory && state.student && !state.myRecords) loadMyRecords();
      return;
    }

    if (act === 'submit-feedback') {
      var fbNoteEl = document.getElementById('ptb-fb-note');
      if (fbNoteEl) state.fbDraft.note = fbNoteEl.value;
      if (!state.student) {
        state.fbError = '请先登录学生身份，再点击「提交反馈」。';
        renderModal();
        requestLogin();
        return;
      }
      state.fbBusy = true;
      state.fbError = '';
      renderModal();
      fetchJson('feedback', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          view: currentViewKey(),
          rating: state.fbDraft.rating,
          useful: state.fbDraft.useful,
          stuck: state.fbDraft.stuck,
          note: state.fbDraft.note
        })
      }).then(function () {
        state.fbBusy = false;
        state.fbDone = true;
        state.fbDraft = { rating: 'easy', useful: [], stuck: [], note: '' };
        state.myRecords = null;
        renderModal();
      }).catch(function (err) {
        state.fbBusy = false;
        state.fbError = err.message || '提交失败，请重试';
        renderModal();
      });
      return;
    }

    if (act === 'submit-outline') {
      var subNoteEl = document.getElementById('ptb-sub-note');
      if (subNoteEl) state.subNote = subNoteEl.value;
      if (!state.student) {
        state.subError = '请先登录学生身份，再点击「提交给老师」。';
        renderModal();
        requestLogin();
        return;
      }
      var ws = getWorkshop();
      var nodes = ws && Array.isArray(ws.nodes) ? ws.nodes : [];
      var claimNode = nodes.find(function (n) { return n && n.type === 'claim'; });
      var outline = formatOutline(ws);
      state.subBusy = true;
      state.subError = '';
      state.subDone = false;
      renderModal();
      fetchJson('submissions', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          title: (ws && ws.title) || '',
          material: (ws && ws.material) || '',
          claim: (claimNode && claimNode.text) || '',
          outline: outline,
          note: state.subNote,
          nodes: nodes.map(function (n) {
            return { type: n.type, text: n.text || '', full: n.full || '', source: n.source || '' };
          })
        })
      }).then(function () {
        state.subBusy = false;
        state.subDone = true;
        state.subNote = '';
        state.subShowHistory = true;
        renderModal();
        loadMyRecords();
      }).catch(function (err) {
        state.subBusy = false;
        state.subError = err.message || '提交失败，请重试';
        renderModal();
      });
    }
  });

  document.addEventListener('input', function (e) {
    if (e.target && e.target.matches('[data-ptb-search]')) {
      var val = e.target.value;
      var pos = e.target.selectionStart;
      state.filterQuery = val;
      renderTeacherDashboard();
      var nextInput = document.querySelector('[data-ptb-search]');
      if (nextInput) {
        nextInput.focus();
        try { nextInput.setSelectionRange(pos, pos); } catch (_) { /* ignore */ }
      }
    }
  });

  document.addEventListener('keydown', function (e) {
    if (e.key === 'Escape' && state.modal) closeModal();
  });

  /* ---------------- 暴露公共接口 & 初始化 ---------------- */
  window.ArgPlatform = {
    isHosted: function () { return state.hosted; },
    isTeacher: function () { return state.role === 'teacher'; },
    getSession: function () {
      return {
        hosted: state.hosted,
        mode: state.mode,
        role: state.role,
        student: state.student,
        teacher: state.teacher
      };
    },
    openFeedback: openFeedbackModal,
    openSubmit: openSubmitModal,
    requestLogin: requestLogin,
    refreshSession: loadSession
  };

  loadSession();
  setInterval(function () {
    syncFooterEntries();
    syncFloatEntry();
  }, 1000);
})();
