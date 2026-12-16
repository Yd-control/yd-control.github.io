// الحالة العامة، الكتابة مع سجل التدقيق، الملفات، أدوات الواجهة، النماذج
import { ENT, ROLES, ROLE_PERMS, PERMS, STATUS, PLAN_COLS, OPS_COLS, STRUCT_COLS, DEPS, CHANGE_KEYS, COL_STAGE, stageNo } from './schema.js?v=15';
import { ic } from './icons.js?v=15';

export const S = { backend: null, user: null, me: null, c: {}, ready: false, listeners: new Set(), unsubs: [] };
export const ALL_COLS = [...PLAN_COLS, ...OPS_COLS, 'users', 'settings', 'versions', 'audit', 'trash'];

/* ---------- أدوات عامة ---------- */
export const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
export const nl2br = (s) => esc(s).replace(/\n/g, '<br>');
export const uid = () => Math.random().toString(36).slice(2, 10) + Date.now().toString(36).slice(-5);
export const nowISO = () => new Date().toISOString();
export const todayStr = () => { const d = new Date(); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };
const LOC = 'ar-AE-u-nu-latn-ca-gregory';
export const fmtDate = (s, o = { day: 'numeric', month: 'long', year: 'numeric' }) => { if (!s) return '—'; const d = new Date(String(s).length === 10 ? s + 'T00:00:00' : s); return isNaN(d) ? '—' : new Intl.DateTimeFormat(LOC, o).format(d); };
export const fmtShort = (s) => fmtDate(s, { day: 'numeric', month: 'numeric', year: 'numeric' });
export const fmtDT = (s) => fmtDate(s, { day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' });
export const fmtNum = (n, d = 1) => (n === null || n === undefined || n === '' || isNaN(n) ? '—' : Number(n).toLocaleString('en-US', { maximumFractionDigits: d }));
export const daysBetween = (a, b) => Math.round((new Date(b + 'T00:00:00') - new Date(a + 'T00:00:00')) / 864e5);
export const norm = (s) => String(s || '').replace(/[ًٌٍَُِّْـ]/g, '').replace(/[أإآ]/g, 'ا').replace(/ة/g, 'ه').replace(/ى/g, 'ي').replace(/\s+/g, ' ').trim().toLowerCase();
export function debounce(fn, ms) { let t, last; const d = (...a) => { last = a; clearTimeout(t); t = setTimeout(() => { t = null; fn(...a); }, ms); }; d.cancel = () => { clearTimeout(t); const was = !!t; t = null; return was; }; d.flush = () => { if (d.cancel()) fn(...(last || [])); }; return d; }
export const rerender = () => S.rerender && S.rerender();
export const on = (fn) => { S.listeners.add(fn); return () => S.listeners.delete(fn); };
const notify = debounce(() => S.listeners.forEach((f) => f()), 60);

/* ---------- البيانات ---------- */
export const col = (c) => S.c[c] || [];
export const byId = (c, id) => (id ? col(c).find((d) => d.id === id) : null);
export const setting = (id) => byId('settings', id) || {};
export const planStatus = () => setting('plan').status || 'none';
export const planLocked = () => ['approved', 'review'].includes(planStatus());
export const sortBy = (arr, k = 'order') => [...arr].sort((a, b) => (a[k] ?? 9999) - (b[k] ?? 9999) || String(a.code || '').localeCompare(String(b.code || ''), 'en', { numeric: true }) || String(a.createdAt || '').localeCompare(String(b.createdAt || '')));

export function subscribeAll() {
  S.unsubs.forEach((u) => u && u()); S.unsubs = [];
  const role = S.me?.role;
  const cols = ALL_COLS.filter((c) => {
    if (c === 'audit') return can('viewAudit');
    if (c === 'trash') return role === 'principal';
    if (c === 'correspondence') return role !== 'reader';
    return true;
  });
  let pending = new Set(cols);
  for (const c of cols) {
    S.unsubs.push(S.backend.subscribe(c, (docs) => {
      S.c[c] = docs;
      if (c === 'users') refreshMe();
      if (pending.has(c)) { pending.delete(c); if (!pending.size) S.ready = true; }
      notify();
    }, (e) => { console.warn('subscribe', c, e); pending.delete(c); if (!pending.size) S.ready = true; notify(); }));
  }
}
function refreshMe() {
  if (!S.user) return;
  const u = col('users').find((x) => x.id === S.user.uid);
  if (u) S.me = { ...u, uid: S.user.uid };
}

/* ---------- الأشخاص والصلاحيات ---------- */
export const roleName = (r) => ROLES[r] || r;
export function can(p) {
  const me = S.me; if (!me || me.active === false) return false;
  if (me.role === 'principal') return true;
  if (me.perms && p in me.perms) return !!me.perms[p];
  return (ROLE_PERMS[me.role] || []).includes(p);
}
export const isP = () => S.me?.role === 'principal';
export function people() { // حسابات نشطة (بدون تكرار personId)
  const m = new Map();
  for (const u of col('users')) if (u.active !== false && u.personId) m.set(u.personId, u);
  return [...m.values()].sort((a, b) => a.name.localeCompare(b.name, 'ar'));
}
export const personById = (pid) => col('users').find((u) => u.personId === pid && u.active !== false) || col('users').find((u) => u.personId === pid);
export function refLabel(ref) {
  if (!ref) return '';
  if (Array.isArray(ref)) return ref.map(refLabel).filter(Boolean).join('، ');
  const [t, ...rest] = String(ref).split(':'); const v = rest.join(':');
  if (t === 'u') return personById(v)?.name || 'مستخدم محذوف';
  if (t === 't') return byId('teams', v)?.name || 'فريق محذوف';
  if (t === 'n') return v;
  return personById(ref)?.name || ref;
}
// هل العنصر مسند إلي؟ (مباشرة أو عبر فريقي)
export function isMine(d) {
  if (!S.me) return false; const p = S.me.personId;
  const refs = [d.owner, d.entry, ...(d.assignees || []).map((x) => 'u:' + x), ...(d.members || []).map((x) => 'u:' + x)];
  if (refs.includes('u:' + p)) return true;
  if (S.me.team && refs.includes('t:' + S.me.team)) return true;
  return false;
}
export function canEdit(c, d) {
  if (!S.me || S.me.role === 'reader' || S.me.active === false) return false;
  if (isP()) return true;
  if (['correspondence', 'events', 'tasks', 'improvements'].includes(c)) return can('manageOps') || (d && d.id && isMine(d));
  if (c === 'criteria') return can('editPlan');
  const ps = planStatus();
  if (STRUCT_COLS.includes(c) || c === 'teams' || c === 'kpis') return can('editPlan') && !['review', 'approved'].includes(ps);
  if (c === 'initiatives' || c === 'activities') {
    if (ps === 'review') return false;
    if (ps === 'approved' && d && ['approved', 'inprogress', 'done', 'stalled', 'review'].includes(d.status)) return false; // التعديل بعد الاعتماد للمدير أو عبر فتح التعديل
    if (can('editPlan')) return true;
    if (can('editTeam') && S.me.team && d && teamOf(c, d) === S.me.team) return true;
  }
  return false;
}
export function teamOf(c, d) {
  const t = (r) => (r && String(r).startsWith('t:') ? r.slice(2) : null);
  if (c === 'initiatives') return d.team || t(d.owner) || t(d.execTeam);
  if (c === 'activities') { const i = byId('initiatives', d.initiativeId); return d.team || t(d.owner) || (i && teamOf('initiatives', i)); }
  return null;
}

/* ---------- الكتابة ---------- */
export function entTitle(c, d) {
  if (!d) return '';
  const name = d.name || d.title || d.text || d.desc || d.subject || d.problem || d.gap || '';
  const short = String(name).length > 90 ? String(name).slice(0, 88) + '…' : name;
  return (d.code ? d.code + ' — ' : '') + short;
}
export async function save(c, data, { id, action, silent } = {}) {
  const isNew = !id || !byId(c, id);
  id = id || S.backend.newId(c);
  const stamp = { updatedAt: nowISO(), updatedBy: S.me?.personId || null, updatedByName: S.me?.name || null };
  const doc = isNew ? { ...data, ...stamp, createdAt: nowISO(), createdBy: S.me?.personId || null, createdByName: S.me?.name || null } : { ...data, ...stamp };
  if (isNew && doc.order === undefined && ENT[c]) doc.order = col(c).length + 1;
  await S.backend.set(`${c}/${id}`, doc, true);
  if (!silent) audit(action || (isNew ? 'إضافة' : 'تعديل'), c, id, entTitle(c, { ...(byId(c, id) || {}), ...doc }), isNew ? null : Object.keys(data).filter((k) => !k.startsWith('_')).join('، '));
  return id;
}
export async function remove(c, id) {
  const d = byId(c, id); if (!d) return;
  const tid = S.backend.newId('trash');
  await S.backend.batch([
    { op: 'set', path: `trash/${tid}`, data: { col: c, docId: id, data: JSON.stringify(d), title: entTitle(c, d), deletedAt: nowISO(), deletedBy: S.me?.name } },
    { op: 'del', path: `${c}/${id}` }]);
  audit('حذف', c, id, entTitle(c, d));
}
export function audit(action, c, id, title, details) {
  if (!S.backend || !S.me) return;
  const aid = S.backend.newId('audit');
  S.backend.set(`audit/${aid}`, { at: nowISO(), uid: S.user.uid, personId: S.me.personId, name: S.me.name, role: S.me.role, action, col: c || null, docId: id || null, title: title || null, details: details || null }, false).catch((e) => console.warn('audit', e));
}

/* ---------- الملفات (تُخزن في Firestore على أجزاء — لا تحتاج خطة مدفوعة) ---------- */
const CHUNK = 700000; export const MAX_FILE = 8 * 1024 * 1024;
export async function putFile(file, meta = {}) {
  if (file.size > MAX_FILE) throw new Error(`حجم الملف ${(file.size / 1048576).toFixed(1)} ميجابايت يتجاوز الحد (8 ميجابايت)`);
  const b64 = await new Promise((res, rej) => { const r = new FileReader(); r.onload = () => res(String(r.result).split(',')[1]); r.onerror = rej; r.readAsDataURL(file); });
  const id = S.backend.newId('files'); const n = Math.ceil(b64.length / CHUNK) || 1;
  const ops = [{ op: 'set', path: `files/${id}`, data: { name: file.name, mime: file.type || 'application/octet-stream', size: file.size, chunks: n, at: nowISO(), by: S.me?.personId, ...meta } }];
  for (let i = 0; i < n; i++) ops.push({ op: 'set', path: `files/${id}/chunks/${i}`, data: { i, d: b64.slice(i * CHUNK, (i + 1) * CHUNK) } });
  // الجزء الأكبر من 1MB لا يُجمع في دفعة واحدة؛ نرسل كل جزء منفرداً
  await S.backend.set(ops[0].path, ops[0].data);
  for (const o of ops.slice(1)) await S.backend.set(o.path, o.data);
  return { fileId: id, fileName: file.name, mime: file.type, size: file.size };
}
export async function getFileBlob(fileId) {
  const meta = await S.backend.get(`files/${fileId}`); if (!meta) throw new Error('الملف غير موجود');
  const parts = (await S.backend.list(`files/${fileId}/chunks`)).sort((a, b) => a.i - b.i).map((p) => p.d).join('');
  const bin = atob(parts); const arr = new Uint8Array(bin.length); for (let i = 0; i < bin.length; i++) arr[i] = bin.charCodeAt(i);
  return { blob: new Blob([arr], { type: meta.mime }), meta };
}
export async function deleteFile(fileId) {
  const parts = await S.backend.list(`files/${fileId}/chunks`);
  await S.backend.batch([...parts.map((p) => ({ op: 'del', path: `files/${fileId}/chunks/${p.id}` })), { op: 'del', path: `files/${fileId}` }]);
}
export async function openFile(fileId) {
  toast('جارٍ فتح الملف…');
  const w = /iPhone|iPad|iPod/.test(navigator.userAgent) ? null : window.open('', '_blank');
  try {
    const { blob, meta } = await getFileBlob(fileId); const url = URL.createObjectURL(blob);
    if (w) w.location = url; else { const a = document.createElement('a'); a.href = url; a.target = '_blank'; a.rel = 'noopener'; if (!/pdf|image/.test(meta.mime)) a.download = meta.name; document.body.appendChild(a); a.click(); a.remove(); }
    setTimeout(() => URL.revokeObjectURL(url), 120000);
  } catch (e) { if (w) w.close(); toast(e.message, 'err'); }
}
// تنزيل/مشاركة ملف مُنتج (يدعم iPhone عبر نافذة المشاركة)
export async function deliver(blob, name) {
  const ios = /iPhone|iPad|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
  if (ios && navigator.canShare) {
    const f = new File([blob], name, { type: blob.type });
    if (navigator.canShare({ files: [f] })) { try { await navigator.share({ files: [f], title: name }); return; } catch (e) { if (e.name === 'AbortError') return; } }
  }
  const url = URL.createObjectURL(blob); const a = document.createElement('a'); a.href = url; a.download = name; document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 60000);
}
export const safeName = (s) => String(s).replace(/[\\/:*?"<>|#&'،]/g, ' ').replace(/[–—ـ]/g, '-').replace(/\s+/g, ' ').trim();

/* ---------- أدوات الواجهة ---------- */
export function toast(msg, type = 'ok') {
  const t = document.createElement('div'); t.className = 'toast ' + type; t.innerHTML = `${ic(type === 'err' ? 'alert' : type === 'info' ? 'info' : 'check')}<span>${esc(msg)}</span>`;
  document.getElementById('toasts').appendChild(t); setTimeout(() => t.classList.add('out'), 3200); setTimeout(() => t.remove(), 3700);
}
export const badge = (s, map = STATUS) => { const x = map[s] || { t: s || '—', c: 'gray' }; return `<span class="badge b-${x.c}">${esc(x.t)}</span>`; };
export const chip = (t, c = 'gray') => `<span class="badge b-${c}">${esc(t)}</span>`;
export const empty = (msg = 'لا توجد بيانات بعد', sub = '') => `<div class="empty">${ic('info')}<div><b>${esc(msg)}</b>${sub ? `<p>${sub}</p>` : ''}</div></div>`;

export function modal({ title, body, actions = [], wide, onClose }) {
  const wrap = document.createElement('div'); wrap.className = 'modal-wrap';
  wrap.innerHTML = `<div class="modal ${wide ? 'wide' : ''}" role="dialog" aria-modal="true"><header><h3>${esc(title)}</h3><button class="icon-btn" data-x aria-label="إغلاق">${ic('x')}</button></header><div class="modal-body"></div><footer></footer></div>`;
  const mb = wrap.querySelector('.modal-body'); if (typeof body === 'string') mb.innerHTML = body; else if (body) mb.appendChild(body);
  const ft = wrap.querySelector('footer');
  const close = () => { wrap.classList.add('out'); setTimeout(() => wrap.remove(), 180); onClose && onClose(); document.body.classList.toggle('noscroll', document.querySelectorAll('.modal-wrap:not(.out)').length > 0); };
  for (const a of actions) {
    const b = document.createElement('button'); b.className = 'btn ' + (a.cls || ''); b.innerHTML = (a.icon ? ic(a.icon) : '') + esc(a.t);
    b.onclick = async () => { if (a.fn) { b.disabled = true; try { const r = await a.fn(close, wrap); if (r !== false && a.close !== false) close(); } catch (e) { console.error(e); toast(e.message || String(e), 'err'); } finally { b.disabled = false; } } else close(); };
    ft.appendChild(b);
  }
  if (!actions.length) ft.remove();
  wrap.querySelector('[data-x]').onclick = close;
  wrap.addEventListener('mousedown', (e) => { if (e.target === wrap) close(); });
  const esc_ = (e) => { if (e.key === 'Escape' && document.querySelectorAll('.modal-wrap:not(.out)').length && [...document.querySelectorAll('.modal-wrap:not(.out)')].pop() === wrap) { document.removeEventListener('keydown', esc_); close(); } };
  document.addEventListener('keydown', esc_);
  document.body.appendChild(wrap); document.body.classList.add('noscroll');
  return { close, el: wrap, body: mb };
}
export function confirmDlg(msg, { ok = 'تأكيد', danger } = {}) {
  return new Promise((res) => {
    let done = false;
    modal({ title: 'تأكيد', body: `<p class="lead">${esc(msg)}</p>`, onClose: () => !done && res(false),
      actions: [{ t: ok, cls: danger ? 'danger' : 'primary', fn: () => { done = true; res(true); } }, { t: 'إلغاء', fn: () => { done = true; res(false); } }] });
  });
}
export function askText(title, label, { req = true, ok = 'حفظ', value = '' } = {}) {
  return new Promise((res) => {
    let done = false;
    modal({ title, body: `<label class="fld"><span>${esc(label)}</span><textarea rows="4" id="askT">${esc(value)}</textarea></label>`, onClose: () => !done && res(null),
      actions: [{ t: ok, cls: 'primary', fn: (c, w) => { const v = w.querySelector('#askT').value.trim(); if (req && !v) { toast('هذا الحقل مطلوب', 'err'); return false; } done = true; res(v); } }, { t: 'إلغاء', fn: () => { done = true; res(null); } }] });
  });
}

/* ---------- عرض المراجع ---------- */
export function refName(c, id) { const d = byId(c, id); return d ? entTitle(c, d) : ''; }
export function optLabel(f, v) { return f.optLabel ? f.optLabel(v) : v; }
export function fieldText(f, d) {
  const v = d[f.k];
  if (v === undefined || v === null || v === '' || (Array.isArray(v) && !v.length)) return '';
  switch (f.type) {
    case 'ref': return refName(f.col, v);
    case 'refs': return v.map((x) => refName(f.col, x)).filter(Boolean).join('؛ ');
    case 'person': return refLabel(v);
    case 'persons': return v.map((x) => refLabel(x.includes(':') ? x : 'u:' + x)).join('، ');
    case 'bool': return v ? 'نعم' : 'لا';
    case 'date': return fmtShort(v);
    case 'select': return optLabel(f, v);
    default: return String(v);
  }
}

/* ---------- محرر النماذج مع الحفظ التلقائي ---------- */
export function personOptions(f, val) {
  const ppl = people(); const teams = f.usersOnly ? [] : sortBy(col('teams'));
  const isN = val && String(val).startsWith('n:');
  let o = `<option value="">— اختر —</option>`;
  if (ppl.length) o += `<optgroup label="أعضاء التطبيق">${ppl.map((p) => `<option value="u:${p.personId}" ${val === 'u:' + p.personId ? 'selected' : ''}>${esc(p.name)} (${esc(roleName(p.role))})</option>`).join('')}</optgroup>`;
  if (teams.length && !f.noTeam) o += `<optgroup label="الفرق واللجان">${teams.map((t) => `<option value="t:${t.id}" ${val === 't:' + t.id ? 'selected' : ''}>${esc(t.name)}</option>`).join('')}</optgroup>`;
  if (!f.usersOnly) o += `<option value="__n" ${isN ? 'selected' : ''}>اسم آخر (كتابة يدوية)…</option>`;
  return o;
}
export function fieldHTML(f, d, c) {
  const v = d[f.k] ?? (d.id ? undefined : f.def);
  const id = 'f_' + f.k; const req = f.req ? '<i class="reqm">*</i>' : '';
  const lab = `<span>${esc(f.l)}${req}</span>`;
  const hint = f.hint ? `<small class="hint">${esc(f.hint)}</small>` : '';
  switch (f.type) {
    case 'textarea': return `<label class="fld full">${lab}<textarea id="${id}" data-k="${f.k}" rows="3" placeholder="${esc(f.ph || '')}">${esc(v || '')}</textarea>${hint}</label>`;
    case 'number': return `<label class="fld">${lab}<input id="${id}" data-k="${f.k}" type="number" step="any" inputmode="decimal" value="${v ?? ''}">${hint}</label>`;
    case 'score': return `<label class="fld">${lab}<div class="score" data-k="${f.k}" data-type="score">${[1, 2, 3, 4, 5].map((n) => `<button type="button" class="${Number(v) === n ? 'on' : ''}" data-v="${n}">${n}</button>`).join('')}</div></label>`;
    case 'date': return `<label class="fld">${lab}<input id="${id}" data-k="${f.k}" type="date" value="${v || ''}">${hint}</label>`;
    case 'combo': {
      const other = v && !f.opts.includes(v);
      return `<label class="fld ${f.wide ? 'full' : ''}">${lab}<select id="${id}" data-k="${f.k}" data-type="combo"><option value="">— اختر —</option>${f.opts.map((o) => `<option value="${esc(o)}" ${v === o ? 'selected' : ''}>${esc(o)}</option>`).join('')}<option value="__o" ${other ? 'selected' : ''}>أخرى (كتابة يدوية)…</option></select><input class="pname ${other ? '' : 'hide'}" data-pn="${f.k}" placeholder="اكتب القيمة" value="${other ? esc(v) : ''}">${hint}</label>`;
    }
    case 'fixed': return `<div class="fld full">${lab}<div class="fixed-list" data-k="${f.k}" data-type="fixed">${f.value.split('، ').map((o) => `<span class="fx">${ic('check')}${esc(o)}</span>`).join('')}</div>${hint}</div>`;
    case 'chips': {
      const set = new Set(String(v || '').split('، ').filter(Boolean));
      const extra = [...set].filter((x) => !f.opts.includes(x));
      return `<div class="fld full">${lab}<div class="multi chips" data-k="${f.k}" data-type="chips">${[...f.opts, ...extra].map((o) => `<label class="opt"><input type="checkbox" value="${esc(o)}" ${set.has(o) ? 'checked' : ''}><span>${esc(o)}</span></label>`).join('')}</div>${hint}</div>`;
    }
    case 'bool': return `<label class="fld chk full"><input id="${id}" data-k="${f.k}" type="checkbox" ${v ? 'checked' : ''}><span>${esc(f.l)}</span>${hint}</label>`;
    case 'select': return `<label class="fld">${lab}<select id="${id}" data-k="${f.k}"><option value="">— اختر —</option>${f.opts.map((o) => `<option value="${esc(o)}" ${v === o ? 'selected' : ''}>${esc(optLabel(f, o))}</option>`).join('')}</select>${hint}</label>`;
    case 'ref': {
      const items = refItems(f.col, c, d);
      return `<label class="fld">${lab}<select id="${id}" data-k="${f.k}"><option value="">— اختر —</option>${items.map((x) => `<option value="${x.id}" ${v === x.id ? 'selected' : ''}>${esc(entTitle(f.col, x))}</option>`).join('')}</select>${!items.length ? `<small class="hint warn">لا توجد عناصر في «${esc(ENT[f.col].t)}» بعد</small>` : hint}</label>`;
    }
    case 'refs': {
      const items = refItems(f.col, c, d); const set = new Set(v || []);
      return `<div class="fld full">${lab}<div class="multi" data-k="${f.k}" data-type="refs">${items.length ? items.map((x) => `<label class="opt"><input type="checkbox" value="${x.id}" ${set.has(x.id) ? 'checked' : ''}><span>${esc(entTitle(f.col, x))}</span></label>`).join('') : `<small class="hint warn">لا توجد عناصر في «${esc(ENT[f.col].t)}» بعد</small>`}</div>${hint}</div>`;
    }
    case 'person': {
      const isN = v && String(v).startsWith('n:');
      return `<label class="fld">${lab}<select id="${id}" data-k="${f.k}" data-type="person">${personOptions(f, v)}</select><input class="pname ${isN ? '' : 'hide'}" data-pn="${f.k}" placeholder="اكتب الاسم" value="${isN ? esc(v.slice(2)) : ''}">${hint}</label>`;
    }
    case 'persons': {
      const set = new Set(v || []); const ppl = people();
      return `<div class="fld full">${lab}<div class="multi" data-k="${f.k}" data-type="persons">${ppl.length ? ppl.map((p) => `<label class="opt"><input type="checkbox" value="${p.personId}" ${set.has(p.personId) ? 'checked' : ''}><span>${esc(p.name)}</span></label>`).join('') : '<small class="hint">أضف حسابات المستخدمين من «المستخدمون والصلاحيات» لتظهر هنا</small>'}</div>${hint}</div>`;
    }
    default: return `<label class="fld">${lab}<input id="${id}" data-k="${f.k}" type="text" value="${esc(v ?? '')}" placeholder="${esc(f.ph || '')}">${hint}</label>`;
  }
}
function refItems(rc, c, d) {
  let items = sortBy(col(rc));
  if (rc === 'swot' && d.domainId) items = items.filter((x) => x.domainId === d.domainId || (d.swotIds || []).includes(x.id));
  return items;
}
export function readForm(root, fields) {
  const out = {};
  for (const f of fields) {
    const el = root.querySelector(`[data-k="${f.k}"]`); if (!el) continue;
    if (f.type === 'bool') out[f.k] = el.checked;
    else if (f.type === 'number') out[f.k] = el.value === '' ? null : Number(el.value);
    else if (f.type === 'score') { const on = el.querySelector('.on'); out[f.k] = on ? Number(on.dataset.v) : null; }
    else if (f.type === 'refs' || f.type === 'persons') out[f.k] = [...el.querySelectorAll('input:checked')].map((i) => i.value);
    else if (f.type === 'fixed') out[f.k] = f.value;
    else if (f.type === 'combo') { out[f.k] = el.value === '__o' ? root.querySelector(`[data-pn="${f.k}"]`).value.trim() : el.value; }
    else if (f.type === 'chips') out[f.k] = [...el.querySelectorAll('input:checked')].map((i) => i.value).join('، ');
    else if (f.type === 'person') { out[f.k] = el.value === '__n' ? (root.querySelector(`[data-pn="${f.k}"]`).value.trim() ? 'n:' + root.querySelector(`[data-pn="${f.k}"]`).value.trim() : '') : el.value; }
    else out[f.k] = el.value.trim();
  }
  return out;
}
export function missingReq(fields, data) {
  return fields.filter((f) => f.req && (data[f.k] === undefined || data[f.k] === null || data[f.k] === '' || (Array.isArray(data[f.k]) && !data[f.k].length))).map((f) => f.l);
}
export function wireForm(root, onChange) {
  root.addEventListener('click', (e) => {
    const b = e.target.closest('.score button'); if (!b) return;
    b.parentElement.querySelectorAll('button').forEach((x) => x.classList.toggle('on', x === b)); onChange();
  });
  root.addEventListener('change', (e) => {
    if (e.target.dataset.type === 'person' || e.target.dataset.type === 'combo') { const pn = root.querySelector(`[data-pn="${e.target.dataset.k}"]`); const on = e.target.value === '__n' || e.target.value === '__o'; pn.classList.toggle('hide', !on); if (on) pn.focus(); }
    onChange();
  });
  root.addEventListener('input', (e) => { if (e.target.matches('input[type=text],textarea,input[type=number],[data-pn]')) onChange(true); });
}

// نافذة تحرير كيان مع حفظ تلقائي
export function editEntity(c, id, preset = {}, { onSaved, fields: onlyFields, title } = {}) {
  const def = ENT[c]; const existing = id ? byId(c, id) : null;
  let d = existing ? { ...existing } : { ...preset };
  if (!existing && def.code && !d.code) d.code = nextCode(c, d);
  const editable = canEdit(c, existing || d);
  const fields = onlyFields ? def.fields.filter((f) => onlyFields.includes(f.k)) : def.fields;
  const main = onlyFields ? fields : fields.filter((f) => f.grp !== 'resp'); const resp = onlyFields ? [] : fields.filter((f) => f.grp === 'resp');
  const body = document.createElement('div');
  const links = existing ? linksHTML(c, existing) : '';
  const stale = existing ? staleLinks().filter((x) => x.c === c && x.d.id === id) : [];
  body.innerHTML = `${stale.length ? `<div class="note warn stale-note">${ic('alert')} <b>تم تعديل عنصر مرتبط به بعد آخر مراجعة لهذا العنصر:</b> ${stale.map((x) => `«${esc(entTitle(x.pc, x.p))}» (${esc(changedKeyLabels(x.pc, x.p.changedKeys))})`).join('، ')}. راجع الحقول وعدّلها إن لزم، أو أكّد أنه ما زال متوافقاً. ${canEdit(c, existing) ? `<button type="button" class="btn sm" data-okstale>${ic('check')} تأكيد التوافق</button>` : ''}</div>` : ''}${links}${existing?.aiSuggested ? `<div class="note ai">${ic('bot')} هذا العنصر من <b>مقترحات المساعد الذكي</b> وتم قبوله؛ راجعه قبل الاعتماد.</div>` : ''}
    <form class="grid-form" onsubmit="return false">${main.map((f) => fieldHTML(f, d, c)).join('')}</form>
    ${resp.length ? `<details class="sub"><summary>${ic('resp')} المسؤوليات والموارد (المرحلة ${stageNo('resp')})</summary><form class="grid-form">${resp.map((f) => fieldHTML(f, d, c)).join('')}</form></details>` : ''}
    <div class="savestate" aria-live="polite"></div>`;
  if (!editable) body.querySelectorAll('input,select,textarea,button').forEach((x) => (x.disabled = true));
  const st = body.querySelector('.savestate');
  const okb = body.querySelector('[data-okstale]'); if (okb) okb.onclick = async () => { await S.backend.set(`${c}/${id}`, { reviewedAt: nowISO() }, true); audit('تأكيد التوافق', c, id, entTitle(c, existing)); okb.closest('.stale-note').remove(); toast('سُجل تأكيد التوافق'); };
  body.querySelectorAll('[data-lnk]').forEach((a) => (a.onclick = () => { const [lc, lid] = a.dataset.lnk.split('|'); editEntity(lc, lid); }));
  let curId = existing ? id : null; let saving = Promise.resolve(); let warnedDeps = false;
  const doSave = async (explicit) => {
    const data = readForm(body, fields);
    const miss = missingReq(fields, data);
    if (!curId) {
      const minimal = fields.find((f) => f.req && f.type !== 'person' && f.type !== 'refs')?.k;
      if (!explicit && (!minimal || !data[minimal])) { st.textContent = 'أكمل الحقول المطلوبة ليبدأ الحفظ التلقائي'; return; }
      if (explicit && miss.length) { st.innerHTML = `<span class="warn">${ic('alert')} حقول مطلوبة ناقصة: ${esc(miss.join('، '))} — حُفظ العنصر كمسودة</span>`; }
      if (!data.status && ['sgoals', 'ogoals', 'initiatives', 'activities'].includes(c)) data.status = 'draft';
    }
    st.textContent = 'جارٍ الحفظ…';
    const before = curId ? byId(c, curId) : null; const ck = before ? changedKeys(c, before, { ...before, ...data }) : [];
    const deps = before && ck.length ? dependentsOf(c, curId) : [];
    if (deps.length) { data.changedAt = nowISO(); data.changedKeys = ck; }
    saving = saving.then(async () => { curId = await save(c, { ...preset, ...data }, { id: curId }); });
    await saving;
    if (deps.length && !warnedDeps) { warnedDeps = true; const ap = deps.filter((x) => ['approved', 'inprogress', 'done'].includes(x.d.status)).length;
      toast(`عدّلت عنصراً ترتبط به عناصر تابعة (${deps.length}${ap ? `، منها ${ap} معتمدة` : ''})؛ لن تتغير تلقائياً، وستظهر للمراجعة في مرحلة «المراجعة والاعتماد»`, 'info'); }
    st.innerHTML = `${ic('check')} حُفظ تلقائياً ${miss.length ? `<span class="warn">· ناقص: ${esc(miss.join('، '))}</span>` : ''}`;
    onSaved && onSaved(curId);
  };
  const auto = debounce(() => doSave(false).catch((e) => { st.innerHTML = `<span class="warn">تعذر الحفظ: ${esc(e.message)}</span>`; }), 900);
  if (editable) wireForm(body, () => auto());
  modal({ title: title || (existing ? `${def.one}: ${entTitle(c, existing)}` : `إضافة ${def.one}`), body, wide: true, onClose: () => auto.flush(),
    actions: editable ? [{ t: 'حفظ وإغلاق', cls: 'primary', icon: 'save', fn: () => { auto.cancel(); return doSave(true); } }, { t: 'إغلاق' }] : [{ t: 'إغلاق' }] });
  return body;
}
export function nextCode(c, d = {}) {
  const def = ENT[c]; if (!def.code) return '';
  const parent = { ogoals: ['sgoals', 'sgoalId'], initiatives: ['ogoals', 'ogoalId'], activities: ['initiatives', 'initiativeId'] }[c];
  if (parent && d[parent[1]]) {
    const p = byId(parent[0], d[parent[1]]); const sibs = col(c).filter((x) => x[parent[1]] === d[parent[1]]).length + 1;
    if (p?.code) return `${def.code}${p.code.replace(/^[A-Z]+-?/, '')}.${sibs}`;
  }
  const nums = col(c).map((x) => parseInt(String(x.code || '').replace(/^\D+/, ''), 10)).filter((n) => !isNaN(n));
  const n = (nums.length ? Math.max(...nums) : 0) + 1;
  return `${def.code}${String(n).padStart(2, '0')}`;
}
/* ---------- مراقبة الحفظ: إشعار النجاح، التنبيه عند الفشل، وانتظار اكتمال الحفظ قبل الانتقال ---------- */
const SV = { pending: new Set(), last: null, err: null };
function paintSave() {
  const el = document.getElementById('saveInd'); if (!el) return;
  const off = !navigator.onLine; let cls, txt, icn;
  if (SV.err) { cls = 'err'; icn = 'alert'; txt = 'تعذر الحفظ'; }
  else if (SV.pending.size) { cls = off ? 'off' : 'busy'; icn = off ? 'cloudOff' : 'clock'; txt = off ? 'محفوظ على الجهاز — بانتظار الاتصال' : 'جارٍ الحفظ…'; }
  else if (SV.last) { cls = 'ok'; icn = 'check'; txt = 'كل التغييرات محفوظة'; }
  else { el.className = 'save-ind'; el.innerHTML = ''; return; }
  el.className = 'save-ind ' + cls + (el.classList.contains('fresh') ? ' fresh' : ''); el.innerHTML = `${ic(icn)}<span>${txt}</span>`; el.title = SV.err ? SV.err : SV.last ? 'آخر حفظ: ' + new Date(SV.last).toLocaleTimeString('en-GB') : '';
}
export function trackBackend(be) {
  for (const m of ['set', 'batch', 'del']) {
    const orig = be[m].bind(be);
    be[m] = (...a) => {
      const p = Promise.resolve().then(() => orig(...a)); SV.pending.add(p); SV.err = null; paintSave();
      p.then(() => { SV.last = Date.now(); const el = document.getElementById('saveInd'); if (el) { el.classList.add('fresh'); clearTimeout(SV.ft); SV.ft = setTimeout(() => el.classList.remove('fresh'), 2500); } }, (e) => { SV.err = e?.code === 'permission-denied' ? 'لا تملك صلاحية حفظ هذا التعديل' : (e?.message || 'خطأ غير معروف'); toast('تعذر الحفظ: ' + SV.err, 'err'); })
        .finally(() => { SV.pending.delete(p); paintSave(); });
      return p;
    };
  }
  addEventListener('online', paintSave); addEventListener('offline', paintSave);
  return be;
}
// تنتظر اكتمال عمليات الحفظ الجارية؛ تعيد ok=false عند الفشل، وqueued=true إذا بقيت محفوظة محلياً بانتظار الاتصال
export async function waitSaves(ms = 6000) {
  if (!SV.pending.size) return { ok: !SV.err, queued: false };
  const all = Promise.allSettled([...SV.pending]); const t = new Promise((r) => setTimeout(() => r('timeout'), ms));
  const r = await Promise.race([all, t]);
  if (r === 'timeout') return { ok: true, queued: true };
  return { ok: r.every((x) => x.status === 'fulfilled'), queued: false };
}
export const saveError = () => SV.err;

/* ---------- الترابط والتبعية ---------- */
export const changedKeyLabels = (c, keys) => (keys || []).map((k) => ENT[c]?.fields.find((f) => f.k === k)?.l || k).join('، ') || 'محتواه';
function linksHTML(c, d) {
  const up = parentsOf(c, d), down = dependentsOf(c, d.id);
  if (!up.length && !down.length) return '';
  const li = (x) => `<button type="button" class="lnk-chip" data-lnk="${x.c}|${x.d.id}"><small>${esc(ENT[x.c].one)}</small> ${x.d.code ? `<code>${esc(x.d.code)}</code> ` : ''}${esc(String(entTitle(x.c, x.d)).slice(0, 60))}</button>`;
  return `<details class="sub links"><summary>${ic('link')} روابط العنصر: ${up.length} أعلى · ${down.length} تابع</summary>
    ${up.length ? `<div class="lnk-row"><b>${ic('up')} ينبثق من</b>${up.map(li).join('')}</div>` : ''}
    ${down.length ? `<div class="lnk-row"><b>${ic('down')} العناصر التابعة</b>${down.map(li).join('')}</div><p class="muted small">تعديل الحقول الجوهرية هنا لا يغيّر العناصر التابعة تلقائياً؛ تُعرض للمراجعة وتأكيد التوافق.</p>` : ''}</details>`;
}
export function parentsOf(c, d) { const out = []; for (const [cc, f, pc, multi] of DEPS) if (cc === c) for (const pid of multi ? d[f] || [] : d[f] ? [d[f]] : []) { const p = byId(pc, pid); if (p) out.push({ c: pc, d: p, f }); } return out; }
export function dependentsOf(c, id) { const out = []; for (const [cc, f, pc, multi] of DEPS) if (pc === c) for (const d of col(cc)) if (multi ? (d[f] || []).includes(id) : d[f] === id) out.push({ c: cc, d }); return out; }
// العنصر «يحتاج مراجعة» إذا عُدّل حقل جوهري في عنصر أعلى منه بعد آخر تحديث أو تأكيد توافق له
export function staleLinks() {
  const out = [];
  for (const [cc, f, pc, multi] of DEPS) for (const d of col(cc)) {
    const seen = [d.reviewedAt, d.updatedAt, d.createdAt].filter(Boolean).sort().pop() || '';
    for (const pid of multi ? d[f] || [] : d[f] ? [d[f]] : []) { const p = byId(pc, pid); if (p?.changedAt && p.changedAt > seen) out.push({ c: cc, d, pc, p }); }
  }
  return out;
}
export const changedKeys = (c, before, after) => (CHANGE_KEYS[c] || []).filter((k) => JSON.stringify(before?.[k] ?? '') !== JSON.stringify(after?.[k] ?? ''));

export { ic };
