// التنفيذ والمتابعة: الأهداف، المبادرات، الأنشطة والمهام، الاعتماد، المؤشرات، الأدلة، الرزنامة، غرفة العمليات، التحسين، المراسلات
import { S, col, byId, setting, esc, nl2br, ic, toast, modal, confirmDlg, askText, badge, chip, empty, sortBy, save, remove, editEntity, canEdit, can, isP, isMine, entTitle, refLabel, fmtDate, fmtShort, fmtDT, fmtNum, nowISO, todayStr, audit, putFile, openFile, deleteFile, planStatus, teamOf, people, MAX_FILE } from './core.js?v=16';
import { ENT, STATUS, KPI_STATUS, CORR_STATUS, IMP_STATUS, TASK_STATUS, EVIDENCE_KIND, TERMS, PLAN_STATUS } from './schema.js?v=16';
import { actProgress, initProgress, ogProgress, sgProgress, isOverdue, kpiEval, readings, alerts } from './calc.js?v=16';
import { renderCalendar } from './calendar.js?v=16';
import { delEntity } from './build.js?v=16';
import { openAssistant } from './assistant.js?v=16';

const approved = () => ['approved', 'revision'].includes(planStatus());
const lockedGate = (main, t) => { main.innerHTML = `<section class="hero slim"><div><h1>${t}</h1></div></section><div class="gate">${ic('lock')}<h2>يُفعّل هذا القسم بعد اعتماد الخطة التشغيلية</h2><p>أكمل مراحل بناء الخطة ثم اعتمدها من المرحلة 13.</p><a class="btn primary" href="#/build">${ic('build')} معالج بناء الخطة</a></div>`; };
const bar = (p) => (p === null || p === undefined ? '<span class="nd">لا توجد بيانات بعد</span>' : `<div class="pbar"><span style="width:${Math.round(p)}%"></span><b>${Math.round(p)}%</b></div>`);
const head = (t, icon, sub, extra = '') => `<section class="hero slim"><div><h1>${ic(icon)} ${t}</h1>${sub ? `<p>${sub}</p>` : ''}</div><div class="hero-act">${extra}</div></section>`;
const evCount = (type, id) => col('evidence').filter((e) => e.refType === type && e.refId === id).length;
const canExec = (a) => S.me.role !== 'reader' && (isP() || S.me.role === 'coordinator' || (can('execute') && isMine(a)) || (S.me.role === 'lead' && S.me.team && teamOf('activities', a) === S.me.team));

/* ================= الأهداف ================= */
export function goalsView(main) {
  if (!approved()) return lockedGate(main, 'إدارة الأهداف');
  const sg = sortBy(col('sgoals'));
  main.innerHTML = head('إدارة الأهداف', 'goals', 'الأهداف الاستراتيجية والتشغيلية مع حالة كل هدف ونسبة تقدمه والمبادرات المرتبطة به') +
    (sg.length ? sg.map((g) => `<section class="panel goal"><div class="ph"><div><code>${esc(g.code)}</code> ${badge(g.status)} <b class="gt">${esc(g.text)}</b></div><button class="btn sm ghost" data-ed="sgoals|${g.id}">${ic('eye')} التفاصيل</button></div>${bar(sgProgress(g))}
      <div class="og-list">${sortBy(col('ogoals').filter((o) => o.sgoalId === g.id)).map((o) => { const ins = col('initiatives').filter((i) => i.ogoalId === o.id); return `<div class="og"><div class="og-h"><code>${esc(o.code)}</code>${badge(o.status)}<span>${esc(o.desc)}</span><button class="icon-btn sm" data-ed="ogoals|${o.id}">${ic('eye')}</button></div>${bar(ogProgress(o))}<div class="og-f">${chip('المستهدف: ' + (o.target || '—'), 'green')}${chip(ins.length + ' مبادرة', 'blue')}${ins.map((i) => `<a href="#/initiatives?id=${i.id}" class="lnk">${esc(i.code || '')} ${esc(i.name)}</a>`).join('')}</div></div>`; }).join('') || empty('لا توجد أهداف تشغيلية')}</div></section>`).join('') : empty());
  main.querySelectorAll('[data-ed]').forEach((b) => (b.onclick = () => { const [c, id] = b.dataset.ed.split('|'); editEntity(c, id); }));
}

/* ================= المبادرات ================= */
export function initiativesView(main, r) {
  if (!approved()) return lockedGate(main, 'إدارة المبادرات');
  const f = r.q.f || 'all';
  let ins = sortBy(col('initiatives'));
  if (f === 'mine') ins = ins.filter((i) => isMine(i) || (S.me.team && teamOf('initiatives', i) === S.me.team));
  if (f === 'pending') ins = ins.filter((i) => i.reviewStatus === 'pending');
  if (f === 'mand') ins = ins.filter((i) => i.mandatory);
  const mand = col('initiatives').filter((i) => i.mandatory); const mandOk = mand.filter((i) => i.reviewStatus === 'approved').length;
  main.innerHTML = head('إدارة المبادرات', 'init', 'بطاقات المبادرات مع المسؤول والمدة والأنشطة والحالة والأدلة', (can('editPlan') || can('editTeam')) ? `<button class="btn primary" id="addI">${ic('plus')} مبادرة جديدة</button>` : '') +
    `<div class="chips-bar">${[['all', 'الكل'], ['mine', 'مبادراتي وفريقي'], ['mand', 'الإلزامية'], ['pending', 'بانتظار الاعتماد']].map(([k, t]) => `<a class="fchip ${f === k ? 'on' : ''}" href="#/initiatives?f=${k}">${t}</a>`).join('')}${mand.length ? `<span class="badge b-blue">المبادرات الإلزامية المعتمدة: ${mandOk} / ${mand.length}</span>` : ''}</div>
    ${ins.length ? `<div class="icards">${ins.map(initCard).join('')}</div>` : empty('لا توجد مبادرات مطابقة')}`;
  const a = main.querySelector('#addI'); if (a) a.onclick = () => editEntity('initiatives');
  main.querySelectorAll('[data-in]').forEach((b) => (b.onclick = () => initDetail(b.dataset.in)));
  if (r.q.id && byId('initiatives', r.q.id)) initDetail(r.q.id);
}
function initCard(i) {
  const acts = col('activities').filter((a) => a.initiativeId === i.id); const ev = evCount('initiatives', i.id) + acts.reduce((s, a) => s + evCount('activities', a.id), 0);
  return `<article class="icard ${i.mandatory ? 'mand' : ''}"><header><code>${esc(i.code || '')}</code>${badge(i.status)}${i.reviewStatus ? reviewBadge(i.reviewStatus) : ''}</header>
  <h3>${esc(i.name)}</h3><p class="muted">${esc(byId('ogoals', i.ogoalId)?.code || '')} ${esc((byId('ogoals', i.ogoalId)?.desc || '').slice(0, 80))}</p>${bar(initProgress(i))}
  <div class="kvs"><span>${ic('users')} ${esc(refLabel(i.owner) || '—')}</span><span>${ic('cal')} ${fmtShort(i.start)} ← ${fmtShort(i.end)}</span><span>${ic('act')} ${acts.length} نشاط</span><span>${ic('evidence')} ${ev} دليل</span></div>
  <div class="tags">${i.mandatory ? chip('إلزامية', 'red') : ''}${i.requiresEvidence ? chip('تتطلب أدلة', 'violet') : ''}</div>
  <button class="btn sm block" data-in="${i.id}">${ic('eye')} فتح المبادرة</button></article>`;
}
const RS = { pending: ['بانتظار الاعتماد', 'amber'], approved: ['اعتمده المدير', 'green'], returned: ['معاد مع ملاحظات', 'orange'], needinfo: ['مطلوب استكمال', 'orange'], rejected: ['مرفوض', 'red'] };
const reviewBadge = (s) => chip(RS[s]?.[0] || s, RS[s]?.[1] || 'gray');

export function initDetail(id) {
  const i = byId('initiatives', id); if (!i) return;
  const acts = sortBy(col('activities').filter((a) => a.initiativeId === id));
  const evs = col('evidence').filter((e) => (e.refType === 'initiatives' && e.refId === id) || (e.refType === 'activities' && acts.some((a) => a.id === e.refId)));
  const req = col('requests').find((x) => x.refType === 'initiatives' && x.refId === id);
  const canSub = can('submit') && (isMine(i) || isP() || S.me.role === 'coordinator' || (S.me.team && teamOf('initiatives', i) === S.me.team)) && i.reviewStatus !== 'pending';
  const body = `<div class="kv">
    <div><span>الهدف التشغيلي</span><b>${esc(entTitle('ogoals', byId('ogoals', i.ogoalId)))}</b></div><div><span>المسؤول</span><b>${esc(refLabel(i.owner) || '—')}</b></div>
    <div><span>الفترة</span><b>${fmtDate(i.start)} ← ${fmtDate(i.end)}</b></div><div><span>الفئة المستهدفة</span><b>${esc(i.audience || '—')}</b></div>
    <div><span>الحالة</span><b>${badge(i.status)} ${i.reviewStatus ? reviewBadge(i.reviewStatus) : ''}</b></div><div><span>التقدم</span><b>${bar(initProgress(i))}</b></div>
    ${i.requiresEvidence ? `<div class="full"><span>متطلبات الأدلة</span><b>${esc(i.evidenceNotes || 'النشاط الأول + ملف PDF واحد على الأقل')}</b></div>` : ''}
    ${i.lastNote ? `<div class="full note warn"><span>ملاحظة المدير</span><b>${nl2br(i.lastNote)}</b></div>` : ''}</div>
    <h4>${ic('act')} الأنشطة (${acts.length})</h4>${acts.length ? `<div class="tbl-wrap"><table class="tbl"><thead><tr><th>#</th><th>النشاط</th><th>المسؤول</th><th>الفترة</th><th>الحالة</th><th>الإنجاز</th><th></th></tr></thead><tbody>${acts.map((a, k) => `<tr><td>${k + 1}</td><td>${esc(a.name)}${a.execNotes ? `<small class="muted d">${esc(a.execNotes.slice(0, 90))}</small>` : ''}</td><td>${esc(refLabel(a.owner))}</td><td>${fmtShort(a.start)} ← ${fmtShort(a.end)}</td><td>${isOverdue(a) ? chip('متأخر', 'red') : badge(a.status)}</td><td>${actProgress(a)}%</td><td>${canExec(a) ? `<button class="btn sm" data-ex="${a.id}">${ic('edit')} تحديث</button>` : ''}</td></tr>`).join('')}</tbody></table></div>` : empty('لا توجد أنشطة')}
    <h4>${ic('evidence')} الأدلة (${evs.length})</h4>${evidenceList(evs)}
    ${req ? `<h4>${ic('history')} سجل المراجعة</h4>${historyList(req)}` : ''}`;
  const m = modal({ title: `${i.code || ''} ${i.name}`, body, wide: true, actions: [
    ...(can('uploadEvidence') && S.me.role !== 'reader' ? [{ t: 'رفع دليل', icon: 'upload', fn: () => { uploadEvidence({ refType: 'initiatives', refId: id }); return false; } }] : []),
    ...(canSub ? [{ t: 'تقديم للمراجعة والاعتماد', icon: 'send', cls: 'primary', fn: () => submitForReview('initiatives', id) }] : []),
    ...(isP() && i.reviewStatus !== 'approved' ? [{ t: 'اعتماد مباشر', icon: 'approve', cls: 'primary', fn: () => directApprove('initiatives', id) }] : []),
    ...(canEdit('initiatives', i) ? [{ t: 'تعديل البيانات', icon: 'edit', fn: () => { editEntity('initiatives', id); } }] : []),
    { t: 'إغلاق' }] });
  m.el.querySelectorAll('[data-ex]').forEach((b) => (b.onclick = () => execUpdate(b.dataset.ex)));
  wireEvidence(m.el);
}

/* ================= الأنشطة والمهام ================= */
export function activitiesView(main, r) {
  const tab = r.q.tab || 'acts';
  if (tab === 'acts' && !approved()) return lockedGate(main, 'إدارة الأنشطة');
  const f = r.q.f || (S.me.role === 'staff' ? 'mine' : 'all');
  main.innerHTML = head('الأنشطة والمهام', 'act', 'توزيع الأنشطة على المسؤولين وتحديث التنفيذ وإرفاق الملفات والصور والتقارير') +
    `<div class="tabs"><a class="${tab === 'acts' ? 'on' : ''}" href="#/activities?tab=acts">${ic('act')} الأنشطة</a><a class="${tab === 'tasks' ? 'on' : ''}" href="#/activities?tab=tasks">${ic('check')} المهام</a></div><div id="tabb"></div>`;
  const b = main.querySelector('#tabb');
  if (tab === 'tasks') return tasksTab(b, f);
  let acts = sortBy(col('activities'), 'start');
  if (f === 'mine') acts = acts.filter((a) => isMine(a) || (S.me.team && teamOf('activities', a) === S.me.team));
  if (f === 'late') acts = acts.filter(isOverdue);
  if (f === 'stalled') acts = acts.filter((a) => a.status === 'stalled');
  if (f === 'open') acts = acts.filter((a) => a.status !== 'done');
  b.innerHTML = `<div class="chips-bar">${[['all', 'الكل'], ['mine', 'المسندة إليّ وفريقي'], ['open', 'غير مكتملة'], ['late', 'متأخرة'], ['stalled', 'متعثرة']].map(([k, t]) => `<a class="fchip ${f === k ? 'on' : ''}" href="#/activities?tab=acts&f=${k}">${t}</a>`).join('')}${(can('editPlan') || can('editTeam')) ? `<button class="btn primary sm" id="addA">${ic('plus')} نشاط جديد</button>` : ''}</div>
  ${acts.length ? `<div class="tbl-wrap"><table class="tbl acts"><thead><tr><th>النشاط</th><th>المبادرة</th><th>المسؤول</th><th>الفترة</th><th>الحالة</th><th>الإنجاز</th><th>أدلة</th><th></th></tr></thead><tbody>${acts.map((a) => `<tr class="${isOverdue(a) ? 'late' : ''}" id="a-${a.id}"><td><b>${esc(a.name)}</b>${a.reviewStatus ? reviewBadge(a.reviewStatus) : ''}</td><td><a href="#/initiatives?id=${a.initiativeId}">${esc(byId('initiatives', a.initiativeId)?.code || '')}</a></td><td>${esc(refLabel(a.owner))}</td><td><small>${fmtShort(a.start)} ← ${fmtShort(a.end)}</small></td><td>${isOverdue(a) ? chip('متأخر', 'red') : ''}${badge(a.status)}</td><td>${bar(actProgress(a))}</td><td>${evCount('activities', a.id)}</td><td class="act-btns">${canExec(a) ? `<button class="btn sm" data-ex="${a.id}">${ic('edit')} تحديث التنفيذ</button>` : ''}<button class="icon-btn sm" data-view="${a.id}" title="التفاصيل">${ic('eye')}</button></td></tr>`).join('')}</tbody></table></div>` : empty('لا توجد أنشطة مطابقة')}`;
  const ad = b.querySelector('#addA'); if (ad) ad.onclick = () => editEntity('activities');
  b.querySelectorAll('[data-ex]').forEach((x) => (x.onclick = () => execUpdate(x.dataset.ex)));
  b.querySelectorAll('[data-view]').forEach((x) => (x.onclick = () => editEntity('activities', x.dataset.view)));
  if (r.q.id) { const row = main.querySelector('#a-' + r.q.id); if (row) { row.classList.add('flash'); setTimeout(() => row.scrollIntoView({ block: 'center' }), 50); } }
}
export function execUpdate(id) {
  const a = byId('activities', id); if (!a) return;
  const evs = col('evidence').filter((e) => e.refType === 'activities' && e.refId === id);
  const opts = ['approved', 'inprogress', 'done', 'stalled'];
  const body = `<p><b>${esc(a.name)}</b> <small class="muted">— ${esc(byId('initiatives', a.initiativeId)?.name || '')}</small></p>
  <form class="grid-form" id="xf"><label class="fld"><span>حالة التنفيذ</span><select id="xs">${opts.map((o) => `<option value="${o}" ${a.status === o ? 'selected' : ''}>${o === 'approved' ? 'معتمد — لم يبدأ' : STATUS[o].t}</option>`).join('')}</select></label>
  <label class="fld"><span>نسبة الإنجاز: <b id="xpv">${actProgress(a)}%</b></span><input type="range" id="xp" min="0" max="100" step="5" value="${actProgress(a)}"></label>
  <label class="fld full"><span>ما تم تنفيذه (وصف النشاط المنفذ)</span><textarea id="xn" rows="4">${esc(a.execNotes || '')}</textarea></label>
  <label class="fld full"><span>ناتج النشاط</span><textarea id="xo" rows="2">${esc(a.output || '')}</textarea></label>
  <label class="fld full"><span>أسباب التعثر/التأخر (إن وجدت)</span><textarea id="xr" rows="2">${esc(a.stallReason || '')}</textarea></label></form>
  <h4>${ic('evidence')} الأدلة (${evs.length})</h4>${evidenceList(evs)}`;
  const m = modal({ title: 'تحديث التنفيذ', body, wide: true, actions: [
    { t: 'حفظ التحديث', cls: 'primary', icon: 'save', fn: async (c, w) => {
      let st = w.querySelector('#xs').value; let p = Number(w.querySelector('#xp').value);
      if (st === 'done') p = 100; if (p === 100 && st !== 'stalled') st = 'done'; if (p > 0 && p < 100 && st === 'approved') st = 'inprogress';
      if (st === 'stalled' && !w.querySelector('#xr').value.trim()) { toast('اذكر سبب التعثر', 'err'); return false; }
      await save('activities', { status: st, progress: p, execNotes: w.querySelector('#xn').value.trim(), output: w.querySelector('#xo').value.trim(), stallReason: w.querySelector('#xr').value.trim(), ...(a.status === 'done' && st === 'done' ? {} : { execUpdatedAt: nowISO() }) }, { id, action: 'تحديث التنفيذ' });
      toast('حُفظ تحديث التنفيذ');
      if (st === 'stalled' && can('manageOps') && (await confirmDlg('النشاط متعثر. هل تريد إنشاء إجراء تحسين له الآن؟', { ok: 'إنشاء إجراء' }))) editEntity('improvements', null, { problem: `تعثر النشاط: ${a.name}`, cause: w.querySelector('#xr').value.trim(), sourceType: 'نشاط متأخر', sourceRef: 'activities:' + id, status: 'مفتوح' });
    } },
    ...(can('uploadEvidence') ? [{ t: 'رفع دليل', icon: 'upload', fn: () => { uploadEvidence({ refType: 'activities', refId: id }); return false; } }] : []),
    ...(can('submit') && a.reviewStatus !== 'pending' ? [{ t: 'تقديم للاعتماد', icon: 'send', fn: () => submitForReview('activities', id) }] : []),
    { t: 'إلغاء' }] });
  const rg = m.el.querySelector('#xp'); rg.oninput = () => (m.el.querySelector('#xpv').textContent = rg.value + '%');
  wireEvidence(m.el);
}
function tasksTab(b, f) {
  let ts = sortBy(col('tasks'), 'due'); ts.sort((x, y) => String(x.due).localeCompare(String(y.due)));
  if (f === 'mine') ts = ts.filter(isMine);
  const late = (t) => t.status !== 'مكتملة' && t.due && t.due < todayStr();
  b.innerHTML = `<div class="chips-bar">${[['all', 'الكل'], ['mine', 'مهامي']].map(([k, t]) => `<a class="fchip ${f === k ? 'on' : ''}" href="#/activities?tab=tasks&f=${k}">${t}</a>`).join('')}${S.me.role !== 'reader' ? `<button class="btn primary sm" id="addT">${ic('plus')} مهمة جديدة</button>` : ''}</div>
  ${ts.length ? `<div class="tbl-wrap"><table class="tbl"><thead><tr><th>المهمة</th><th>المسند إليه</th><th>الموعد</th><th>الحالة</th><th>مرتبطة بـ</th><th></th></tr></thead><tbody>${ts.map((t) => `<tr class="${late(t) ? 'late' : ''}"><td><b>${esc(t.title)}</b>${t.desc ? `<small class="muted d">${esc(t.desc.slice(0, 80))}</small>` : ''}</td><td>${esc(refLabel(t.owner))}</td><td>${fmtShort(t.due)}</td><td>${late(t) ? chip('متأخرة', 'red') : chip(t.status || 'جديدة', t.status === 'مكتملة' ? 'green' : t.status === 'قيد التنفيذ' ? 'blue' : 'gray')}</td><td>${t.relatedId ? esc(byId('activities', t.relatedId)?.name || '') : ''}</td><td class="act-btns">${(canEdit('tasks', t) || isMine(t)) && t.status !== 'مكتملة' ? `<button class="btn sm" data-done="${t.id}">${ic('check')} إنجاز</button>` : ''}<button class="icon-btn sm" data-ed="${t.id}">${ic('edit')}</button>${canEdit('tasks', t) ? `<button class="icon-btn sm danger" data-del="${t.id}">${ic('trash')}</button>` : ''}</td></tr>`).join('')}</tbody></table></div>` : empty('لا توجد مهام')}`;
  const ad = b.querySelector('#addT'); if (ad) ad.onclick = () => editEntity('tasks', null, { status: 'جديدة' });
  b.querySelectorAll('[data-done]').forEach((x) => (x.onclick = () => save('tasks', { status: 'مكتملة', doneAt: nowISO() }, { id: x.dataset.done, action: 'إنجاز مهمة' })));
  b.querySelectorAll('[data-ed]').forEach((x) => (x.onclick = () => editEntity('tasks', x.dataset.ed)));
  b.querySelectorAll('[data-del]').forEach((x) => (x.onclick = () => delEntity('tasks', x.dataset.del)));
}

/* ================= التقديم والاعتماد ================= */
const TYPE_L = { initiatives: 'مبادرة', activities: 'نشاط', improvements: 'إجراء تحسين' };
function snapshotOf(c, id) {
  const d = byId(c, id); const s = { item: d };
  if (c === 'initiatives') { s.activities = col('activities').filter((a) => a.initiativeId === id); s.evidence = col('evidence').filter((e) => (e.refType === 'initiatives' && e.refId === id) || s.activities.some((a) => e.refType === 'activities' && e.refId === a.id)); }
  if (c === 'activities') s.evidence = col('evidence').filter((e) => e.refType === 'activities' && e.refId === id);
  return JSON.stringify(s);
}
// شرط الأدلة: المبادرة التي تتطلب أدلة تحتاج النشاط 1 مكتوباً + ملف PDF واحد على الأقل
export function evidenceCheck(c, id) {
  const d = byId(c, id); const probs = [];
  if (c === 'initiatives' && d.requiresEvidence) {
    const acts = sortBy(col('activities').filter((a) => a.initiativeId === id));
    const a1 = acts[0];
    if (!a1) probs.push('لا يوجد نشاط أول مكتوب للمبادرة');
    else if (!String(a1.execNotes || a1.output || '').trim()) probs.push(`النشاط 1 («${a1.name}») لم يُكتب ما نُفذ فيه أو ناتجه`);
    const pdfs = col('evidence').filter((e) => (e.mime || '').includes('pdf') && ((e.refType === 'initiatives' && e.refId === id) || acts.some((a) => e.refType === 'activities' && e.refId === a.id)));
    if (!pdfs.length) probs.push('لم يُرفق ملف PDF واحد على الأقل');
  }
  if (c === 'activities' && d.evidenceRequired && !col('evidence').some((e) => e.refType === 'activities' && e.refId === id)) probs.push('النشاط يتطلب دليلاً ولم يُرفق أي دليل');
  return probs;
}
export async function submitForReview(c, id) {
  const d = byId(c, id); const probs = evidenceCheck(c, id);
  if (probs.length && !(await confirmDlg(`تنبيه: ${probs.join('؛ ')}. لن يتمكن المدير من الاعتماد قبل استكمالها. هل تريد التقديم رغم ذلك؟`, { ok: 'تقديم' }))) return false;
  const note = await askText('تقديم للمراجعة', 'ملاحظة للمدير (اختيارية)', { req: false, ok: 'تقديم' }); if (note === null) return false;
  const ex = col('requests').find((r) => r.refType === c && r.refId === id);
  const h = { action: ex ? 'إعادة التقديم' : 'تقديم للمراجعة', by: S.me.name, at: nowISO(), note, snapshot: snapshotOf(c, id) };
  const data = { refType: c, refId: id, title: entTitle(c, d), typeLabel: TYPE_L[c], status: 'pending', submittedBy: S.me.personId, submittedByName: S.me.name, submittedAt: nowISO(), history: [...(ex?.history || []), h] };
  await save('requests', data, { id: ex?.id, action: h.action });
  const upd = { reviewStatus: 'pending' }; if (!d.status || ['draft', 'returned'].includes(d.status)) upd.status = 'review';
  await save(c, upd, { id, silent: true });
  toast('أُرسل الطلب إلى مدير المدرسة');
}
async function directApprove(c, id) {
  const probs = evidenceCheck(c, id); if (probs.length) { toast('لا يمكن الاعتماد: ' + probs.join('؛ '), 'err'); return false; }
  const d = byId(c, id); const ex = col('requests').find((r) => r.refType === c && r.refId === id);
  await save('requests', { refType: c, refId: id, title: entTitle(c, d), typeLabel: TYPE_L[c], status: 'approved', submittedBy: S.me.personId, submittedByName: S.me.name, submittedAt: nowISO(), decidedAt: nowISO(), decidedBy: S.me.name, history: [...(ex?.history || []), { action: 'تعبئة واعتماد مباشر من المدير', by: S.me.name, at: nowISO(), snapshot: snapshotOf(c, id) }] }, { id: ex?.id, action: 'اعتماد' });
  await save(c, { reviewStatus: 'approved', lastNote: '', approvedAt: nowISO(), approvedBy: S.me.name, ...(['draft', 'review', 'returned', undefined].includes(d.status) ? { status: 'approved' } : {}) }, { id, silent: true });
  toast('تم الاعتماد والإرسال');
}
export function approvalsView(main, r) {
  const f = r.q.f || 'pending';
  let rs = [...col('requests')].sort((a, b) => String(b.updatedAt).localeCompare(String(a.updatedAt)));
  if (!isP() && S.me.role !== 'coordinator') rs = rs.filter((x) => x.submittedBy === S.me.personId);
  const cnt = (s) => rs.filter((x) => (s === 'open' ? ['returned', 'needinfo'].includes(x.status) : x.status === s)).length;
  const list = f === 'all' ? rs : rs.filter((x) => (f === 'open' ? ['returned', 'needinfo'].includes(x.status) : x.status === f));
  main.innerHTML = head('مركز اعتماد المدير', 'approve', isP() ? 'المبادرات والأنشطة والنماذج التي تحتاج إلى مراجعتك' : 'طلباتك المقدمة وحالة اعتمادها') +
    `<div class="note">${ic('info')} ${cnt('pending') ? `<b>${cnt('pending')}</b> طلب بانتظار الاعتماد.` : 'لا توجد نماذج بانتظار الاعتماد.'}</div>
    <div class="chips-bar">${[['pending', 'بانتظار الاعتماد', cnt('pending')], ['open', 'معادة/مطلوب استكمال', cnt('open')], ['approved', 'معتمدة', cnt('approved')], ['rejected', 'مرفوضة', cnt('rejected')], ['all', 'الكل', rs.length]].map(([k, t, n]) => `<a class="fchip ${f === k ? 'on' : ''}" href="#/approvals?f=${k}">${t} <em>${n}</em></a>`).join('')}</div>
    ${list.length ? `<div class="reqs">${list.map((x) => { const d = byId(x.refType, x.refId); const acts = x.refType === 'initiatives' ? col('activities').filter((a) => a.initiativeId === x.refId).length : 0; const evs = x.refType === 'initiatives' ? col('evidence').filter((e) => (e.refType === 'initiatives' && e.refId === x.refId) || col('activities').some((a) => a.initiativeId === x.refId && e.refType === 'activities' && e.refId === a.id)).length : col('evidence').filter((e) => e.refType === x.refType && e.refId === x.refId).length; return `<article class="req"><div>${chip(x.typeLabel || '', 'blue')} ${reviewBadge(x.status)}<h3>${esc(x.title)}</h3><small>${esc(x.submittedByName)} · ${fmtDT(x.submittedAt)}${x.refType === 'initiatives' ? ` · ${acts} نشاط` : ''} · ${evs} ملف</small>${!d ? chip('العنصر محذوف', 'red') : ''}</div><button class="btn ${x.status === 'pending' && isP() ? 'primary' : ''}" data-rq="${x.id}">${ic(x.status === 'pending' && isP() ? 'approve' : 'eye')} ${x.status === 'pending' && isP() ? 'مراجعة واعتماد' : 'عرض'}</button></article>`; }).join('')}</div>` : empty('لا توجد طلبات في هذا التصنيف')}`;
  main.querySelectorAll('[data-rq]').forEach((b) => (b.onclick = () => reviewRequest(b.dataset.rq)));
  if (r.q.id && byId('requests', r.q.id)) reviewRequest(r.q.id);
}
function historyList(rq) { return `<ul class="list hist">${[...(rq.history || [])].reverse().map((h, k) => `<li><span><b>${esc(h.action)}</b>${h.note ? ` — ${esc(h.note)}` : ''}</span><small>${esc(h.by)} · ${fmtDT(h.at)}${h.snapshot ? ` · <a href="javascript:void 0" data-snap="${(rq.history.length - 1) - k}">عرض النسخة المقدمة</a>` : ''}</small></li>`).join('')}</ul>`; }
function reviewRequest(rid) {
  const rq = byId('requests', rid); const d = byId(rq.refType, rq.refId);
  const probs = d ? evidenceCheck(rq.refType, rq.refId) : ['العنصر محذوف'];
  let content = '';
  if (d && rq.refType === 'initiatives') {
    const acts = sortBy(col('activities').filter((a) => a.initiativeId === d.id));
    content = `<div class="kv"><div><span>المبادرة</span><b>${esc(entTitle('initiatives', d))}</b></div><div><span>المسؤول</span><b>${esc(refLabel(d.owner))}</b></div><div><span>الهدف التشغيلي</span><b>${esc(entTitle('ogoals', byId('ogoals', d.ogoalId)))}</b></div><div><span>تتطلب أدلة</span><b>${d.requiresEvidence ? 'نعم' : 'لا'}</b></div></div>
    <h4>الأنشطة المكتوبة</h4>${acts.length ? `<ol class="acts-ol">${acts.map((a) => `<li><b>${esc(a.name)}</b> ${badge(a.status)}<p>${nl2br(a.execNotes || a.desc || '—')}</p>${a.output ? `<small>الناتج: ${esc(a.output)}</small>` : ''}</li>`).join('')}</ol>` : empty('لا توجد أنشطة')}`;
  } else if (d) content = `<div class="kv">${ENT[rq.refType].fields.filter((f) => d[f.k] && f.type !== 'bool').slice(0, 10).map((f) => `<div><span>${esc(f.l)}</span><b>${esc(String(d[f.k]).slice(0, 200))}</b></div>`).join('')}${d.execNotes ? `<div class="full"><span>ما تم تنفيذه</span><b>${nl2br(d.execNotes)}</b></div>` : ''}</div>`;
  const evs = d ? col('evidence').filter((e) => (e.refType === rq.refType && e.refId === rq.refId) || (rq.refType === 'initiatives' && col('activities').some((a) => a.initiativeId === rq.refId && e.refType === 'activities' && e.refId === a.id))) : [];
  const body = `<div class="rq-status">${chip(rq.typeLabel, 'blue')} ${reviewBadge(rq.status)} <small>أرسله ${esc(rq.submittedByName)} — ${fmtDT(rq.submittedAt)}</small></div>
    ${probs.length ? `<div class="note err">${ic('alert')} <b>شروط الاعتماد غير مستوفاة:</b> ${esc(probs.join('؛ '))}</div>` : ''}
    ${content}<h4>${ic('evidence')} الملفات المرفقة (${evs.length})</h4>${evidenceList(evs)}<h4>${ic('history')} سجل القرارات والإصدارات</h4>${historyList(rq)}`;
  const decide = (status, action, needNote, label) => ({ t: label, cls: status === 'approved' ? 'primary' : status === 'rejected' ? 'danger' : '', icon: status === 'approved' ? 'approve' : status === 'rejected' ? 'x' : 'undo', fn: async () => {
    if (status === 'approved' && probs.length) { toast('لا يمكن الاعتماد: ' + probs.join('؛ '), 'err'); return false; }
    let note = '';
    if (needNote) { note = await askText(label, status === 'rejected' ? 'سبب الرفض' : 'الملاحظات المطلوب تعديلها (ستظهر للكادر بوضوح)'); if (!note) return false; }
    else { note = await askText(label, 'ملاحظة (اختيارية)', { req: false, ok: 'اعتماد وإرسال' }); if (note === null) return false; }
    await save('requests', { status, decidedAt: nowISO(), decidedBy: S.me.name, history: [...(rq.history || []), { action, by: S.me.name, at: nowISO(), note }] }, { id: rid, action });
    const upd = { reviewStatus: status, lastNote: status === 'approved' ? '' : note };
    if (status === 'approved') { upd.approvedAt = nowISO(); upd.approvedBy = S.me.name; if (!d.status || ['draft', 'review', 'returned'].includes(d.status)) upd.status = 'approved'; }
    if (status === 'returned' || status === 'needinfo') { if (d.status === 'review') upd.status = 'returned'; }
    if (status === 'rejected' && d.status === 'review') upd.status = 'rejected';
    await save(rq.refType, upd, { id: rq.refId, silent: true });
    toast(status === 'approved' ? 'تم الاعتماد والإرسال' : 'حُفظ القرار وأُبلغ مقدم الطلب');
  } });
  const m = modal({ title: 'مراجعة: ' + rq.title, body, wide: true, actions: isP() && rq.status === 'pending' && d ? [
    decide('approved', 'اعتماد', false, 'اعتماد وإرسال'), decide('returned', 'إعادة مع ملاحظات', true, 'إعادة للكادر المدرسي'), decide('needinfo', 'طلب استكمال البيانات', true, 'طلب استكمال'), decide('rejected', 'رفض', true, 'رفض'),
    ...(rq.refType === 'initiatives' ? [{ t: 'فتح المبادرة', icon: 'eye', fn: () => { initDetail(rq.refId); } }] : []), { t: 'رجوع' }] : [{ t: 'رجوع' }] });
  wireEvidence(m.el);
  m.el.querySelectorAll('[data-snap]').forEach((a) => (a.onclick = () => { const h = rq.history[Number(a.dataset.snap)]; let s = {}; try { s = JSON.parse(h.snapshot); } catch (e) {} modal({ title: `النسخة المقدمة — ${fmtDT(h.at)}`, wide: true, body: `<div class="kv"><div class="full"><span>العنصر</span><b>${esc(entTitle(rq.refType, s.item))}</b></div></div>${s.activities ? `<ol class="acts-ol">${s.activities.map((x) => `<li><b>${esc(x.name)}</b><p>${nl2br(x.execNotes || x.desc || '')}</p></li>`).join('')}</ol>` : ''}${s.evidence ? `<p>الملفات: ${s.evidence.map((e) => esc(e.title || e.fileName)).join('، ') || '—'}</p>` : ''}` }); }));
}

/* ================= مرصد المؤشرات ================= */
export function kpisView(main, r) {
  if (!approved()) return lockedGate(main, 'مرصد مؤشرات الأداء');
  const f = r.q.f || 'all'; const g = r.q.g || '';
  const all = sortBy(col('kpis')).map((k) => ({ k, e: kpiEval(k) }));
  let list = all; if (f !== 'all') list = list.filter((x) => x.e.status === f); if (g) list = list.filter((x) => x.k.sgoalId === g || byId('ogoals', x.k.ogoalId)?.sgoalId === g);
  const cnt = (s) => all.filter((x) => x.e.status === s).length;
  const withData = all.filter((x) => x.e.status !== 'nodata'); const overall = withData.length ? (withData.filter((x) => ['achieved', 'ontrack'].includes(x.e.status)).length / withData.length) * 100 : null;
  const lastUpd = all.map((x) => x.e.last?.at || x.k.updatedAt).filter(Boolean).sort().pop();
  main.innerHTML = head('مرصد مؤشرات الأداء', 'kpi', 'المستهدف والفعلي ونسبة التحقق واتجاه المؤشر والمقارنة بين الفترات', lastUpd ? `<small class="muted">آخر تحديث: ${fmtDT(lastUpd)}</small>` : '') +
    `<div class="stats kpi-stats"><div class="stat c3"><div><span class="lbl">نسبة المؤشرات المحققة أو على المسار</span><b class="val">${overall === null ? '<span class="nd">لا توجد بيانات بعد</span>' : fmtNum(overall, 0) + '%'}</b></div></div>
    ${Object.entries(KPI_STATUS).map(([k, v]) => `<a class="stat st-${v.c}" href="#/kpis?f=${k}"><div><span class="lbl">${v.t}</span><b class="val">${cnt(k)}</b></div></a>`).join('')}</div>
    <div class="note small">${ic('info')} <b>أساس الاحتساب:</b> محقق = بلغ المستهدف أو تجاوزه (وللمؤشر التنازلي: انخفض إلى المستهدف أو أقل). على المسار = 80% أو أكثر من المستهدف، وتُطبق القاعدة فقط على المؤشرات المفعّل لها «قاعدة 80%». للمؤشر التنازلي تُحسب نسبة التحقق = المستهدف ÷ الفعلي، ويُعد الانخفاض تحسناً لا تراجعاً.</div>
    <div class="chips-bar"><a class="fchip ${f === 'all' ? 'on' : ''}" href="#/kpis">الكل</a>${sortBy(col('sgoals')).map((s) => `<a class="fchip ${g === s.id ? 'on' : ''}" href="#/kpis?g=${s.id}">${esc(s.code)}</a>`).join('')}</div>
    ${list.length ? `<div class="kcards">${list.map(({ k, e }) => kpiCard(k, e)).join('')}</div>` : empty('لا توجد مؤشرات مطابقة')}`;
  main.querySelectorAll('[data-k]').forEach((b) => (b.onclick = () => kpiDetail(b.dataset.k)));
}
const trendIc = (e) => (e.trend === 'better' ? `<span class="tr up" title="تحسّن">${ic('trendUp')}</span>` : e.trend === 'worse' ? `<span class="tr down" title="تراجع">${ic('trendDown')}</span>` : e.trend === 'flat' ? `<span class="tr" title="ثابت">${ic('minus')}</span>` : '');
function spark(k) {
  const rs = readings(k); if (rs.length < 2) return '';
  const vs = rs.map((r) => Number(r.value)); const t = Number(k.target); const all = [...vs, t].filter((x) => !isNaN(x)); const mn = Math.min(...all), mx = Math.max(...all); const sp = mx - mn || 1;
  const pts = vs.map((v, i) => `${(i / (vs.length - 1)) * 100},${30 - ((v - mn) / sp) * 26 - 2}`).join(' ');
  return `<svg class="spark" viewBox="0 0 100 30" preserveAspectRatio="none"><line x1="0" x2="100" y1="${30 - ((t - mn) / sp) * 26 - 2}" y2="${30 - ((t - mn) / sp) * 26 - 2}" class="tg"/><polyline points="${pts}"/></svg>`;
}
function kpiCard(k, e) {
  return `<button class="kcard st-${KPI_STATUS[e.status].c}" data-k="${k.id}"><header><code>${esc(k.code)}</code>${badge(e.status, KPI_STATUS)}${chip(k.direction === 'down' ? '↓ تنازلي' : '↑ تصاعدي', 'gray')}</header><h3>${esc(k.name)}</h3>
  <div class="kv3"><div><span>المستهدف</span><b>${fmtNum(k.target)} ${esc(k.unit || '')}</b></div><div><span>الفعلي</span><b>${e.actual === null ? '—' : fmtNum(e.actual) + ' ' + esc(k.unit || '')}</b></div><div><span>نسبة التحقق</span><b>${e.ratio === null ? '—' : fmtNum(Math.min(e.ratio, 9.99) * 100, 0) + '%'}</b></div></div>
  <div class="kfoot">${trendIc(e)}${e.prev !== null ? `<small>السابق: ${fmtNum(e.prev)}</small>` : ''}${spark(k)}</div></button>`;
}
export function kpiDetail(id) {
  const k = byId('kpis', id); const e = kpiEval(k); const rs = readings(k);
  const canEnter = S.me.role !== 'reader' && (isP() || S.me.role === 'coordinator' || (can('enterResults') && isMine(k)));
  const link = [k.sgoalId && entTitle('sgoals', byId('sgoals', k.sgoalId)), k.ogoalId && entTitle('ogoals', byId('ogoals', k.ogoalId)), k.initiativeId && entTitle('initiatives', byId('initiatives', k.initiativeId)), k.activityId && entTitle('activities', byId('activities', k.activityId))].filter(Boolean);
  const evs = col('evidence').filter((x) => x.refType === 'kpis' && x.refId === id);
  const body = `<div class="kv"><div><span>التعريف</span><b>${esc(k.definition || '—')}</b></div><div><span>طريقة الاحتساب</span><b>${esc(k.formula || '—')}</b></div><div><span>الوحدة / الدورية</span><b>${esc(k.unit || '—')} · ${esc(k.frequency || '—')}</b></div><div><span>مصدر البيانات</span><b>${esc(k.source || '—')}</b></div><div><span>المسؤول عن الإدخال</span><b>${esc(refLabel(k.entry) || '—')}</b></div><div><span>النوع</span><b>${k.direction === 'down' ? 'تنازلي — الانخفاض تحسّن' : 'تصاعدي — الارتفاع تحسّن'}</b></div><div class="full"><span>مرتبط بـ</span><b>${esc(link.join(' · ') || '—')}</b></div></div>
  <div class="kv3 big"><div><span>القيمة الأساسية</span><b>${fmtNum(k.baseline)}</b></div><div><span>المستهدف</span><b>${fmtNum(k.target)}</b></div><div><span>الفعلي</span><b>${fmtNum(e.actual)}</b></div><div><span>الحالة</span><b>${badge(e.status, KPI_STATUS)} ${trendIc(e)}</b></div></div>
  <div class="note small">${ic('info')} ${esc(e.basis)}</div>
  <h4>${ic('history')} النتائج والمقارنة بين الفترات</h4>
  ${rs.length ? `<div class="tbl-wrap"><table class="tbl"><thead><tr><th>الفترة</th><th>التاريخ</th><th>القيمة</th><th>التغير عن السابقة</th><th>ملاحظة</th><th>أدخلها</th>${canEnter ? '<th></th>' : ''}</tr></thead><tbody>${rs.map((r, i) => { const d = i ? Number(r.value) - Number(rs[i - 1].value) : null; const good = d === null || d === 0 ? null : (d > 0) === (k.direction !== 'down'); return `<tr><td>${esc(r.period || '')}</td><td>${fmtShort(r.date)}</td><td><b>${fmtNum(r.value)}</b></td><td>${d === null ? '—' : `<span class="${good ? 'pos' : good === false ? 'neg' : ''}">${d > 0 ? '+' : ''}${fmtNum(d)} ${good ? '(تحسّن)' : good === false ? '(تراجع)' : ''}</span>`}</td><td>${esc(r.note || '')}</td><td>${esc(r.byName || '')}</td>${canEnter ? `<td><button class="icon-btn sm danger" data-rdel="${(k.readings || []).indexOf(r)}">${ic('trash')}</button></td>` : ''}</tr>`; }).join('')}</tbody></table></div>` : empty('لم تدخل بياناته بعد')}
  ${canEnter ? `<form class="grid-form rd-form" id="rdf"><label class="fld"><span>الفترة</span><select id="rp">${[...TERMS, 'نهاية العام', 'أخرى'].map((t) => `<option>${t}</option>`).join('')}</select></label><label class="fld"><span>تاريخ القياس</span><input type="date" id="rdt" value="${todayStr()}"></label><label class="fld"><span>القيمة الفعلية (${esc(k.unit || '')})</span><input type="number" step="any" id="rv" inputmode="decimal"></label><label class="fld"><span>ملاحظة/مصدر</span><input id="rn"></label></form>` : ''}
  <label class="fld full"><span>تفسير النتيجة</span><textarea id="kint" rows="2" ${canEnter ? '' : 'disabled'}>${esc(k.interpretation || '')}</textarea></label>
  <label class="fld full"><span>الإجراءات التصحيحية</span><textarea id="kcor" rows="2" ${canEnter ? '' : 'disabled'}>${esc(k.corrective || '')}</textarea></label>
  <h4>${ic('evidence')} شواهد المؤشر (${evs.length})</h4>${evidenceList(evs)}`;
  const m = modal({ title: `${k.code} — ${k.name}`, body, wide: true, actions: [
    ...(canEnter ? [{ t: 'حفظ النتيجة والتفسير', cls: 'primary', icon: 'save', fn: async (c, w) => {
      const v = w.querySelector('#rv').value; const data = { interpretation: w.querySelector('#kint').value.trim(), corrective: w.querySelector('#kcor').value.trim() };
      if (v !== '') data.readings = [...(k.readings || []), { period: w.querySelector('#rp').value, date: w.querySelector('#rdt').value || todayStr(), value: Number(v), note: w.querySelector('#rn').value.trim(), byName: S.me.name, at: nowISO() }];
      await save('kpis', data, { id, action: v !== '' ? 'إدخال نتيجة مؤشر' : 'تعديل' });
      const ne = kpiEval({ ...k, ...data }); toast(v !== '' ? `حُفظت النتيجة — الحالة: ${KPI_STATUS[ne.status].t}` : 'حُفظ');
      if (ne.status === 'below' && can('manageOps') && !col('improvements').some((x) => x.sourceRef === 'kpis:' + id && x.status !== 'مغلق') && (await confirmDlg('المؤشر دون المستهدف. هل تريد إنشاء إجراء تحسين؟', { ok: 'إنشاء' }))) editEntity('improvements', null, { problem: `المؤشر «${k.name}» دون المستهدف (الفعلي ${ne.actual} مقابل ${k.target})`, sourceType: 'مؤشر متعثر', sourceRef: 'kpis:' + id, status: 'مفتوح' });
    } }] : []),
    ...(can('uploadEvidence') ? [{ t: 'رفع شاهد', icon: 'upload', fn: () => { uploadEvidence({ refType: 'kpis', refId: id }); return false; } }] : []),
    ...(can('manageOps') ? [{ t: 'إجراء تحسين', icon: 'improve', fn: () => { editEntity('improvements', null, { problem: `المؤشر «${k.name}»: `, sourceType: 'مؤشر متعثر', sourceRef: 'kpis:' + id, status: 'مفتوح' }); } }] : []),
    ...(can('useAI') && e.status === 'below' ? [{ t: 'اقتراح إجراءات (المساعد)', icon: 'bot', fn: () => { openAssistant('improve', { kpiId: id }); } }] : []),
    { t: 'إغلاق' }] });
  m.el.querySelectorAll('[data-rdel]').forEach((b) => (b.onclick = async () => { if (!(await confirmDlg('حذف هذه القراءة؟', { danger: true, ok: 'حذف' }))) return; const arr = [...(k.readings || [])]; arr.splice(Number(b.dataset.rdel), 1); await save('kpis', { readings: arr }, { id, action: 'حذف قراءة مؤشر' }); m.close(); kpiDetail(id); }));
  wireEvidence(m.el);
}

/* ================= الأدلة ================= */
const REF_TYPES = { tprogress: 'معيار تقييم معلم', sgoals: 'هدف استراتيجي', ogoals: 'هدف تشغيلي', initiatives: 'مبادرة', activities: 'نشاط', kpis: 'مؤشر', improvements: 'إجراء تحسين', correspondence: 'مراسلة', general: 'عام' };
export function evidenceList(evs) {
  if (!evs.length) return '<p class="muted small">لا توجد ملفات مرفقة</p>';
  return `<ul class="files">${evs.map((e) => `<li><span class="fi ${(e.mime || '').includes('pdf') ? 'pdf' : (e.mime || '').startsWith('image') ? 'img' : 'doc'}">${ic('file')}</span><div><b>${esc(e.title || e.fileName)}</b><small>${esc(e.kind || '')} · ${esc(e.uploadedByName || '')} · ${fmtShort(e.at)} · ${fmtNum((e.size || 0) / 1024, 0)} ك.ب</small></div><button class="btn sm" data-open-file="${e.fileId}">${ic('eye')} فتح</button>${(isP() || e.uploadedBy === S.me.personId || S.me.role === 'coordinator') ? `<button class="icon-btn sm danger" data-del-ev="${e.id}">${ic('trash')}</button>` : ''}</li>`).join('')}</ul>`;
}
export function wireEvidence(root) {
  root.querySelectorAll('[data-open-file]').forEach((b) => (b.onclick = () => openFile(b.dataset.openFile)));
  root.querySelectorAll('[data-del-ev]').forEach((b) => (b.onclick = async () => { const e = byId('evidence', b.dataset.delEv); if (!(await confirmDlg(`حذف الدليل «${e.title || e.fileName}»؟`, { danger: true, ok: 'حذف' }))) return; await remove('evidence', e.id); try { await deleteFile(e.fileId); } catch (x) { console.warn(x); } b.closest('li').remove(); toast('حُذف الدليل'); }));
}
const refTitle = (t, id) => { if (t === 'tprogress') { const [pid, cid] = String(id).split('_'); return `${byId('criteria', cid)?.name || 'معيار'} — ${people().find((x) => x.personId === pid)?.name || ''}`; } return entTitle(t, byId(t, id)); };
export function uploadEvidence(preset = {}) {
  const fixedRef = preset.refType === 'tprogress';
  const refOpts = (t) => (t === 'general' || t === 'tprogress' ? [] : sortBy(col(t)));
  const body = `<form class="grid-form" id="uf">
    <label class="fld full"><span>الملفات (PDF، صور، مستندات — حتى 8 ميجابايت للملف)</span><input type="file" id="uff" multiple accept=".pdf,image/*,.doc,.docx,.xls,.xlsx,.ppt,.pptx,.txt"></label>
    <label class="fld"><span>العنوان</span><input id="ut" placeholder="يُستخدم اسم الملف إن تُرك فارغاً"></label>
    <label class="fld"><span>نوع الدليل</span><select id="uk">${EVIDENCE_KIND.map((k) => `<option>${k}</option>`).join('')}</select></label>
    ${fixedRef ? `<div class="fld full"><span>مرتبط بـ</span><b>${esc(refTitle('tprogress', preset.refId))}</b><input type="hidden" id="urt" value="tprogress"><input type="hidden" id="uri" value="${esc(preset.refId)}"></div>` : `<label class="fld"><span>مرتبط بـ</span><select id="urt">${Object.entries(REF_TYPES).filter(([k]) => k !== 'tprogress').map(([k, v]) => `<option value="${k}" ${preset.refType === k ? 'selected' : ''}>${v}</option>`).join('')}</select></label>
    <label class="fld"><span>العنصر</span><select id="uri"></select></label>`}
    <label class="fld full"><span>ملاحظات</span><textarea id="un" rows="2"></textarea></label></form><div class="upl-prog"></div>`;
  const m = modal({ title: 'رفع دليل أو شاهد', body, actions: [{ t: 'رفع', cls: 'primary', icon: 'upload', fn: async (c, w) => {
    const files = [...w.querySelector('#uff').files]; if (!files.length) { toast('اختر ملفاً واحداً على الأقل', 'err'); return false; }
    const rt = w.querySelector('#urt').value, ri = w.querySelector('#uri').value; if (rt !== 'general' && !ri) { toast('اختر العنصر المرتبط', 'err'); return false; }
    const pg = w.querySelector('.upl-prog');
    for (const [i, f] of files.entries()) {
      pg.innerHTML = `<div class="spin sm"></div> جارٍ رفع ${i + 1} من ${files.length}: ${esc(f.name)}`;
      const meta = await putFile(f);
      await save('evidence', { ...meta, title: (files.length === 1 && w.querySelector('#ut').value.trim()) || f.name.replace(/\.[^.]+$/, ''), kind: (f.type || '').includes('pdf') && w.querySelector('#uk').value === 'مستند' ? 'ملف PDF' : w.querySelector('#uk').value, refType: rt, refId: ri || null, notes: w.querySelector('#un').value.trim(), uploadedBy: S.me.personId, uploadedByName: S.me.name, at: nowISO() }, { action: 'رفع دليل' });
    }
    toast(`رُفع ${files.length} ملف`);
  } }, { t: 'إلغاء' }] });
  const w = m.el; if (fixedRef) { w.querySelector('#uff').onchange = (e) => { const big = [...e.target.files].filter((f) => f.size > MAX_FILE); if (big.length) toast(`ملفات أكبر من 8 ميجابايت: ${big.map((f) => f.name).join('، ')}`, 'err'); }; return; }
  const fill = () => { const t = w.querySelector('#urt').value; w.querySelector('#uri').innerHTML = t === 'general' ? '<option value="">—</option>' : `<option value="">— اختر —</option>` + refOpts(t).map((d) => `<option value="${d.id}" ${preset.refId === d.id ? 'selected' : ''}>${esc(entTitle(t, d))}</option>`).join(''); };
  w.querySelector('#urt').onchange = fill; fill();
  w.querySelector('#uff').onchange = (e) => { const big = [...e.target.files].filter((f) => f.size > MAX_FILE); if (big.length) toast(`ملفات أكبر من 8 ميجابايت: ${big.map((f) => f.name).join('، ')}`, 'err'); };
}
export function evidenceView(main, r) {
  const k = r.q.k || '', t = r.q.t || '', q = (r.q.q || '').trim();
  let evs = [...col('evidence')].sort((a, b) => String(b.at).localeCompare(String(a.at)));
  if (k) evs = evs.filter((e) => e.kind === k); if (t) evs = evs.filter((e) => e.refType === t); if (q) evs = evs.filter((e) => (e.title + ' ' + e.fileName + ' ' + (e.notes || '')).includes(q));
  const reqInit = col('initiatives').filter((i) => i.requiresEvidence);
  main.innerHTML = head('مكتبة الأدلة والشواهد', 'evidence', 'كل ملف مرتبط بالهدف أو المبادرة أو النشاط أو المؤشر الذي يخصه', can('uploadEvidence') && S.me.role !== 'reader' ? `<button class="btn primary" id="upl">${ic('upload')} رفع دليل</button>` : '') +
    (reqInit.length ? `<details class="sub"><summary>${ic('shield')} متطلبات التوثيق للمبادرات التي تتطلب أدلة (${reqInit.length})</summary><ul class="list">${reqInit.map((i) => { const p = evidenceCheck('initiatives', i.id); return `<li><a href="#/initiatives?id=${i.id}">${esc(entTitle('initiatives', i))}</a>${p.length ? chip('ناقص: ' + p.join('؛ '), 'red') : chip('مستوفاة', 'green')}</li>`; }).join('')}</ul></details>` : '') +
    `<div class="filters"><input id="fq" placeholder="بحث في العناوين والملاحظات" value="${esc(q)}"><select id="fk"><option value="">كل الأنواع</option>${EVIDENCE_KIND.map((x) => `<option ${x === k ? 'selected' : ''}>${x}</option>`).join('')}</select><select id="ft"><option value="">كل الارتباطات</option>${Object.entries(REF_TYPES).map(([x, v]) => `<option value="${x}" ${x === t ? 'selected' : ''}>${v}</option>`).join('')}</select></div>
    ${evs.length ? `<div class="tbl-wrap"><table class="tbl"><thead><tr><th>الدليل</th><th>النوع</th><th>مرتبط بـ</th><th>رفعه</th><th>التاريخ</th><th>الحجم</th><th></th></tr></thead><tbody>${evs.map((e) => `<tr><td><b>${esc(e.title)}</b><small class="muted d">${esc(e.fileName)}</small></td><td>${esc(e.kind || '')}</td><td>${esc(REF_TYPES[e.refType] || '')}: ${esc(e.refId ? refTitle(e.refType, e.refId) || '(محذوف)' : '—')}</td><td>${esc(e.uploadedByName || '')}</td><td>${fmtShort(e.at)}</td><td>${fmtNum((e.size || 0) / 1024, 0)} ك.ب</td><td class="act-btns"><button class="btn sm" data-open-file="${e.fileId}">${ic('eye')} فتح</button>${(isP() || e.uploadedBy === S.me.personId || S.me.role === 'coordinator') ? `<button class="icon-btn sm danger" data-del-ev="${e.id}">${ic('trash')}</button>` : ''}</td></tr>`).join('')}</tbody></table></div>` : empty('لا توجد أدلة مطابقة')}`;
  const nav = () => { location.hash = `#/evidence?k=${encodeURIComponent(main.querySelector('#fk').value)}&t=${main.querySelector('#ft').value}&q=${encodeURIComponent(main.querySelector('#fq').value)}`; };
  main.querySelector('#fk').onchange = nav; main.querySelector('#ft').onchange = nav; main.querySelector('#fq').onchange = nav;
  const u = main.querySelector('#upl'); if (u) u.onclick = () => uploadEvidence();
  wireEvidence(main);
}

/* ================= الرزنامة ================= */
export function calendarView(main) {
  main.innerHTML = head('الرزنامة التشغيلية', 'cal', 'المواعيد والمهام والاجتماعات والأنشطة ومواعيد رفع النتائج', can('manageOps') || isP() ? `<button class="btn primary" id="addE">${ic('plus')} موعد/اجتماع</button>` : '') +
    `<div class="cols2w"><div class="panel" id="calbox"></div><aside class="panel"><h3>${ic('bell')} المواعيد القادمة</h3>${upcoming()}<h3>${ic('shield')} المواعيد الرسمية</h3>${official()}</aside></div>`;
  renderCalendar(main.querySelector('#calbox'));
  const a = main.querySelector('#addE'); if (a) a.onclick = () => editEntity('events', null, { type: 'اجتماع', remindDays: 7 });
  main.querySelectorAll('[data-ev]').forEach((b) => (b.onclick = () => editEntity('events', b.dataset.ev)));
  main.querySelectorAll('[data-task]').forEach((b) => (b.onclick = () => editEntity('tasks', null, { title: 'تجهيز: ' + byId('events', b.dataset.task).title, eventId: b.dataset.task, due: byId('events', b.dataset.task).date, status: 'جديدة' })));
}
function upcoming() { const t = todayStr(); const ev = sortBy(col('events').filter((e) => e.date >= t), 'date').sort((a, b) => a.date.localeCompare(b.date)).slice(0, 8); return ev.length ? `<ul class="list">${ev.map((e) => `<li><button class="lnk" data-ev="${e.id}">${e.official ? chip('رسمي', 'red') : chip(e.type || 'موعد', 'violet')} ${esc(e.title)}</button><small>${fmtDate(e.date)}</small></li>`).join('')}</ul>` : empty('لا توجد مواعيد قادمة'); }
function official() {
  const ev = col('events').filter((e) => e.official).sort((a, b) => a.date.localeCompare(b.date));
  const terms = ['الفصل الأول', 'الفصل الثاني', 'الفصل الثالث'];
  return terms.map((t) => { const x = ev.filter((e) => (e.term || 'الفصل الأول') === t); return `<h4>${t}</h4>${x.length ? `<ul class="list">${x.map((e) => `<li><span>${esc(e.title)}</span><small>${fmtDate(e.date)} ${can('manageOps') ? `<button class="lnk" data-task="${e.id}">${ic('plus')} ربط بمهمة</button>` : ''}</small></li>`).join('')}</ul>` : `<p class="muted small">تُضاف عند ورود التعميم الرسمي.${isP() ? ' استخدم «موعد/اجتماع» واختر النوع «موعد رسمي».' : ''}</p>`}`; }).join('') + `<p class="muted small">المصدر: دليل المستخدم — مدير المدرسة، الإصدار 1.0 (2026/11/03).</p>`;
}

/* ================= غرفة العمليات ================= */
export function opsView(main) {
  if (!approved()) return lockedGate(main, 'غرفة العمليات');
  const t = todayStr();
  const late = col('activities').filter(isOverdue);
  const notStarted = col('activities').filter((a) => a.start && a.start <= t && (!a.status || ['approved', 'draft'].includes(a.status)) && !isOverdue(a));
  const kBad = col('kpis').filter((k) => kpiEval(k).status === 'below');
  const kNo = col('kpis').filter((k) => kpiEval(k).status === 'nodata');
  const pend = col('requests').filter((r) => r.status === 'pending');
  const openNotes = col('requests').filter((r) => ['returned', 'needinfo'].includes(r.status));
  const corr = col('correspondence').filter((c) => ['تحتاج إلى رد', 'مفتوحة', 'واردة', 'قيد المراجعة'].includes(c.status));
  const imp = col('improvements').filter((i) => i.status !== 'مغلق');
  const lateTasks = col('tasks').filter((x) => x.status !== 'مكتملة' && x.due && x.due < t);
  const sec = (title, icon, cls, items, row, link) => `<section class="panel ops ${cls}"><div class="ph"><h3>${ic(icon)} ${title}</h3><span class="badge b-${items.length ? cls : 'gray'}">${items.length}</span></div>${items.length ? `<ul class="list">${items.slice(0, 8).map(row).join('')}</ul>${items.length > 8 ? `<a class="btn sm ghost" href="${link}">عرض الكل (${items.length})</a>` : ''}` : `<p class="muted small">${ic('check')} لا يوجد</p>`}</section>`;
  const impBtn = (src, ref, prob) => can('manageOps') && !col('improvements').some((x) => x.sourceRef === ref && x.status !== 'مغلق') ? `<button class="btn sm" data-imp="${esc(JSON.stringify({ sourceType: src, sourceRef: ref, problem: prob, status: 'مفتوح' }))}">${ic('improve')} إجراء تصحيحي</button>` : (col('improvements').some((x) => x.sourceRef === ref && x.status !== 'مغلق') ? chip('له إجراء مفتوح', 'blue') : '');
  main.innerHTML = head('غرفة العمليات', 'ops', 'لوحة متابعة لكل ما يحتاج إلى تدخل الآن') + `<div class="ops-grid">
    ${sec('المهام والأنشطة المتأخرة', 'alert', 'red', [...late, ...lateTasks], (a) => `<li><a href="${a.title ? '#/activities?tab=tasks' : '#/activities?id=' + a.id}">${esc(a.name || a.title)}</a><small>${esc(refLabel(a.owner))} · انتهى ${fmtShort(a.end || a.due)}</small>${a.name ? impBtn('نشاط متأخر', 'activities:' + a.id, `تأخر النشاط: ${a.name}`) : ''}</li>`, '#/activities?f=late')}
    ${sec('أنشطة حان موعدها ولم تبدأ', 'clock', 'orange', notStarted, (a) => `<li><a href="#/activities?id=${a.id}">${esc(a.name)}</a><small>${esc(refLabel(a.owner))} · بدأ ${fmtShort(a.start)}</small></li>`, '#/activities')}
    ${sec('مؤشرات متعثرة (دون المستهدف)', 'trendDown', 'red', kBad, (k) => { const e = kpiEval(k); return `<li><a href="#/kpis?f=below">${esc(k.name)}</a><small>الفعلي ${fmtNum(e.actual)} / المستهدف ${fmtNum(k.target)}</small>${impBtn('مؤشر متعثر', 'kpis:' + k.id, `المؤشر «${k.name}» دون المستهدف`)}</li>`; }, '#/kpis?f=below')}
    ${sec('مؤشرات لم تدخل بياناتها', 'kpi', 'gray', kNo, (k) => `<li><a href="#/kpis?f=nodata">${esc(k.name)}</a><small>${esc(refLabel(k.entry))}</small></li>`, '#/kpis?f=nodata')}
    ${sec('اعتمادات معلقة', 'approve', 'amber', pend, (r) => `<li><a href="#/approvals?id=${r.id}">${esc(r.title)}</a><small>${esc(r.submittedByName)} · ${fmtShort(r.submittedAt)}</small></li>`, '#/approvals')}
    ${sec('ملاحظات مفتوحة (معادة أو مطلوب استكمالها)', 'info', 'orange', openNotes, (r) => `<li><a href="#/approvals?id=${r.id}">${esc(r.title)}</a><small>${esc((r.history || []).slice(-1)[0]?.note || '')}</small></li>`, '#/approvals?f=open')}
    ${S.me.role !== 'reader' ? sec('مراسلات تحتاج إلى إجراء', 'corr', 'violet', corr, (c) => `<li><a href="#/corr?id=${c.id}">${esc(c.subject)}</a><small>${esc(c.status)}${c.due ? ' · الموعد ' + fmtShort(c.due) : ''}</small></li>`, '#/corr') : ''}
    ${sec('إجراءات تصحيحية مطلوبة', 'improve', 'blue', imp, (i) => `<li><a href="#/improve?id=${i.id}">${esc(i.problem)}</a><small>${esc(i.status || 'مفتوح')} · ${esc(refLabel(i.owner))}${i.due ? ' · ' + fmtShort(i.due) : ''}</small></li>`, '#/improve')}
  </div>`;
  main.querySelectorAll('[data-imp]').forEach((b) => (b.onclick = () => editEntity('improvements', null, JSON.parse(b.dataset.imp))));
}

/* ================= التحسين المستمر ================= */
export function improveView(main, r) {
  const f = r.q.f || 'open';
  let list = [...col('improvements')].sort((a, b) => String(a.due || '').localeCompare(String(b.due || '')));
  if (f === 'open') list = list.filter((i) => i.status !== 'مغلق'); if (f === 'closed') list = list.filter((i) => i.status === 'مغلق');
  main.innerHTML = head('التحسين المستمر', 'improve', 'إجراءات تصحيحية للفجوات والتعثر: المشكلة، السبب، الأثر، الإجراء، المسؤول، الموعد، دليل الإغلاق، نتيجة التحقق',
    `${can('manageOps') ? `<button class="btn primary" id="addIm">${ic('plus')} إجراء تحسين</button>` : ''}${can('useAI') ? `<button class="btn ai" id="aiIm">${ic('bot')} اقتراح إجراءات</button>` : ''}`) +
    `<div class="chips-bar">${[['open', 'المفتوحة'], ['closed', 'المغلقة'], ['all', 'الكل']].map(([k, t]) => `<a class="fchip ${f === k ? 'on' : ''}" href="#/improve?f=${k}">${t}</a>`).join('')}</div>
    ${list.length ? `<div class="icards">${list.map((i) => { const evs = col('evidence').filter((e) => e.refType === 'improvements' && e.refId === i.id); const late = i.status !== 'مغلق' && i.due && i.due < todayStr(); return `<article class="icard ${late ? 'mand' : ''}" id="im-${i.id}"><header><code>${esc(i.code || '')}</code>${chip(i.status || 'مفتوح', i.status === 'مغلق' ? 'green' : i.status === 'بانتظار التحقق' ? 'amber' : 'blue')}${late ? chip('متأخر', 'red') : ''}${i.sourceType ? chip(i.sourceType, 'gray') : ''}</header><h3>${esc(i.problem)}</h3>
      <div class="kv mini"><div><span>السبب</span><b>${esc(i.cause || '—')}</b></div><div><span>الأثر</span><b>${esc(i.impact || '—')}</b></div><div class="full"><span>الإجراء التصحيحي</span><b>${esc(i.action || '—')}</b></div><div><span>المسؤول</span><b>${esc(refLabel(i.owner) || '—')}</b></div><div><span>الموعد</span><b>${fmtShort(i.due)}</b></div><div class="full"><span>نتيجة التحقق</span><b>${esc(i.verification || '—')}</b></div></div>
      <div class="ec-f">${chip(`أدلة الإغلاق: ${evs.length}`, evs.length ? 'green' : 'gray')}</div>
      <div class="btns">${canEdit('improvements', i) ? `<button class="btn sm" data-ed="${i.id}">${ic('edit')} تعديل</button>` : ''}${can('uploadEvidence') ? `<button class="btn sm" data-up="${i.id}">${ic('upload')} دليل الإغلاق</button>` : ''}${(isP() || S.me.role === 'coordinator') && i.status !== 'مغلق' ? `<button class="btn sm primary" data-close="${i.id}">${ic('check')} تحقق وإغلاق</button>` : ''}${evs.length ? `<button class="btn sm ghost" data-evs="${i.id}">${ic('eye')} الأدلة</button>` : ''}</div></article>`; }).join('')}</div>` : empty('لا توجد إجراءات تحسين')}`;
  const a = main.querySelector('#addIm'); if (a) a.onclick = () => editEntity('improvements', null, { status: 'مفتوح' });
  const ai = main.querySelector('#aiIm'); if (ai) ai.onclick = () => openAssistant('improve');
  main.querySelectorAll('[data-ed]').forEach((b) => (b.onclick = () => editEntity('improvements', b.dataset.ed)));
  main.querySelectorAll('[data-up]').forEach((b) => (b.onclick = () => uploadEvidence({ refType: 'improvements', refId: b.dataset.up })));
  main.querySelectorAll('[data-evs]').forEach((b) => (b.onclick = () => { const m = modal({ title: 'أدلة الإغلاق', body: evidenceList(col('evidence').filter((e) => e.refType === 'improvements' && e.refId === b.dataset.evs)) }); wireEvidence(m.el); }));
  main.querySelectorAll('[data-close]').forEach((b) => (b.onclick = async () => {
    const i = byId('improvements', b.dataset.close); const evs = col('evidence').filter((e) => e.refType === 'improvements' && e.refId === i.id);
    if (!evs.length) return toast('أرفق دليل الإغلاق أولاً', 'err');
    const v = await askText('التحقق والإغلاق', 'نتيجة التحقق من فاعلية الإجراء', { value: i.verification || '', ok: 'إغلاق' }); if (!v) return;
    await save('improvements', { status: 'مغلق', verification: v, closedAt: nowISO(), closedBy: S.me.name }, { id: i.id, action: 'إغلاق إجراء تحسين' }); toast('أُغلق الإجراء');
  }));
  if (r.q.id) { const el = main.querySelector('#im-' + r.q.id); if (el) { el.classList.add('flash'); setTimeout(() => el.scrollIntoView({ block: 'center' }), 50); } }
}

/* ================= المراسلات ================= */
export function corrView(main, r) {
  const f = r.q.f || '';
  let list = [...col('correspondence')].sort((a, b) => String(b.received).localeCompare(String(a.received)));
  if (f) list = list.filter((c) => c.status === f);
  main.innerHTML = head('المراسلات والإجراءات', 'corr', 'المراسلات والإشعارات والإجراءات الواردة من المكتب أو النطاق أو الجهات المختصة', can('manageOps') ? `<button class="btn primary" id="addC">${ic('plus')} مراسلة</button>` : '') +
    `<div class="note small">${ic('info')} هذا سجل داخلي للمتابعة يُدخل يدوياً؛ التطبيق غير مربوط فعلياً بالبريد الوزاري (انظر «التكامل الخارجي» في الإعدادات).</div>
    <div class="chips-bar"><a class="fchip ${!f ? 'on' : ''}" href="#/corr">الكل <em>${col('correspondence').length}</em></a>${CORR_STATUS.map((s) => `<a class="fchip ${f === s ? 'on' : ''}" href="#/corr?f=${encodeURIComponent(s)}">${s} <em>${col('correspondence').filter((c) => c.status === s).length}</em></a>`).join('')}</div>
    ${list.length ? `<div class="tbl-wrap"><table class="tbl"><thead><tr><th>الموضوع</th><th>الجهة</th><th>الاستلام</th><th>المسؤول</th><th>الموعد</th><th>الحالة</th><th>مرفقات</th><th></th></tr></thead><tbody>${list.map((c) => `<tr id="c-${c.id}" class="${c.due && c.due < todayStr() && !['مغلقة', 'تم اتخاذ إجراء بشأنها'].includes(c.status) ? 'late' : ''}"><td><b>${esc(c.subject)}</b>${c.ref ? `<small class="muted d">${esc(c.ref)}</small>` : ''}</td><td>${esc(c.source || '')}</td><td>${fmtShort(c.received)}</td><td>${esc(refLabel(c.owner))}</td><td>${fmtShort(c.due)}</td><td>${chip(c.status, c.status === 'مغلقة' ? 'green' : c.status === 'تحتاج إلى رد' ? 'red' : 'amber')}</td><td>${evCount('correspondence', c.id)}</td><td class="act-btns"><button class="icon-btn sm" data-ed="${c.id}">${ic('edit')}</button>${can('uploadEvidence') ? `<button class="icon-btn sm" data-up="${c.id}" title="إرفاق">${ic('upload')}</button>` : ''}<button class="icon-btn sm" data-evs="${c.id}" title="المرفقات">${ic('evidence')}</button>${canEdit('correspondence', c) ? `<button class="icon-btn sm danger" data-del="${c.id}">${ic('trash')}</button>` : ''}</td></tr>`).join('')}</tbody></table></div>` : empty('لا توجد مراسلات')}`;
  const a = main.querySelector('#addC'); if (a) a.onclick = () => editEntity('correspondence', null, { status: 'واردة', received: todayStr() });
  main.querySelectorAll('[data-ed]').forEach((b) => (b.onclick = () => editEntity('correspondence', b.dataset.ed)));
  main.querySelectorAll('[data-up]').forEach((b) => (b.onclick = () => uploadEvidence({ refType: 'correspondence', refId: b.dataset.up })));
  main.querySelectorAll('[data-evs]').forEach((b) => (b.onclick = () => { const m = modal({ title: 'المرفقات', body: evidenceList(col('evidence').filter((e) => e.refType === 'correspondence' && e.refId === b.dataset.evs)) }); wireEvidence(m.el); }));
  main.querySelectorAll('[data-del]').forEach((b) => (b.onclick = () => delEntity('correspondence', b.dataset.del)));
  if (r.q.id) { const el = main.querySelector('#c-' + r.q.id); if (el) el.classList.add('flash'); }
}
