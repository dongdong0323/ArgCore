'use strict';

const fs = require('node:fs/promises');
const path = require('node:path');
const crypto = require('node:crypto');
const { startLessonApplication, withStoreWriteLock } = require('./rdfz-runtime/server.cjs');

const MAX_BODY_BYTES = 256 * 1024;
const MAX_ITEMS = 2000;
const STORE_SUBDIR = 'argcore';
const FEEDBACK_FILE = 'usage-feedback.json';
const SUBMISSIONS_FILE = 'submissions.json';

const VALID_RATINGS = new Set(['easy', 'ok', 'stuck']);
const VALID_USEFUL = new Set(['workshop', 'evidence', 'library', 'article', 'materials', 'none']);
const VALID_STUCK = new Set(['start', 'evidence', 'reason', 'warrant', 'ui', 'none']);
const VALID_NODE_TYPES = new Set(['claim', 'reason', 'evidence', 'warrant', 'analysis', 'counter']);

function jsonResponse(data, status = 200) {
  return new Response(JSON.stringify(data), {
    status,
    headers: {
      'Content-Type': 'application/json; charset=utf-8',
      'Cache-Control': 'private, no-store',
      'X-Content-Type-Options': 'nosniff',
    },
  });
}

function cleanText(value, maxLen) {
  if (typeof value !== 'string') return '';
  return value.replace(/\0/g, '').trim().slice(0, maxLen);
}

function cleanIdList(value, allowedSet) {
  if (!Array.isArray(value)) return [];
  const seen = new Set();
  const out = [];
  for (const item of value) {
    if (typeof item === 'string' && allowedSet.has(item) && !seen.has(item)) {
      seen.add(item);
      out.push(item);
    }
  }
  return out;
}

function cleanNodes(value) {
  if (!Array.isArray(value)) return [];
  const out = [];
  for (const raw of value) {
    if (!raw || typeof raw !== 'object') continue;
    const type = typeof raw.type === 'string' && VALID_NODE_TYPES.has(raw.type) ? raw.type : 'reason';
    const text = cleanText(raw.text, 500);
    if (!text) continue;
    const node = { type, text };
    const full = cleanText(raw.full, 2000);
    const source = cleanText(raw.source, 300);
    if (full) node.full = full;
    if (source) node.source = source;
    out.push(node);
    if (out.length >= 100) break;
  }
  return out;
}

class HttpError extends Error {
  constructor(status, code, message) {
    super(message || code);
    this.status = status;
    this.code = code;
  }
}

async function readJsonBody(request, maxBytes = MAX_BODY_BYTES) {
  const contentLength = request.headers.get('content-length');
  if (contentLength !== null) {
    const parsed = Number(contentLength);
    if (Number.isFinite(parsed) && parsed > maxBytes) {
      throw new HttpError(413, 'payload_too_large', '提交内容过大');
    }
  }
  const reader = request.body && typeof request.body.getReader === 'function'
    ? request.body.getReader()
    : null;
  if (!reader) {
    const text = await request.text();
    if (Buffer.byteLength(text, 'utf8') > maxBytes) {
      throw new HttpError(413, 'payload_too_large', '提交内容过大');
    }
    if (!text.trim()) return {};
    try {
      const obj = JSON.parse(text);
      if (!obj || typeof obj !== 'object' || Array.isArray(obj)) {
        throw new HttpError(400, 'invalid_json', '请求体必须是 JSON 对象');
      }
      return obj;
    } catch (err) {
      if (err instanceof HttpError) throw err;
      throw new HttpError(400, 'invalid_json', '请求体 JSON 格式无效');
    }
  }
  const chunks = [];
  let total = 0;
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    total += value.byteLength;
    if (total > maxBytes) {
      try { await reader.cancel(); } catch (_) { /* ignore */ }
      throw new HttpError(413, 'payload_too_large', '提交内容过大');
    }
    chunks.push(Buffer.from(value));
  }
  const text = Buffer.concat(chunks).toString('utf8');
  if (!text.trim()) return {};
  try {
    const obj = JSON.parse(text);
    if (!obj || typeof obj !== 'object' || Array.isArray(obj)) {
      throw new HttpError(400, 'invalid_json', '请求体必须是 JSON 对象');
    }
    return obj;
  } catch (err) {
    if (err instanceof HttpError) throw err;
    throw new HttpError(400, 'invalid_json', '请求体 JSON 格式无效');
  }
}

function getStoreDir(context) {
  const root = context && context.dataScope && context.dataScope.dataRoot;
  if (!root || typeof root !== 'string') return null;
  return path.join(root, STORE_SUBDIR);
}

async function readListFile(storeDir, fileName) {
  const filePath = path.join(storeDir, fileName);
  try {
    const raw = await fs.readFile(filePath, 'utf8');
    const parsed = JSON.parse(raw);
    if (parsed && Array.isArray(parsed.items)) return parsed.items;
    return [];
  } catch (err) {
    if (err && err.code === 'ENOENT') return [];
    throw err;
  }
}

async function writeListFileAtomic(storeDir, fileName, items) {
  await fs.mkdir(storeDir, { recursive: true });
  const target = path.join(storeDir, fileName);
  const tmp = path.join(storeDir, `.${fileName}.${process.pid}.${crypto.randomUUID()}.tmp`);
  const payload = JSON.stringify({ version: 1, items: items.slice(0, MAX_ITEMS) });
  await fs.writeFile(tmp, payload, 'utf8');
  try {
    await fs.rename(tmp, target);
  } catch (err) {
    await fs.unlink(tmp).catch(() => {});
    throw err;
  }
}

function serializeStudent(student) {
  if (!student) return null;
  return {
    kind: student.kind === 'guest' ? 'guest' : 'student',
    studentId: student.studentId || '',
    name: student.name || '',
    schoolId: student.schoolId || null,
    classId: student.classId || null,
    className: student.className || null,
    studentNumber: student.studentNumber || null,
    group: student.group != null ? student.group : null,
  };
}

function serializeTeacher(teacher) {
  if (!teacher) return null;
  return {
    userId: teacher.userId || '',
    classIds: Array.isArray(teacher.classIds) ? teacher.classIds.slice() : null,
    classes: Array.isArray(teacher.classes)
      ? teacher.classes.map(c => ({ id: c.id || '', name: c.name || '' }))
      : [],
  };
}

function stampAuthor(student) {
  return {
    studentId: student.studentId || '',
    studentKind: student.kind === 'guest' ? 'guest' : 'student',
    studentName: student.name || (student.kind === 'guest' ? '访客' : '未命名学生'),
    schoolId: student.schoolId || null,
    classId: student.classId || null,
    className: student.className || null,
    studentNumber: student.studentNumber || null,
    group: student.group != null ? student.group : null,
  };
}

function computeStats(feedback, submissions) {
  const feedbackStudents = new Set();
  const ratingCounts = { easy: 0, ok: 0, stuck: 0 };
  const usefulCounts = {};
  const stuckCounts = {};

  for (const item of feedback) {
    if (item && item.studentId) feedbackStudents.add(item.studentId);
    if (item && Object.prototype.hasOwnProperty.call(ratingCounts, item.rating)) {
      ratingCounts[item.rating] += 1;
    }
    if (item && Array.isArray(item.useful)) {
      for (const id of item.useful) {
        usefulCounts[id] = (usefulCounts[id] || 0) + 1;
      }
    }
    if (item && Array.isArray(item.stuck)) {
      for (const id of item.stuck) {
        stuckCounts[id] = (stuckCounts[id] || 0) + 1;
      }
    }
  }

  const submissionStudents = new Set();
  for (const item of submissions) {
    if (item && item.studentId) submissionStudents.add(item.studentId);
  }

  return {
    feedbackTotal: feedback.length,
    feedbackStudents: feedbackStudents.size,
    ratingCounts,
    usefulCounts,
    stuckCounts,
    submissionTotal: submissions.length,
    submissionStudents: submissionStudents.size,
  };
}

function makeId(prefix) {
  return `${prefix}_${Date.now().toString(36)}_${crypto.randomBytes(6).toString('hex')}`;
}

startLessonApplication(async ({ request, context, pathSegments }) => {
  const method = (request.method || 'GET').toUpperCase();
  const segs = Array.isArray(pathSegments) ? pathSegments : [];
  // pathSegments starts with 'api'
  const route = segs.slice(1);

  try {
    // Health check MUST run before any auth or dataScope access with zero disk I/O.
    if (method === 'GET' && route.length === 1 && route[0] === 'health') {
      return jsonResponse({ ok: true }, 200);
    }

    const teacher = context && context.teacher ? context.teacher : null;
    const student = context && context.student ? context.student : null;
    const dataMode = context && context.dataScope ? context.dataScope.mode : null;
    const storeDir = getStoreDir(context);

    // Session info (read-only, available to anonymous / student / teacher).
    if (method === 'GET' && route.length === 1 && route[0] === 'session') {
      return jsonResponse({
        ok: true,
        mode: dataMode,
        role: teacher ? 'teacher' : student ? 'student' : 'anonymous',
        teacher: serializeTeacher(teacher),
        student: serializeStudent(student),
      });
    }

    // Student's own submitted records.
    if (method === 'GET' && route.length === 1 && route[0] === 'my-records') {
      if (!student || !storeDir) {
        return jsonResponse({ ok: false, error: 'login_required', message: '请先登录后查看我的记录' }, 401);
      }
      const [allFeedback, allSubmissions] = await Promise.all([
        readListFile(storeDir, FEEDBACK_FILE),
        readListFile(storeDir, SUBMISSIONS_FILE),
      ]);
      const sid = student.studentId;
      return jsonResponse({
        ok: true,
        feedback: allFeedback.filter(item => item && item.studentId === sid),
        submissions: allSubmissions.filter(item => item && item.studentId === sid),
      });
    }

    // Submit usage feedback (verified student/guest only).
    if (method === 'POST' && route.length === 1 && route[0] === 'feedback') {
      if (!student || !storeDir) {
        return jsonResponse({ ok: false, error: 'login_required', message: '请先登录后再提交反馈' }, 401);
      }
      const body = await readJsonBody(request);
      const rating = typeof body.rating === 'string' && VALID_RATINGS.has(body.rating) ? body.rating : '';
      if (!rating) {
        return jsonResponse({ ok: false, error: 'invalid_rating', message: '请选择整体使用体验' }, 400);
      }
      const useful = cleanIdList(body.useful, VALID_USEFUL);
      const stuck = cleanIdList(body.stuck, VALID_STUCK);
      const view = cleanText(body.view, 40) || 'workshop';
      const note = cleanText(body.note, 500);

      const item = {
        id: makeId('fb'),
        createdAt: new Date().toISOString(),
        view,
        rating,
        useful,
        stuck,
        note,
        ...stampAuthor(student),
      };

      await withStoreWriteLock(storeDir, async () => {
        const list = await readListFile(storeDir, FEEDBACK_FILE);
        list.unshift(item);
        await writeListFileAtomic(storeDir, FEEDBACK_FILE, list);
      });

      return jsonResponse({ ok: true, item }, 201);
    }

    // Submit outline / homework (verified student/guest only).
    if (method === 'POST' && route.length === 1 && route[0] === 'submissions') {
      if (!student || !storeDir) {
        return jsonResponse({ ok: false, error: 'login_required', message: '请先登录后再提交构思' }, 401);
      }
      const body = await readJsonBody(request);
      const title = cleanText(body.title, 120);
      const material = cleanText(body.material, 5000);
      const claim = cleanText(body.claim, 500);
      const outline = cleanText(body.outline, 20000);
      const note = cleanText(body.note, 500);
      const nodes = cleanNodes(body.nodes);

      if (!claim && !outline && !nodes.length && !note) {
        return jsonResponse({ ok: false, error: 'empty_submission', message: '请先写下论点、构思卡片或留言后再提交' }, 400);
      }

      const reasonCount = nodes.filter(n => n.type === 'reason').length;
      const evidenceCount = nodes.filter(n => n.type === 'evidence').length;
      const warrantCount = nodes.filter(n => n.type === 'warrant').length;
      const analysisCount = nodes.filter(n => n.type === 'analysis').length;
      const derivedClaim = claim || (nodes.find(n => n.type === 'claim')?.text || '');

      const item = {
        id: makeId('sub'),
        createdAt: new Date().toISOString(),
        title,
        material,
        claim: derivedClaim,
        outline,
        note,
        nodes,
        nodeCount: nodes.length,
        reasonCount,
        evidenceCount,
        warrantCount,
        analysisCount,
        ...stampAuthor(student),
      };

      await withStoreWriteLock(storeDir, async () => {
        const list = await readListFile(storeDir, SUBMISSIONS_FILE);
        list.unshift(item);
        await writeListFileAtomic(storeDir, SUBMISSIONS_FILE, list);
      });

      return jsonResponse({ ok: true, item }, 201);
    }

    // Teacher management overview (strictly requires context.teacher).
    if (method === 'GET' && route.length === 2 && route[0] === 'teacher' && route[1] === 'overview') {
      if (!teacher || !storeDir) {
        return jsonResponse({ ok: false, error: 'teacher_required', message: '仅限从平台管理后台进入的教师查看' }, 403);
      }
      const [feedback, submissions] = await Promise.all([
        readListFile(storeDir, FEEDBACK_FILE),
        readListFile(storeDir, SUBMISSIONS_FILE),
      ]);
      return jsonResponse({
        ok: true,
        teacher: serializeTeacher(teacher),
        dataMode,
        stats: computeStats(feedback, submissions),
        feedback,
        submissions,
      });
    }

    // Teacher delete feedback record.
    if (method === 'DELETE' && route.length === 3 && route[0] === 'teacher' && route[1] === 'feedback') {
      if (!teacher || !storeDir) {
        return jsonResponse({ ok: false, error: 'teacher_required', message: '仅限教师操作' }, 403);
      }
      const targetId = cleanText(route[2], 80);
      if (!targetId) return jsonResponse({ ok: false, error: 'invalid_id' }, 400);
      let removed = false;
      await withStoreWriteLock(storeDir, async () => {
        const list = await readListFile(storeDir, FEEDBACK_FILE);
        const next = list.filter(item => item && item.id !== targetId);
        removed = next.length !== list.length;
        if (removed) await writeListFileAtomic(storeDir, FEEDBACK_FILE, next);
      });
      return jsonResponse({ ok: true, removed });
    }

    // Teacher delete submission record.
    if (method === 'DELETE' && route.length === 3 && route[0] === 'teacher' && route[1] === 'submissions') {
      if (!teacher || !storeDir) {
        return jsonResponse({ ok: false, error: 'teacher_required', message: '仅限教师操作' }, 403);
      }
      const targetId = cleanText(route[2], 80);
      if (!targetId) return jsonResponse({ ok: false, error: 'invalid_id' }, 400);
      let removed = false;
      await withStoreWriteLock(storeDir, async () => {
        const list = await readListFile(storeDir, SUBMISSIONS_FILE);
        const next = list.filter(item => item && item.id !== targetId);
        removed = next.length !== list.length;
        if (removed) await writeListFileAtomic(storeDir, SUBMISSIONS_FILE, next);
      });
      return jsonResponse({ ok: true, removed });
    }

    return jsonResponse({ ok: false, error: 'not_found' }, 404);
  } catch (err) {
    if (err instanceof HttpError) {
      return jsonResponse({ ok: false, error: err.code, message: err.message }, err.status);
    }
    console.error('[argcore-server]', err && err.message ? err.message : err);
    return jsonResponse({ ok: false, error: 'internal_error', message: '服务暂不可用，请稍后重试' }, 500);
  }
});
