// الحسابات: التقدم، المؤشرات، اكتمال المراحل، الفحص الآلي، التنبيهات، التقويم
import { col, byId, setting, fmtShort, todayStr, daysBetween, norm, entTitle, S, isMine, planStatus, fmtNum, staleLinks } from './core.js?v=14';
import { ENT, STAGES, STAGE_COUNT, stageNo, stageByNo, DEPS, CHANGE_KEYS, COL_STAGE } from './schema.js?v=14';

/* ---------- التقدم ---------- */
export function actProgress(a) {
  if (a.status === 'done') return 100;
  if (typeof a.progress === 'number') return Math.max(0, Math.min(100, a.progress));
  return 0;
}
const started = (a) => a.status === 'done' || a.status === 'inprogress' || a.status === 'stalled' || (a.progress || 0) > 0;
const avg = (arr) => (arr.length ? arr.reduce((s, x) => s + x, 0) / arr.length : null);
export function initProgress(i) { const acts = col('activities').filter((a) => a.initiativeId === i.id); return acts.length && acts.some(started) ? avg(acts.map(actProgress)) : null; }
export function ogProgress(o) { const ins = col('initiatives').filter((i) => i.ogoalId === o.id).map(initProgress).filter((x) => x !== null); return ins.length ? avg(ins) : null; }
export function sgProgress(g) { const ogs = col('ogoals').filter((o) => o.sgoalId === g.id).map(ogProgress).filter((x) => x !== null); return ogs.length ? avg(ogs) : null; }
export function overallProgress() {
  const acts = col('activities'); if (!acts.length || !acts.some(started)) return null;
  return avg(acts.map(actProgress));
}
export const isOverdue = (a) => a.end && a.end < todayStr() && a.status !== 'done';

/* ---------- المؤشرات ---------- */
export function readings(k) { return [...(k.readings || [])].filter((r) => r.value !== null && r.value !== '' && !isNaN(r.value)).sort((a, b) => String(a.date).localeCompare(String(b.date))); }
export function kpiEval(k) {
  const rs = readings(k); const last = rs[rs.length - 1]; const prev = rs[rs.length - 2];
  const t = k.target === null || k.target === undefined || k.target === '' ? null : Number(k.target);
  const res = { status: 'nodata', actual: last ? Number(last.value) : null, ratio: null, basis: '', trend: null, prev: prev ? Number(prev.value) : null, last };
  if (!last || t === null) { res.basis = t === null ? 'لم يُحدد مستهدف للمؤشر.' : 'لم تُدخل نتائج بعد.'; return res; }
  const a = Number(last.value); const up = k.direction !== 'down'; const rule = k.rule80 !== false;
  if (up) {
    res.ratio = t === 0 ? (a >= 0 ? 1 : 0) : a / t;
    if (a >= t) { res.status = 'achieved'; res.basis = `مؤشر تصاعدي: الفعلي ${fmtNum(a)} ≥ المستهدف ${fmtNum(t)}.`; }
    else if (rule && res.ratio >= 0.8) { res.status = 'ontrack'; res.basis = `مؤشر تصاعدي: الفعلي يمثل ${fmtNum(res.ratio * 100)}% من المستهدف (80% أو أكثر).`; }
    else { res.status = 'below'; res.basis = `مؤشر تصاعدي: الفعلي يمثل ${fmtNum(res.ratio * 100)}% من المستهدف${rule ? ' (أقل من 80%)' : ' (قاعدة 80% غير مطبقة على هذا المؤشر)'}.`; }
  } else {
    res.ratio = a <= t ? 1 : (a === 0 ? 1 : t / a);
    if (a <= t) { res.status = 'achieved'; res.basis = `مؤشر تنازلي: الفعلي ${fmtNum(a)} ≤ المستهدف ${fmtNum(t)} (الانخفاض تحسّن).`; }
    else if (rule && res.ratio >= 0.8) { res.status = 'ontrack'; res.basis = `مؤشر تنازلي: نسبة التحقق = المستهدف ÷ الفعلي = ${fmtNum(res.ratio * 100)}% (80% أو أكثر).`; }
    else { res.status = 'below'; res.basis = `مؤشر تنازلي: نسبة التحقق = المستهدف ÷ الفعلي = ${fmtNum(res.ratio * 100)}%${rule ? ' (أقل من 80%)' : ' (قاعدة 80% غير مطبقة)'}.`; }
  }
  if (prev) {
    const diff = a - Number(prev.value);
    res.trend = diff === 0 ? 'flat' : ((diff > 0) === up ? 'better' : 'worse');
    res.diff = diff;
  }
  return res;
}

/* ---------- اكتمال المراحل ----------
   المرحلة «مكتملة» فقط عند استيفاء متطلباتها الأساسية؛ فتحها أو زيارتها لا يُعد إنجازاً.
   reasons: أسباب عدم الاكتمال بصياغة يفهمها المستخدم. */
const filled = (d, keys) => keys.every((k) => d[k] !== undefined && d[k] !== null && d[k] !== '' && !(Array.isArray(d[k]) && !d[k].length));
const reqKeys = (c) => ENT[c].fields.filter((f) => f.req).map((f) => f.k);
const reqLabels = (c, d) => ENT[c].fields.filter((f) => f.req && !filled(d, [f.k])).map((f) => f.l);
const cnt = (n, one, many) => (n === 1 ? `${one} واحد` : n === 2 ? `${one}ان` : `${n} ${many}`);
function itemsState(c, items, ok, { emptyMsg, cover } = {}) {
  if (!items.length) return { pct: 0, st: 'empty', reasons: [emptyMsg || `لا توجد ${ENT[c].t} بعد`] };
  const bad = items.filter((d) => !ok(d)); const reasons = [];
  if (bad.length) {
    const miss = new Set(); bad.forEach((d) => reqLabels(c, d).forEach((l) => miss.add(l)));
    reasons.push(`${bad.length} من ${items.length} ${ENT[c].t} غير مكتملة${miss.size ? ` (ينقصها: ${[...miss].slice(0, 4).join('، ')})` : ''}`);
  }
  let pct = Math.round(((items.length - bad.length) / items.length) * 100);
  if (cover) { const { parents, has, msg } = cover; const un = parents.filter((p) => !has(p)); if (un.length) reasons.push(`${un.length} ${msg}`); if (parents.length) pct = Math.round(pct * 0.6 + ((parents.length - un.length) / parents.length) * 40); }
  return { pct, st: reasons.length ? 'partial' : 'done', reasons };
}
const SCHOOL_REQ = [['name', 'اسم المدرسة'], ['zone', 'النطاق'], ['principal', 'مدير المدرسة'], ['stage', 'المرحلة التعليمية'], ['leadership', 'القيادة المدرسية'], ['resources', 'الموارد']];
const STAGE_CHECK = {
  school: () => { const sch = setting('school'); const miss = SCHOOL_REQ.filter(([k]) => !sch[k]); const k = SCHOOL_REQ.length - miss.length; const typed = ['name', 'zone', 'principal', 'leadership'].some((x) => sch[x]);
    return { pct: Math.round((k / SCHOOL_REQ.length) * 100), st: !miss.length ? 'done' : typed ? 'partial' : 'empty', reasons: miss.length ? [`حقول مطلوبة لم تُعبأ: ${miss.map((x) => x[1]).join('، ')}`] : [] }; },
  diag: () => { const ds = col('domains'); if (!ds.length) return { pct: 0, st: 'empty', reasons: ['لم يُضف أي مجال تشخيص بعد'] };
    const bad = ds.filter((d) => !(filled(d, ['current', 'rating']) && (d.strengths || d.improvements)));
    return { pct: Math.round(((ds.length - bad.length) / ds.length) * 100), st: bad.length ? 'partial' : 'done', reasons: bad.length ? [`${bad.length} من ${ds.length} مجالات ينقصها الوضع الحالي أو التقييم أو نقاط القوة/التحسين`] : [] }; },
  swot: () => { const s = col('swot'); const T = { S: 'نقاط القوة', W: 'نقاط الضعف', O: 'الفرص', T: 'التهديدات' }; const miss = Object.keys(T).filter((x) => !s.some((i) => i.type === x));
    return { pct: (4 - miss.length) * 25, st: !s.length ? 'empty' : miss.length ? 'partial' : 'done', reasons: miss.length ? [`لم تُضف عناصر في: ${miss.map((x) => T[x]).join('، ')}`] : [] }; },
  gaps: () => itemsState('gaps', col('gaps'), (d) => filled(d, reqKeys('gaps')), { emptyMsg: 'لم تُحدد فجوات بعد' }),
  prio: () => { const ps = col('priorities'); if (!ps.length) return { pct: 0, st: 'empty', reasons: ['لم تُحدد أولويات بعد'] };
    const inc = ps.filter((d) => !filled(d, ['title', 'gapIds', 'impact', 'importance', 'urgency', 'feasibility', 'diagLink'])); const una = ps.filter((d) => d.decision !== 'معتمدة'); const r = [];
    if (inc.length) r.push(`${inc.length} أولوية تنقصها الدرجات أو الربط بفجوة`); if (una.length) r.push(`${una.length} أولوية لم تُعتمد بعد`);
    const ok = ps.filter((d) => !inc.includes(d) && !una.includes(d)).length; return { pct: Math.round((ok / ps.length) * 100), st: r.length ? 'partial' : 'done', reasons: r }; },
  sgoals: () => itemsState('sgoals', col('sgoals'), (d) => filled(d, reqKeys('sgoals')), { emptyMsg: 'لم تُصغ أهداف استراتيجية بعد' }),
  ogoals: () => itemsState('ogoals', col('ogoals'), (d) => filled(d, reqKeys('ogoals')), { emptyMsg: 'لم تُصغ أهداف تشغيلية بعد', cover: { parents: col('sgoals'), has: (x) => col('ogoals').some((o) => o.sgoalId === x.id), msg: 'هدف استراتيجي بلا أهداف تشغيلية' } }),
  init: () => itemsState('initiatives', col('initiatives'), (d) => filled(d, reqKeys('initiatives')), { emptyMsg: 'لم تُضف مبادرات بعد', cover: { parents: col('ogoals'), has: (x) => col('initiatives').some((i) => i.ogoalId === x.id), msg: 'هدف تشغيلي بلا مبادرات' } }),
  acts: () => itemsState('activities', col('activities'), (d) => filled(d, reqKeys('activities')), { emptyMsg: 'لم تُضف أنشطة بعد', cover: { parents: col('initiatives'), has: (x) => col('activities').some((a) => a.initiativeId === x.id), msg: 'مبادرة بلا أنشطة' } }),
  kpis: () => itemsState('kpis', col('kpis'), (d) => filled(d, reqKeys('kpis')) && (d.sgoalId || d.ogoalId || d.initiativeId || d.activityId), { emptyMsg: 'لم تُضف مؤشرات أداء بعد', cover: { parents: col('ogoals'), has: (x) => col('kpis').some((k) => k.ogoalId === x.id), msg: 'هدف تشغيلي بلا مؤشر أداء' } }),
  time: () => { const items = [...col('initiatives'), ...col('activities')]; if (!items.length) return { pct: 0, st: 'empty', reasons: ['أضف المبادرات والأنشطة أولاً ثم حدّد تواريخها'] };
    const bad = items.filter((d) => !(d.start && d.end && d.end >= d.start)); const any = items.some((d) => d.start || d.end);
    return { pct: Math.round(((items.length - bad.length) / items.length) * 100), st: !bad.length ? 'done' : any ? 'partial' : 'empty', reasons: bad.length ? [`${bad.length} من ${items.length} مبادرات وأنشطة بلا تواريخ صحيحة`] : [] }; },
  resp: () => { const items = [...col('sgoals'), ...col('ogoals'), ...col('initiatives'), ...col('activities')]; if (!items.length) return { pct: 0, st: 'empty', reasons: ['أضف الأهداف والمبادرات والأنشطة أولاً'] };
    const bad = items.filter((d) => !(d.owner && (d.followUp || d.approver))); const any = items.some((d) => d.owner || d.followUp || d.approver);
    return { pct: Math.round(((items.length - bad.length) / items.length) * 100), st: !bad.length ? 'done' : any ? 'partial' : 'empty', reasons: bad.length ? [`${bad.length} من ${items.length} عناصر بلا مسؤول رئيسي أو جهة متابعة/اعتماد`] : [] }; },
  review: () => { const ps = planStatus(); return ps === 'approved' ? { pct: 100, st: 'done', reasons: [] } : ps === 'review' ? { pct: 50, st: 'partial', reasons: ['الخطة بانتظار اعتماد مدير المدرسة'] } : { pct: 0, st: 'empty', reasons: [ps === 'revision' ? 'الخطة في دورة تعديل وتحتاج إعادة اعتماد' : 'لم تُرسل الخطة للمراجعة والاعتماد بعد'] }; },
};
// هل في المرحلة أي بيانات (لفتح المراحل التالية)
const HAS_DATA = {
  school: () => { const s = setting('school'); return !!(s.name || s.leadership || s.zone); }, diag: () => col('domains').length > 0, swot: () => col('swot').length > 0, gaps: () => col('gaps').length > 0,
  prio: () => col('priorities').length > 0, sgoals: () => col('sgoals').length > 0, ogoals: () => col('ogoals').length > 0, init: () => col('initiatives').length > 0,
  acts: () => col('activities').length > 0, kpis: () => col('kpis').length > 0, time: () => [...col('initiatives'), ...col('activities')].some((d) => d.start), resp: () => [...col('sgoals'), ...col('ogoals'), ...col('initiatives'), ...col('activities')].some((d) => d.owner), review: () => planStatus() !== 'none' && planStatus() !== 'building',
};
export function stageState(n) { const s = stageByNo(n); return s ? STAGE_CHECK[s.k]() : { pct: 0, st: 'empty', reasons: [] }; }
export const stageHasData = (n) => { const s = stageByNo(n); return s ? HAS_DATA[s.k]() : false; };
// قفل المرحلة: لا يُسمح ببدء مرحلة قبل وجود مدخلات المرحلة التي تغذيها (إلا إذا كانت فيها بيانات سابقاً أو الخطة معتمدة)
export function stageLock(n) {
  const s = stageByNo(n); if (!s || !s.needs.length) return null;
  if (['approved', 'revision', 'review'].includes(planStatus()) || HAS_DATA[s.k]()) return null;
  const miss = s.needs.map(stageNo).filter((m) => !stageHasData(m));
  return miss.length ? miss : null;
}
// تقدم بناء الخطة = عدد المراحل المكتملة فعلياً ÷ إجمالي المراحل (آلية واحدة للوحة القيادة والمعالج)
export function buildProgress() { const done = STAGES.filter((s) => STAGE_CHECK[s.k]().st === 'done').length; return { done, total: STAGE_COUNT, pct: Math.round((done / STAGE_COUNT) * 100) }; }
export function planCompletion() { return buildProgress().pct; }
export function derivedPlanStatus() {
  const ps = setting('plan').status;
  if (ps && ps !== 'none') return ps;
  const any = col('domains').length || col('sgoals').length || setting('school').stage;
  return any ? 'building' : 'none';
}

/* ---------- الفحص الآلي قبل الاعتماد ---------- */
export function reviewIssues() {
  const I = []; const Sdiag = stageNo('diag'), Sgaps = stageNo('gaps'), Sprio = stageNo('prio'), Ssgoals = stageNo('sgoals'), Sogoals = stageNo('ogoals'), Sinit = stageNo('init'), Sacts = stageNo('acts'), Skpis = stageNo('kpis'), Stime = stageNo('time'), Sresp = stageNo('resp');
  const add = (sev, stage, c, d, msg, key) => I.push({ sev, stage, col: c, id: d?.id, title: d ? entTitle(c, d) : '', msg, key: key || `${c}:${d?.id || 'x'}:${msg}` });
  const sg = col('sgoals'), og = col('ogoals'), ins = col('initiatives'), acts = col('activities'), kpis = col('kpis'), gaps = col('gaps'), pr = col('priorities');
  if (!col('domains').length) add('err', Sdiag, 'domains', null, 'لا يوجد تشخيص لواقع المدرسة', 'no-diag');
  if (!gaps.length) add('err', Sgaps, 'gaps', null, 'لا توجد فجوات محددة', 'no-gaps');
  if (!pr.length) add('err', Sprio, 'priorities', null, 'لا توجد أولويات استراتيجية', 'no-prio');
  if (!sg.length) add('err', Ssgoals, 'sgoals', null, 'لا توجد أهداف استراتيجية', 'no-sg');
  if (!kpis.length) add('err', Skpis, 'kpis', null, 'لا توجد مؤشرات أداء', 'no-kpi');
  for (const g of gaps) { if (!byId('domains', g.domainId)) add('err', Sgaps, 'gaps', g, 'الفجوة غير مرتبطة بمجال تشخيص'); if (!sg.some((s) => (s.gapIds || []).includes(g.id))) add('warn', Ssgoals, 'gaps', g, 'فجوة لا يعالجها أي هدف استراتيجي'); }
  for (const p of pr) { if (!(p.gapIds || []).length) add('err', Sprio, 'priorities', p, 'الأولوية غير مرتبطة بفجوة'); if (p.decision !== 'معتمدة') add('warn', Sprio, 'priorities', p, 'الأولوية لم تُعتمد بعد'); if (p.decision === 'معتمدة' && !sg.some((s) => (s.priorityIds || []).includes(p.id))) add('warn', Ssgoals, 'priorities', p, 'أولوية معتمدة لا يغطيها أي هدف استراتيجي'); }
  for (const s of sg) {
    if (!(s.gapIds || []).length) add('err', Ssgoals, 'sgoals', s, 'الهدف غير مرتبط بفجوة');
    if (!(s.priorityIds || []).length) add('err', Ssgoals, 'sgoals', s, 'الهدف غير مرتبط بأولوية');
    if (!s.criterion) add('err', Ssgoals, 'sgoals', s, 'لا يوجد معيار نجاح');
    if (!s.owner) add('err', Sresp, 'sgoals', s, 'لا يوجد مسؤول');
    if (!og.some((o) => o.sgoalId === s.id)) add('err', Sogoals, 'sgoals', s, 'هدف استراتيجي بلا أهداف تشغيلية (عنصر يتيم)');
  }
  for (const o of og) {
    if (!byId('sgoals', o.sgoalId)) add('err', Sogoals, 'ogoals', o, 'الهدف التشغيلي غير مرتبط بهدف استراتيجي');
    if (!kpis.some((k) => k.ogoalId === o.id)) add('err', Skpis, 'ogoals', o, 'لا يوجد مؤشر أداء مرتبط بالهدف التشغيلي');
    if (!o.target) add('err', Sogoals, 'ogoals', o, 'لا يوجد مستهدف');
    if (!o.owner) add('err', Sresp, 'ogoals', o, 'لا يوجد مسؤول تنفيذ');
    if (!o.start || !o.end) add('err', Stime, 'ogoals', o, 'الفترة الزمنية غير محددة');
    if (!ins.some((i) => i.ogoalId === o.id)) add('err', Sinit, 'ogoals', o, 'هدف تشغيلي بلا مبادرات (عنصر يتيم)');
  }
  for (const i of ins) {
    if (!byId('ogoals', i.ogoalId)) add('err', Sinit, 'initiatives', i, 'المبادرة غير مرتبطة بهدف تشغيلي');
    if (!i.owner) add('err', Sresp, 'initiatives', i, 'لا يوجد مسؤول للمبادرة');
    if (!i.start || !i.end) add('err', Stime, 'initiatives', i, 'الفترة الزمنية غير محددة');
    else if (i.end < i.start) add('err', Stime, 'initiatives', i, 'تاريخ النهاية قبل تاريخ البداية');
    if (!acts.some((a) => a.initiativeId === i.id)) add('err', Sacts, 'initiatives', i, 'مبادرة بلا أنشطة (عنصر يتيم)');
    if (i.requiresEvidence && !i.evidenceNotes) add('warn', Sinit, 'initiatives', i, 'المبادرة تتطلب أدلة دون وصف لمتطلبات التوثيق');
  }
  for (const a of acts) {
    const p = byId('initiatives', a.initiativeId);
    if (!p) add('err', Sacts, 'activities', a, 'النشاط غير مرتبط بمبادرة');
    if (!a.owner) add('err', Sresp, 'activities', a, 'لا يوجد مسؤول عن التنفيذ');
    if (!a.start || !a.end) add('err', Stime, 'activities', a, 'تواريخ البداية والنهاية غير محددة');
    else { if (a.end < a.start) add('err', Stime, 'activities', a, 'تاريخ النهاية قبل تاريخ البداية'); if (p && p.start && p.end && (a.start < p.start || a.end > p.end)) add('warn', Stime, 'activities', a, 'تواريخ النشاط خارج فترة المبادرة'); }
  }
  for (const k of kpis) {
    if (!(k.sgoalId || k.ogoalId || k.initiativeId || k.activityId)) add('err', Skpis, 'kpis', k, 'المؤشر غير مرتبط بأي هدف أو مبادرة أو نشاط');
    if (k.target === null || k.target === undefined || k.target === '') add('err', Skpis, 'kpis', k, 'لا توجد قيمة مستهدفة');
    if (!k.formula) add('err', Skpis, 'kpis', k, 'طريقة الاحتساب غير محددة');
    if (!k.unit) add('err', Skpis, 'kpis', k, 'وحدة القياس غير محددة');
    if (!k.entry) add('err', Sresp, 'kpis', k, 'لا يوجد مسؤول عن إدخال النتائج');
    if (!k.direction) add('err', Skpis, 'kpis', k, 'نوع المؤشر (تصاعدي/تنازلي) غير محدد');
    if (k.baseline !== null && k.baseline !== undefined && k.baseline !== '' && k.target !== null && k.target !== '' && k.direction) {
      if (k.direction === 'up' && Number(k.target) < Number(k.baseline)) add('warn', Skpis, 'kpis', k, 'مؤشر تصاعدي مستهدفه أقل من خط الأساس');
      if (k.direction === 'down' && Number(k.target) > Number(k.baseline)) add('warn', Skpis, 'kpis', k, 'مؤشر تنازلي مستهدفه أعلى من خط الأساس');
    }
  }
  for (const p of pr) if (!p.owner && p.decision === 'معتمدة') add('warn', Sprio, 'priorities', p, 'أولوية معتمدة بلا جهة مسؤولة');
  // عناصر تابعة لعنصر سابق عُدّل بعد آخر مراجعة لها
  for (const x of staleLinks()) add('warn', stageNo(COL_STAGE[x.c]), x.c, x.d, `عُدّل «${entTitle(x.pc, x.p)}» بعد آخر مراجعة لهذا العنصر — تحقق من توافقه`, `stale:${x.c}:${x.d.id}:${x.p.changedAt}`);
  // المراحل التي لم تستوف متطلباتها
  for (const st of STAGES) { if (st.k === 'review') continue; const r = STAGE_CHECK[st.k](); if (r.st !== 'done') add('warn', st.n, null, null, `المرحلة ${st.n} «${st.t}» لم تستوف متطلباتها: ${r.reasons.join('؛ ')}`, `stage:${st.k}`); }
  // التكرار
  const dup = (c, key) => { const m = new Map(); for (const d of col(c)) { const n = norm(d[key]); if (!n) continue; if (m.has(n)) add('warn', stageNo(COL_STAGE[c]), c, d, `تكرار محتمل مع «${entTitle(c, m.get(n))}»`); else m.set(n, d); } };
  dup('sgoals', 'text'); dup('ogoals', 'desc'); dup('initiatives', 'name'); dup('activities', 'name'); dup('kpis', 'name'); dup('gaps', 'gap');
  const codes = new Map(); for (const c of ['sgoals', 'ogoals', 'initiatives', 'activities', 'kpis']) for (const d of col(c)) if (d.code) { if (codes.has(d.code)) add('err', stageNo(COL_STAGE[c]), c, d, `الرمز ${d.code} مستخدم لعنصر آخر`); else codes.set(d.code, d); }
  return I;
}

/* ---------- التنبيهات ---------- */
export function alerts() {
  const out = []; const t = todayStr(); const me = S.me;
  for (const e of col('events')) {
    const d = daysBetween(t, e.date); const r = e.official ? 14 : Number(e.remindDays ?? 7);
    if (d >= 0 && d <= r) out.push({ lvl: d <= 3 ? 'red' : 'amber', when: e.date, t: `${e.title}`, sub: d === 0 ? 'اليوم' : `بعد ${d} ${d === 1 ? 'يوم' : d === 2 ? 'يومين' : d <= 10 ? 'أيام' : 'يوماً'}`, link: '#/calendar' });
  }
  for (const a of col('activities')) if (isOverdue(a) && (me.role === 'principal' || me.role === 'coordinator' || isMine(a))) out.push({ lvl: 'red', when: a.end, t: `نشاط متأخر: ${a.name}`, sub: `انتهى موعده ${fmtShort(a.end)}`, link: `#/activities?id=${a.id}` });
  for (const k of col('kpis')) for (const dt of String(k.measureDates || '').split(/\s+/).filter(Boolean)) { const d = daysBetween(t, dt); if (d >= 0 && d <= 10 && (isMine(k) || me.role === 'principal' || me.role === 'coordinator')) out.push({ lvl: 'amber', when: dt, t: `موعد قياس: ${k.name}`, sub: `بعد ${d} يوم`, link: '#/kpis' }); }
  for (const x of col('tasks')) if (x.status !== 'مكتملة' && x.due && (isMine(x) || me.role === 'principal')) { const d = daysBetween(t, x.due); if (d <= 3) out.push({ lvl: d < 0 ? 'red' : 'amber', when: x.due, t: `مهمة: ${x.title}`, sub: d < 0 ? 'متأخرة' : d === 0 ? 'اليوم' : `بعد ${d} يوم`, link: '#/activities?tab=tasks' }); }
  for (const r of col('requests')) if (r.status === 'returned' || r.status === 'needinfo') if (r.submittedBy === me.personId) out.push({ lvl: 'orange', when: r.updatedAt, t: `أُعيد إليك: ${r.title}`, sub: r.history?.slice(-1)[0]?.note || '', link: '#/approvals' });
  for (const p of col('tprogress')) if (p.personId === me.personId && p.status === 'returned') out.push({ lvl: 'orange', when: p.reviewedAt, t: `أُعيد طلب المستوى: ${byId('criteria', p.criterionId)?.name || ''}`, sub: p.note || '', link: '#/path' });
  if (['principal', 'coordinator', 'lead'].includes(me.role)) { const n = col('tprogress').filter((p) => p.status === 'pending').length; if (n) out.push({ lvl: 'amber', when: todayStr(), t: `${n} طلب مستوى معلم بانتظار المراجعة`, sub: 'تقييم المعلمين ← طلبات المستوى', link: '#/eval?tab=req' }); }
  return out.sort((a, b) => String(a.when).localeCompare(String(b.when)));
}

/* ---------- عناصر التقويم ---------- */
export function calendarItems() {
  const out = [];
  for (const e of col('events')) out.push({ date: e.date, end: e.end || e.date, title: e.title, kind: e.official ? 'official' : 'event', type: e.type, link: '#/calendar', id: e.id });
  for (const i of col('initiatives')) if (i.start) out.push({ date: i.start, end: i.end || i.start, title: `${i.code || ''} ${i.name}`, kind: 'initiative', link: `#/initiatives?id=${i.id}` });
  for (const a of col('activities')) if (a.start) out.push({ date: a.start, end: a.end || a.start, title: a.name, kind: isOverdue(a) ? 'late' : 'activity', link: `#/activities?id=${a.id}` });
  for (const k of col('kpis')) for (const dt of String(k.measureDates || '').split(/\s+/).filter((x) => /^\d{4}-\d{2}-\d{2}$/.test(x))) out.push({ date: dt, end: dt, title: `قياس: ${k.name}`, kind: 'kpi', link: '#/kpis' });
  for (const x of col('tasks')) if (x.due) out.push({ date: x.due, end: x.due, title: `مهمة: ${x.title}`, kind: x.status !== 'مكتملة' && x.due < todayStr() ? 'late' : 'task', link: '#/activities?tab=tasks' });
  return out;
}
export const KIND = { official: ['موعد رسمي', 'red'], event: ['موعد/اجتماع', 'violet'], initiative: ['مبادرة', 'blue'], activity: ['نشاط', 'teal'], kpi: ['قياس مؤشر', 'amber'], task: ['مهمة', 'gray'], late: ['متأخر', 'orange'] };
