// تقييم المعلم (0–5) حسب التزامه بما يُطلب منه وتنفيذ الجانب المكلف به في الخطة ورفعه للأدلة
import { S, col, byId, setting, esc, ic, toast, empty, chip, isP, can, people, roleName, todayStr, fmtNum, fmtShort, nowISO, audit, modal, confirmDlg } from './core.js?v=23';
import { actProgress, readings } from './calc.js?v=23';
import { criteriaScore, critFor, criteriaTab, requestsTab, importTab, isReviewer } from './path.js?v=23';

export const BANDS = [
  { min: 0, max: 1.49, t: 'غير مقبول', c: '#C8102E' },
  { min: 1.5, max: 2.49, t: 'دون التوقعات', c: '#EA6A12' },
  { min: 2.5, max: 3.49, t: 'يلبي التوقعات', c: '#E0B000' },
  { min: 3.5, max: 4.49, t: 'يفوق التوقعات', c: '#4CAF50' },
  { min: 4.5, max: 5, t: 'استثنائي', c: '#0B6E4F' },
];
export const bandOf = (v) => (v === null || v === undefined ? null : BANDS.find((b) => Math.round(v * 100) / 100 <= b.max) || BANDS[4]);

export const COMPONENTS = {
  criteria: { t: 'أهداف المعلم ومعاييره', d: 'المتوسط الموزون لمستوياته المعتمدة (0–5) في الأهداف والمعايير المحددة له' },
  exec: { t: 'تنفيذ الأنشطة المسندة', d: 'نسبة الإنجاز الفعلية مقارنة بالمتوقع حتى اليوم (حسب المدة المنقضية من كل نشاط)' },
  commit: { t: 'الالتزام بالمواعيد', d: 'الأنشطة والمهام التي حلّ موعدها: مكتملة في موعدها = كاملة، متأخرة الإنجاز = نصف، غير منجزة = صفر' },
  evidence: { t: 'رفع الأدلة والشواهد', d: 'الأنشطة التي بدأ تنفيذها أو تتطلب أدلة ولها دليل مرفوع واحد على الأقل' },
  kpi: { t: 'إدخال نتائج المؤشرات', d: 'المؤشرات المسند إليه إدخالها وحلّ موعد قياسها، وأُدخلت نتيجتها' },
};
export const DEFAULT_WEIGHTS = { criteria: 100, exec: 40, commit: 25, evidence: 20, kpi: 15 };
export const weights = () => ({ ...DEFAULT_WEIGHTS, ...(setting('evaluation').weights || {}) });

const assignedTo = (d, pid) => d.owner === 'u:' + pid || (d.assignees || []).includes(pid);
const dayOf = (iso) => (iso ? String(iso).slice(0, 10) : null);

export function evaluate(pid) {
  const t = todayStr();
  const acts = col('activities').filter((a) => assignedTo(a, pid));
  const tasks = col('tasks').filter((x) => assignedTo(x, pid));
  const kpis = col('kpis').filter((k) => k.entry === 'u:' + pid);
  const comps = {};
  // 1) التنفيذ: الإنجاز الفعلي ÷ المتوقع حتى اليوم
  const started = acts.filter((a) => a.start && a.start <= t);
  if (started.length) {
    const vals = started.map((a) => {
      const span = Math.max(1, (new Date(a.end || a.start) - new Date(a.start)) / 864e5 + 1);
      const el = Math.min(span, (new Date(t) - new Date(a.start)) / 864e5 + 1);
      const expected = Math.max(0.05, Math.min(1, el / span));
      return Math.min(1, actProgress(a) / 100 / expected);
    });
    comps.exec = { v: vals.reduce((s, x) => s + x, 0) / vals.length, n: started.length, detail: `${started.length} نشاط بدأ موعده` };
  }
  // 2) الالتزام بالمواعيد
  const due = [...acts.filter((a) => a.end && a.end <= t).map((a) => ({ done: a.status === 'done', at: dayOf(a.execUpdatedAt), due: a.end })),
    ...tasks.filter((x) => x.due && x.due <= t).map((x) => ({ done: x.status === 'مكتملة', at: dayOf(x.doneAt || x.updatedAt), due: x.due }))];
  if (due.length) {
    const v = due.reduce((s, x) => s + (x.done ? (!x.at || x.at <= x.due ? 1 : 0.5) : 0), 0) / due.length;
    comps.commit = { v, n: due.length, detail: `${due.filter((x) => x.done && (!x.at || x.at <= x.due)).length} في موعدها من ${due.length}` };
  }
  // 3) الأدلة
  const needEv = acts.filter((a) => a.evidenceRequired || a.status === 'done' || a.status === 'inprogress' || (a.progress || 0) > 0);
  if (needEv.length) {
    const has = needEv.filter((a) => col('evidence').some((e) => e.refType === 'activities' && e.refId === a.id)).length;
    comps.evidence = { v: has / needEv.length, n: needEv.length, detail: `${has} من ${needEv.length} نشاط موثق بأدلة` };
  }
  // 4) المؤشرات
  const kDue = kpis.filter((k) => { const ds = String(k.measureDates || '').split(/\s+/).filter((x) => /^\d{4}-\d{2}-\d{2}$/.test(x) && x <= t); return ds.length || readings(k).length; });
  if (kDue.length) {
    const ok = kDue.filter((k) => { const ds = String(k.measureDates || '').split(/\s+/).filter((x) => /^\d{4}-\d{2}-\d{2}$/.test(x) && x <= t).sort(); const last = ds.pop(); const rs = readings(k); return last ? rs.some((r) => String(r.date) >= last || dayOf(r.at) >= last) : rs.length > 0; }).length;
    comps.kpi = { v: ok / kDue.length, n: kDue.length, detail: `${ok} من ${kDue.length} مؤشر أُدخلت نتيجته` };
  }
  const cr = criteriaScore(pid); if (cr) comps.criteria = cr;
  const w = weights(); const keys = Object.keys(comps).filter((k) => (w[k] || 0) > 0);
  const tw = keys.reduce((s, k) => s + Number(w[k]), 0);
  const score = keys.length && tw ? Math.round(((keys.reduce((s, k) => s + comps[k].v * Number(w[k]), 0) / tw) * 5) * 100) / 100 : null;
  return { score, band: bandOf(score), comps, counts: { acts: acts.length, tasks: tasks.length, kpis: kpis.length } };
}

/* ---------- الشريط المتدرج والعداد ---------- */
const GRAD = 'linear-gradient(to left,#C8102E 0%,#E53935 14%,#EA6A12 30%,#F59E0B 40%,#E0B000 50%,#F2D33B 60%,#9ACD32 70%,#4CAF50 80%,#1E8E4E 90%,#0B6E4F 100%)';
export function gauge(score, { big = false, id = '' } = {}) {
  if (score === null || score === undefined) return `<div class="ev-gauge ${big ? 'big' : ''} nodata"><div class="ev-bar" style="background:${GRAD}"></div><span class="nd">لا توجد بيانات بعد</span></div>`;
  const pct = Math.max(0, Math.min(100, (score / 5) * 100)); const b = bandOf(score);
  return `<div class="ev-gauge ${big ? 'big' : ''}" ${id ? `id="${id}"` : ''}>
    <div class="ev-bar" style="background:${GRAD}"><i class="ev-mask" style="inset-inline-start:${pct}%"></i><b class="ev-mark" style="inset-inline-start:${pct}%"></b></div>
    ${big ? `<div class="ev-ticks">${[0, 1.5, 2.5, 3.5, 4.5, 5].map((v) => `<span style="inset-inline-start:${(v / 5) * 100}%;transform:translateX(${v === 0 ? '0' : v === 5 ? '100%' : '50%'})">${v}</span>`).join('')}</div>` : ''}
    <div class="ev-num" style="--c:${b.c}"><b class="ev-count" data-to="${score}">${big ? '0.00' : score.toFixed(2)}</b><small>/ 5</small><span class="ev-band" style="background:${b.c}">${b.t}</span></div></div>`;
}
export function animateCounters(root) {
  root.querySelectorAll('.ev-count[data-to]').forEach((el) => {
    const to = Number(el.dataset.to); if (el.dataset.done) return; el.dataset.done = 1;
    const t0 = performance.now(); const dur = 900;
    const step = (t) => { const k = Math.min(1, (t - t0) / dur); el.textContent = (to * (1 - Math.pow(1 - k, 3))).toFixed(2); if (k < 1) requestAnimationFrame(step); };
    requestAnimationFrame(step);
  });
}
export function breakdown(r) {
  const w = weights();
  return `<table class="tbl ev-tbl"><thead><tr><th>المعيار</th><th>الوزن</th><th>النتيجة</th><th>التفاصيل</th></tr></thead><tbody>${Object.entries(COMPONENTS).map(([k, c]) => { const x = r.comps[k]; return `<tr class="${x ? '' : 'off'}"><td><b>${c.t}</b><small class="muted d">${c.d}</small></td><td>${w[k]}%</td><td>${x ? `<b>${fmtNum(x.v * 5, 2)}</b> / 5` : '<span class="nd">لا ينطبق بعد</span>'}</td><td><small>${x ? esc(x.detail) : '—'}</small></td></tr>`; }).join('')}</tbody></table>
  <p class="muted small">${ic('info')} المعايير التي لا ينطبق عليها شيء بعد تُستبعد ويُعاد توزيع وزنها على بقية المعايير. يُحدَّث التقييم تلقائياً مع كل تحديث تنفيذ أو رفع دليل أو إدخال نتيجة.</p>`;
}

/* ---------- بطاقة «تقييمي» في لوحة القيادة ---------- */
export function myEvalCard() {
  if (!S.me || S.me.role === 'principal' || S.me.role === 'reader') return '';
  const r = evaluate(S.me.personId);
  return `<section class="panel ev-card"><div class="ph"><h2>${ic('trendUp')} تقييمي في تنفيذ الخطة</h2></div>
    ${gauge(r.score, { big: true })}
    <div class="btns" style="margin-top:.6rem"><a class="btn primary sm" href="#/path">${ic('right')} مساري: الخطوة التالية نحو المستوى 5</a></div>
    <details class="sub"><summary>${ic('info')} كيف يُحسب تقييمي؟</summary>${breakdown(r)}</details></section>`;
}

/* ---------- صفحة تقييم المعلمين ---------- */
export const canSeeEval = () => isP() || S.me?.role === 'coordinator' || S.me?.role === 'lead';
export function evalView(main, r) {
  if (!canSeeEval()) { main.innerHTML = empty('هذه الصفحة للمدير والمنسق ورؤساء الفرق'); return; }
  const tab = r.q.tab || 'board';
  if (tab !== 'board') {
    const pend = col('tprogress').filter((p) => p.status === 'pending').length;
    main.innerHTML = `<section class="hero slim"><div><h1>${ic('trendUp')} تقييم المعلمين</h1><p>المعايير ومستوياتها وطلبات الاعتماد والاستيراد</p></div></section>${evalTabs(tab, pend)}<div id="evT"></div>`;
    const b = main.querySelector('#evT'); ({ crit: criteriaTab, req: requestsTab, imp: importTab }[tab] || criteriaTab)(b); return;
  }
  let list = people().filter((p) => !['principal', 'reader'].includes(p.role));
  if (S.me.role === 'lead') list = list.filter((p) => p.team && p.team === S.me.team);
  const rows = list.map((p) => ({ p, r: evaluate(p.personId) }));
  const sort = r.q.s || 'score';
  rows.sort((a, b) => (sort === 'name' ? a.p.name.localeCompare(b.p.name, 'ar') : (b.r.score ?? -1) - (a.r.score ?? -1)));
  const withS = rows.filter((x) => x.r.score !== null); const avg = withS.length ? withS.reduce((s, x) => s + x.r.score, 0) / withS.length : null;
  const dist = BANDS.map((b) => ({ b, n: withS.filter((x) => x.r.band === b).length }));
  const w = weights();
  main.innerHTML = `<section class="hero slim"><div><h1>${ic('trendUp')} تقييم المعلمين</h1><p>تقييم من 0 إلى 5 حسب التزام كل معلم بما يُطلب منه، وتنفيذه الجانب المكلف به في الخطة، ورفعه للأدلة، ومستوياته في أهدافه ومعاييره</p></div>${isP() ? `<div class="hero-act"><button class="btn" id="evW">${ic('settings')} أوزان المعايير</button></div>` : ''}</section>${evalTabs('board', col('tprogress').filter((p) => p.status === 'pending').length)}
  <div class="ev-legend">${BANDS.map((b) => `<span><i style="background:${b.c}"></i>${b.t} <small>(${b.min}–${b.max === 5 ? 5 : b.max})</small> <b>${dist.find((d) => d.b === b).n}</b></span>`).join('')}</div>
  <section class="panel"><div class="ph"><h3>${ic('kpi')} متوسط تقييم المعلمين</h3><small class="muted">${withS.length} من ${rows.length} لديهم بيانات</small></div>${gauge(avg === null ? null : Math.round(avg * 100) / 100, { big: true })}</section>
  <div class="chips-bar"><a class="fchip ${sort === 'score' ? 'on' : ''}" href="#/eval?s=score">ترتيب حسب التقييم</a><a class="fchip ${sort === 'name' ? 'on' : ''}" href="#/eval?s=name">ترتيب حسب الاسم</a><span class="muted small">الأوزان: ${Object.entries(COMPONENTS).map(([k, c]) => `${c.t} ${w[k]}%`).join(' · ')}</span></div>
  ${rows.length ? `<div class="tbl-wrap"><table class="tbl ev-table"><thead><tr><th>#</th><th>المعلم</th><th>الدور / الفريق</th><th style="min-width:260px">التقييم</th><th>القيمة</th><th>المستوى</th><th></th></tr></thead><tbody>${rows.map((x, i) => `<tr><td>${i + 1}</td><td><b>${esc(x.p.name)}</b></td><td><small>${esc(roleName(x.p.role))}${x.p.team ? ' · ' + esc(byId('teams', x.p.team)?.name || '') : ''}</small></td><td>${gauge(x.r.score)}</td><td><b class="ev-val">${x.r.score === null ? '—' : x.r.score.toFixed(2)}</b></td><td>${x.r.band ? `<span class="badge" style="background:${x.r.band.c}22;color:${x.r.band.c}">${x.r.band.t}</span>` : '<span class="nd">لا توجد بيانات بعد</span>'}</td><td class="act-btns"><button class="icon-btn sm" data-det="${x.p.personId}" title="التفاصيل">${ic('eye')}</button><a class="icon-btn sm" href="#/path?p=${x.p.personId}" title="مسار المعلم">${ic('right')}</a></td></tr>`).join('')}</tbody></table></div>` : empty('لا يوجد معلمون بحسابات بعد', 'أضف حسابات الكادر من «المستخدمون والصلاحيات»')}`;
  animateCounters(main);
  main.querySelectorAll('[data-det]').forEach((b) => (b.onclick = () => { const p = list.find((x) => x.personId === b.dataset.det); const rr = evaluate(p.personId); const m = modal({ title: `تقييم ${p.name}`, wide: true, body: `${gauge(rr.score, { big: true })}<p class="muted small">المسند إليه: ${rr.counts.acts} نشاط · ${rr.counts.tasks} مهمة · ${rr.counts.kpis} مؤشر</p>${breakdown(rr)}` }); animateCounters(m.el); }));
  const ew = main.querySelector('#evW'); if (ew) ew.onclick = weightsDialog;
}
function weightsDialog() {
  const w = weights();
  const m = modal({ title: 'أوزان معايير تقييم المعلم', body: `<p class="muted small">مجموع الأوزان يُحوَّل تلقائياً إلى 100%. ضع 0 لاستبعاد معيار.</p><div class="grid-form">${Object.entries(COMPONENTS).map(([k, c]) => `<label class="fld"><span>${c.t} (%)</span><input type="number" min="0" max="100" data-w="${k}" value="${w[k]}"></label>`).join('')}</div>`,
    actions: [{ t: 'حفظ', cls: 'primary', fn: async (c, el) => { const nw = {}; el.querySelectorAll('[data-w]').forEach((i) => (nw[i.dataset.w] = Math.max(0, Number(i.value) || 0))); if (!Object.values(nw).some((x) => x > 0)) { toast('يجب أن يكون معيار واحد على الأقل أكبر من 0', 'err'); return false; } await S.backend.set('settings/evaluation', { weights: nw, updatedAt: nowISO(), updatedByName: S.me.name }); audit('تعديل أوزان تقييم المعلم', 'settings', 'evaluation', Object.entries(nw).map(([k, v]) => `${COMPONENTS[k].t} ${v}%`).join('، ')); toast('حُفظت الأوزان'); } },
      { t: 'الافتراضي', fn: async () => { await S.backend.set('settings/evaluation', { weights: DEFAULT_WEIGHTS }); toast('أُعيدت الأوزان الافتراضية'); } }, { t: 'إلغاء' }] });
}

/* ---------- نموذج التقرير ---------- */
export function evalReportRows() {
  return people().filter((p) => !['principal', 'reader'].includes(p.role)).map((p) => ({ p, r: evaluate(p.personId) })).sort((a, b) => (b.r.score ?? -1) - (a.r.score ?? -1));
}

function evalTabs(tab, pend) {
  return `<div class="tabs"><a class="${tab === 'board' ? 'on' : ''}" href="#/eval">${ic('kpi')} لوحة التقييم</a><a class="${tab === 'crit' ? 'on' : ''}" href="#/eval?tab=crit">${ic('goals')} الأهداف والمعايير</a><a class="${tab === 'req' ? 'on' : ''}" href="#/eval?tab=req">${ic('approve')} طلبات المستوى${pend ? ` <em class="cnt">${pend}</em>` : ''}</a>${isP() ? `<a class="${tab === 'imp' ? 'on' : ''}" href="#/eval?tab=imp">${ic('upload')} الاستيراد</a>` : ''}</div>`;
}
