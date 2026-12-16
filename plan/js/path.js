// مسار المعلم: معايير التقييم ومستوياتها (0–5)، طلبات الترقية، الاستيراد من Excel
import { S, col, byId, setting, esc, nl2br, ic, toast, modal, confirmDlg, askText, empty, chip, sortBy, save, remove, editEntity, can, isP, people, roleName, todayStr, fmtShort, fmtDT, fmtNum, nowISO, audit, deliver, safeName, uid } from './core.js?v=16';
import { uploadEvidence, evidenceList, wireEvidence } from './exec.js?v=16';
import { gauge, animateCounters, bandOf } from './eval.js?v=16';
import { PIN_RE } from './db.js?v=16';
import { SCHOOL } from './schema.js?v=16';

/* ---------- أدوات المعايير ---------- */
export const critFor = (pid) => sortBy(col('criteria')).filter((c) => c.appliesAll !== false || (c.teachers || []).includes(pid));
export const progId = (pid, cid) => `${pid}_${cid}`;
export const progOf = (pid, cid) => byId('tprogress', progId(pid, cid)) || null;
export const levelOf = (pid, cid) => Number(progOf(pid, cid)?.level || 0);
export const isReviewer = () => isP() || S.me?.role === 'coordinator' || S.me?.role === 'lead';
export function suggestLevel(c, v) {
  if (v === null || v === undefined || v === '' || isNaN(v)) return null;
  const x = Number(v); const down = c.direction === 'down'; let lv = 0;
  for (let k = 1; k <= 5; k++) { const t = c['t' + k]; if (t === null || t === undefined || t === '') continue; if (down ? x <= Number(t) : x >= Number(t)) lv = k; }
  return lv;
}
// درجة المعايير (0–5) لمعلم: المتوسط الموزون لمستوياته المعتمدة
export function criteriaScore(pid) {
  const cs = critFor(pid); if (!cs.length) return null;
  const tw = cs.reduce((s, c) => s + (Number(c.weight) || 0), 0) || cs.length;
  const sum = cs.reduce((s, c) => s + levelOf(pid, c.id) * (Number(c.weight) || (tw === cs.length ? 1 : 0)), 0);
  return { v: sum / tw / 5, n: cs.length, done: cs.filter((c) => levelOf(pid, c.id) >= 5).length, detail: `${cs.length} معيار · متوسط المستوى ${fmtNum((sum / tw), 2)} من 5` };
}
function nextStep(pid) {
  const cs = critFor(pid).map((c) => ({ c, lv: levelOf(pid, c.id), p: progOf(pid, c.id) })).filter((x) => x.lv < 5 && x.p?.status !== 'pending');
  if (!cs.length) return null;
  cs.sort((a, b) => (Number(b.c.weight) || 0) * (5 - b.lv) - (Number(a.c.weight) || 0) * (5 - a.lv) || String(a.c.due || '9').localeCompare(String(b.c.due || '9')));
  return cs[0];
}
const stepsBar = (lv, pending) => `<div class="lv-steps">${[1, 2, 3, 4, 5].map((k) => `<span class="${k <= lv ? 'on' : ''} ${pending && k === pending ? 'pend' : ''}" style="--k:${k}">${k}</span>`).join('')}</div>`;
const ST = { pending: ['بانتظار المراجعة', 'amber'], approved: ['معتمد', 'green'], returned: ['معاد بملاحظات', 'orange'] };

/* ================= صفحة «مساري» ================= */
export function pathView(main, r) {
  const target = r.q.p && isReviewer() ? people().find((p) => p.personId === r.q.p) : S.me;
  if (!target) { main.innerHTML = empty('المعلم غير موجود'); return; }
  const pid = target.personId; const mine = pid === S.me.personId;
  const cs = critFor(pid); const sc = criteriaScore(pid); const ns = nextStep(pid);
  main.innerHTML = `<section class="hero slim"><div><h1>${ic('trendUp')} ${mine ? 'مساري نحو المستوى 5' : 'مسار ' + esc(target.name)}</h1><p>أهدافك ومعاييرك، ومستواك الحالي في كل معيار، وما المطلوب منك للانتقال إلى المستوى التالي خطوة بخطوة</p></div></section>
  ${cs.length ? `<section class="panel"><div class="ph"><h3>${ic('kpi')} مستواي العام في المعايير</h3><small class="muted">${sc.done} من ${cs.length} معيار بلغ المستوى 5</small></div>${gauge(Math.round(sc.v * 500) / 100, { big: true })}</section>
  ${ns ? `<section class="next-step"><span class="ns-ic">${ic('right')}</span><div><small>خطوتك التالية</small><b>${esc(ns.c.name)}</b><p>للوصول إلى <b>المستوى ${ns.lv + 1}</b>: ${esc(ns.c['l' + (ns.lv + 1)] || 'راجع وصف المعيار')}</p>${ns.c.evidence ? `<p class="small">الدليل المطلوب: ${esc(ns.c.evidence)}</p>` : ''}</div>${mine ? `<button class="btn primary" data-go="${ns.c.id}">${ic('send')} ابدأ الآن</button>` : ''}</section>` : `<div class="note ok">${ic('check')} ${mine ? 'أحسنت! لا توجد خطوات معلقة؛ إما بلغت المستوى 5 في كل المعايير أو أن طلباتك بانتظار المراجعة.' : 'لا توجد خطوات معلقة.'}</div>`}
  <div class="crit-list">${groupByGoal(cs).map(([goal, items]) => `<section class="panel"><h3>${ic('goals')} ${esc(goal)}</h3>${items.map((c) => critCard(c, pid, mine)).join('')}</section>`).join('')}</div>`
  : empty(mine ? 'لم تُضف معايير تقييم لك بعد' : 'لا توجد معايير لهذا المعلم', 'يضيفها المدير أو المنسق من «تقييم المعلمين ← المعايير»')}`;
  animateCounters(main);
  main.querySelectorAll('[data-go],[data-req]').forEach((b) => (b.onclick = () => requestLevel(byId('criteria', b.dataset.go || b.dataset.req), pid)));
  main.querySelectorAll('[data-ev]').forEach((b) => (b.onclick = () => uploadEvidence({ refType: 'tprogress', refId: progId(pid, b.dataset.ev) })));
  main.querySelectorAll('[data-rev]').forEach((b) => (b.onclick = () => reviewProgress(byId('tprogress', b.dataset.rev))));
  wireEvidence(main);
}
function groupByGoal(cs) { const m = new Map(); for (const c of cs) { const g = c.goal || 'معايير عامة'; if (!m.has(g)) m.set(g, []); m.get(g).push(c); } return [...m.entries()]; }
function critCard(c, pid, mine) {
  const p = progOf(pid, c.id); const lv = levelOf(pid, c.id); const next = Math.min(5, lv + 1);
  const evs = col('evidence').filter((e) => e.refType === 'tprogress' && e.refId === progId(pid, c.id));
  const st = p?.status && ST[p.status];
  return `<article class="crit"><header><code>${esc(c.code || '')}</code><b>${esc(c.name)}</b>${chip(`الوزن ${c.weight || 0}%`, 'gray')}${chip(c.kind || 'وصفي', c.kind === 'رقمي' ? 'blue' : 'violet')}${c.due ? chip('الموعد ' + fmtShort(c.due), c.due < todayStr() && lv < 5 ? 'red' : 'gray') : ''}${st ? chip(st[0], st[1]) : ''}</header>
    ${stepsBar(lv, p?.status === 'pending' ? Number(p.requested) : 0)}
    <div class="lv-now"><span>المستوى الحالي: <b>${lv}</b> / 5</span>${p?.value !== undefined && p?.value !== null ? `<span>آخر قيمة: <b>${fmtNum(p.value)} ${esc(c.unit || '')}</b></span>` : ''}</div>
    ${lv < 5 ? `<div class="lv-next">${ic('left')} <span>للوصول إلى <b>المستوى ${next}</b>: ${esc(c['l' + next] || 'غير محدد')}</span></div>` : `<div class="note ok small">${ic('check')} بلغ المستوى 5 في هذا المعيار</div>`}
    ${p?.status === 'returned' && p.note ? `<div class="note warn small">${ic('info')} ملاحظة المراجع: ${esc(p.note)}</div>` : ''}
    <details class="sub"><summary>${ic('info')} سلم المستويات والأدلة</summary><table class="tbl"><tbody>${[1, 2, 3, 4, 5].map((k) => `<tr class="${k <= lv ? 'done' : ''}"><td><b>${k}</b></td><td>${esc(c['l' + k] || '—')}</td>${c.kind === 'رقمي' ? `<td><small>${c['t' + k] !== undefined && c['t' + k] !== null && c['t' + k] !== '' ? (c.direction === 'down' ? '≤ ' : '≥ ') + fmtNum(c['t' + k]) + ' ' + esc(c.unit || '') : ''}</small></td>` : ''}</tr>`).join('')}</tbody></table>${c.evidence ? `<p class="small"><b>الأدلة المطلوبة:</b> ${esc(c.evidence)}</p>` : ''}${evidenceList(evs)}</details>
    <div class="btns">${mine && lv < 5 && p?.status !== 'pending' ? `<button class="btn sm primary" data-req="${c.id}">${ic('send')} طلب اعتماد المستوى ${next}</button>` : ''}${mine ? `<button class="btn sm" data-ev="${c.id}">${ic('upload')} رفع دليل</button>` : ''}${!mine && isReviewer() && p ? `<button class="btn sm primary" data-rev="${p.id}">${ic('approve')} مراجعة</button>` : ''}</div></article>`;
}
function requestLevel(c, pid) {
  const p = progOf(pid, c.id); const cur = levelOf(pid, c.id);
  const num = c.kind === 'رقمي';
  const body = `<p><b>${esc(c.name)}</b></p><p class="muted small">مستواك الحالي ${cur}. اختر المستوى الذي حققته، وأرفق الدليل قبل الإرسال.</p>
   <div class="grid-form">${num ? `<label class="fld"><span>القيمة التي حققتها (${esc(c.unit || '')})</span><input type="number" step="any" id="rqV" value="${p?.value ?? ''}"></label><div class="fld"><span>المستوى المقترح تلقائياً</span><b id="rqS" class="lv-sug">—</b></div>` : ''}
   <label class="fld"><span>المستوى المطلوب</span><select id="rqL">${[1, 2, 3, 4, 5].filter((k) => k > cur).map((k) => `<option value="${k}">${k} — ${esc((c['l' + k] || '').slice(0, 60))}</option>`).join('')}</select></label>
   <label class="fld full"><span>ماذا أنجزت؟ (وصف مختصر)</span><textarea id="rqN" rows="3"></textarea></label></div>
   <p class="small muted">${ic('evidence')} الأدلة المرفوعة لهذا المعيار: ${col('evidence').filter((e) => e.refType === 'tprogress' && e.refId === progId(pid, c.id)).length}${c.evidence ? ` · المطلوب: ${esc(c.evidence)}` : ''}</p>`;
  const m = modal({ title: 'طلب اعتماد مستوى', body, wide: true, actions: [
    { t: 'إرسال للمراجعة', cls: 'primary', icon: 'send', fn: async (cl, w) => {
      const lvq = Number(w.querySelector('#rqL').value); const note = w.querySelector('#rqN').value.trim(); const v = num ? w.querySelector('#rqV').value : '';
      if (!note) { toast('اكتب وصفاً مختصراً لما أنجزته', 'err'); return false; }
      if (c.evidence && !col('evidence').some((e) => e.refType === 'tprogress' && e.refId === progId(pid, c.id)) && !(await confirmDlg('لم ترفع أي دليل لهذا المعيار بعد. هل تريد الإرسال دون دليل؟', { ok: 'إرسال' }))) return false;
      await save('tprogress', { personId: pid, criterionId: c.id, level: cur, requested: lvq, value: v === '' ? (p?.value ?? null) : Number(v), status: 'pending', submittedAt: nowISO(), history: [...(p?.history || []), { action: `طلب المستوى ${lvq}`, note, value: v === '' ? null : Number(v), by: S.me.name, at: nowISO() }] }, { id: progId(pid, c.id), action: 'طلب اعتماد مستوى' });
      toast('أُرسل طلبك للمراجعة');
    } },
    { t: 'رفع دليل', icon: 'upload', fn: () => { uploadEvidence({ refType: 'tprogress', refId: progId(pid, c.id) }); return false; } }, { t: 'إلغاء' }] });
  if (num) { const inp = m.el.querySelector('#rqV'); const upd = () => { const s = suggestLevel(c, inp.value); m.el.querySelector('#rqS').textContent = s === null ? '—' : `المستوى ${s}`; if (s && s > cur) m.el.querySelector('#rqL').value = String(s); }; inp.oninput = upd; upd(); }
}
export function reviewProgress(p) {
  const c = byId('criteria', p.criterionId); const t = people().find((x) => x.personId === p.personId) || { name: '—' };
  const evs = col('evidence').filter((e) => e.refType === 'tprogress' && e.refId === p.id);
  const sug = c?.kind === 'رقمي' ? suggestLevel(c, p.value) : null;
  const body = `<div class="kv"><div><span>المعلم</span><b>${esc(t.name)}</b></div><div><span>المعيار</span><b>${esc(c?.name || '')}</b></div><div><span>المستوى الحالي</span><b>${p.level || 0}</b></div><div><span>المستوى المطلوب</span><b>${p.requested || '—'}</b></div>${c?.kind === 'رقمي' ? `<div><span>القيمة المدخلة</span><b>${fmtNum(p.value)} ${esc(c.unit || '')}</b></div><div><span>المستوى حسب الحدود</span><b>${sug ?? '—'}</b></div>` : ''}<div class="full"><span>المطلوب للمستوى ${p.requested}</span><b>${esc(c?.['l' + p.requested] || '—')}</b></div></div>
   <h4>${ic('evidence')} الأدلة (${evs.length})</h4>${evidenceList(evs)}<h4>${ic('history')} السجل</h4><ul class="list hist">${[...(p.history || [])].reverse().map((h) => `<li><span><b>${esc(h.action)}</b>${h.note ? ' — ' + esc(h.note) : ''}</span><small>${esc(h.by)} · ${fmtDT(h.at)}</small></li>`).join('')}</ul>
   <label class="fld"><span>المستوى المعتمد</span><select id="rvL">${[0, 1, 2, 3, 4, 5].map((k) => `<option value="${k}" ${k === Number(p.requested) ? 'selected' : ''}>${k}</option>`).join('')}</select></label>`;
  const dec = (status, label, cls) => ({ t: label, cls, fn: async (cl, w) => {
    const note = status === 'approved' ? await askText(label, 'ملاحظة (اختيارية)', { req: false, ok: label }) : await askText(label, 'الملاحظات المطلوب من المعلم معالجتها');
    if (note === null || (status !== 'approved' && !note)) return false;
    const lv = status === 'approved' ? Number(w.querySelector('#rvL').value) : Number(p.level || 0);
    await save('tprogress', { level: lv, status, note: note || '', reviewedBy: S.me.name, reviewedAt: nowISO(), history: [...(p.history || []), { action: status === 'approved' ? `اعتماد المستوى ${lv}` : 'إعادة مع ملاحظات', note, by: S.me.name, at: nowISO() }] }, { id: p.id, action: status === 'approved' ? 'اعتماد مستوى معلم' : 'إعادة طلب مستوى' });
    toast(status === 'approved' ? `اعتُمد المستوى ${lv}` : 'أُعيد الطلب للمعلم');
  } });
  const m = modal({ title: 'مراجعة طلب مستوى', body, wide: true, actions: p.status === 'pending' ? [dec('approved', 'اعتماد', 'primary'), dec('returned', 'إعادة مع ملاحظات', ''), { t: 'إغلاق' }] : [dec('approved', 'تعديل المستوى المعتمد', 'primary'), { t: 'إغلاق' }] });
  wireEvidence(m.el);
}

/* ================= تبويبات الإدارة (داخل «تقييم المعلمين») ================= */
export function criteriaTab(b) {
  const cs = sortBy(col('criteria'));
  const totalW = cs.filter((c) => c.appliesAll !== false).reduce((s, c) => s + (Number(c.weight) || 0), 0);
  b.innerHTML = `<div class="toolbar">${can('editPlan') ? `<button class="btn primary" id="crAdd">${ic('plus')} معيار جديد</button><label class="btn">${ic('upload')} استيراد من Excel<input type="file" id="crImp" accept=".xlsx,.xls" hidden></label>` : ''}<span class="muted small">مجموع أوزان المعايير المشتركة: <b>${totalW}%</b>${totalW && totalW !== 100 ? ' (يُحوّل تلقائياً إلى 100%)' : ''}</span></div>
  ${cs.length ? groupByGoal(cs).map(([g, items]) => `<section class="group"><header><b>${esc(g)}</b></header><div class="tbl-wrap"><table class="tbl"><thead><tr><th>الرمز</th><th>المعيار</th><th>ينطبق على</th><th>الوزن</th><th>النوع</th><th>الموعد</th><th></th></tr></thead><tbody>${items.map((c) => `<tr><td><code>${esc(c.code || '')}</code></td><td>${esc(c.name)}</td><td><small>${c.appliesAll !== false ? 'جميع المعلمين' : esc((c.teachers || []).map((x) => people().find((p) => p.personId === x)?.name).filter(Boolean).join('، ') || '—')}</small></td><td>${c.weight || 0}%</td><td>${esc(c.kind || '')}</td><td>${fmtShort(c.due)}</td><td class="act-btns"><button class="icon-btn sm" data-ed="${c.id}">${ic('edit')}</button>${can('editPlan') ? `<button class="icon-btn sm danger" data-del="${c.id}">${ic('trash')}</button>` : ''}</td></tr>`).join('')}</tbody></table></div></section>`).join('') : empty('لا توجد معايير بعد', 'أضفها يدوياً أو استوردها من ملف Excel بنموذج «الأهداف والمعايير»')}`;
  const a = b.querySelector('#crAdd'); if (a) a.onclick = () => editEntity('criteria', null, { appliesAll: true, weight: 10, kind: 'وصفي', direction: 'up' });
  b.querySelectorAll('[data-ed]').forEach((x) => (x.onclick = () => editEntity('criteria', x.dataset.ed)));
  b.querySelectorAll('[data-del]').forEach((x) => (x.onclick = async () => { const c = byId('criteria', x.dataset.del); if (!(await confirmDlg(`حذف المعيار «${c.name}»؟ تبقى مستويات المعلمين المسجلة في السجل.`, { danger: true, ok: 'حذف' }))) return; await remove('criteria', c.id); }));
  const im = b.querySelector('#crImp'); if (im) im.onchange = (e) => importCriteria(e.target.files[0]);
}
export function requestsTab(b) {
  const list = [...col('tprogress')].filter((p) => p.status === 'pending').sort((x, y) => String(x.submittedAt).localeCompare(String(y.submittedAt)));
  const scope = S.me.role === 'lead' ? list.filter((p) => people().find((x) => x.personId === p.personId)?.team === S.me.team) : list;
  b.innerHTML = scope.length ? `<div class="reqs">${scope.map((p) => { const c = byId('criteria', p.criterionId); const t = people().find((x) => x.personId === p.personId); return `<article class="req"><div>${chip('طلب مستوى ' + p.requested, 'amber')}<h3>${esc(t?.name || '—')} — ${esc(c?.name || '(معيار محذوف)')}</h3><small>${fmtDT(p.submittedAt)} · من المستوى ${p.level || 0} · ${col('evidence').filter((e) => e.refType === 'tprogress' && e.refId === p.id).length} دليل</small></div><button class="btn primary" data-rev="${p.id}">${ic('approve')} مراجعة</button></article>`; }).join('')}</div>` : empty('لا توجد طلبات مستوى بانتظار المراجعة');
  b.querySelectorAll('[data-rev]').forEach((x) => (x.onclick = () => reviewProgress(byId('tprogress', x.dataset.rev))));
}
export function importTab(b) {
  if (!isP()) { b.innerHTML = empty('الاستيراد متاح لمدير المدرسة'); return; }
  b.innerHTML = `<section class="panel"><h3>${ic('users')} استيراد المعلمين دفعة واحدة</h3><p class="muted">من ورقة «المعلمون» في نموذج Excel: ينشئ التطبيق حساباً لكل معلم باسم مستخدم ورمز PIN، ثم يُنزّل ملفاً ببيانات الدخول لتوزيعها. المعلم الموجود بالاسم نفسه لا يُكرر.</p><label class="btn primary">${ic('upload')} اختيار ملف المعلمين<input type="file" id="tImp" accept=".xlsx,.xls" hidden></label><div id="tOut"></div></section>
  <section class="panel"><h3>${ic('goals')} استيراد الأهداف والمعايير</h3><p class="muted">من ورقة «الأهداف والمعايير»: صف لكل معيار، و«جميع المعلمين» للمعايير المشتركة، أو اسم المعلم كما ورد في ورقة المعلمين.</p><label class="btn primary">${ic('upload')} اختيار ملف المعايير<input type="file" id="cImp" accept=".xlsx,.xls" hidden></label></section>`;
  b.querySelector('#tImp').onchange = (e) => importTeachers(e.target.files[0], b.querySelector('#tOut'));
  b.querySelector('#cImp').onchange = (e) => importCriteria(e.target.files[0]);
}

/* ---------- قراءة Excel ---------- */
async function readSheet(file, nameHint) {
  if (!window.XLSX) await new Promise((res, rej) => { const s = document.createElement('script'); s.src = 'https://cdn.jsdelivr.net/npm/xlsx@0.18.5/dist/xlsx.full.min.js'; s.onload = res; s.onerror = () => rej(new Error('تعذر تحميل قارئ Excel')); document.head.appendChild(s); });
  const wb = window.XLSX.read(await file.arrayBuffer(), { type: 'array' });
  const sn = wb.SheetNames.find((n) => n.includes(nameHint)) || wb.SheetNames[0];
  const rows = window.XLSX.utils.sheet_to_json(wb.Sheets[sn], { header: 1, defval: '', raw: false });
  const kw = nameHint === 'المعلمون' ? 'اسم' : 'المعيار';
  const hi = rows.findIndex((r) => r.filter((c) => String(c).trim()).length >= 3 && r.some((c) => String(c).includes(kw)));
  if (hi < 0) throw new Error('لم أجد صف العناوين في الملف؛ استخدم نموذج Excel المرسل');
  const H = rows[hi].map((h) => String(h).trim());
  return rows.slice(hi + 1).filter((r) => r.some((c) => String(c).trim())).map((r) => Object.fromEntries(H.map((h, i) => [h, String(r[i] ?? '').trim()]))).filter((o) => !Object.values(o).some((v) => v.includes('(مثال)')));
}
const col_ = (o, ...keys) => { const ks = Object.keys(o); for (const x of keys) { const e = ks.find((k) => k === x); if (e) return o[e]; } for (const x of keys) { const e = ks.find((k) => k.startsWith(x)); if (e) return o[e]; } for (const x of keys) { const e = ks.find((k) => k.includes(x)); if (e) return o[e]; } return ''; };
const ROLE_MAP = { 'عضو الكادر المدرسي': 'staff', 'معلم': 'staff', 'رئيس فريق': 'lead', 'منسق الخطة': 'coordinator', 'مستخدم قارئ': 'reader' };
const genPin = () => { const a = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'; let s = ''; for (const x of crypto.getRandomValues(new Uint8Array(5))) s += a[x % a.length]; return s; };

async function importTeachers(file, out) {
  if (!file) return; let rows; try { rows = await readSheet(file, 'المعلمون'); } catch (e) { return toast(e.message, 'err'); }
  const existing = new Set(col('users').filter((u) => !u.replaced).map((u) => u.name.trim()));
  const nm = (r) => col_(r, 'اسم المعلم', 'الاسم', 'اسم');
  const todo = rows.filter((r) => nm(r) && !existing.has(nm(r)));
  if (!todo.length) return toast('لا يوجد معلمون جدد في الملف', 'info');
  if (!(await confirmDlg(`سيُنشأ ${todo.length} حساباً جديداً (تجاهل ${rows.length - todo.length} موجود مسبقاً). متابعة؟`, { ok: 'إنشاء الحسابات' }))) return;
  const pm = modal({ title: 'استيراد المعلمين', body: '<div id="impProg"></div>' }); out = pm.el.querySelector('#impProg');
  const used = new Set(col('users').map((u) => u.username)); let n = 100; const creds = []; const teams = new Map(col('teams').map((t) => [t.name.trim(), t.id]));
  for (const [i, r] of todo.entries()) {
    out.innerHTML = `<div class="loading"><div class="spin"></div><p>إنشاء ${i + 1} من ${todo.length}: ${esc(nm(r))}</p></div>`;
    let un; do { n++; un = 't' + n; } while (used.has(un)); used.add(un);
    const pin = genPin(); const name = nm(r);
    try {
      const tn = col_(r, 'الفريق / اللجنة', 'الفريق'); let team = null;
      if (tn) { if (!teams.has(tn)) { const tid = S.backend.newId('teams'); await S.backend.set(`teams/${tid}`, { name: tn, kind: tn.includes('لجنة') ? 'لجنة' : 'فريق', createdAt: nowISO(), order: teams.size + 1 }); teams.set(tn, tid); } team = teams.get(tn); }
      const { uid: u, email } = await S.backend.createAccount(un, pin);
      await S.backend.batch([{ op: 'set', path: `users/${u}`, data: { personId: 'p' + u.slice(0, 10), name, username: un, role: ROLE_MAP[col_(r, 'الدور في التطبيق', 'الدور')] || 'staff', team, subject: col_(r, 'المادة'), grades: col_(r, 'الصفوف'), track: col_(r, 'المسار'), notes: col_(r, 'ملاحظات'), active: true, createdAt: nowISO(), createdByName: S.me.name }, merge: false }, { op: 'set', path: `logins/${un}`, data: { email } }]);
      creds.push([name, col_(r, 'المادة'), un, pin]);
    } catch (e) { creds.push([name, col_(r, 'المادة'), 'تعذر الإنشاء', e.message]); }
  }
  audit('استيراد معلمين', 'users', null, `${creds.length} معلماً`);
  out.innerHTML = `<div class="note ok">${ic('check')} أُنشئ ${creds.filter((c) => c[2] !== 'تعذر الإنشاء').length} حساباً. نزّل ملف بيانات الدخول الآن؛ رموز PIN لا تُعرض مرة أخرى بعد إغلاق هذه النافذة.</div><button class="btn primary" id="dlC">${ic('download')} تنزيل بيانات دخول المعلمين</button>
    <div class="tbl-wrap" style="margin-top:.7rem"><table class="tbl"><thead><tr><th>الاسم</th><th>المادة</th><th>اسم المستخدم</th><th>رمز PIN</th></tr></thead><tbody>${creds.map((c) => `<tr><td>${esc(c[0])}</td><td>${esc(c[1])}</td><td dir="ltr">${esc(c[2])}</td><td dir="ltr"><b>${esc(c[3])}</b></td></tr>`).join('')}</tbody></table></div>`;
  out.querySelector('#dlC').onclick = async () => {
    const X = window.XLSX; const ws = X.utils.aoa_to_sheet([[SCHOOL.school], ['بيانات دخول المعلمين — تطبيق الخطة التشغيلية'], ['الرابط: ' + location.origin + location.pathname], [], ['الاسم', 'المادة', 'اسم المستخدم', 'رمز PIN'], ...creds]);
    ws['!cols'] = [{ wch: 30 }, { wch: 16 }, { wch: 16 }, { wch: 12 }]; ws['!views'] = [{ RTL: true }];
    const wb = X.utils.book_new(); wb.Workbook = { Views: [{ RTL: true }] }; X.utils.book_append_sheet(wb, ws, 'بيانات الدخول');
    await deliver(new Blob([X.write(wb, { bookType: 'xlsx', type: 'array' })], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' }), safeName(`بيانات دخول المعلمين - الخطة التشغيلية - ${todayStr()}.xlsx`));
  };
}
async function importCriteria(file) {
  if (!file) return; let rows; try { rows = await readSheet(file, 'الأهداف'); } catch (e) { return toast(e.message, 'err'); }
  const ppl = people(); let made = 0; const miss = new Set();
  const ops = [];
  let code = col('criteria').length;
  for (const r of rows) {
    const name = col_(r, 'المعيار', 'المؤشر'); if (!name) continue;
    const who = col_(r, 'اسم المعلم', 'المعلم'); const all = !who || who.includes('جميع');
    const tp = all ? [] : who.split(/[،,]/).map((x) => x.trim()).filter(Boolean).map((nm) => { const p = ppl.find((q) => q.name.trim() === nm); if (!p) miss.add(nm); return p?.personId; }).filter(Boolean);
    const lv = (k) => col_(r, `المطلوب للمستوى ${k}`, `المستوى ${k}`);
    const num = (t) => { const m = String(t).replace(/[٠-٩]/g, (d) => '٠١٢٣٤٥٦٧٨٩'.indexOf(d)).match(/-?\d+(\.\d+)?/); return m ? Number(m[0]) : null; };
    const isNum = [1, 2, 3, 4, 5].every((k) => !lv(k) || num(lv(k)) !== null) && [1, 2, 3, 4, 5].some((k) => lv(k));
    code++;
    const d = { code: 'CR' + String(code).padStart(2, '0'), goal: col_(r, 'الهدف') || 'معايير عامة', name, appliesAll: all, teachers: tp, weight: Number(String(col_(r, 'الوزن %', 'الوزن')).replace(/[%٪\s]/g, '')) || 10, kind: isNum ? 'رقمي' : 'وصفي', direction: 'up', evidence: col_(r, 'الأدلة المطلوبة', 'الأدلة'), due: /^\d{4}-\d{2}-\d{2}$/.test(col_(r, 'الموعد')) ? col_(r, 'الموعد') : '', createdAt: nowISO(), createdByName: S.me.name, order: code };
    for (const k of [1, 2, 3, 4, 5]) { d['l' + k] = lv(k); if (isNum) d['t' + k] = k === 1 && /أقل|دون|اقل/.test(lv(k)) ? 0 : num(lv(k)); }
    ops.push({ op: 'set', path: `criteria/${S.backend.newId('criteria')}`, data: d }); made++;
  }
  if (!made) return toast('لم أجد معايير في الملف', 'err');
  if (!(await confirmDlg(`سيُضاف ${made} معياراً.${miss.size ? ` أسماء لم تُطابق أي معلم: ${[...miss].join('، ')} (استورد المعلمين أولاً أو صحح الأسماء).` : ''} متابعة؟`, { ok: 'إضافة' }))) return;
  await S.backend.batch(ops); audit('استيراد معايير تقييم', 'criteria', null, `${made} معياراً`); toast(`أُضيف ${made} معياراً؛ راجع الحدود الرقمية والأنواع`);
}
