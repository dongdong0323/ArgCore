/* 平台会话、学生提交和教师结果。授权始终由每次请求的服务端 context 决定。 */
(function () {
  'use strict';
  const ratings = [['easy', '顺手'], ['ok', '一般'], ['stuck', '卡壳']];
  const useful = [['workshop', '构思台'], ['evidence', '联网找论据'], ['library', '我的论据库'], ['article', '文章拆解'], ['materials', '素材库'], ['none', '暂时没有']];
  const stuck = [['start', '不知从哪开始'], ['evidence', '找论据'], ['reason', '搭分论证'], ['warrant', '阐释分析'], ['ui', '页面操作'], ['none', '没有']];
  let generation = 0;
  let session = null;
  let snapshot;
  let requests = new Set();
  let overview = null;
  let records = null;
  let modal = null;
  let preview = false;
  let busy = false;
  let message = '';
  let selected = null;
  let draft = emptyDraft();
  let tab = 'feedback';
  let query = '';
  let ratingFilter = '';
  function emptyDraft() { return { rating: 'easy', useful: [], stuck: [], note: '' }; }
  const esc = value => String(value == null ? '' : value).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
  function canonical(value) {
    if (Array.isArray(value)) return value.map(canonical);
    if (value && typeof value === 'object') return Object.fromEntries(Object.keys(value).sort().map(key => [key, canonical(value[key])]));
    return value;
  }
  function base() {
    const p = location.pathname;
    return /\.html?$/i.test(p) ? p.slice(0, p.lastIndexOf('/') + 1) : p.replace(/\/$/, '') + '/';
  }
  function stale() { return new DOMException('身份已变化', 'AbortError'); }
  async function api(route, options = {}) {
    const current = generation;
    const controller = new AbortController();
    requests.add(controller);
    try {
      const response = await fetch(base() + 'api/' + route, { credentials: 'same-origin', cache: 'no-store', ...options, signal: controller.signal });
      const data = await response.json();
      if (current !== generation) throw stale();
      if (!response.ok || !data || data.ok !== true) throw new Error(data && data.message || '请求失败，请重试');
      return data;
    } catch (error) {
      if (current !== generation) throw stale();
      throw error;
    } finally { requests.delete(controller); }
  }
  function requestLogin() {
    if (window.frameElement) window.frameElement.dispatchEvent(new CustomEvent('rdfz:lesson-identity'));
    else { message = '请在平台课件页面中使用学生登录。'; render(); }
  }
  function resetIdentity() {
    generation += 1;
    requests.forEach(controller => controller.abort());
    requests.clear();
    session = null;
    overview = null;
    records = null;
    selected = null;
    modal = null;
    preview = false;
    busy = false;
    message = '';
    draft = emptyDraft();
    query = '';
    ratingFilter = '';
    tab = 'feedback';
    document.documentElement.classList.remove('ptb-is-teacher');
    document.getElementById('ptb-teacher-dashboard')?.remove();
    render();
    window.dispatchEvent(new CustomEvent('argcore:session', { detail: { hosted: false, role: 'anonymous', student: null, teacher: null } }));
  }
  async function loadSession() {
    resetIdentity();
    const current = generation;
    try {
      session = await api('session');
      if (current !== generation) return;
      render();
      window.dispatchEvent(new CustomEvent('argcore:session', { detail: { hosted: true, role: session.role, student: session.student, teacher: session.teacher } }));
      if (session.role === 'teacher') await loadOverview();
    } catch (error) {
      if (current !== generation || error.name === 'AbortError') return;
      session = null;
      message = '平台会话暂不可用，本机草稿仍可继续编辑。';
      render();
    }
  }
  window.addEventListener('message', event => {
    if (event.source !== window.parent || event.origin !== location.origin) return;
    const data = event.data;
    if (!data || data.type !== 'rdfz:lesson-identity-changed' || !Object.hasOwn(data, 'student')) return;
    const next = JSON.stringify(canonical(data.student ?? null));
    if (next === snapshot) return;
    snapshot = next;
    void loadSession();
  });
  function button(action, label, disabled = false) {
    return '<button type="button" class="ptb-btn ptb-btn--ghost" data-arg-action="' + action + '"' + (disabled ? ' disabled' : '') + '>' + esc(label) + '</button>';
  }
  function workshop() {
    try {
      const saved = JSON.parse(localStorage.getItem('commentator-workshop-v2') || localStorage.getItem('commentator-academy-v1') || '{}');
      return saved.workshop || {};
    } catch (_) { return {}; }
  }
  function outline(ws) {
    if (window.Workshop && typeof window.Workshop.exportOutline === 'function') return window.Workshop.exportOutline(ws) || '';
    return (ws.title || '') + '\n' + (ws.nodes || []).map(node => node.type + '：' + (node.text || '')).join('\n');
  }
  function identityBar() {
    return '<div class="ptb-id-bar"><span>' + (session?.student ? '当前身份：' + esc(session.student.name || '访客') : '当前未登录') + '</span>' + button('login', session?.student ? '学生登录 / 切换身份' : '学生登录') + '</div><p>匿名本机草稿与已登录服务端记录分开保存，不自动认领。登录后仍须明确选择当前草稿并点击提交。</p>';
  }
  function options(name, values, multiple) {
    return '<div class="ptb-chips">' + values.map(([value, label]) => '<label class="ptb-chip"><input type="' + (multiple ? 'checkbox' : 'radio') + '" name="' + name + '" value="' + value + '"' + ((multiple ? draft[name].includes(value) : draft[name] === value) ? ' checked' : '') + ' />' + label + '</label>').join('') + '</div>';
  }
  function renderModal() {
    let root = document.getElementById('ptb-modal-root');
    if (!modal) { root?.remove(); return; }
    if (!root) {
      root = document.createElement('div');
      root.id = 'ptb-modal-root';
      root.className = 'ptb-overlay is-show';
      root.setAttribute('role', 'dialog');
      root.setAttribute('aria-modal', 'true');
      root.setAttribute('aria-label', '课件提交与记录');
      document.body.appendChild(root);
    }
    let body = '';
    if (modal === 'outline') {
      body = '<h3>' + esc(selected?.title || '构思提纲') + '</h3><pre style="white-space:pre-wrap">' + esc(selected?.outline || '') + '</pre>';
    } else {
      body = identityBar();
      if (modal === 'feedback') {
        body += '<h3>使用反馈</h3><p>整体体验</p>' + options('rating', ratings, false) + '<p>有用的功能</p>' + options('useful', useful, true) + '<p>卡壳点</p>' + options('stuck', stuck, true);
      } else {
        const ws = workshop();
        body += '<h3>提交构思</h3><details><summary>预览当前本机草稿</summary><pre style="white-space:pre-wrap">' + esc(outline(ws)) + '</pre></details><label><input id="arg-claim-draft" type="checkbox" />我确认将当前本机草稿提交给当前登录身份</label>';
      }
      body += '<label class="ptb-field">补充说明<textarea id="arg-note" maxlength="500" rows="3">' + esc(draft.note) + '</textarea></label><div class="ptb-actions">' + button('send', busy ? '提交中…' : '提交给老师', busy || !session) + button('history', '我的提交记录', busy || !session?.student) + '</div>';
      if (records) body += '<section><h4>我的服务端记录</h4>' + [...(records.submissions || []), ...(records.feedback || [])].map(row => '<article><b>' + esc(row.title || row.claim || '使用反馈') + '</b><p>' + esc(row.createdAt) + '</p><pre style="white-space:pre-wrap">' + esc(row.outline || row.note || row.rating || '') + '</pre></article>').join('') + '</section>';
    }
    root.innerHTML = '<div class="ptb-panel ptb-panel--wide">' + button('close', '关闭') + body + '<p role="status">' + esc(message) + '</p></div>';
  }
  function filteredRows() {
    const list = overview?.[tab] || [];
    const needle = query.trim().toLowerCase();
    return list.filter(row => (!ratingFilter || tab !== 'feedback' || row.rating === ratingFilter) && (!needle || [row.studentName, row.className, row.studentNumber, row.title, row.claim, row.note].join(' ').toLowerCase().includes(needle)));
  }
  function renderTeacher() {
    let root = document.getElementById('ptb-teacher-dashboard');
    const teacher = session?.role === 'teacher' && !!session.teacher;
    document.documentElement.classList.toggle('ptb-is-teacher', teacher && !preview);
    if (!teacher) { root?.remove(); return; }
    if (!root) { root = document.createElement('section'); root.id = 'ptb-teacher-dashboard'; root.className = 'ptb-dashboard'; document.body.appendChild(root); }
    if (preview) { root.innerHTML = button('preview', '返回教师结果'); return; }
    const stats = overview?.stats;
    root.innerHTML = '<div class="ptb-dash-inner"><h1>ArgCore 论核 · 教师结果</h1><div class="ptb-actions">' + button('refresh', '刷新') + button('preview', '预览学生端') + button('csv', '导出 CSV') + button('markdown', '导出 Markdown') + '</div><p role="status">' + esc(message) + '</p>' + (stats ? '<p>使用反馈 ' + stats.feedbackTotal + ' 条；构思作业 ' + stats.submissionTotal + ' 条。</p>' : '<p>结果尚未载入。</p>') + '<div class="ptb-actions">' + button('feedback-tab', '使用反馈') + button('submissions-tab', '构思作业') + '</div><label>姓名、班级或内容筛选 <input id="arg-query" value="' + esc(query) + '" /></label><label>体验筛选 <select id="arg-rating-filter"><option value="">全部</option>' + ratings.map(([value, label]) => '<option value="' + value + '"' + (ratingFilter === value ? ' selected' : '') + '>' + label + '</option>').join('') + '</select></label><div class="ptb-table-wrap"><table class="ptb-table"><thead><tr><th>学生 / 访客</th><th>班级</th><th>时间</th><th>内容</th><th>操作</th></tr></thead><tbody>' + filteredRows().map(row => '<tr><td>' + esc(row.studentName) + (row.studentKind === 'guest' ? '（访客）' : '') + '</td><td>' + esc(row.className) + '</td><td>' + esc(row.createdAt) + '</td><td>' + esc(row.title || row.claim || (ratings.find(pair => pair[0] === row.rating)?.[1] || row.rating)) + '<p>' + esc(row.note) + '</p>' + (tab === 'feedback' ? '<p>有用：' + esc((row.useful || []).map(id => useful.find(pair => pair[0] === id)?.[1] || id).join('、')) + '；卡壳：' + esc((row.stuck || []).map(id => stuck.find(pair => pair[0] === id)?.[1] || id).join('、')) + '</p>' : '') + '</td><td>' + (tab === 'submissions' ? '<button type="button" data-arg-view="' + esc(row.id) + '">查看提纲</button>' : '') + '<button type="button" data-arg-delete="' + esc(row.id) + '" data-kind="' + tab + '">删除</button></td></tr>').join('') + '</tbody></table></div></div>';
  }
  function render() {
    let bar = document.getElementById('arg-platform-bar');
    if (!bar) { bar = document.createElement('section'); bar.id = 'arg-platform-bar'; bar.className = 'ptb-id-bar'; bar.style.cssText = 'position:relative;z-index:20;flex-wrap:wrap;padding:12px;margin:8px'; document.body.appendChild(bar); }
    bar.innerHTML = session?.role === 'teacher' ? '' : button('login', '学生登录') + button('open-submit', '提交构思') + button('open-feedback', '使用反馈') + '<span>' + esc(session?.student?.name || (session ? '匿名本机草稿' : '正在确认平台会话或服务暂不可用')) + '；匿名草稿与服务端记录分开保存，不自动认领。</span>';
    renderTeacher();
    renderModal();
  }
  async function loadOverview() {
    if (!session?.teacher || session.role !== 'teacher') return;
    overview = await api('teacher/overview');
    renderTeacher();
  }
  function download(filename, content, type) {
    const url = URL.createObjectURL(new Blob([content], { type }));
    const a = document.createElement('a'); a.href = url; a.download = filename; document.body.appendChild(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }
  function exportRows(markdown) {
    if (!session?.teacher || !overview) return;
    const rows = filteredRows();
    if (markdown) {
      const text = '# ArgCore 教师结果\n\n' + rows.map(row => '## ' + (row.studentName || '访客') + '\n\n' + (row.title || row.rating || '') + '\n\n' + (row.outline || '') + '\n\n' + (row.note || '')).join('\n\n');
      download('argcore-' + tab + '.md', text, 'text/markdown;charset=utf-8');
    } else {
      const keys = tab === 'submissions' ? ['createdAt', 'studentName', 'studentKind', 'className', 'studentNumber', 'title', 'claim', 'note', 'outline'] : ['createdAt', 'studentName', 'studentKind', 'className', 'studentNumber', 'rating', 'useful', 'stuck', 'note'];
      const cell = value => { let text = Array.isArray(value) ? value.join('、') : String(value ?? ''); if (/^[\s]*[=+@-]/.test(text) || /^[\t\r]/.test(text)) text = "'" + text; return '"' + text.replace(/"/g, '""') + '"'; };
      download('argcore-' + tab + '.csv', '\uFEFF' + [keys, ...rows.map(row => keys.map(key => row[key]))].map(row => row.map(cell).join(',')).join('\r\n'), 'text/csv;charset=utf-8');
    }
  }
  function open(kind) { modal = kind; message = ''; draft = emptyDraft(); records = null; renderModal(); }
  async function send() {
    if (busy) return;
    if (!session?.student) { message = '请先学生登录，再主动提交。'; renderModal(); requestLogin(); return; }
    const kind = modal;
    if (kind !== 'feedback' && kind !== 'submit') return;
    draft.note = document.getElementById('arg-note')?.value || '';
    let payload;
    if (kind === 'feedback') {
      const root = document.getElementById('ptb-modal-root');
      const choices = name => [...root.querySelectorAll('input[name="' + name + '"]:checked')].map(input => input.value);
      draft.rating = choices('rating')[0] || 'easy'; draft.useful = choices('useful'); draft.stuck = choices('stuck');
      payload = { ...draft, view: 'workshop' };
    } else {
      if (!document.getElementById('arg-claim-draft')?.checked) { message = '请先确认提交当前本机草稿。'; renderModal(); return; }
      const ws = workshop();
      const nodes = Array.isArray(ws.nodes) ? ws.nodes : [];
      payload = { title: ws.title || '', material: ws.material || '', claim: nodes.find(node => node.type === 'claim')?.text || '', outline: outline(ws), note: draft.note, nodes: nodes.map(node => ({ type: node.type, text: node.text || '', full: node.full || '', source: node.source || '' })) };
    }
    busy = true; message = ''; renderModal();
    await api(kind === 'feedback' ? 'feedback' : 'submissions', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(payload) });
    busy = false; message = '已保存至当前登录身份的服务端记录。'; draft = emptyDraft(); records = await api('my-records'); renderModal();
  }
  document.addEventListener('click', async event => {
    const target = event.target instanceof Element ? event.target : null;
    if (!target) return;
    const feedback = target.closest('[data-ufb-entry="float"], [data-ufb-entry="foot"]');
    const actionButton = target.closest('[data-arg-action]');
    const viewButton = target.closest('[data-arg-view]');
    const deleteButton = target.closest('[data-arg-delete]');
    if (!feedback && !actionButton && !viewButton && !deleteButton) return;
    event.preventDefault(); event.stopImmediatePropagation();
    const current = generation;
    try {
      if (feedback) { open('feedback'); return; }
      if (viewButton) { selected = overview?.submissions.find(row => row.id === viewButton.dataset.argView); modal = 'outline'; renderModal(); return; }
      if (deleteButton) {
        if (!session?.teacher || !confirm('确认删除这条记录？删除后无法恢复。')) return;
        await api('teacher/' + deleteButton.dataset.kind + '/' + encodeURIComponent(deleteButton.dataset.argDelete), { method: 'DELETE' });
        await loadOverview(); return;
      }
      const action = actionButton.dataset.argAction;
      if (action === 'login') requestLogin();
      if (action === 'close') { modal = null; selected = null; renderModal(); }
      if (action === 'open-submit') open('submit');
      if (action === 'open-feedback') open('feedback');
      if (action === 'send') await send();
      if (action === 'history') { records = await api('my-records'); renderModal(); }
      if (action === 'refresh') await loadOverview();
      if (action === 'preview') { preview = !preview; renderTeacher(); }
      if (action === 'feedback-tab' || action === 'submissions-tab') { tab = action === 'feedback-tab' ? 'feedback' : 'submissions'; renderTeacher(); }
      if (action === 'csv' || action === 'markdown') exportRows(action === 'markdown');
    } catch (error) {
      if (current !== generation || error.name === 'AbortError') return;
      busy = false; message = error.message || '服务暂不可用，请重试'; render();
    }
  }, true);
  document.addEventListener('input', event => {
    if (event.target.id === 'arg-note') draft.note = event.target.value;
    if (event.target.id === 'arg-query') {
      query = event.target.value;
      const position = event.target.selectionStart;
      renderTeacher();
      const input = document.getElementById('arg-query'); input?.focus(); input?.setSelectionRange(position, position);
    }
  });
  document.addEventListener('change', event => {
    if (event.target.id === 'arg-rating-filter') { ratingFilter = event.target.value; renderTeacher(); }
    const input = event.target;
    if (!input.closest('#ptb-modal-root')) return;
    if (input.name === 'rating') draft.rating = input.value;
    if (input.name === 'useful' || input.name === 'stuck') {
      draft[input.name] = [...document.querySelectorAll('#ptb-modal-root input[name="' + input.name + '"]:checked')].map(item => item.value);
    }
  });
  document.addEventListener('keydown', event => { if (event.key === 'Escape') { modal = null; selected = null; renderModal(); } });
  window.ArgPlatform = {
    isHosted: () => !!session,
    isTeacher: () => !!session?.teacher && session.role === 'teacher',
    getSession: () => structuredClone({ hosted: !!session, mode: session?.mode || null, role: session?.role || 'anonymous', student: session?.student || null, teacher: session?.teacher || null }),
    openFeedback: () => open('feedback'),
    openSubmit: () => open('submit'),
    requestLogin,
    refreshSession: loadSession
  };
  void loadSession();
})();
