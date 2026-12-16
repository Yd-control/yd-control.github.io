// الحسابات: التقدم، المؤشرات، اكتمال المراحل، الفحص الآلي، التنبيهات، التقويم
import { col, byId, setting, fmtShort, todayStr, daysBetween, norm, entTitle, S, isMine, planStatus, fmtNum } from './core.js';
import { ENT } from './schema.js';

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

/* ---------- اكتمال المراحل ---------- */
const filled = (d, keys) => keys.every((k) => d[k] !== undefined && d[k] !== null && d[k] !== '' && !(Array.isArray(d[k]) && !d[k].length));
const reqKeys = (c) => ENT[c].fields.filter((f) => f.req).map((f) => f.k);
function ratioState(items, ok) { if (!items.length) return { pct: 0, st: 'empty' }; const n = items.filter(ok).length; return { pct: Math.round((n / items.length) * 100), st: n === items.length ? 'done' : 'partial' }; }
export function stageState(n) {
  const sch = setting('school');
  switch (n) {
    case 1: { const keys = ['name', 'zone', 'principal', 'stage', 'leadership', 'resources']; const k = keys.filter((x) => sch[x]).length; return { pct: Math.round((k / keys.length) * 100), st: k === keys.length ? 'done' : k ? 'partial' : 'empty' }; }
    case 2: return ratioState(col('domains'), (d) => filled(d, ['current', 'rating']) && (d.strengths || d.improvements));
    case 3: { const s = col('swot'); if (!s.length) return { pct: 0, st: 'empty' }; const t = ['S', 'W', 'O', 'T'].filter((x) => s.some((i) => i.type === x)).length; return { pct: t * 25, st: t === 4 ? 'done' : 'partial' }; }
    case 4: return ratioState(col('gaps'), (d) => filled(d, reqKeys('gaps')));
    case 5: return ratioState(col('priorities'), (d) => filled(d, ['title', 'gapIds', 'impact', 'importance', 'urgency', 'feasibility', 'diagLink']) && d.decision === 'معتمدة');
    case 6: return ratioState(col('sgoals'), (d) => filled(d, reqKeys('sgoals')));
    case 7: { const g = col('sgoals'); if (!col('ogoals').length) return { pct: 0, st: 'empty' }; const r = ratioState(col('ogoals'), (d) => filled(d, reqKeys('ogoals'))); const cov = g.length ? g.filter((x) => col('ogoals').some((o) => o.sgoalId === x.id)).length / g.length : 1; return { pct: Math.round(r.pct * 0.6 + cov * 40), st: r.st === 'done' && cov === 1 ? 'done' : 'partial' }; }
    case 8: { if (!col('initiatives').length) return { pct: 0, st: 'empty' }; const r = ratioState(col('initiatives'), (d) => filled(d, reqKeys('initiatives'))); const o = col('ogoals'); const cov = o.length ? o.filter((x) => col('initiatives').some((i) => i.ogoalId === x.id)).length / o.length : 1; return { pct: Math.round(r.pct * 0.6 + cov * 40), st: r.st === 'done' && cov === 1 ? 'done' : 'partial' }; }
    case 9: { if (!col('activities').length) return { pct: 0, st: 'empty' }; const r = ratioState(col('activities'), (d) => filled(d, reqKeys('activities'))); const i = col('initiatives'); const cov = i.length ? i.filter((x) => col('activities').some((a) => a.initiativeId === x.id)).length / i.length : 1; return { pct: Math.round(r.pct * 0.6 + cov * 40), st: r.st === 'done' && cov === 1 ? 'done' : 'partial' }; }
    case 10: { if (!col('kpis').length) return { pct: 0, st: 'empty' }; const r = ratioState(col('kpis'), (d) => filled(d, reqKeys('kpis')) && (d.sgoalId || d.ogoalId || d.initiativeId || d.activityId)); const o = col('ogoals'); const cov = o.length ? o.filter((x) => col('kpis').some((k) => k.ogoalId === x.id)).length / o.length : 1; return { pct: Math.round(r.pct * 0.6 + cov * 40), st: r.st === 'done' && cov === 1 ? 'done' : 'partial' }; }
    case 11: { const items = [...col('initiatives'), ...col('activities')]; return ratioState(items, (d) => d.start && d.end && d.end >= d.start); }
    case 12: { const items = [...col('sgoals'), ...col('ogoals'), ...col('initiatives'), ...col('activities')]; return ratioState(items, (d) => d.owner && (d.followUp || d.approver)); }
    case 13: { const ps = planStatus(); return ps === 'approved' ? { pct: 100, st: 'done' } : ps === 'review' ? { pct: 50, st: 'partial' } : { pct: 0, st: 'empty' }; }
  }
  return { pct: 0, st: 'empty' };
}
export function planCompletion() { let s = 0; for (let n = 1; n <= 13; n++) s += stageState(n).pct; return Math.round(s / 13); }
export function derivedPlanStatus() {
  const ps = setting('plan').status;
  if (ps && ps !== 'none') return ps;
  const any = col('domains').length || col('sgoals').length || setting('school').stage;
  return any ? 'building' : 'none';
}

/* ---------- الفحص الآلي قبل الاعتماد ---------- */
export function reviewIssues() {
  const I = []; const add = (sev, stage, c, d, msg, key) => I.push({ sev, stage, col: c, id: d?.id, title: d ? entTitle(c, d) : '', msg, key: key || `${c}:${d?.id || 'x'}:${msg}` });
  const sg = col('sgoals'), og = col('ogoals'), ins = col('initiatives'), acts = col('activities'), kpis = col('kpis'), gaps = col('gaps'), pr = col('priorities');
  if (!col('domains').length) add('err', 2, 'domains', null, 'لا يوجد تشخيص لواقع المدرسة', 'no-diag');
  if (!gaps.length) add('err', 4, 'gaps', null, 'لا توجد فجوات محددة', 'no-gaps');
  if (!pr.length) add('err', 5, 'priorities', null, 'لا توجد أولويات استراتيجية', 'no-prio');
  if (!sg.length) add('err', 6, 'sgoals', null, 'لا توجد أهداف استراتيجية', 'no-sg');
  if (!kpis.length) add('err', 10, 'kpis', null, 'لا توجد مؤشرات أداء', 'no-kpi');
  for (const g of gaps) { if (!byId('domains', g.domainId)) add('err', 4, 'gaps', g, 'الفجوة غير مرتبطة بمجال تشخيص'); if (!sg.some((s) => (s.gapIds || []).includes(g.id))) add('warn', 6, 'gaps', g, 'فجوة لا يعالجها أي هدف استراتيجي'); }
  for (const p of pr) { if (!(p.gapIds || []).length) add('err', 5, 'priorities', p, 'الأولوية غير مرتبطة بفجوة'); if (p.decision !== 'معتمدة') add('warn', 5, 'priorities', p, 'الأولوية لم تُعتمد بعد'); if (p.decision === 'معتمدة' && !sg.some((s) => (s.priorityIds || []).includes(p.id))) add('warn', 6, 'priorities', p, 'أولوية معتمدة لا يغطيها أي هدف استراتيجي'); }
  for (const s of sg) {
    if (!(s.gapIds || []).length) add('err', 6, 'sgoals', s, 'الهدف غير مرتبط بفجوة');
    if (!(s.priorityIds || []).length) add('err', 6, 'sgoals', s, 'الهدف غير مرتبط بأولوية');
    if (!s.criterion) add('err', 6, 'sgoals', s, 'لا يوجد معيار نجاح');
    if (!s.owner) add('err', 12, 'sgoals', s, 'لا يوجد مسؤول');
    if (!og.some((o) => o.sgoalId === s.id)) add('err', 7, 'sgoals', s, 'هدف استراتيجي بلا أهداف تشغيلية (عنصر يتيم)');
  }
  for (const o of og) {
    if (!byId('sgoals', o.sgoalId)) add('err', 7, 'ogoals', o, 'الهدف التشغيلي غير مرتبط بهدف استراتيجي');
    if (!kpis.some((k) => k.ogoalId === o.id)) add('err', 10, 'ogoals', o, 'لا يوجد مؤشر أداء مرتبط بالهدف التشغيلي');
    if (!o.target) add('err', 7, 'ogoals', o, 'لا يوجد مستهدف');
    if (!o.owner) add('err', 12, 'ogoals', o, 'لا يوجد مسؤول تنفيذ');
    if (!o.start || !o.end) add('err', 11, 'ogoals', o, 'الفترة الزمنية غير محددة');
    if (!ins.some((i) => i.ogoalId === o.id)) add('err', 8, 'ogoals', o, 'هدف تشغيلي بلا مبادرات (عنصر يتيم)');
  }
  for (const i of ins) {
    if (!byId('ogoals', i.ogoalId)) add('err', 8, 'initiatives', i, 'المبادرة غير مرتبطة بهدف تشغيلي');
    if (!i.owner) add('err', 12, 'initiatives', i, 'لا يوجد مسؤول للمبادرة');
    if (!i.start || !i.end) add('err', 11, 'initiatives', i, 'الفترة الزمنية غير محددة');
    else if (i.end < i.start) add('err', 11, 'initiatives', i, 'تاريخ النهاية قبل تاريخ البداية');
    if (!acts.some((a) => a.initiativeId === i.id)) add('err', 9, 'initiatives', i, 'مبادرة بلا أنشطة (عنصر يتيم)');
    if (i.requiresEvidence && !i.evidenceNotes) add('warn', 8, 'initiatives', i, 'المبادرة تتطلب أدلة دون وصف لمتطلبات التوثيق');
  }
  for (const a of acts) {
    const p = byId('initiatives', a.initiativeId);
    if (!p) add('err', 9, 'activities', a, 'النشاط غير مرتبط بمبادرة');
    if (!a.owner) add('err', 12, 'activities', a, 'لا يوجد مسؤول عن التنفيذ');
    if (!a.start || !a.end) add('err', 11, 'activities', a, 'تواريخ البداية والنهاية غير محددة');
    else { if (a.end < a.start) add('err', 11, 'activities', a, 'تاريخ النهاية قبل تاريخ البداية'); if (p && p.start && p.end && (a.start < p.start || a.end > p.end)) add('warn', 11, 'activities', a, 'تواريخ النشاط خارج فترة المبادرة'); }
  }
  for (const k of kpis) {
    if (!(k.sgoalId || k.ogoalId || k.initiativeId || k.activityId)) add('err', 10, 'kpis', k, 'المؤشر غير مرتبط بأي هدف أو مبادرة أو نشاط');
    if (k.target === null || k.target === undefined || k.target === '') add('err', 10, 'kpis', k, 'لا توجد قيمة مستهدفة');
    if (!k.formula) add('err', 10, 'kpis', k, 'طريقة الاحتساب غير محددة');
    if (!k.unit) add('err', 10, 'kpis', k, 'وحدة القياس غير محددة');
    if (!k.entry) add('err', 12, 'kpis', k, 'لا يوجد مسؤول عن إدخال النتائج');
    if (!k.direction) add('err', 10, 'kpis', k, 'نوع المؤشر (تصاعدي/تنازلي) غير محدد');
    if (k.baseline !== null && k.baseline !== undefined && k.baseline !== '' && k.target !== null && k.target !== '' && k.direction) {
      if (k.direction === 'up' && Number(k.target) < Number(k.baseline)) add('warn', 10, 'kpis', k, 'مؤشر تصاعدي مستهدفه أقل من خط الأساس');
      if (k.direction === 'down' && Number(k.target) > Number(k.baseline)) add('warn', 10, 'kpis', k, 'مؤشر تنازلي مستهدفه أعلى من خط الأساس');
    }
  }
  // التكرار
  const dup = (c, key) => { const m = new Map(); for (const d of col(c)) { const n = norm(d[key]); if (!n) continue; if (m.has(n)) add('warn', 0, c, d, `تكرار محتمل مع «${entTitle(c, m.get(n))}»`); else m.set(n, d); } };
  dup('sgoals', 'text'); dup('ogoals', 'desc'); dup('initiatives', 'name'); dup('activities', 'name'); dup('kpis', 'name'); dup('gaps', 'gap');
  const codes = new Map(); for (const c of ['sgoals', 'ogoals', 'initiatives', 'activities', 'kpis']) for (const d of col(c)) if (d.code) { if (codes.has(d.code)) add('err', 0, c, d, `الرمز ${d.code} مستخدم لعنصر آخر`); else codes.set(d.code, d); }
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
