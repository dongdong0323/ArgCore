/* 仅为未来需要平台身份的业务预留；不接管本机草稿或页面初始化。 */
const lessonRoot = new URL('../', import.meta.url);
let student = null;
let confirmed = false;
let generation = 0;
let controller = null;
let lastSnapshot;

function canonical(value) {
  if (Array.isArray(value)) return value.map(canonical);
  if (value && typeof value === 'object') {
    return Object.fromEntries(Object.keys(value).sort().map(key => [key, canonical(value[key])]));
  }
  return value;
}

export function getIdentity() {
  return { confirmed, student: student ? structuredClone(student) : null };
}

function notify() {
  window.dispatchEvent(new CustomEvent('rdfz:workshop-identity', { detail: getIdentity() }));
}

export async function confirmIdentity() {
  const current = ++generation;
  controller?.abort();
  controller = new AbortController();
  student = null;
  confirmed = false;
  notify();
  try {
    const response = await fetch(new URL('_identity', lessonRoot), {
      credentials: 'same-origin',
      cache: 'no-store',
      signal: controller.signal
    });
    if (!response.ok) throw new Error('identity_unavailable');
    const identity = await response.json();
    if (current !== generation) return getIdentity();
    if (!identity || typeof identity !== 'object' || !Object.hasOwn(identity, 'student')) {
      throw new Error('identity_invalid');
    }
    student = identity.student ?? null;
    confirmed = true;
    notify();
  } catch (error) {
    if (current === generation) {
      student = null;
      confirmed = false;
      notify();
    }
  }
  return getIdentity();
}

/* 只允许业务在用户主动点击登录、切换身份或受保护操作时调用。 */
export function requestLogin() {
  const frame = window.frameElement;
  if (!frame) return false;
  frame.dispatchEvent(new CustomEvent('rdfz:lesson-identity'));
  return true;
}

/* 先监听再读取，快照只触发身份重新确认，不弹窗、不刷新页面。 */
window.addEventListener('message', event => {
  if (event.source !== window.parent || event.origin !== location.origin) return;
  const message = event.data;
  if (!message || message.type !== 'rdfz:lesson-identity-changed' || !Object.hasOwn(message, 'student')) return;
  const snapshot = JSON.stringify(canonical(message.student ?? null));
  if (snapshot === lastSnapshot) return;
  lastSnapshot = snapshot;
  void confirmIdentity();
});

void confirmIdentity();
