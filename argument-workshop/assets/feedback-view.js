/* 构思台 · 增量挂载层：提交作业入口 + 反馈数据查看页。
 *
 * 设计说明：app.js 原有 route() 会把未知 hash 强制顶回 #/，硬接 hash 路由既脆弱又会
 * 造成监听循环。因此本层不依赖 location.hash，改用内部视图状态切换：
 * - 构思台页脚追加两个按钮；
 * - 点击后把独立反馈视图覆盖渲染到 #app；
 * - 返回构思台时交还给 app.js 自行 render。
 * 数据读写走 window.Feedback；事件用 document 委托，不改动 app.js / workshop.js 源码。
 */
(function () {
  if (!window.Feedback) return;

  const F = window.Feedback;
  let view = 'workshop'; // workshop | submit | feedback

  /* ---------- 提交页 ---------- */
  function submitPageHTML() {
    const ws = F.getWorkshop();
    const claim = ws && (ws.nodes || []).find(function (n) { return n.type === 'claim'; });
    const noteCount = ws ? (ws.nodes || []).length : 0;
    return (
      '<div class="fb-page">' +
      '<header class="fb-head"><div><span class="fb-kicker">SUBMIT</span><h2 class="fb-title">提交作业</h2></div>' +
      '<button type="button" class="fb-back" data-fb-action="back">返回构思台</button></header>' +
      '<p class="fb-lead">把当前构思连同提纲存一份到本机记录；等平台开放提交接口后，这里可以直接转发给老师。</p>' +
      '<section class="fb-card">' +
      '<label class="fb-field"><span>署名（姓名 / 学号可留）</span>' +
      '<input id="fb-author" type="text" maxlength="20" placeholder="例如：刘正东" /></label>' +
      '<label class="fb-field"><span>一句反馈或疑问（可选）</span>' +
      '<textarea id="fb-note" rows="3" maxlength="200" placeholder="例如：分论点之间的递进还不太顺，想再改一改。"></textarea></label>' +
      '<div class="fb-summary">' +
      '<div class="fb-summary-item"><b>' + (claim ? F.esc(claim.text.slice(0, 24)) : '（还没有中心论点）') + '</b><span>当前论点</span></div>' +
      '<div class="fb-summary-item"><b>' + noteCount + '</b><span>卡片数</span></div>' +
      '</div>' +
      '<div class="fb-actions">' +
      '<button type="button" class="btn btn-primary" data-fb-action="submit-save">保存到本机记录</button>' +
      '<button type="button" class="btn btn-ghost" data-fb-action="submit-copy">复制提纲文字</button>' +
      '</div>' +
      '<p class="fb-warn">说明：当前是纯静态版本，记录只保存在这台浏览器里；跨同学汇总需要平台提供数据接口，拿到后再接。</p>' +
      '</section>' +
      '</div>'
    );
  }

  /* ---------- 反馈数据查看页 ---------- */
  function feedbackPageHTML() {
    const list = F.loadAll();
    if (!list.length) {
      return (
        '<div class="fb-page">' +
        '<header class="fb-head"><div><span class="fb-kicker">REVIEW</span><h2 class="fb-title">反馈数据</h2></div>' +
        '<button type="button" class="fb-back" data-fb-action="back">返回构思台</button></header>' +
        '<section class="fb-card"><p class="fb-empty">还没有提交记录。学生在「提交作业」页保存后，会出现在这里。</p></section>' +
        '</div>'
      );
    }
    const cards = list.map(function (r) {
      const time = new Date(r.createdAt);
      const timeText = isNaN(time.getTime()) ? '' : time.toLocaleString('zh-CN');
      const nodes = (r.workshop && r.workshop.nodes) || [];
      const reasonCount = nodes.filter(function (n) { return n.type === 'reason'; }).length;
      const evidenceCount = nodes.filter(function (n) { return n.type === 'evidence'; }).length;
      const claimNode = nodes.find(function (n) { return n.type === 'claim'; });
      return (
        '<article class="fb-record">' +
        '<header class="fb-record-head">' +
        '<div><b>' + F.esc(r.author || '未署名') + '</b><span class="fb-record-time">' + F.esc(timeText) + '</span></div>' +
        '<button type="button" class="fb-mini" data-fb-action="record-delete" data-id="' + F.esc(r.id) + '">删除</button>' +
        '</header>' +
        (r.note ? '<p class="fb-record-note">' + F.esc(r.note) + '</p>' : '') +
        '<div class="fb-record-meta">' +
        '<span>论点 ' + F.esc((claimNode && claimNode.text) || '—') + '</span>' +
        '<span>分论点 ' + reasonCount + '</span><span>论据 ' + evidenceCount + '</span>' +
        '</div>' +
        '<details class="fb-record-outline"><summary>查看提纲</summary><pre>' + F.esc(r.outline || '（无提纲）') + '</pre></details>' +
        '</article>'
      );
    }).join('');

    const total = list.length;
    return (
      '<div class="fb-page">' +
      '<header class="fb-head"><div><span class="fb-kicker">REVIEW</span><h2 class="fb-title">反馈数据</h2></div>' +
      '<button type="button" class="fb-back" data-fb-action="back">返回构思台</button></header>' +
      '<section class="fb-card">' +
      '<div class="fb-stats"><span class="fb-stat"><b>' + total + '</b><span>条记录</span></span></div>' +
      '<div class="fb-list">' + cards + '</div>' +
      '<div class="fb-actions fb-actions--spread">' +
      '<button type="button" class="btn btn-ghost" data-fb-action="export-all">导出全部记录 .md</button>' +
      '<button type="button" class="btn btn-ghost" data-fb-action="clear-all">清空本机记录</button>' +
      '</div>' +
      '</section>' +
      '</div>'
    );
  }

  function currentHTML() {
    return view === 'feedback' ? feedbackPageHTML() : submitPageHTML();
  }

  /* 渲染反馈视图到 #app；回到构思台时交还给 app.js。 */
  function mountFeedback() {
    const app = document.getElementById('app');
    if (!app) return;
    app.innerHTML = '<div id="fb-route">' + currentHTML() + '</div>';
  }

  function goWorkshop() {
    view = 'workshop';
    /* 交还构思台：触发 app.js 重新 render 现有状态。 */
    if (location.hash !== '#/') location.hash = '#/';
    window.dispatchEvent(new HashChangeEvent('hashchange'));
  }

  /* 在构思台页脚追加两个入口按钮。 */
  function isTeacher() {
    return !!(window.ArgAuth && window.ArgAuth.isTeacher());
  }

  function injectEntries() {
    const foot = document.querySelector('.site-foot .foot-right');
    if (!foot) return;
    if (!foot.querySelector('[data-fb-entry="submit"]')) {
      const submitBtn = document.createElement('button');
      submitBtn.type = 'button';
      submitBtn.className = 'text-btn fb-entry';
      submitBtn.dataset.fbEntry = 'submit';
      submitBtn.textContent = '提交作业';
      foot.appendChild(submitBtn);
    }
    const review = foot.querySelector('[data-fb-entry="feedback"]');
    if (isTeacher() && !review) {
      const reviewBtn = document.createElement('button');
      reviewBtn.type = 'button';
      reviewBtn.className = 'text-btn fb-entry';
      reviewBtn.dataset.fbEntry = 'feedback';
      reviewBtn.textContent = '反馈数据';
      foot.appendChild(reviewBtn);
    } else if (!isTeacher() && review) {
      review.remove();
    }
  }

  /* 入口按钮委托：切换内部视图，不改 location.hash。 */
  document.addEventListener('click', function (e) {
    const entry = e.target.closest('[data-fb-entry]');
    if (entry) {
      if (entry.dataset.fbEntry === 'feedback' && !isTeacher()) {
        toastFb('请先在教师设置解锁。');
        return;
      }
      view = entry.dataset.fbEntry;
      mountFeedback();
      return;
    }
    const el = e.target.closest('[data-fb-action]');
    if (!el || el.disabled) return;
    const action = el.dataset.fbAction;

    if (action === 'back') { goWorkshop(); return; }

    if (action === 'submit-save') {
      const author = (document.getElementById('fb-author')?.value || '').trim();
      const note = (document.getElementById('fb-note')?.value || '').trim();
      if (!author) { toastFb('先填署名，或留个能认出你的称呼。'); return; }
      F.addRecord(F.buildRecord(author, note, F.getWorkshop()));
      toastFb('已保存到本机记录。');
      view = 'feedback';
      mountFeedback();
      return;
    }

    if (action === 'submit-copy') {
      copyText(F.outlineText(F.getWorkshop()), function () { toastFb('提纲已复制。'); });
      return;
    }

    if (action === 'record-delete') {
      if (!isTeacher()) return;
      if (!confirm('删除这条记录？')) return;
      F.removeRecord(el.dataset.id);
      toastFb('已删除。');
      mountFeedback();
      return;
    }

    if (action === 'export-all') {
      if (!isTeacher()) return;
      const list = F.loadAll();
      if (!list.length) { toastFb('还没有记录可导出。'); return; }
      const text = list.map(function (r) {
        return '## ' + (r.author || '未署名') + '（' + new Date(r.createdAt).toLocaleString('zh-CN') + '）\n' +
          (r.note ? '反馈：' + r.note + '\n' : '') + '\n' + (r.outline || '（无提纲）');
      }).join('\n\n---\n\n');
      downloadText('反馈记录-' + new Date().toISOString().slice(0, 10) + '.md', text);
      toastFb('已导出全部记录。');
      return;
    }

    if (action === 'clear-all') {
      if (!isTeacher()) return;
      if (!confirm('清空本机全部反馈记录？此操作不可恢复。')) return;
      F.saveAll([]);
      toastFb('已清空。');
      mountFeedback();
      return;
    }
  });

  function copyText(text, done) {
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(text).then(done).catch(function () { toastFb('复制失败，请手动复制。'); });
    } else {
      window.prompt('复制提纲文字', text);
    }
  }

  function downloadText(filename, text) {
    const blob = new Blob([text], { type: 'text/markdown;charset=utf-8' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    setTimeout(function () { URL.revokeObjectURL(a.href); }, 1000);
  }

  function toastFb(msg) {
    let el = document.getElementById('fb-toast');
    if (!el) {
      el = document.createElement('div');
      el.id = 'fb-toast';
      el.className = 'toast';
      document.body.appendChild(el);
    }
    el.textContent = msg;
    el.classList.add('is-show');
    clearTimeout(el._timer);
    el._timer = setTimeout(function () { el.classList.remove('is-show'); }, 2400);
  }

  /* 初始补注入口；app.js 重渲染后由下方轻量检查补回。 */
  injectEntries();
  setInterval(injectEntries, 1000);
})();
