// سجل الصفحات
import { buildView } from './build.js?v=16';
import { goalsView, initiativesView, activitiesView, approvalsView, kpisView, evidenceView, calendarView, opsView, improveView, corrView } from './exec.js?v=16';
import { usersView, auditView, settingsView } from './admin.js?v=16';
import { reportsView } from './reports.js?v=16';
import { evalView } from './eval.js?v=16';
import { pathView } from './path.js?v=16';
export const VIEWS = { build: buildView, goals: goalsView, initiatives: initiativesView, activities: activitiesView, approvals: approvalsView, kpis: kpisView, evidence: evidenceView, calendar: calendarView, ops: opsView, improve: improveView, corr: corrView, reports: reportsView, eval: evalView, path: pathView, users: usersView, audit: auditView, settings: settingsView };
