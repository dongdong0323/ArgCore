/* 构思台 · 课后作业增量模块：提交入口 + 反馈数据查看页。
 *
 * 约束：纯静态前端，无后端、无外部模型调用；不改动 app.js / workshop.js 既有闭包。
 * - 学生在「提交作业」页填写署名和一句反馈，连同当前构思提纲一起存进本机 localStorage。
 * - 「反馈数据」页在本机浏览器里查看、筛选、导出这些记录；后续平台给出真实接口后，
 *   再把 loadAll / saveOne 两个函数换成平台接口调用即可，页面与提交逻辑不动。
 * - localStorage 键名：argument-workshop-feedback-v1。
 */
(function () {
  const STORE_KEY = 'argument-workshop-feedback-v1';

  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, function (m) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[m];
    });
  }

  function loadAll() {
    try {
      const raw = localStorage.getItem(STORE_KEY);
      const list = raw ? JSON.parse(raw) : [];
      return Array.isArray(list) ? list : [];
    } catch (err) {
      return [];
    }
  }

  function saveAll(list) {
    try { localStorage.setItem(STORE_KEY, JSON.stringify(list)); } catch (err) { /* 容量不足等情况忽略 */ }
  }

  function getWorkshop() {
    try {
      const raw = localStorage.getItem('commentator-workshop-v2') || localStorage.getItem('commentator-academy-v1');
      if (!raw) return null;
      const parsed = JSON.parse(raw);
      return parsed && parsed.workshop ? parsed.workshop : null;
    } catch (err) {
      return null;
    }
  }

  function outlineText(ws) {
    if (!ws) return '（还没有构思内容）';
    if (window.Workshop && typeof window.Workshop.exportOutline === 'function') {
      return '议论文构思提纲\n\n' + window.Workshop.exportOutline(ws);
    }
    const lines = [];
    const claim = (ws.nodes || []).find(function (n) { return n.type === 'claim'; });
    if (claim) lines.push('中心论点：' + claim.text);
    (ws.nodes || []).forEach(function (n) {
      if (n.type === 'reason') lines.push('分论点：' + n.text);
      if (n.type === 'evidence') lines.push('论据：' + n.text);
      if (n.type === 'counter') lines.push('质疑：' + n.text);
    });
    return lines.join('\n') || '（还没有构思内容）';
  }

  /* 生成一条提交记录：结构化字段 + 提纲正文，便于后续接平台接口。 */
  function buildRecord(author, note, ws) {
    const now = new Date();
    return {
      id: 'fb' + now.getTime().toString(36) + Math.random().toString(36).slice(2, 6),
      author: author,
      note: note,
      createdAt: now.toISOString(),
      workshop: ws ? {
        material: ws.material || '',
        title: ws.title || '',
        nodes: (ws.nodes || []).map(function (n) {
          return { type: n.type, text: n.text, full: n.full || '', source: n.source || '' };
        })
      } : null,
      outline: outlineText(ws)
    };
  }

  function addRecord(record) {
    const list = loadAll();
    list.unshift(record);
    saveAll(list);
  }

  function removeRecord(id) {
    saveAll(loadAll().filter(function (r) { return r.id !== id; }));
  }

  window.Feedback = {
  KEY: STORE_KEY,
  loadAll: loadAll,
  addRecord: addRecord,
  removeRecord: removeRecord,
  getWorkshop: getWorkshop,
  outlineText: outlineText,
  buildRecord: buildRecord,
  esc: esc
  };
})();
