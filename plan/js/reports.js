// مركز التقارير: 14 تقريراً — معاينة وطباعة وPDF وExcel وWord
import { S, col, byId, setting, esc, nl2br, ic, toast, empty, sortBy, can, refLabel, fmtDate, fmtShort, fmtDT, fmtNum, todayStr, audit, deliver, safeName, entTitle, fieldText } from './core.js?v=14';
import { SCHOOL, ENT, STATUS, KPI_STATUS, SWOT_T, PLAN_STATUS, TERMS } from './schema.js?v=14';
import { kpiEval, actProgress, initProgress, ogProgress, sgProgress, isOverdue, readings, planCompletion, derivedPlanStatus, overallProgress } from './calc.js?v=14';
import { prioScore } from './build.js?v=14';
import { COLN } from './admin.js?v=14';
import { evalReportRows, COMPONENTS, weights, BANDS } from './eval.js?v=14';

const CDN = { xlsx: 'https://cdn.jsdelivr.net/npm/xlsx@0.18.5/dist/xlsx.full.min.js', docx: 'https://cdn.jsdelivr.net/npm/docx@9.16.2/dist/index.iife.js' };
const loaded = {};
function loadLib(k, global) {
  if (window[global]) return Promise.resolve(window[global]);
  if (!loaded[k]) loaded[k] = new Promise((res, rej) => { const s = document.createElement('script'); s.src = CDN[k]; s.onload = () => res(window[global]); s.onerror = () => { loaded[k] = null; rej(new Error('تعذر تحميل مكتبة التصدير؛ تحقق من الاتصال بالإنترنت')); }; document.head.appendChild(s); });
  return loaded[k];
}
const st = (s) => STATUS[s]?.t || s || '';
const T = (cols, rows) => ({ table: { cols, rows } });
const P = (p) => ({ p });
const KV = (kv) => ({ kv });
const H = (h, blocks) => ({ h, blocks: blocks.filter(Boolean) });
const nd = 'لا توجد بيانات بعد';
const emptyRows = (rows, cols) => (rows.length ? T(cols, rows) : P(nd));

/* ---------- بناء التقارير ---------- */
const diag = () => sortBy(col('domains')).map((d) => H(d.name, [KV([['تقييم الحالة', d.rating || '—'], ['وصف الوضع الحالي', d.current || '—'], ['نقاط القوة', d.strengths || '—'], ['جوانب التحسين', d.improvements || '—'], ['البيانات والشواهد الداعمة', d.evidence || '—'], ['التحديات', d.challenges || '—'], ['ملاحظات', d.notes || '—']])]));
const swot = () => Object.entries(SWOT_T).map(([k, v]) => H(v.t, [emptyRows(sortBy(col('swot').filter((x) => x.type === k)).map((x, i) => [i + 1, x.text, byId('domains', x.domainId)?.name || '—', x.evidence || '']), ['#', 'العنصر', 'المجال', 'الشواهد'])]));
const gaps = () => [H('الفجوات والاحتياجات', [emptyRows(sortBy(col('gaps')).map((g) => [g.code || '', byId('domains', g.domainId)?.name || '', g.current || '', g.target || '', g.gap || '', g.impact || '', g.priority || '', g.need || '', g.evidence || '']), ['الرمز', 'المجال', 'الوضع الحالي', 'الوضع المستهدف', 'الفجوة', 'الأثر', 'الأولوية', 'الاحتياج', 'البيانات الداعمة'])])];
const prios = () => [H('الأولويات الاستراتيجية مرتبة', [emptyRows(sortBy(col('priorities')).map((p, i) => [i + 1, p.code || '', p.title, (p.gapIds || []).map((g) => byId('gaps', g)?.code).filter(Boolean).join('، '), p.impact || '', p.importance || '', p.urgency || '', p.feasibility || '', p.diagLink || '', prioScore(p), p.decision || 'مقترحة']), ['الترتيب', 'الرمز', 'الأولوية', 'الفجوات', 'الأثر', 'الأهمية', 'الاستعجال', 'التنفيذ', 'التشخيص', 'الدرجة /25', 'القرار'])])];
const sgRows = () => sortBy(col('sgoals')).map((g) => [g.code, g.text, byId('domains', g.domainId)?.name || '', (g.gapIds || []).map((x) => byId('gaps', x)?.code).filter(Boolean).join('، '), g.outcome || '', g.criterion || '', refLabel(g.owner), st(g.status), pct(sgProgress(g))]);
const ogRows = () => sortBy(col('ogoals')).map((o) => [o.code, byId('sgoals', o.sgoalId)?.code || '', o.desc, o.result || '', o.target || '', `${fmtShort(o.start)} - ${fmtShort(o.end)}`, refLabel(o.owner), st(o.status), pct(ogProgress(o))]);
const pct = (p) => (p === null || p === undefined ? '—' : Math.round(p) + '%');
const goals = () => [H('الأهداف الاستراتيجية', [emptyRows(sgRows(), ['الرمز', 'الهدف', 'المجال', 'الفجوات', 'النتيجة المتوقعة', 'معيار النجاح', 'المسؤول', 'الحالة', 'التقدم'])]), H('الأهداف التشغيلية', [emptyRows(ogRows(), ['الرمز', 'الهدف الاستراتيجي', 'الهدف', 'النتيجة القابلة للقياس', 'المستهدف', 'الفترة', 'المسؤول', 'الحالة', 'التقدم'])])];
const initsActs = () => sortBy(col('initiatives')).map((i) => H(`${i.code || ''} ${i.name}`, [KV([['الهدف التشغيلي', entTitle('ogoals', byId('ogoals', i.ogoalId)) || '—'], ['الوصف', i.desc || '—'], ['الفئة المستهدفة', i.audience || '—'], ['النتائج المتوقعة', i.outcomes || '—'], ['المسؤول', refLabel(i.owner) || '—'], ['فريق العمل', refLabel((i.members || []).map((x) => 'u:' + x)) || '—'], ['الموارد', i.resources || '—'], ['الفترة', `${fmtDate(i.start)} - ${fmtDate(i.end)}`], ['إلزامية / تتطلب أدلة', `${i.mandatory ? 'إلزامية' : 'غير إلزامية'} / ${i.requiresEvidence ? 'تتطلب أدلة' : 'لا تتطلب'}`], ['الحالة', `${st(i.status)}${i.reviewStatus === 'approved' ? ' — اعتمده المدير' : ''}`], ['التقدم', pct(initProgress(i))]]),
  emptyRows(sortBy(col('activities').filter((a) => a.initiativeId === i.id)).map((a, k) => [k + 1, a.name, refLabel(a.owner), `${fmtShort(a.start)} - ${fmtShort(a.end)}`, a.mechanism || '', a.output || '', st(a.status), actProgress(a) + '%']), ['#', 'النشاط', 'المسؤول', 'الفترة', 'آلية التنفيذ', 'الناتج', 'الحالة', 'الإنجاز'])]));
const kpiRows = () => sortBy(col('kpis')).map((k) => { const e = kpiEval(k); return [k.code, k.name, k.direction === 'down' ? 'تنازلي' : 'تصاعدي', k.unit || '', fmtNum(k.baseline), fmtNum(k.target), e.actual === null ? '—' : fmtNum(e.actual), e.ratio === null ? '—' : fmtNum(e.ratio * 100, 0) + '%', KPI_STATUS[e.status].t, k.frequency || '', refLabel(k.entry)]; });
const kpis = () => { const all = col('kpis').map(kpiEval); const c = (s) => all.filter((x) => x.status === s).length; return [H('ملخص حالة المؤشرات', [all.length ? KV(Object.entries(KPI_STATUS).map(([k, v]) => [v.t, String(c(k))])) : P(nd), P('أساس الاحتساب: محقق = بلغ المستهدف (وللتنازلي: انخفض إليه أو أقل)؛ على المسار = 80% أو أكثر من المستهدف حيث تنطبق قاعدة 80%؛ للتنازلي نسبة التحقق = المستهدف ÷ الفعلي.')]), H('تفاصيل المؤشرات', [emptyRows(kpiRows(), ['الرمز', 'المؤشر', 'النوع', 'الوحدة', 'الأساس', 'المستهدف', 'الفعلي', 'نسبة التحقق', 'الحالة', 'الدورية', 'مسؤول الإدخال'])]),
  H('النتائج حسب الفترات', [emptyRows(sortBy(col('kpis')).flatMap((k) => readings(k).map((r) => [k.code, k.name, r.period || '', fmtShort(r.date), fmtNum(r.value), r.note || '', r.byName || ''])), ['الرمز', 'المؤشر', 'الفترة', 'التاريخ', 'القيمة', 'ملاحظة', 'أدخلها'])])]; };
function termReport(term) {
  const acts = col('activities'); const done = acts.filter((a) => a.status === 'done').length; const late = acts.filter(isOverdue).length; const stalled = acts.filter((a) => a.status === 'stalled').length;
  const kp = col('kpis').map(kpiEval); const c = (s) => kp.filter((x) => x.status === s).length;
  const termReads = col('kpis').flatMap((k) => readings(k).filter((r) => !term || r.period === term).map((r) => [k.code, k.name, fmtNum(r.value), fmtNum(k.target), r.period]));
  return [H('ملخص الإنجاز', [KV([['حالة الخطة', PLAN_STATUS[derivedPlanStatus()]?.t || ''], ['نسبة الإنجاز الفعلية', overallProgress() === null ? nd : pct(overallProgress())], ['الأنشطة: الكل / المكتملة', `${acts.length} / ${done}`], ['الأنشطة المتأخرة', String(late)], ['الأنشطة المتعثرة', String(stalled)], ['المؤشرات: محقق / على المسار / دون / لم تدخل', `${c('achieved')} / ${c('ontrack')} / ${c('below')} / ${c('nodata')}`], ['إجراءات التحسين المفتوحة', String(col('improvements').filter((i) => i.status !== 'مغلق').length)]])]),
    H('تقدم الأهداف', [emptyRows([...sgRows().map((r) => [r[0], r[1], r[8]]), ...ogRows().map((r) => [r[0], r[2], r[8]])], ['الرمز', 'الهدف', 'التقدم'])]),
    H(term ? `نتائج المؤشرات — ${term}` : 'نتائج المؤشرات', [emptyRows(termReads, ['الرمز', 'المؤشر', 'القيمة', 'المستهدف', 'الفترة'])]),
    H('المبادرات', [emptyRows(sortBy(col('initiatives')).map((i) => [i.code || '', i.name, st(i.status), pct(initProgress(i)), String(col('activities').filter((a) => a.initiativeId === i.id && a.status === 'done').length) + ' / ' + col('activities').filter((a) => a.initiativeId === i.id).length]), ['الرمز', 'المبادرة', 'الحالة', 'التقدم', 'الأنشطة المكتملة'])])];
}
const evidence = () => [H('سجل الأدلة والشواهد', [emptyRows([...col('evidence')].sort((a, b) => String(a.at).localeCompare(String(b.at))).map((e) => [e.title || '', e.kind || '', COLN[e.refType] || 'عام', e.refId ? entTitle(e.refType, byId(e.refType, e.refId)) : '—', e.uploadedByName || '', fmtShort(e.at), e.fileName || '']), ['الدليل', 'النوع', 'القسم', 'مرتبط بـ', 'رفعه', 'التاريخ', 'اسم الملف'])])];
const approvals = () => [H('الاعتمادات والقرارات', [emptyRows([...col('requests')].flatMap((r) => (r.history || []).map((h) => [r.typeLabel || '', r.title, h.action, h.note || '', h.by, fmtDT(h.at)])), ['النوع', 'العنصر', 'الإجراء', 'الملاحظات', 'بواسطة', 'التاريخ'])]), H('سجل قرارات الخطة', [emptyRows((setting('plan').history || []).map((h) => [h.action, h.note || '', h.by, fmtDT(h.at)]), ['القرار', 'الملاحظة', 'بواسطة', 'التاريخ'])])];
const improve = () => [H('الإجراءات التصحيحية', [emptyRows(col('improvements').map((i) => [i.code || '', i.problem, i.cause || '', i.impact || '', i.action || '', refLabel(i.owner), fmtShort(i.due), i.status || 'مفتوح', String(col('evidence').filter((e) => e.refType === 'improvements' && e.refId === i.id).length), i.verification || '']), ['الرمز', 'المشكلة', 'السبب', 'الأثر', 'الإجراء', 'المسؤول', 'الموعد', 'الحالة', 'أدلة الإغلاق', 'نتيجة التحقق'])])];
const late = () => { const t = todayStr(); return [H('الأنشطة المتأخرة', [emptyRows(col('activities').filter(isOverdue).map((a) => [a.name, byId('initiatives', a.initiativeId)?.code || '', refLabel(a.owner), fmtShort(a.end), String(Math.max(0, Math.round((new Date(t) - new Date(a.end)) / 864e5))), st(a.status), actProgress(a) + '%', a.stallReason || '']), ['النشاط', 'المبادرة', 'المسؤول', 'موعد الانتهاء', 'أيام التأخير', 'الحالة', 'الإنجاز', 'سبب التأخر'])]), H('المهام المتأخرة', [emptyRows(col('tasks').filter((x) => x.status !== 'مكتملة' && x.due && x.due < t).map((x) => [x.title, refLabel(x.owner), fmtShort(x.due), x.status || '']), ['المهمة', 'المسند إليه', 'الموعد', 'الحالة'])])]; };
function fullPlan() {
  const sch = setting('school');
  return [H('بيانات المدرسة', [KV([['المدرسة', sch.name || SCHOOL.school], ['النطاق', sch.zone || ''], ['مدير المدرسة', sch.principal || ''], ['المرحلة', sch.stage || ''], ['الصفوف', sch.grades || ''], ['عدد الطلبة / المعلمين', `${sch.students ?? '—'} / ${sch.teachers ?? '—'}`], ['الرؤية', sch.vision || '—'], ['الرسالة', sch.mission || '—'], ['القيادة المدرسية', sch.leadership || '—'], ['الموارد المتاحة', sch.resources || '—']])]),
    H('الفرق واللجان', [emptyRows(sortBy(col('teams')).map((t) => [t.name, t.kind || '', refLabel(t.leader), t.members || '']), ['الفريق', 'النوع', 'الرئيس', 'الأعضاء'])]),
    H('ملخص تشخيص الواقع', [emptyRows(sortBy(col('domains')).map((d) => [d.name, d.rating || '—', d.strengths || '', d.improvements || '']), ['المجال', 'التقييم', 'نقاط القوة', 'جوانب التحسين'])]),
    ...swot().map((s) => ({ ...s, h: 'SWOT — ' + s.h })), ...gaps(), ...prios(), ...goals(), ...initsActs(), H('مؤشرات الأداء', [emptyRows(sortBy(col('kpis')).map((k) => [k.code, k.name, k.definition || '', k.formula || '', k.unit || '', k.direction === 'down' ? 'تنازلي' : 'تصاعدي', fmtNum(k.baseline), fmtNum(k.target), k.frequency || '', k.source || '', refLabel(k.entry)]), ['الرمز', 'المؤشر', 'التعريف', 'طريقة الاحتساب', 'الوحدة', 'النوع', 'الأساس', 'المستهدف', 'الدورية', 'المصدر', 'المسؤول'])]),
    H('مصفوفة المسؤوليات والموارد', [emptyRows(['sgoals', 'ogoals', 'initiatives', 'activities'].flatMap((c) => sortBy(col(c)).map((d) => [ENT[c].one, d.code || '', String(d.text || d.desc || d.name || '').slice(0, 80), refLabel(d.owner), refLabel(d.execTeam), refLabel(d.followUp), refLabel(d.approver), [d.resHuman, d.resMaterial, d.resTech].filter(Boolean).join(' / ')])), ['النوع', 'الرمز', 'العنصر', 'المسؤول', 'فريق التنفيذ', 'المتابعة', 'الاعتماد', 'الموارد'])]),
    H('الجدول الزمني', [emptyRows([...sortBy(col('initiatives')), ...sortBy(col('activities'))].filter((x) => x.start).sort((a, b) => a.start.localeCompare(b.start)).map((x) => [x.initiativeId ? 'نشاط' : 'مبادرة', x.name, fmtShort(x.start), fmtShort(x.end), refLabel(x.owner)]), ['النوع', 'العنصر', 'البداية', 'النهاية', 'المسؤول'])]),
    H('المواعيد الرسمية والمهمة', [emptyRows(col('events').sort((a, b) => a.date.localeCompare(b.date)).map((e) => [e.title, e.type || '', e.term || '', fmtDate(e.date)]), ['الموعد', 'النوع', 'الفصل', 'التاريخ'])]),
    H('حالة الاعتماد', [KV([['حالة الخطة', PLAN_STATUS[derivedPlanStatus()]?.t || ''], ['الإصدار المعتمد', String(setting('plan').version || '—')], ['اعتمدها', setting('plan').approvedBy || '—'], ['تاريخ الاعتماد', setting('plan').approvedAt ? fmtDate(setting('plan').approvedAt) : '—']])])];
}

export const REPORTS = [
  { k: 'diag', t: 'تقرير تشخيص واقع المدرسة', f: diag },
  { k: 'swot', t: 'تقرير تحليل SWOT', f: swot },
  { k: 'gaps', t: 'تقرير الفجوات والاحتياجات', f: gaps },
  { k: 'prio', t: 'تقرير الأولويات', f: prios },
  { k: 'plan', t: 'وثيقة الخطة التشغيلية الكاملة', f: fullPlan, big: true },
  { k: 'goals', t: 'تقرير الأهداف الاستراتيجية والتشغيلية', f: goals },
  { k: 'inits', t: 'تقرير المبادرات والأنشطة', f: initsActs },
  { k: 'kpis', t: 'تقرير مؤشرات الأداء', f: kpis },
  { k: 'term', t: 'تقرير الإنجاز الفصلي', f: () => termReport(S.repTerm || TERMS[0]), term: true },
  { k: 'annual', t: 'التقرير السنوي', f: () => termReport(null) },
  { k: 'evid', t: 'تقرير الأدلة والشواهد', f: evidence },
  { k: 'appr', t: 'تقرير الاعتمادات والملاحظات', f: approvals },
  { k: 'imp', t: 'تقرير الإجراءات التصحيحية', f: improve },
  { k: 'late', t: 'تقرير المهام المتأخرة', f: late },
  { k: 'eval', t: 'تقرير تقييم المعلمين', f: evalRep, who: () => S.me.role === 'principal' || S.me.role === 'coordinator' },
];
function evalRep() {
  const rows = evalReportRows(); const w = weights();
  return [H('أساس التقييم', [KV(Object.entries(COMPONENTS).map(([k, c]) => [`${c.t} (${w[k]}%)`, c.d])), P('المستويات: ' + BANDS.map((b) => `${b.t} (${b.min}–${b.max === 5 ? 5 : b.max})`).join('، '))]),
    H('تقييم المعلمين', [emptyRows(rows.map((x, i) => [i + 1, x.p.name, x.r.score === null ? '—' : x.r.score.toFixed(2), x.r.band ? x.r.band.t : 'لا توجد بيانات بعد', ...Object.keys(COMPONENTS).map((k) => (x.r.comps[k] ? (x.r.comps[k].v * 5).toFixed(2) : '—'))]), ['#', 'المعلم', 'التقييم /5', 'المستوى', ...Object.values(COMPONENTS).map((c) => c.t)])])];
}
const titleOf = (r) => (r.term ? `${r.t} — ${S.repTerm || TERMS[0]}` : r.t);
const fileName = (r, ext) => safeName(`${titleOf(r)} - مدرسة الخليل بن أحمد - ${SCHOOL.yearFile} - ${todayStr()}.${ext}`);

/* ---------- HTML ---------- */
function toHTML(r, secs) {
  const cell = (v) => nl2br(v ?? '');
  return `<article class="report"><header class="rep-h"><div class="rep-lh"><b>${SCHOOL.country}</b><span>${SCHOOL.ministry}</span><span>${SCHOOL.school}</span><span>النطاق ${SCHOOL.zone}</span></div><div class="rep-t"><h1>${esc(titleOf(r))}</h1><p>الخطة التشغيلية للعام الدراسي ${SCHOOL.year}</p><small>تاريخ الإصدار: ${fmtDate(todayStr())} · أعدّه: ${esc(S.me.name)}</small></div></header>
  ${secs.map((s) => `<section><h2>${esc(s.h)}</h2>${s.blocks.map((b) => b.p !== undefined ? `<p>${cell(b.p)}</p>` : b.kv ? `<table class="rkv">${b.kv.map(([k, v]) => `<tr><th>${esc(k)}</th><td>${cell(v)}</td></tr>`).join('')}</table>` : `<table class="rt"><thead><tr>${b.table.cols.map((c) => `<th>${esc(c)}</th>`).join('')}</tr></thead><tbody>${b.table.rows.map((row) => `<tr>${row.map((v) => `<td>${cell(v)}</td>`).join('')}</tr>`).join('')}</tbody></table>`).join('')}</section>`).join('')}
  <footer class="rep-f">${SCHOOL.school} — مدير المدرسة: ${SCHOOL.principal}</footer></article>`;
}
function printHTML(html) {
  let pa = document.getElementById('printArea'); if (!pa) { pa = document.createElement('div'); pa.id = 'printArea'; document.body.appendChild(pa); }
  pa.innerHTML = html; document.body.classList.add('printing'); // يبقى المحتوى مخفياً على الشاشة ويظهر عند الطباعة فقط
  setTimeout(() => window.print(), 60);
}

/* ---------- Excel ---------- */
async function toXLSX(r, secs) {
  const X = await loadLib('xlsx', 'XLSX'); const wb = X.utils.book_new(); wb.Workbook = { Views: [{ RTL: true }] };
  const headRows = [[SCHOOL.school], [titleOf(r)], [`العام الدراسي ${SCHOOL.year}`, '', `تاريخ الإصدار: ${todayStr()}`], []];
  const used = new Set(); const sheetName = (h) => { let n = String(h).replace(/[\\/?*[\]:]/g, ' ').slice(0, 28) || 'ورقة'; let m = n, i = 2; while (used.has(m)) m = n.slice(0, 25) + ' ' + i++; used.add(m); return m; };
  const tables = secs.flatMap((s) => s.blocks.filter((b) => b.table || b.kv).map((b) => ({ h: s.h, b })));
  if (!tables.length) { const ws = X.utils.aoa_to_sheet([...headRows, [nd]]); X.utils.book_append_sheet(wb, ws, 'التقرير'); }
  const many = tables.length > 12; let all = [...headRows];
  for (const { h, b } of tables) {
    const aoa = b.table ? [b.table.cols, ...b.table.rows] : [['البند', 'القيمة'], ...b.kv];
    if (many) { all.push([h], ...aoa, []); continue; }
    const ws = X.utils.aoa_to_sheet([...headRows, [h], ...aoa]); ws['!cols'] = aoa[0].map((_, i) => ({ wch: Math.min(60, Math.max(10, ...aoa.map((row) => String(row[i] ?? '').length))) }));
    ws['!views'] = [{ RTL: true }]; X.utils.book_append_sheet(wb, ws, sheetName(h));
  }
  if (many) { const ws = X.utils.aoa_to_sheet(all); ws['!cols'] = Array.from({ length: 11 }, () => ({ wch: 24 })); ws['!views'] = [{ RTL: true }]; X.utils.book_append_sheet(wb, ws, 'التقرير'); }
  const out = X.write(wb, { bookType: 'xlsx', type: 'array' });
  return new Blob([out], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' });
}

/* ---------- Word ---------- */
async function toDOCX(r, secs) {
  const D = await loadLib('docx', 'docx');
  const { Document, Packer, Paragraph, TextRun, Table, TableRow, TableCell, WidthType, AlignmentType, HeadingLevel, ShadingType, BorderStyle, PageOrientation, Footer, PageNumber } = D;
  const font = 'Arial';
  const run = (t, o = {}) => new TextRun({ text: String(t ?? ''), font, rightToLeft: true, size: o.size || 22, bold: o.bold, color: o.color });
  const para = (t, o = {}) => new Paragraph({ bidirectional: true, alignment: o.align || AlignmentType.RIGHT, spacing: { after: o.after ?? 80 }, heading: o.heading, children: String(t ?? '').split('\n').flatMap((line, i) => (i ? [new TextRun({ break: 1 }), run(line, o)] : [run(line, o)])) });
  const border = { style: BorderStyle.SINGLE, size: 4, color: '9AA8A0' }; const borders = { top: border, bottom: border, left: border, right: border };
  const cellP = (t, head) => new TableCell({ borders, shading: head ? { type: ShadingType.CLEAR, color: 'auto', fill: '0B6E4F' } : undefined, margins: { top: 60, bottom: 60, left: 80, right: 80 }, children: [para(t, { bold: head, color: head ? 'FFFFFF' : undefined, size: 18, after: 0 })] });
  const children = [
    para(SCHOOL.country, { bold: true, align: AlignmentType.CENTER, size: 24 }), para(SCHOOL.ministry, { align: AlignmentType.CENTER }), para(SCHOOL.school, { align: AlignmentType.CENTER, bold: true }),
    para(`الخطة التشغيلية للعام الدراسي ${SCHOOL.year}`, { align: AlignmentType.CENTER, color: '0B6E4F', bold: true }),
    para(titleOf(r), { align: AlignmentType.CENTER, bold: true, size: 34, color: '0B6E4F', after: 120 }),
    para(`تاريخ الإصدار: ${fmtDate(todayStr())} — أعدّه: ${S.me.name}`, { align: AlignmentType.CENTER, size: 18, color: '666666', after: 240 })];
  for (const s of secs) {
    children.push(new Paragraph({ bidirectional: true, heading: HeadingLevel.HEADING_2, spacing: { before: 240, after: 100 }, children: [run(s.h, { bold: true, size: 28, color: '0B6E4F' })] }));
    for (const b of s.blocks) {
      if (b.p !== undefined) children.push(para(b.p));
      else {
        const rows = b.kv ? b.kv.map(([k, v]) => new TableRow({ children: [cellP(k, true), cellP(v)] })) : [new TableRow({ tableHeader: true, children: b.table.cols.map((c) => cellP(c, true)) }), ...b.table.rows.map((row) => new TableRow({ children: row.map((v) => cellP(v)) }))];
        children.push(new Table({ visuallyRightToLeft: true, width: { size: 100, type: WidthType.PERCENTAGE }, rows }), para('', { after: 120 }));
      }
    }
  }
  const wide = secs.some((s) => s.blocks.some((b) => b.table && b.table.cols.length > 6));
  const doc = new Document({ creator: SCHOOL.school, title: titleOf(r), styles: { default: { document: { run: { font, rightToLeft: true } } } },
    sections: [{ properties: { page: { size: wide ? { orientation: PageOrientation.LANDSCAPE } : {}, margin: { top: 900, bottom: 900, left: 900, right: 900 } } },
      footers: { default: new Footer({ children: [new Paragraph({ bidirectional: true, alignment: AlignmentType.CENTER, children: [run(`${SCHOOL.school} — صفحة `, { size: 16 }), new TextRun({ children: [PageNumber.CURRENT], size: 16, font })] })] }) }, children }] });
  return Packer.toBlob(doc);
}

/* ---------- الواجهة ---------- */
export function reportsView(main, r) {
  if (!can('reports')) { main.innerHTML = empty('لا تملك صلاحية الاطلاع على التقارير'); return; }
  const LIST = REPORTS.filter((x) => !x.who || x.who());
  const cur = LIST.find((x) => x.k === r.q.r);
  main.innerHTML = `<section class="hero slim"><div><h1>${ic('reports')} مركز التقارير</h1><p>معاينة وطباعة وتصدير بصيغ PDF وExcel وWord مع اسم المدرسة والعام الدراسي والتاريخ</p></div></section>
  <div class="rep-layout"><nav class="rep-list">${LIST.map((x, i) => `<a class="${cur?.k === x.k ? 'on' : ''}" href="#/reports?r=${x.k}"><span class="num">${i + 1}</span>${x.t}</a>`).join('')}</nav><div class="rep-view" id="rv">${cur ? '' : empty('اختر تقريراً من القائمة لمعاينته وتصديره')}</div></div>`;
  if (!cur) return;
  const rv = main.querySelector('#rv'); const secs = cur.f(); const html = toHTML(cur, secs); const ex = can('export');
  rv.innerHTML = `<div class="rep-bar">${cur.term ? `<select id="rterm">${TERMS.map((t) => `<option ${t === (S.repTerm || TERMS[0]) ? 'selected' : ''}>${t}</option>`).join('')}</select>` : ''}
    ${ex ? `<button class="btn primary" data-x="pdf">${ic('file')} PDF</button><button class="btn" data-x="xlsx">${ic('download')} Excel</button><button class="btn" data-x="docx">${ic('download')} Word</button><button class="btn ghost" data-x="print">${ic('print')} طباعة</button>` : `<span class="muted small">${ic('lock')} التصدير غير متاح لدورك</span>`}</div><div class="rep-prev">${html}</div>`;
  const t = rv.querySelector('#rterm'); if (t) t.onchange = () => { S.repTerm = t.value; reportsView(main, r); };
  rv.querySelectorAll('[data-x]').forEach((b) => (b.onclick = async () => {
    const k = b.dataset.x; b.disabled = true;
    try {
      if (k === 'print' || k === 'pdf') { if (k === 'pdf') toast('اختر «حفظ بصيغة PDF» في نافذة الطباعة (في iPhone: مشاركة ← حفظ في الملفات)', 'info'); printHTML(html); }
      else if (k === 'xlsx') { toast('جارٍ إنشاء ملف Excel…', 'info'); await deliver(await toXLSX(cur, secs), fileName(cur, 'xlsx')); }
      else { toast('جارٍ إنشاء ملف Word…', 'info'); await deliver(await toDOCX(cur, secs), fileName(cur, 'docx')); }
      audit('تصدير تقرير', null, null, `${titleOf(cur)} (${k.toUpperCase()})`);
    } catch (e) { console.error(e); toast(e.message, 'err'); } finally { b.disabled = false; }
  }));
}
