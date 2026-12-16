// التقويم التنفيذي: شهري / فصلي / سنوي
import { esc, ic, todayStr, chip, fmtDate, empty } from './core.js?v=19';
import { calendarItems, KIND } from './calc.js?v=19';

const st = { mode: 'month', y: null, m: null };
const MONTHS = ['يناير', 'فبراير', 'مارس', 'أبريل', 'مايو', 'يونيو', 'يوليو', 'أغسطس', 'سبتمبر', 'أكتوبر', 'نوفمبر', 'ديسمبر'];
const DAYS = ['الأحد', 'الاثنين', 'الثلاثاء', 'الأربعاء', 'الخميس', 'الجمعة', 'السبت'];
const pad = (n) => String(n).padStart(2, '0');
const ymd = (y, m, d) => `${y}-${pad(m + 1)}-${pad(d)}`;

export function renderCalendar(box, { filter } = {}) {
  if (st.y === null) { const t = new Date(); st.y = t.getFullYear(); st.m = t.getMonth(); }
  let items = calendarItems(); if (filter) items = items.filter(filter);
  const legend = `<div class="legend">${Object.entries(KIND).map(([k, [t, c]]) => `<span><i class="dot b-${c}"></i>${t}</span>`).join('')}</div>`;
  const title = st.mode === 'month' ? `${MONTHS[st.m]} ${st.y}` : st.mode === 'quarter' ? `${MONTHS[qStart()]} – ${MONTHS[(qStart() + 2) % 12]} ${st.y}` : `العام الدراسي ${academicStart()}–${academicStart() + 1}`;
  box.innerHTML = `<div class="cal-h"><div class="seg">${[['month', 'شهري'], ['quarter', 'فصلي'], ['year', 'سنوي']].map(([k, t]) => `<button class="${st.mode === k ? 'on' : ''}" data-mode="${k}">${t}</button>`).join('')}</div>
    <div class="cal-nav"><button class="icon-btn" data-nav="-1" aria-label="السابق">${ic('right')}</button><b>${title}</b><button class="icon-btn" data-nav="1" aria-label="التالي">${ic('left')}</button><button class="btn sm ghost" data-today>اليوم</button></div></div>
    ${legend}<div class="cal-body"></div>`;
  const body = box.querySelector('.cal-body');
  if (st.mode === 'month') body.innerHTML = month(st.y, st.m, items, true);
  else if (st.mode === 'quarter') body.innerHTML = `<div class="qgrid">${[0, 1, 2].map((i) => { const mm = (qStart() + i) % 12; const yy = st.y + Math.floor((qStart() + i) / 12); return `<div><h4>${MONTHS[mm]} ${yy}</h4>${month(yy, mm, items, false)}</div>`; }).join('')}</div>${agenda(items, ymd(st.y, qStart(), 1), endOf(st.y, qStart() + 2))}`;
  else body.innerHTML = yearGantt(items);
  box.querySelectorAll('[data-mode]').forEach((b) => (b.onclick = () => { st.mode = b.dataset.mode; renderCalendar(box, { filter }); }));
  box.querySelectorAll('[data-nav]').forEach((b) => (b.onclick = () => { const d = Number(b.dataset.nav); if (st.mode === 'month') { st.m += d; } else if (st.mode === 'quarter') st.m += 3 * d; else st.y += d; while (st.m < 0) { st.m += 12; st.y--; } while (st.m > 11) { st.m -= 12; st.y++; } renderCalendar(box, { filter }); }));
  box.querySelector('[data-today]').onclick = () => { const t = new Date(); st.y = t.getFullYear(); st.m = t.getMonth(); renderCalendar(box, { filter }); };
  box.querySelectorAll('[data-day]').forEach((c) => (c.onclick = () => { const d = c.dataset.day; const its = items.filter((x) => x.date <= d && (x.end || x.date) >= d); if (!its.length) return; const list = box.querySelector('.cal-day') || box.appendChild(Object.assign(document.createElement('div'), { className: 'cal-day panel' })); list.innerHTML = `<h4>${fmtDate(d)}</h4><ul class="list">${its.map((x) => `<li><a href="${x.link}">${chip(KIND[x.kind][0], KIND[x.kind][1])} ${esc(x.title)}</a></li>`).join('')}</ul>`; list.scrollIntoView({ behavior: 'smooth', block: 'nearest' }); }));
}
const qStart = () => Math.floor(st.m / 3) * 3;
const academicStart = () => (st.m >= 7 ? st.y : st.y - 1);
const endOf = (y, m) => { const yy = y + Math.floor(m / 12), mm = m % 12; return ymd(yy, mm, new Date(yy, mm + 1, 0).getDate()); };
function month(y, m, items, big) {
  const first = new Date(y, m, 1).getDay(); const n = new Date(y, m + 1, 0).getDate(); const t = todayStr();
  let h = `<div class="mgrid ${big ? 'big' : 'small'}">${DAYS.map((d) => `<div class="dh">${big ? d : d.slice(0, 2)}</div>`).join('')}`;
  for (let i = 0; i < first; i++) h += '<div class="dc out"></div>';
  for (let d = 1; d <= n; d++) {
    const ds = ymd(y, m, d); const its = items.filter((x) => x.date <= ds && (x.end || x.date) >= ds);
    const starts = its.filter((x) => x.date === ds || x.kind === 'official' || x.kind === 'kpi' || x.kind === 'task');
    h += `<div class="dc ${ds === t ? 'today' : ''} ${its.length ? 'has' : ''}" data-day="${ds}"><span class="dn">${d}</span>${big ? starts.slice(0, 3).map((x) => `<a class="ev k-${x.kind}" href="${x.link}" title="${esc(x.title)}">${esc(x.title)}</a>`).join('') + (its.length > 3 ? `<small class="more">+${its.length - Math.min(3, starts.length)}</small>` : '') : its.length ? `<i class="dots">${[...new Set(its.map((x) => x.kind))].slice(0, 3).map((k) => `<b class="b-${KIND[k][1]}"></b>`).join('')}</i>` : ''}</div>`;
  }
  return h + '</div>';
}
function agenda(items, from, to) {
  const its = items.filter((x) => x.date <= to && (x.end || x.date) >= from).sort((a, b) => a.date.localeCompare(b.date));
  if (!its.length) return empty('لا توجد عناصر في هذه الفترة');
  return `<ul class="list agenda">${its.map((x) => `<li><a href="${x.link}">${chip(KIND[x.kind][0], KIND[x.kind][1])} ${esc(x.title)}</a><small>${fmtDate(x.date)}${x.end && x.end !== x.date ? ' ← ' + fmtDate(x.end) : ''}</small></li>`).join('')}</ul>`;
}
function yearGantt(items) {
  const y0 = academicStart(); const start = new Date(y0, 7, 1), end = new Date(y0 + 1, 7, 0); const span = end - start;
  const pct = (s) => Math.max(0, Math.min(100, ((new Date(s + 'T00:00:00') - start) / span) * 100));
  const mm = Array.from({ length: 12 }, (_, i) => (7 + i) % 12);
  const rows = items.filter((x) => x.date <= ymd(y0 + 1, 6, 31) && (x.end || x.date) >= ymd(y0, 7, 1)).sort((a, b) => a.date.localeCompare(b.date) || (a.kind === 'initiative' ? -1 : 1));
  const tp = pct(todayStr());
  return `<div class="gantt"><div class="g-head">${mm.map((m) => `<span>${MONTHS[m].slice(0, 5)}</span>`).join('')}</div>${tp > 0 && tp < 100 ? `<i class="g-today" style="inset-inline-start:${tp}%"></i>` : ''}
    ${rows.length ? rows.map((x) => { const a = pct(x.date), b = pct(x.end || x.date); return `<a class="g-row" href="${x.link}"><span class="g-t">${esc(x.title)}</span><span class="g-track"><i class="g-bar b-${KIND[x.kind][1]} ${b - a < 1 ? 'pt' : ''}" style="inset-inline-start:${a}%;width:${Math.max(b - a, 0.8)}%"></i></span></a>`; }).join('') : empty('لا توجد عناصر مجدولة في هذا العام الدراسي')}</div>`;
}
