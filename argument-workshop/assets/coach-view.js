/* 构思台 · 增量挂载层：在不改动 app.js 原有闭包内部的前提下，
 * 监听既有渲染结果，追加“论证教练”抽屉（方法要点 / 角色体检 / 自检清单）。
 * 所有交互数据来自 window.Coach；勾选状态存 localStorage。
 */
(function () {
  if (!window.Workshop || !window.Coach) return;

  const KEY = 'argument-workshop-coach-checklist-v1';
  const PANEL_ID = 'coach-panel';
  const FAB_ID = 'coach-fab';

  function loadChecked() {
    try {
      const raw = localStorage.getItem(KEY);
      const list = raw ? JSON.parse(raw) : [];
      return Array.isArray(list) ? list : [];
    } catch (err) { return []; }
  }
  function saveChecked(list) {
    try { localStorage.setItem(KEY, JSON.stringify(list)); } catch (err) { /* ignore */ }
  }

  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, function (m) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[m];
    });
  }

  function getWorkshopState() {
    /* app.js 把状态存在闭包里，不暴露；从 localStorage 读最近一次保存的结构。 */
    try {
      const raw = localStorage.getItem('commentator-workshop-v2') || localStorage.getItem('commentator-academy-v1');
      if (!raw) return null;
      const parsed = JSON.parse(raw);
      return parsed && parsed.workshop ? parsed.workshop : null;
    } catch (err) { return null; }
  }

  function coachViewHTML() {
    const ws = getWorkshopState();
    const overview = ws ? window.Coach.overview(ws) : [];
    const checked = loadChecked();

    const methods = window.Coach.RULE.methods.map(function (m, i) {
      return (
        '<li class="coach-method">' +
        '<span class="coach-method-stage">0' + (i + 1) + ' · ' + esc(m.stage) + '</span>' +
        '<b class="coach-method-title">' + esc(m.title) + '</b>' +
        '<p class="coach-method-body">' + esc(m.body) + '</p>' +
        '</li>'
      );
    }).join('');

    const roles = overview.map(function (role) {
      const status = role.present
        ? '<span class="coach-role-state is-on">已就位 · ' + role.count + '</span>'
        : '<span class="coach-role-state is-off">' + (role.optional ? '可选' : '待补充') + '</span>';
      const tips = role.tips.map(function (t) {
        return '<li class="coach-tip coach-tip--' + t.level + '">' + esc(t.note) + '</li>';
      }).join('');
      return (
        '<section class="coach-role">' +
        '<header class="coach-role-head"><b>' + esc(role.label) + '</b>' + status + '</header>' +
        '<p class="coach-role-purpose">' + esc(role.purpose) + '</p>' +
        '<ul class="coach-criteria">' + role.criteria.map(function (c) {
          return '<li>' + esc(c) + '</li>';
        }).join('') + '</ul>' +
        (tips ? '<ul class="coach-tips">' + tips + '</ul>' : '') +
        '</section>'
      );
    }).join('');

    const checklist = window.Coach.RULE.checklist.map(function (item, i) {
      const on = checked.indexOf(i) !== -1;
      return (
        '<li class="coach-check' + (on ? ' is-done' : '') + '">' +
        '<label><input type="checkbox" data-coach-check="' + i + '"' + (on ? ' checked' : '') + '>' +
        '<span>' + esc(item) + '</span></label>' +
        '</li>'
      );
    }).join('');

    return (
      '<aside id="' + PANEL_ID + '" class="coach-panel" aria-label="论证教练">' +
      '<header class="coach-panel-head"><div><span class="coach-kicker">COACHING</span><b>论证教练</b></div>' +
      '<button type="button" class="coach-close" data-coach-close aria-label="关闭教练">×</button></header>' +
      '<div class="coach-body">' +
      '<section class="coach-block"><h3>写作方法要点</h3><ol class="coach-methods">' + methods + '</ol></section>' +
      '<section class="coach-block"><h3>角色体检</h3><div class="coach-roles">' + (roles || '<p class="coach-empty">先在构思台里写下想法，这里会按角色给出提示。</p>') + '</div></section>' +
      '<section class="coach-block"><h3>成稿前自检清单</h3><ul class="coach-checklist">' + checklist + '</ul></section>' +
      '</div>' +
      '</aside>'
    );
  }

  function renderCoachFab() {
    let fab = document.getElementById(FAB_ID);
    if (fab) return;
    fab = document.createElement('button');
    fab.id = FAB_ID;
    fab.type = 'button';
    fab.className = 'coach-fab';
    fab.setAttribute('data-coach-open', '');
    fab.title = '论证教练';
    fab.setAttribute('aria-label', '打开论证教练');
    fab.innerHTML = '<span class="coach-fab-icon" aria-hidden="true">导</span><span>教练</span>';
    document.body.appendChild(fab);
  }

  function openCoach() {
    let panel = document.getElementById(PANEL_ID);
    if (!panel) {
      panel = document.createElement('div');
      panel.id = PANEL_ID + '-wrap';
      panel.innerHTML = coachViewHTML();
      document.body.appendChild(panel.firstElementChild);
    } else {
      panel.outerHTML = coachViewHTML();
    }
    document.body.classList.add('coach-open');
  }

  function closeCoach() {
    const panel = document.getElementById(PANEL_ID);
    if (panel) panel.remove();
    document.body.classList.remove('coach-open');
  }

  /* 事件委托：打开 / 关闭 / 勾选，全部挂在 document 上，避免与既有脚本冲突。 */
  document.addEventListener('click', function (e) {
    if (e.target.closest('[data-coach-open]')) { openCoach(); return; }
    if (e.target.closest('[data-coach-close]')) { closeCoach(); return; }
    const wrap = e.target.closest('.coach-panel');
    if (wrap && e.target.closest('.modal-backdrop, .export-modal, .ev-drawer')) return;
  });

  document.addEventListener('change', function (e) {
    const box = e.target.closest('[data-coach-check]');
    if (!box) return;
    const idx = Number(box.dataset.coachCheck);
    let list = loadChecked();
    if (box.checked && list.indexOf(idx) === -1) list.push(idx);
    if (!box.checked) list = list.filter(function (x) { return x !== idx; });
    saveChecked(list);
    box.closest('.coach-check').classList.toggle('is-done', box.checked);
  });

  /* 既有 app.js 每次 render() 后，补回悬浮按钮；抽屉内容在打开时重新生成。 */
  const observer = new MutationObserver(function () {
    renderCoachFab();
  });
  observer.observe(document.body, { childList: true, subtree: true });
  renderCoachFab();
})();
