/* Stundenliste – Web-App
 * Mitarbeiter: Benutzername + PIN (Handy) oder Namenskachel + PIN (Betriebs-Tablet).
 * Chefs: E-Mail + Passwort. Alle Daten liegen in Supabase (siehe supabase/schema.sql).
 */
(function () {
'use strict';

/* ================================================================ Grundlagen */
var CFG = window.STUNDENLISTE_CONFIG || {};
var LS = {
  get: function (k) { try { return localStorage.getItem('sl.' + k); } catch (e) { return null; } },
  set: function (k, v) { try { if (v == null) localStorage.removeItem('sl.' + k); else localStorage.setItem('sl.' + k, v); } catch (e) {} }
};
var WD = ['So', 'Mo', 'Di', 'Mi', 'Do', 'Fr', 'Sa'];
var WDL = ['Sonntag', 'Montag', 'Dienstag', 'Mittwoch', 'Donnerstag', 'Freitag', 'Samstag'];
var MON = ['Jänner', 'Februar', 'März', 'April', 'Mai', 'Juni', 'Juli', 'August', 'September', 'Oktober', 'November', 'Dezember'];
var KIND = { w: 'Arbeit', f: 'Frei', ks: 'Krankenstand', u: 'Urlaub', za: 'Zeitausgleich', del: 'Eintrag löschen' };
var TABLET_IDLE_MS = 90 * 1000;

var app = document.getElementById('app'), dlg = document.getElementById('dlg'), toastEl = document.getElementById('toast');
var sb = null;
var st = {
  view: 'boot',          // boot | setup | login | tablet | emp | chef-login | chef-wait | chef
  emp: null,             // { token, name, username, tablet }
  y: 0, m: 0,            // angezeigter Monat (m = 1..12)
  month: null,           // Daten emp_month
  chef: null,            // { email }
  ov: null,              // Daten chef_overview
  tab: 'todo',
  sheetEmp: null,        // Chef sieht das Blatt dieses Mitarbeiters
  q: '',                 // Suchfeld
  tabletList: null,
  busy: false
};

function pad2(n) { return (n < 10 ? '0' : '') + n; }
function ymd(y, m, d) { return y + '-' + pad2(m) + '-' + pad2(d); }
function parts(s) { var p = s.split('-'); return [+p[0], +p[1], +p[2]]; }
function dateObj(s) { var p = parts(s); return new Date(p[0], p[1] - 1, p[2]); }
function daysIn(y, m) { return new Date(y, m, 0).getDate(); }
function toMin(t) { var p = t.split(':'); return (+p[0]) * 60 + (+p[1]); }
function minutesOf(e) {
  if (!e || e.kind !== 'w' || !e.von || !e.bis) return 0;
  return Math.max(0, (toMin(e.bis) - toMin(e.von) + 1440) % 1440 - (e.pause || 0));
}
function fmtH(min) { return (min / 60).toLocaleString('de-AT', { minimumFractionDigits: 2, maximumFractionDigits: 2 }); }
function isHoliday(k) { return holidays(+k.slice(0, 4))[k]; }
function fmtDays(v) { return (+v || 0).toLocaleString('de-AT', { maximumFractionDigits: 2 }); }
function daysText(v) { return fmtDays(v) + (Math.abs(+v) === 1 ? ' Tag' : ' Tage'); }
/* Monatsabrechnung eines Mitarbeiters.
   Krankenstand und Urlaub bekommen Stunden pro Woche / Tage pro Woche gutgeschrieben, aber je Kalenderwoche (Mo–So)
   höchstens so viele Tage, wie laut Zyklus gearbeitet wird; Tage mit Dienst in dieser Woche zählen mit.
   Zeitausgleich wird genauso gerechnet. Urlaub und Zeitausgleich an Feiertagen zählen nicht.
   Muss zur Funktion counted_leave in der Datenbank passen. */
// Zyklus, der an Tag k gilt (Wechselsystem: in alt_months gilt alt_days / alt_hours)
function cycleFor(emp, k) {
  if (!emp) return { days: 0, hours: 0 };
  var alt = emp.alt_months && emp.alt_months.indexOf(+k.slice(5, 7)) >= 0;
  return alt ? { days: emp.alt_days, hours: +emp.alt_hours, alt: true } : { days: emp.days_per_week, hours: +emp.hours_per_week || 0 };
}
function calcMonth(entries, emp, y, m) {
  var base = cycleFor(emp, ymd(y, m, 1)), perDay = base.days && base.hours ? Math.round(base.hours * 60 / base.days) : 0;
  var r = { perDay: perDay, noCycle: !(emp && emp.days_per_week && emp.hours_per_week), cycle: cycleText(emp), credit: {}, workDays: 0, workMin: 0, open: 0, holDays: 0, holMin: 0,
            ks: 0, ksMin: 0, u: 0, uMin: 0, za: 0, zaMin: 0, over: 0, holOff: 0, total: 0, leave: emp && emp.leave, leaveDays: 0, gut: 0, gutLost: 0, autoFree: {} };
  var weeks = {};
  entries.slice().sort(function (a, b) { return a.date < b.date ? -1 : 1; }).forEach(function (x) {
    var dt = dateObj(x.date), mon = new Date(dt.getFullYear(), dt.getMonth(), dt.getDate() - (dt.getDay() + 6) % 7);
    var wk = ymd(mon.getFullYear(), mon.getMonth() + 1, mon.getDate());
    (weeks[wk] = weeks[wk] || []).push(x);
  });
  var pre = ymd(y, m, 1).slice(0, 8);
  Object.keys(weeks).forEach(function (wk) {
    // beim Wechselsystem gilt für die ganze Woche der Zyklus ihres Montags (wie counted_leave in der Datenbank)
    var cw = cycleFor(emp, wk), perDay = cw.days && cw.hours ? Math.round(cw.hours * 60 / cw.days) : 0;
    var list = weeks[wk], cap = (cw.days || 7) - list.filter(function (x) { return x.kind === 'w'; }).length;
    list.forEach(function (x) {
      var inM = x.date.slice(0, 8) === pre;
      if (x.kind === 'ks' || x.kind === 'u' || x.kind === 'za') {
        if (x.kind !== 'ks' && isHoliday(x.date)) { r.credit[x.date] = 'hol'; if (inM) r.holOff++; return; }
        var counted = cap > 0, c = counted ? perDay : 0; if (counted) cap--;
        r.credit[x.date] = counted ? c : null;
        if (inM && x.kind === 'ks') r.ks++;  // Krankenstand: alle Tage zählen, Stunden nur innerhalb des Zyklus
        if (!inM || !counted) { if (inM) r.over++; return; }
        r.leaveDays++;
        if (x.kind === 'ks') { r.ksMin += c; } else if (x.kind === 'u') { r.u++; r.uMin += c; } else { r.za++; r.zaMin += c; }
      } else if (x.kind === 'w' && inM) {
        if (!x.bis) { r.open++; return; }
        var mins = minutesOf(x); r.workDays++; r.workMin += mins;
        if (isHoliday(x.date)) { r.holDays++; r.holMin += mins; }
      }
    });
    // Guttag für Feiertagsarbeit: nur wenn in dieser Woche trotzdem alle Tage laut Zyklus geleistet wurden (wie leave_json)
    var hol = list.filter(function (x) { return x.kind === 'w' && x.bis && isHoliday(x.date); });
    if (hol.length) {
      var done = list.filter(function (x) { return (x.kind === 'w' && x.bis) || typeof r.credit[x.date] === 'number'; }).length;
      var g = Math.min(hol.length, Math.max(0, done - (cw.days || 7) + hol.length));
      hol.forEach(function (x, i) { if (x.date.slice(0, 8) === pre) { if (i < g) r.gut++; else r.gutLost++; } });
    }
    // Woche voll (so viele Dienste, Krankenstands-, Urlaubs- oder ZA-Tage wie laut Zyklus): die übrigen vergangenen
    // Tage ohne Eintrag werden als „Frei“ angezeigt. Nur Anzeige, gespeichert wird nichts.
    if (cw.days && !r.noCycle) {
      var full = list.filter(function (x) { return x.kind !== 'f'; }).length >= cw.days, td0 = curToday(), had = mapBy(list), m0 = dateObj(wk);
      if (full) for (var i = 0; i < 7; i++) {
        var dx = new Date(m0.getFullYear(), m0.getMonth(), m0.getDate() + i), kx = ymd(dx.getFullYear(), dx.getMonth() + 1, dx.getDate());
        if (kx.slice(0, 8) === pre && kx < td0 && !had[kx]) r.autoFree[kx] = true;
      }
    }
  });
  // Feiertag ohne Dienst oder Krankenstand (auch frei, Urlaub oder ZA): zählt mit den Tagesstunden laut Zyklus, solange in
  // dieser Woche (Mo–So) noch Tage laut Zyklus fehlen. Weitere Feiertage sind normale freie Tage. Nur bis heute und ab Eintritt.
  // Muss zu holiday_credit in der Datenbank passen.
  r.holPaid = 0; r.holPaidMin = 0; r.holCredit = {};
  if (!r.noCycle) {
    var tdH = curToday(), entH = emp.leave && emp.leave.entry_date, EH = mapBy(entries), seenW = {};
    for (var hd = 1; hd <= daysIn(y, m); hd++) {
      var hk = ymd(y, m, hd); if (!isHoliday(hk)) continue;
      var hdt = dateObj(hk), hmon = new Date(hdt.getFullYear(), hdt.getMonth(), hdt.getDate() - (hdt.getDay() + 6) % 7);
      var hwk = ymd(hmon.getFullYear(), hmon.getMonth() + 1, hmon.getDate()); if (seenW[hwk]) continue; seenW[hwk] = true;
      var hcw = cycleFor(emp, hwk), hpd = hcw.days && hcw.hours ? Math.round(hcw.hours * 60 / hcw.days) : 0, hl = weeks[hwk] || [];
      var slots = (hcw.days || 7) - hl.filter(function (x) { return x.kind === 'w' || typeof r.credit[x.date] === 'number'; }).length;
      var nHol = 0;
      for (var hi = 0; hi < 7 && slots > 0; hi++) {
        var hx = new Date(hmon.getFullYear(), hmon.getMonth(), hmon.getDate() + hi), kx2 = ymd(hx.getFullYear(), hx.getMonth() + 1, hx.getDate()), ex = EH[kx2];
        if (!isHoliday(kx2) || kx2 > tdH || (entH && kx2 < entH) || (ex && (ex.kind === 'w' || ex.kind === 'ks'))) continue;
        slots--; nHol++;
        if (kx2.slice(0, 8) === pre) { r.holCredit[kx2] = hpd; r.holPaid++; r.holPaidMin += hpd; }
      }
      // Woche durch bezahlte Feiertage voll: übrige vergangene Tage ohne Eintrag als „Frei“ anzeigen (wie oben)
      if (nHol && hcw.days && hl.filter(function (x) { return x.kind !== 'f'; }).length + nHol >= hcw.days)
        for (var ai = 0; ai < 7; ai++) {
          var ax = new Date(hmon.getFullYear(), hmon.getMonth(), hmon.getDate() + ai), ak = ymd(ax.getFullYear(), ax.getMonth() + 1, ax.getDate());
          if (ak.slice(0, 8) === pre && ak < tdH && !EH[ak] && r.holCredit[ak] == null) r.autoFree[ak] = true;
        }
    }
  }
  r.total = r.workMin + r.ksMin + r.uMin + r.zaMin + r.holPaidMin;
  // Soll: Wochenstunden / 7 für jeden Kalendertag ab Eintritt (Feiertage senken das Soll nicht). Muss zu soll_minutes passen.
  var td = curToday(), first = ymd(y, m, 1), last = ymd(y, m, daysIn(y, m)), entry = emp && emp.leave && emp.leave.entry_date;
  var spd = base.hours ? base.hours * 60 / 7 : 0;
  r.soll = 0; r.sollToDate = 0; r.sollDays = 0; r.sollDaysToDate = 0; r.sollPerDay = spd;
  for (var dd = 1; dd <= daysIn(y, m); dd++) {
    var k = ymd(y, m, dd), wd = dateObj(k).getDay();
    if (!entry || k >= entry) { r.soll += spd; r.sollDays++; if (k <= td) { r.sollToDate += spd; r.sollDaysToDate++; } }
  }
  r.soll = Math.round(r.soll); r.sollToDate = Math.round(r.sollToDate);
  r.phase = last < td ? 'past' : first > td ? 'future' : 'current';
  r.istToDate = r.phase === 'current' ? istUpTo(r, entries, pre, td) : r.total;
  // Tage: Soll-Arbeitstage = Kalendertage × Arbeitstage pro Woche ÷ 7; Ist-Tage = Dienste plus gerechnete KR/Urlaub/ZA-Tage
  r.sollWorkDays = r.sollDays * (base.days || 0) / 7; r.sollWorkDaysToDate = r.sollDaysToDate * (base.days || 0) / 7;
  r.istDays = r.workDays + r.leaveDays + r.holPaid;
  r.diff = r.phase === 'current' ? r.istToDate - r.sollToDate : r.total - r.soll;
  r.ot = emp && emp.ot;
  return r;
}
function curToday() {
  var n = new Date(), t = ymd(n.getFullYear(), n.getMonth() + 1, n.getDate());
  return st.view === 'emp' && st.month ? st.month.today : st.ov ? st.ov.today : t;
}
// Ist bis einschließlich heute (für den laufenden Monat)
function istUpTo(r, entries, pre, td) {
  var sum = 0; r.istDaysToDate = 0;
  entries.forEach(function (x) {
    if (x.date.slice(0, 8) !== pre || x.date > td) return;
    if (x.kind === 'w' && x.bis) { sum += minutesOf(x); r.istDaysToDate++; }
    else if (typeof r.credit[x.date] === 'number') { sum += r.credit[x.date]; r.istDaysToDate++; }
  });
  Object.keys(r.holCredit).forEach(function (k) { if (k <= td) { sum += r.holCredit[k]; r.istDaysToDate++; } });
  return sum;
}
function dayCount(v) { v = Math.round(v * 10) / 10; var one = v === 1; return fmtDays(v) + ' <span class="unitlong">' + (one ? 'Arbeitstag' : 'Arbeitstage') + '</span><span class="unitshort">' + (one ? 'Tag' : 'Tage') + '</span>'; }
function fmtSigned(min) { return (min > 0 ? '+' : min < 0 ? '−' : '±') + fmtH(Math.abs(min)); }
function diffCls(min) { return min < 0 ? 'neg' : min > 0 ? 'pos' : ''; }
function plural(v, one, many) { return v + ' ' + (v === 1 ? one : many); }
function summaryPanel(c) {
  function row(l, v, h) { return '<tr><th>' + l + '</th><td class="num">' + v + '</td><td class="num">' + (h == null ? '' : fmtH(h) + '\u00a0h') + '</td></tr>'; }
  var h = '<section class="panel summary"><h2>Monatsabrechnung</h2><table class="sumtab"><tbody>' +
    row('Gearbeitet' + infoI('gearbeitet'), plural(c.workDays, 'Tag', 'Tage'), c.workMin) +
    (c.holDays ? row('davon an Feiertagen' + infoI('feiertage'), plural(c.holDays, 'Tag', 'Tage'), c.holMin) : '') +
    (c.holDays ? row('Guttage dafür' + infoI('guttag'), plural(c.gut, 'Tag', 'Tage') + (c.gutLost ? ' <span class="small muted">(' + c.gutLost + ' verbraucht)</span>' : ''), null) : '') +
    (c.ks ? row('Krankenstand' + infoI('ks'), plural(c.ks, 'Tag', 'Tage'), c.ksMin) : '') +
    (c.u ? row('Urlaub' + infoI('urlaub'), plural(c.u, 'Tag', 'Tage'), c.uMin) : '') +
    (c.za ? row('Zeitausgleich' + infoI('za'), plural(c.za, 'Tag', 'Tage'), c.zaMin) : '') +
    (c.holPaid ? row('Feiertag bezahlt' + infoI('ftbezahlt'), plural(c.holPaid, 'Tag', 'Tage'), c.holPaidMin) : '') +
    '</tbody><tfoot><tr><th>Gesamt' + infoI('gesamt') + '</th><td></td><td class="num big">' + fmtH(c.total) + '\u00a0h</td></tr></tfoot></table>';
  if (!c.noCycle) {
    h += '<h3 class="sub">Soll-Ist-Vergleich</h3><table class="sumtab"><tbody>' +
      row('Soll ganzer Monat' + infoI('soll'), dayCount(c.sollWorkDays), c.soll) +
      (c.phase === 'current' ? row('Soll bis heute', dayCount(c.sollWorkDaysToDate), c.sollToDate) + row('Ist bis heute' + infoI('ist'), dayCount(c.istDaysToDate), c.istToDate)
                             : row('Ist' + infoI('ist'), dayCount(c.istDays), c.total)) +
      '</tbody>' + (c.phase === 'future' ? '' : '<tfoot><tr><th>Differenz' + (c.phase === 'current' ? ' bis heute' : '') + infoI('differenz') + '</th><td></td><td class="num big ' + diffCls(c.diff) + '">' + fmtSigned(c.diff) + '\u00a0h</td></tr></tfoot>') + '</table>' +
      '<p class="small muted">Soll: Wochenstunden × Kalendertage ÷ 7, also so viele Tage und Stunden, wie laut Arbeitszyklus in diesem Monat zu arbeiten sind. Weil ein Monat selten aus ganzen Wochen besteht, kann eine Kommazahl herauskommen. Ist: Dienste plus Krankenstand, Urlaub, Zeitausgleich und bezahlte Feiertage. Ein Feiertag ohne Dienst zählt mit den Tagesstunden, solange in dieser Woche noch Tage laut Zyklus fehlen, weitere Feiertage sind normale freie Tage. Für Arbeit an einem Feiertag gibt es einen Guttag (Zeitausgleich).</p>';
  }
  if (c.noCycle) h += '<p class="small err">Für diese Person ist noch kein Arbeitszyklus hinterlegt. Krankenstand und Urlaub werden darum mit 0 Stunden gerechnet. Der Chef trägt ihn unter „Mitarbeiter → Bearbeiten“ ein.</p>';
  else
  h += '<p class="small muted">Arbeitszyklus: ' + esc(c.cycle) + '. Krankenstand, Urlaub und Zeitausgleich: ' + fmtH(c.perDay) + '\u00a0h pro Tag, höchstens so viele Tage pro Woche (Mo–So), wie laut Zyklus gearbeitet wird. Arbeitstage zählen dabei mit.' +
    (c.over ? ' ' + plural(c.over, 'Tag liegt', 'Tage liegen') + ' darüber und ' + (c.over === 1 ? 'wird' : 'werden') + ' nicht gerechnet.' : '') +
    (c.holOff ? ' Urlaub oder Zeitausgleich an Feiertagen zählt nicht (' + plural(c.holOff, 'Tag', 'Tage') + ').' : '') + '</p>';
  if (c.leave) h += leaveBox(c.leave, c.ot);
  if (c.open) h += '<p class="small err">' + plural(c.open, 'Dienst hat', 'Dienste haben') + ' noch kein Ende und ' + (c.open === 1 ? 'ist' : 'sind') + ' nicht eingerechnet.</p>';
  return h + '</section>';
}
function leaveBox(L, ot) {
  var h = '<div class="leavebox"><div><span>Urlaub übrig' + infoI('u_left') + '</span><b class="' + (L.u_left < 0 ? 'neg' : '') + '">' + daysText(L.u_left) + '</b>' +
    '<small>' + (L.vac_per_year != null ? fmtDays(L.vac_per_year) + ' Tage pro Arbeitsjahr' : 'Kein Urlaubsanspruch hinterlegt') + (L.u_used ? ' · ' + daysText(L.u_used) + ' genommen oder geplant' : '') + '</small></div>' +
    '<div><span>Zeitausgleich übrig' + infoI('za_left') + '</span><b class="' + (L.za_left < 0 ? 'neg' : '') + '">' + daysText(L.za_left) + '</b>' +
    '<small>' + daysText(L.za_total) + ' gutgeschrieben' + (L.za_hol ? ' (davon ' + L.za_hol + ' für Feiertagsarbeit)' : '') + (L.za_used ? ' · ' + daysText(L.za_used) + ' genommen' : '') + '</small></div>' +
    (ot && !ot.no_cycle ? '<div><span>Überstunden-Konto' + infoI('ot') + '</span><b class="' + diffCls(ot.balance_min) + '">' + fmtSigned(ot.balance_min) + '\u00a0h</b>' +
      '<small>Stand ' + esc(fmtDay(ot.upto)) + (+ot.booked_h ? ' · davon ' + fmtSigned(Math.round(ot.booked_h * 60)) + ' h gebucht' : '') + '</small></div>' : '') + '</div>';
  return h + '<p class="small muted">Urlaub und Zeitausgleich: Stand heute. Urlaub wächst im ersten halben Jahr anteilig, danach gibt es den vollen Anspruch zu Beginn jedes Arbeitsjahres.' +
    (ot && !ot.no_cycle ? ' Überstunden-Konto: alle Differenzen seit ' + esc(fmtDay(ot.from)) + ' plus Buchungen vom Chef (z. B. Übertrag oder Auszahlung).' : '') + '</p>';
}
function fmtDay(s) { var d = dateObj(s); return WD[d.getDay()] + ' ' + pad2(d.getDate()) + '.' + pad2(d.getMonth() + 1) + '.'; }
function fmtDayLong(s) { var d = dateObj(s); return WDL[d.getDay()] + ', ' + d.getDate() + '. ' + MON[d.getMonth()] + ' ' + d.getFullYear(); }
var fmtDeadline = new Intl.DateTimeFormat('de-AT', { weekday: 'long', hour: '2-digit', minute: '2-digit', timeZone: 'Europe/Vienna' });
var fmtStamp = new Intl.DateTimeFormat('de-AT', { day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit', timeZone: 'Europe/Vienna' });
function stamp(iso) { return iso ? fmtStamp.format(new Date(iso)) : ''; }
function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
function entryText(e) {
  if (!e) return '–';
  if (e.kind === 'del') return 'Eintrag löschen';
  if (e.kind !== 'w') return KIND[e.kind];
  return e.von + '–' + (e.bis || '?') + (e.pause ? ' · ' + e.pause + ' min Pause' : '') + (e.bis ? ' · ' + fmtH(minutesOf(e)) + '\u00a0h' : '');
}
function initials(name) { return name.split(/\s+/).map(function (p) { return p.charAt(0); }).slice(0, 2).join('').toUpperCase(); }

/* Österreichische Feiertage */
var holCache = {};
function holidays(y) {
  if (holCache[y]) return holCache[y];
  var a = y % 19, b = Math.floor(y / 100), c = y % 100, d = Math.floor(b / 4), e = b % 4, f = Math.floor((b + 8) / 25),
    g = Math.floor((b - f + 1) / 3), h = (19 * a + b - d - g + 15) % 30, i = Math.floor(c / 4), k = c % 4,
    l = (32 + 2 * e + 2 * i - h - k) % 7, mm = Math.floor((a + 11 * h + 22 * l) / 451),
    em = Math.floor((h + l - 7 * mm + 114) / 31), ed = ((h + l - 7 * mm + 114) % 31) + 1;
  var H = {};
  function fix(m, d2, n) { H[ymd(y, m, d2)] = n; }
  function rel(off, n) { var dt = new Date(y, em - 1, ed + off); H[ymd(dt.getFullYear(), dt.getMonth() + 1, dt.getDate())] = n; }
  fix(1, 1, 'Neujahr'); fix(1, 6, 'Hl. Drei Könige'); rel(1, 'Ostermontag'); fix(5, 1, 'Staatsfeiertag');
  rel(39, 'Christi Himmelfahrt'); rel(50, 'Pfingstmontag'); rel(60, 'Fronleichnam'); fix(8, 15, 'Mariä Himmelfahrt');
  fix(10, 26, 'Nationalfeiertag'); fix(11, 1, 'Allerheiligen'); fix(12, 8, 'Mariä Empfängnis');
  fix(12, 25, 'Christtag'); fix(12, 26, 'Stefanitag');
  return (holCache[y] = H);
}

var toastT;
function toast(msg) { toastEl.textContent = msg; toastEl.hidden = false; clearTimeout(toastT); toastT = setTimeout(function () { toastEl.hidden = true; }, 2800); }

/* ================================================================ Server */
function errText(err) {
  var m = (err && (err.message || err.error_description || err.msg)) || String(err);
  if (/not_logged_in/.test(m)) return 'not_logged_in';
  if (/not_chef/.test(m)) return 'Dieses Konto ist kein freigeschalteter Chef.';
  if (/not_admin/.test(m)) return 'Das darf nur ein Superadmin.';
  if (/unknown_device/.test(m)) return 'unknown_device';
  if (/Failed to fetch|NetworkError|Load failed|network/i.test(m)) return 'Keine Verbindung zum Server. Bitte Internet prüfen und nochmal versuchen.';
  if (/Invalid login credentials/i.test(m)) return 'E-Mail oder Passwort ist falsch. Noch kein Konto? Dann unten auf „Konto anlegen“ klicken.';
  if (/Email not confirmed/i.test(m)) return 'Bitte zuerst den Link in der Bestätigungs-E-Mail anklicken.';
  if (/already registered/i.test(m)) return 'Für diese E-Mail gibt es schon ein Konto. Bitte anmelden.';
  if (/Password should be/i.test(m)) return 'Das Passwort muss mindestens 8 Zeichen haben.';
  if (/rate limit/i.test(m)) return 'Zu viele Versuche. Bitte kurz warten.';
  return m;
}
function rpc(name, args) {
  return sb.rpc(name, args || {}).then(function (r) {
    if (r.error) throw new Error(errText(r.error));
    return r.data;
  }, function (e) { throw new Error(errText(e)); });
}
function handleErr(e) {
  var m = e && e.message;
  if (m === 'not_logged_in') { empSignedOut('Bitte neu anmelden.'); return; }
  if (m === 'unknown_device') { LS.set('device', null); st.tabletList = null; go('login'); toast('Dieses Tablet ist nicht mehr freigeschaltet.'); return; }
  toast(m || 'Unbekannter Fehler');
}

/* ================================================================ Dialoge */
function openDlg(html) {
  dlg.innerHTML = html; if (!dlg.open) dlg.showModal();
  // nichts vorauswählen (sonst markiert das iPhone das erste „i“ mit Rahmen); nur Felder mit autofocus bekommen den Fokus
  var af = dlg.querySelector('[autofocus]');
  if (af) af.focus(); else { dlg.tabIndex = -1; dlg.focus({ preventScroll: true }); }
}
function closeDlg() { if (dlg.open) dlg.close(); dlg.innerHTML = ''; dlg.onclick = null; dlg.onkeydown = null; dlg.oninput = null; }
dlg.addEventListener('cancel', function () { setTimeout(closeDlg, 0); });

function confirmDlg(title, text, okLabel, cb, danger) {
  openDlg('<div class="stack"><h2>' + esc(title) + '</h2>' + (text ? '<p>' + esc(text) + '</p>' : '') +
    '<div class="row"><button class="btn grow" data-d="no">Abbrechen</button><button class="btn grow ' + (danger ? 'danger' : 'primary') + '" data-d="yes">' + esc(okLabel) + '</button></div></div>');
  dlg.onclick = function (ev) { var d = ev.target.closest('[data-d]'); if (!d) return; d = d.getAttribute('data-d'); closeDlg(); if (d === 'yes') cb(); };
}

/* Formular für einen Tag. opts: { date, entry, mode: 'emp' | 'request' | 'chef', request, history(fn) } */
function dayDlg(opts) {
  var e = opts.entry, req = opts.request, base = (opts.mode === 'request' && req && req.status === 'pending') ? req : e || opts.prefill;
  var t = base ? (base.kind === 'del' ? 'w' : base.kind) : 'w';
  var H = holidays(parts(opts.date)[0])[opts.date];
  var head = '<div class="stack" style="gap:6px"><h2>' + esc(fmtDayLong(opts.date)) + '</h2>' +
    (H ? '<p class="small"><span class="chip" style="background:var(--holiday);color:var(--holiday-ink)">Feiertag: ' + esc(H) + '</span></p>' : '') +
    (opts.who ? '<p class="muted">' + esc(opts.who) + '</p>' : '') + '</div>';
  var info = '';
  if (opts.mode === 'request') {
    info = '<div class="notice"><span>Dieser Tag ist gesperrt. Deine Angaben gehen als <b>Nachtrag</b> an den Chef und zählen erst nach der Freigabe.</span></div>';
    if (e) info += '<p class="small muted">Derzeit eingetragen: <b>' + esc(entryText(e)) + '</b></p>';
    if (req && req.status === 'rejected') info += '<div class="notice bad"><span>Dein letzter Antrag wurde abgelehnt' + (req.decision_note ? ': „' + esc(req.decision_note) + '“' : '.') + '</span></div>';
  } else if (opts.mode === 'emp' && opts.until) {
    info = '<p class="small muted">Änderbar bis ' + esc(fmtDeadline.format(new Date(opts.until))) + ' Uhr.</p>';
  }
  if (opts.planInfo) info += '<p class="small"><span class="chip plan">' + esc(opts.planInfo) + '</span>' + (opts.prefill && !e ? ' Beginn ist ausgefüllt, bitte nur noch das Ende wählen.' : '') + '</p>';
  var kinds = ['w', 'f', 'ks', 'u', 'za'];
  openDlg('<form id="dayform" class="stack" novalidate>' + head + info +
    '<p class="lbl">Art des Tages' + infoI('art') + '</p><div class="seg" role="radiogroup" aria-label="Art des Tages">' + kinds.map(function (c) {
      return '<label><input type="radio" name="t" id="day-t-' + c + '" value="' + c + '"' + (c === t ? ' checked' : '') + '><span>' + KIND[c] + '</span></label>';
    }).join('') + '</div>' +
    '<div id="day-times" class="stack"><div class="two"><div class="lbl">von' + infoI('von') + timeSel('day-von', base && base.von, 'Beginn') + '</div>' +
    '<div class="lbl">bis' + infoI('bis') + timeSel('day-bis', base && base.bis, 'Ende') + '</div></div>' +
    '<label class="lbl">Pause in Minuten' + infoI('pause') + '<input type="number" id="day-pause" min="0" max="600" step="5" inputmode="numeric" value="' + (base && base.pause || 0) + '"></label>' +
    '<div class="row">' + [0, 15, 30, 45, 60].map(function (v) { return '<button type="button" class="btn sm" data-p="' + v + '">' + (v ? v + ' min' : 'keine') + '</button>'; }).join('') + '</div>' +
    '<div class="daysum"><span id="day-note" class="small">Tagessumme</span><b id="day-sum">–</b></div></div>' +
    (opts.saveRange ? '<div id="day-range" class="stack"><label class="lbl">bis einschließlich' + infoI('p_range') + '<input type="date" id="day-to" value="' + opts.date + '" min="' + opts.date + '" max="' + addDays(opts.date, 92) + '"></label>' +
      '<div class="row">' + [['1 Woche', 6], ['2 Wochen', 13], ['3 Wochen', 20]].map(function (o) { return '<button type="button" class="btn sm" data-dto="' + addDays(opts.date, o[1]) + '">' + o[0] + '</button>'; }).join('') + '</div>' +
      '<p class="small muted" id="day-rinfo"></p></div>' : '') +
    (opts.mode === 'request' ? '<label class="lbl">Begründung (für den Chef)' + infoI('nachtrag') + '<textarea id="day-reason" maxlength="300" placeholder="z. B. Eintragen vergessen">' + esc(req && req.status === 'pending' && req.note || '') + '</textarea></label>' : '') +
    '<p class="err" id="day-err"></p>' +
    '<div class="row">' +
      (opts.mode !== 'request' && e ? '<button type="button" class="btn danger" data-d="del">Löschen</button>' : '') +
      (opts.mode === 'request' && req && req.status === 'pending' ? '<button type="button" class="btn danger" data-d="withdraw">Antrag zurückziehen</button>' : '') +
      '<button type="button" class="btn grow" data-d="no">Abbrechen</button>' +
      '<button class="btn primary grow" id="day-ok">' + (opts.mode === 'request' ? 'Nachtrag senden' : 'Speichern') + '</button></div>' +
    (opts.history ? '<button type="button" class="btn quiet sm" data-d="hist">Änderungsverlauf anzeigen</button><div id="day-hist" class="hist"></div>' : '') +
    '</form>');
  var f = document.getElementById('dayform'), von = document.getElementById('day-von'), bis = document.getElementById('day-bis'), pa = document.getElementById('day-pause'), err = document.getElementById('day-err');
  function cur() { return { kind: f.elements.t.value, von: timeVal(von), bis: timeVal(bis), pause: Math.max(0, parseInt(pa.value, 10) || 0) }; }
  function upd() {
    var c = cur(); document.getElementById('day-times').hidden = c.kind !== 'w';
    var note = 'Tagessumme', sum = '–';
    if (c.von && c.bis) { sum = fmtH(minutesOf(c)) + '\u00a0h'; if (toMin(c.bis) <= toMin(c.von)) note = 'Tagessumme · Ende am Folgetag'; }
    else if (c.von) note = opts.mode === 'request' ? 'Bitte auch das Ende eintragen' : 'Ende noch offen – später ergänzen';
    document.getElementById('day-note').textContent = note; document.getElementById('day-sum').textContent = sum;
    var rb = document.getElementById('day-range');
    if (rb) {
      var to = document.getElementById('day-to').value, n = to > opts.date ? Math.round((dateObj(to) - dateObj(opts.date)) / 864e5) + 1 : 1;
      rb.hidden = c.kind === 'w';
      document.getElementById('day-rinfo').textContent = n < 2 ? 'Nur dieser Tag. Für mehrere Tage das Ende wählen.' :
        n + ' Kalendertage bis ' + fmtDay(to) + (c.kind === 'f' ? '' : ' Pro Woche so viele Tage wie laut Arbeitszyklus, der Rest wird FREI. Feiertage, laut Plan freie Tage und Tage mit eingetragenem Dienst bleiben, wie sie sind.');
    }
  }
  f.addEventListener('input', upd); f.addEventListener('change', upd); upd();
  function busy(b) { Array.prototype.forEach.call(f.querySelectorAll('button'), function (x) { x.disabled = b; }); }
  function run(promise, okMsg) {
    busy(true); err.textContent = '';
    promise.then(function (r) {
      if (r && r.ok === false) { busy(false); err.textContent = r.error; return; }
      closeDlg(); toast(r && r.warning || okMsg); opts.done && opts.done();
    }).catch(function (x) { busy(false); if (x.message === 'not_logged_in') { closeDlg(); handleErr(x); } else err.textContent = x.message; });
  }
  dlg.onclick = function (ev) {
    var b = ev.target.closest('button'); if (!b) return;
    var d = b.getAttribute('data-d');
    if (b.hasAttribute('data-p')) { pa.value = b.getAttribute('data-p'); upd(); }
    else if (b.hasAttribute('data-dto')) { document.getElementById('day-to').value = b.getAttribute('data-dto'); upd(); }
    else if (d === 'no') closeDlg();
    else if (d === 'del') run(opts.save({ kind: 'del', von: null, bis: null, pause: 0 }), 'Eintrag gelöscht');
    else if (d === 'withdraw') run(opts.withdraw(), 'Antrag zurückgezogen');
    else if (d === 'hist') {
      var box = document.getElementById('day-hist'); box.innerHTML = '<p class="muted small">Lädt …</p>';
      opts.history().then(function (list) {
        box.innerHTML = list.length ? list.map(function (h) {
          var n = h.new ? entryText({ kind: h.new.kind, von: h.new.von && h.new.von.slice(0, 5), bis: h.new.bis && h.new.bis.slice(0, 5), pause: h.new.pause_min }) : 'gelöscht';
          return '<div><b>' + esc(stamp(h.at)) + '</b> · ' + esc(h.actor || '') + '<br>' + esc(n) + '</div>';
        }).join('') : '<p class="muted small">Noch keine Änderungen.</p>';
      }).catch(function (x) { box.textContent = x.message; });
    }
  };
  f.onsubmit = function (ev) {
    ev.preventDefault(); var c = cur();
    if (c.kind === 'w') {
      if (!c.von) { err.textContent = 'Bitte die Beginnzeit („von“) eintragen.'; return; }
      if (c.bis && c.bis === c.von) { err.textContent = '„von“ und „bis“ sind gleich.'; return; }
      if (opts.mode === 'request' && !c.bis) { err.textContent = 'Bitte auch das Ende („bis“) eintragen.'; return; }
      if (c.bis && c.pause >= (toMin(c.bis) - toMin(c.von) + 1440) % 1440) { err.textContent = 'Die Pause ist länger als die Arbeitszeit.'; return; }
    } else { c.von = null; c.bis = null; c.pause = 0; }
    if (!c.bis) c.bis = null;
    var dto = document.getElementById('day-to');
    if (opts.saveRange && c.kind !== 'w' && dto && dto.value > opts.date) {
      if (dto.value > addDays(opts.date, 92)) { err.textContent = 'Höchstens drei Monate auf einmal.'; return; }
      busy(true); err.textContent = '';
      opts.saveRange(c.kind, dto.value).then(function (r) {
        if (!r.ok) { busy(false); err.textContent = r.error; return; }
        closeDlg(); toast(r.warning || rangeToast(r)); opts.done && opts.done(); planStale();
      }).catch(function (x) { busy(false); err.textContent = x.message; });
      return;
    }
    if (opts.mode === 'request') run(opts.save(c, (document.getElementById('day-reason').value || '').trim()), 'Nachtrag an den Chef gesendet');
    else run(opts.save(c), 'Gespeichert');
  };
}

/* Uhrzeit-Auswahl: Stunde und Minute getrennt, Minuten nur in Viertelstunden.
   Eine alte Zeit mit anderen Minuten (z. B. aus dem Import) bleibt als zusätzliche Auswahl erhalten. */
function timeSel(id, val, label) {
  val = (val || '').slice(0, 5);
  var hh = val ? val.slice(0, 2) : '', mm = val ? val.slice(3, 5) : '00';
  var mins = ['00', '15', '30', '45'];
  if (mm && mins.indexOf(mm) < 0) mins = mins.concat(mm).sort();
  function two(n) { return (n < 10 ? '0' : '') + n; }
  var hours = '<option value="">––</option>';
  for (var i = 0; i < 24; i++) hours += '<option value="' + two(i) + '"' + (two(i) === hh ? ' selected' : '') + '>' + two(i) + '</option>';
  return '<span class="tsel" id="' + id + '"><select data-h aria-label="' + label + ' Stunde">' + hours + '</select><b>:</b>' +
    '<select data-m aria-label="' + label + ' Minute">' + mins.map(function (m) { return '<option' + (m === mm ? ' selected' : '') + '>' + m + '</option>'; }).join('') + '</select></span>';
}
function timeVal(el) { var h = el.querySelector('[data-h]').value; return h ? h + ':' + el.querySelector('[data-m]').value : ''; }

/* PIN-Feld mit Ziffernblock (Tablet und Chef-Dialoge). onPin(pin) → Promise<true | Fehlertext> */
function pinPad(title, hint, len, onPin) {
  var pin = '', locked = false;
  var keys = ['1', '2', '3', '4', '5', '6', '7', '8', '9', 'x', '0', '<'];
  openDlg('<div class="stack"><h2>' + esc(title) + '</h2><p class="muted small">' + esc(hint) + '</p><div class="dots" id="pin-dots">' + new Array(len + 1).join('<i></i>') +
    '</div><p class="err center" id="pin-err"></p><div class="pad">' + keys.map(function (k) {
      return '<button class="btn" data-k="' + k + '"' + (k === 'x' ? ' aria-label="Abbrechen"' : k === '<' ? ' aria-label="Löschen"' : '') + '>' + (k === 'x' ? '✕' : k === '<' ? '⌫' : k) + '</button>';
    }).join('') + '</div></div>');
  function paint() { var d = dlg.querySelectorAll('#pin-dots i'); for (var i = 0; i < len; i++) d[i].className = i < pin.length ? 'on' : ''; }
  function press(k) {
    if (locked) return;
    if (k === 'x') return closeDlg();
    if (k === '<') pin = pin.slice(0, -1); else if (pin.length < len) pin += k;
    paint();
    if (pin.length === len) {
      locked = true;
      Promise.resolve(onPin(pin)).then(function (r) {
        locked = false; if (r === true) return;
        pin = ''; paint(); var er = document.getElementById('pin-err'); if (er) er.textContent = r;
      });
    }
  }
  dlg.onclick = function (ev) { var b = ev.target.closest('[data-k]'); if (b) press(b.getAttribute('data-k')); };
  dlg.onkeydown = function (ev) { if (/^[0-9]$/.test(ev.key)) press(ev.key); else if (ev.key === 'Backspace') press('<'); };
}

/* ================================================================ Navigation */
function go(view, extra) { st.view = view; if (extra) for (var k in extra) st[k] = extra[k]; render(); window.scrollTo(0, 0); }
function thisMonth() { var n = new Date(); st.y = n.getFullYear(); st.m = n.getMonth() + 1; }
function monthNav() {
  return '<div class="month noprint"><button class="btn" data-act="prev" aria-label="Voriger Monat">‹</button><b>' + MON[st.m - 1] + ' ' + st.y +
    '</b><button class="btn" data-act="next" aria-label="Nächster Monat">›</button></div><p class="printonly"><b>' + MON[st.m - 1] + ' ' + st.y + '</b></p>';
}
function shiftMonth(d) { var dt = new Date(st.y, st.m - 1 + d, 1); st.y = dt.getFullYear(); st.m = dt.getMonth() + 1; reload(); }
function reload() {
  if (st.view === 'emp') loadEmpMonth();
  else if (st.view === 'chef') loadOverview();
}
function spinner() { return '<div class="spinner" role="status" aria-label="Lädt"></div>'; }

/* Entwürfe: Was in Formularen auf der Seite getippt wurde, bleibt erhalten, wenn die App neu zeichnet
   (z. B. nach dem Zurückwechseln am Handy) oder das Handy die Seite im Hintergrund neu lädt.
   Gespeichert 30 Minuten in diesem Browser-Tab (sessionStorage); Sozialversicherungsnummer und Passwörter nur im Arbeitsspeicher. */
var DRAFT_MS = 30 * 60 * 1000, draftMem = {};
function draftKey(el) {
  if (!el || el.id === 'search' || el.closest('dialog')) return null;
  if (el.type === 'checkbox' || el.type === 'radio') return el.id || (el.name ? el.name + '=' + el.value : null);
  return el.id || null;
}
function draftSecret(el) { return el.type === 'password' || /svnr|pin|-pw/.test(el.id || ''); }
function draftLoad() { try { var d = JSON.parse(sessionStorage.getItem('drafts') || '{}'); return d.t && Date.now() - d.t < DRAFT_MS ? d.v || {} : {}; } catch (e) { return {}; } }
function draftStore(v) { try { sessionStorage.setItem('drafts', JSON.stringify({ t: Date.now(), v: v })); } catch (e) { /* privat-Modus */ } }
function saveDraft(el) {
  var k = draftKey(el); if (!k) return;
  var val = el.type === 'checkbox' || el.type === 'radio' ? el.checked : el.value, rec = { v: val, touched: !!el.dataset.touched };
  if (draftSecret(el)) { draftMem[k] = rec; return; }
  var d = draftLoad(); d[k] = rec; draftStore(d);
}
function clearDrafts(prefix) {
  var d = draftLoad();
  Object.keys(d).forEach(function (k) { if (!prefix || k.indexOf(prefix) === 0) delete d[k]; });
  Object.keys(draftMem).forEach(function (k) { if (!prefix || k.indexOf(prefix) === 0) delete draftMem[k]; });
  draftStore(d);
}
function restoreDrafts() {
  var d = draftLoad(), any = false;
  Object.keys(draftMem).forEach(function (k) { d[k] = draftMem[k]; });
  Array.prototype.forEach.call(app.querySelectorAll('input, select, textarea'), function (el) {
    var k = draftKey(el), r = k && d[k]; if (!r) return;
    if (el.type === 'checkbox' || el.type === 'radio') el.checked = r.v; else el.value = r.v;
    if (r.touched) el.dataset.touched = '1';
    any = true;
  });
  if (!any) return;
  // abhängige Anzeigen nachziehen
  Array.prototype.forEach.call(app.querySelectorAll('input[id$=-alt]'), function (cb) { var box = document.getElementById(cb.id + 'box'); if (box) box.hidden = !cb.checked; });
  var u = document.getElementById('add-user'), n = document.getElementById('add-name');
  if (u && n && !u.dataset.touched) u.value = suggestUser(n.value);
  var va = document.getElementById('add-vac'), dd = document.getElementById('add-days');
  if (va && dd && !va.dataset.touched && +dd.value >= 1 && +dd.value <= 7) va.value = +dd.value * 5;
  var pd = document.getElementById('add-perday'); if (pd) pd.textContent = perDayText(document.getElementById('add-days').value, document.getElementById('add-hours').value);
}
function render() {
  var v = st.view, h = '';
  if (v === 'boot') h = spinner();
  else if (v === 'setup') h = viewSetup();
  else if (v === 'login') h = viewLogin();
  else if (v === 'tablet') h = viewTablet();
  else if (v === 'emp') h = viewEmp();
  else if (v === 'chef-login') h = viewChefLogin();
  else if (v === 'chef-wait') h = viewChefWait();
  else if (v === 'chef') h = viewChef();
  var hadSearch = document.activeElement && document.activeElement.id === 'search';
  var ts = app.querySelector('.tstrip'), tsx = ts ? ts.scrollLeft : 0;
  app.innerHTML = h;
  if (tsx && (ts = app.querySelector('.tstrip'))) ts.scrollLeft = tsx;
  app.classList.toggle('wide', v === 'chef' && !st.sheetEmp && (st.tab === 'plan' || st.tab === 'month'));
  restoreDrafts();
  if (v === 'chef' && st.tab === 'settings') { fillPushBox(document.getElementById('pushbox')); fillPushInfo(document.getElementById('pushinfo')); }
  var s = document.getElementById('search'); if (s && hadSearch) { s.focus(); s.setSelectionRange(s.value.length, s.value.length); }
}

/* ================================================================ Einrichtung fehlt */
function viewSetup() {
  return '<section class="panel card-login"><h1>Stundenliste</h1><p>Die App ist noch nicht mit der Datenbank verbunden.</p>' +
    '<p class="muted small">In der Datei <code>config.js</code> fehlen die Supabase-Adresse und der öffentliche Schlüssel. Die Schritte stehen in <code>ANLEITUNG.md</code>.</p></section>';
}

/* ================================================================ Mitarbeiter-Anmeldung */
function brand() { return '<div class="brand-big"><img src="icons/logo.png" alt="Weingut Feuerwehr Wagner"><h1>Stundenliste</h1><p>Weingut Feuerwehr Wagner</p></div>'; }
function brandSmall() { return '<div class="brand"><img src="icons/logo.png" alt="Weingut Feuerwehr Wagner"><h1>Stundenliste</h1></div>'; }
var LOGO_SM = '<img class="logo-sm noprint" src="icons/logo.png" alt="Weingut Feuerwehr Wagner">';
function viewLogin() {
  var dev = LS.get('device');
  if (dev) { setTimeout(function () { go('tablet'); }, 0); return spinner(); }
  return '<section class="panel card-login"><form id="loginform" class="stack" novalidate>' + brand() +
    '<p class="muted">Mit deinem Benutzernamen und deiner PIN anmelden. Die PIN ist deine Sozialversicherungsnummer.</p>' +
    '<label class="lbl">Benutzername' + infoI('username') + '<input type="text" id="login-user" autocomplete="username" autocapitalize="none" spellcheck="false" placeholder="vorname.nachname" value="' + esc(LS.get('lastUser') || '') + '"></label>' +
    '<label class="lbl">PIN (Sozialversicherungsnummer, 10 Ziffern)' + infoI('pin') + '<input type="password" id="login-pin" inputmode="numeric" maxlength="12" autocomplete="current-password"></label>' +
    '<p class="err" id="login-err"></p>' +
    '<button class="btn primary" id="login-ok">Anmelden</button>' +
    '<p class="muted small">Die Nummer steht auf deiner e-card. Klappt die Anmeldung nicht, frag den Chef.</p></form></section>' +
    (devKind() !== 'desktop' && !isStandalone() ? '<p class="center"><button class="btn quiet sm" data-act="install-guide">So legst du die App aufs Handy</button></p>' : '') +
    '<p class="center"><button class="btn quiet sm" data-act="chef-login">Anmeldung für Chefs</button></p>';
}
function empLogin(username, pin, device) {
  return rpc('emp_login', { p_username: username, p_pin: pin, p_device: device || null }).then(function (r) {
    if (!r.ok) return r.error;
    st.emp = { token: r.token, name: r.name, username: r.username, tablet: !!device }; st.team = null;
    if (!device) { LS.set('empToken', r.token); LS.set('empName', r.name); LS.set('lastUser', r.username); }
    closeDlg(); thisMonth(); go('emp'); loadEmpMonth(); armIdle(); pushResync();
    return true;
  }).catch(function (e) { return e.message; });
}
function empSignedOut(msg) {
  clearDrafts();
  if (st.emp && !st.emp.tablet) pushDetach();
  if (st.emp && st.emp.token) rpc('emp_logout', { p_token: st.emp.token }).catch(function () {});
  var wasTablet = st.emp && st.emp.tablet;
  st.emp = null; st.month = null; st.team = null;
  if (!wasTablet) { LS.set('empToken', null); LS.set('empName', null); }
  closeDlg(); st.q = '';
  go(LS.get('device') ? 'tablet' : 'login');
  if (msg) toast(msg);
}

/* Betriebs-Tablet: Namenskacheln */
function viewTablet() {
  if (!st.tabletList) {
    rpc('device_employees', { p_device: LS.get('device') }).then(function (list) { st.tabletList = list; if (st.view === 'tablet') render(); }).catch(handleErr);
    return spinner();
  }
  var q = st.q.toLowerCase();
  var list = st.tabletList.filter(function (e) { return !q || e.name.toLowerCase().indexOf(q) >= 0; });
  return '<header class="top">' + brandSmall() + '<button class="btn quiet sm" data-act="chef-login">Chef</button></header>' +
    '<p class="muted">Namen antippen, PIN eingeben, Zeiten eintragen.</p>' +
    '<input type="search" id="search" placeholder="Namen suchen" aria-label="Namen suchen" value="' + esc(st.q) + '" autocomplete="off">' +
    (list.length ? '<div class="tiles">' + list.map(function (e) {
      return '<button class="tile" data-login="' + esc(e.username) + '" data-name="' + esc(e.name) + '"><span class="ini">' + esc(initials(e.name)) + '</span><span>' + esc(e.name) + '</span></button>';
    }).join('') + '</div>' : '<p class="muted center">Kein Name gefunden.</p>');
}

/* ================================================================ Mitarbeiter: Monatsblatt */
function loadEmpMonth() {
  st.month = null; render();
  loadTeam();
  return rpc('emp_month', { p_token: st.emp.token, p_year: st.y, p_month: st.m }).then(function (d) {
    st.month = d; if (st.view === 'emp') render();
  }).catch(handleErr);
}
function loadTeam() {
  var tok = st.emp && st.emp.token;
  if (!tok) return;
  rpc('emp_team_plan', { p_token: tok }).then(function (d) {
    if (!st.emp || st.emp.token !== tok) return;
    var old = st.team; st.team = d;
    d.sel = old && old.sel && old.sel >= d.today ? old.sel : d.today;
    if (st.view === 'emp') render();
  }).catch(function () {});
}
function mapBy(list, key) { var o = {}; (list || []).forEach(function (x) { o[x[key || 'date']] = x; }); return o; }
function reqByDate(list) {
  // je Tag der wichtigste Antrag: offen vor zuletzt entschieden
  var o = {};
  (list || []).forEach(function (r) {
    var c = o[r.date];
    if (!c || r.status === 'pending' || (c.status !== 'pending' && r.created_at > c.created_at)) o[r.date] = r;
  });
  return o;
}
var LOCK_SVG = '<svg class="lock" viewBox="0 0 16 16" aria-label="gesperrt"><path fill="currentColor" d="M4 7V5a4 4 0 1 1 8 0v2h.5A1.5 1.5 0 0 1 14 8.5v5a1.5 1.5 0 0 1-1.5 1.5h-9A1.5 1.5 0 0 1 2 13.5v-5A1.5 1.5 0 0 1 3.5 7H4Zm2 0h4V5a2 2 0 1 0-4 0v2Z"/></svg>';


/* ================================================================ Hilfe
   Ein Text pro Feld. Erscheint beim grauen i-Symbol (Maus darüber oder antippen) und gesammelt auf der Hilfe-Seite. */
var HELP_GROUPS = [
  ['anm', 'Anmeldung', false], ['tag', 'Einen Tag eintragen', false], ['url', 'Dienstplan, Urlaub, Krankmeldung, Bestätigen', false], ['abr', 'Monatsabrechnung und Konten', false],
  ['todo', 'Chef: Zu erledigen', true], ['plan', 'Chef: Dienstplan und Urlaubskalender', true], ['mon', 'Chef: Monatsübersicht', true], ['ma', 'Chef: Mitarbeiter anlegen und bearbeiten', true],
  ['kto', 'Chef: Urlaub, Zeitausgleich und Überstunden buchen', true], ['set', 'Chef: Einstellungen', true]
];
var HELP = {
  username: ['anm', 'Benutzername', 'Dein persönlicher Name zum Anmelden, z. B. „max.muster“. Du bekommst ihn vom Chef. Groß- und Kleinschreibung ist egal.'],
  pin: ['anm', 'PIN', 'Deine PIN ist deine Sozialversicherungsnummer (10 Ziffern, steht auf der e-card). Nach 5 falschen Versuchen ist das Konto 15 Minuten gesperrt, nach 10 bis ein Chef die Sperre aufhebt.'],
  art: ['tag', 'Art des Tages', 'Arbeit: mit Beginn, Ende und Pause. Frei: kein Dienst. Krankenstand, Urlaub und Zeitausgleich: ganzer Tag, die Stunden rechnet die App laut Arbeitszyklus.'],
  von: ['tag', 'von', 'Beginn des Dienstes. Ein Dienst über Mitternacht (z. B. 16:00 bis 02:00) wird beim Tag eingetragen, an dem er beginnt. Stunde und Minute werden getrennt gewählt, Minuten nur in Viertelstunden (00, 15, 30, 45).'],
  bis: ['tag', 'bis', 'Ende des Dienstes. Liegt es vor dem Beginn, rechnet die App automatisch mit dem Folgetag. Darf zuerst leer bleiben und später ergänzt werden.'],
  pause: ['tag', 'Pause', 'Unbezahlte Pause in Minuten. Sie wird von der Dienstzeit abgezogen.'],
  tagessumme: ['tag', 'Stunden (Tagessumme)', 'Dienstzeit von „von“ bis „bis“ minus Pause. Bei Krankenstand, Urlaub und Zeitausgleich die gutgeschriebenen Stunden, „–“ wenn der Tag nicht zählt.'],
  sperre: ['tag', 'Sperre um 10 Uhr', 'Jeder Tag kann bis zum Folgetag 10:00 Uhr eingetragen und geändert werden. Danach ist er gesperrt. Dann tippst du ihn an und schickst einen Nachtrag an den Chef.'],
  nachtrag: ['tag', 'Nachtrag und Begründung', 'Für gesperrte Tage. Der Chef sieht deine Angaben und die Begründung und gibt sie frei oder lehnt ab. Erst nach der Freigabe zählt der Tag.'],
  e_plan: ['url', 'Dienstplan', 'Oben deine Tage der nächsten drei Wochen laut Dienstplan. Einen Tag antippen: darunter steht, wer an dem Tag mit dir im Dienst ist und ab wann, bei mehreren Abteilungen getrennt. Heute und gestern auch, wer schon eingetragen hat. Bei einem geplanten Dienst ist der Beginn beim Eintragen schon ausgefüllt, du wählst nur noch das Ende. Frei, Urlaub und Guttage aus dem Plan stehen automatisch in deiner Liste.'],
  e_wish: ['url', 'Dienstplanwunsch', 'Wenn du in einem Zeitraum frei brauchst, später anfangen oder früher gehen musst: Zeitraum wählen, bei Bedarf nur bestimmte Wochentage (z. B. jeden Dienstag) und eine Notiz. Der Chef sieht den Wunsch im Dienstplan und gibt dir Bescheid, ob er ihn berücksichtigt. Das ist kein Urlaub: dafür „Urlaub beantragen“. Brauchst du den Wunsch nicht mehr, tippe „Zurückziehen“ bzw. „Nicht mehr nötig“.'],
  e_leave: ['url', 'Urlaub beantragen', 'Ersten und letzten Tag wählen. Die App zeigt, wie viele Tage zählen und was danach übrig bleibt. Feiertage, laut Dienstplan freie Tage und Tage über deinem Wochen-Zyklus zählen nicht. Der Chef bekommt den Antrag. Genehmigt er ihn, steht der Urlaub in deiner Liste. Offene Anträge kannst du zurückziehen.'],
  sick: ['url', 'Krankmeldung', 'Foto der Krankmeldung (oder PDF) direkt an den Chef schicken. Ersten Krankenstandstag und das voraussichtliche Ende laut Krankmeldung wählen: die Tage kommen gleich als KR in deinen Dienstplan und deine Stundenliste (pro Woche so viele wie laut deinem Arbeitszyklus, der Rest FREI; Feiertage, freie Tage und schon gearbeitete Tage bleiben). Wirst du früher gesund oder dauert es länger, gib dem Chef Bescheid. Mit „Ansehen“ oder der Büroklammer in deiner Monatsliste kannst du sie jederzeit wieder anschauen. Solange der Chef sie nicht angesehen hat, kannst du sie wieder löschen. Das Foto wird nach 12 Monaten automatisch gelöscht.'],
  confirm: ['url', 'Monat bestätigen', 'Wenn ein Monat vorbei ist, kontrollierst du deine Liste und bestätigst sie mit einem Tipp. Das ist deine Bestätigung der Arbeitszeitaufzeichnung. Ändert sich danach noch etwas, bittet dich die App, nochmal zu bestätigen. Am 2. und 6. des Monats kommt eine Erinnerung.'],
  gearbeitet: ['abr', 'Gearbeitet', 'Anzahl der Tage mit Dienst und die Summe der Dienststunden in diesem Monat. Dienste ohne Ende sind noch nicht dabei.'],
  feiertage: ['abr', 'An Feiertagen gearbeitet', 'Nur gesetzliche Feiertage, an denen ein Dienst eingetragen ist, mit deren Stunden. Feiertage sind in der Liste gelb.'],
  guttag: ['abr', 'Guttag für Feiertagsarbeit', 'Wer an einem Feiertag arbeitet, bekommt einen Tag Zeitausgleich, aber nur, wenn in dieser Woche (Mo–So) trotzdem alle Tage laut Zyklus geleistet wurden. Beispiel 3 Tage pro Woche: 3 Tage gearbeitet, einer davon am Feiertag = 1 Guttag. Nur 2 Tage gearbeitet = der Guttag ist schon verbraucht. Krankenstand, Urlaub und Zeitausgleich in dieser Woche zählen als geleistete Tage.'],
  ks: ['abr', 'Krankenstand', 'Alle Krankenstandstage des Monats. Stunden gibt es pro Tag laut Arbeitszyklus (Wochenstunden ÷ Arbeitstage), höchstens für so viele Tage pro Woche (Mo–So), wie laut Zyklus gearbeitet wird. Arbeitstage zählen dabei mit.'],
  urlaub: ['abr', 'Urlaub', 'Urlaubstage, die vom Urlaubskonto abgezogen werden, mit den gutgeschriebenen Stunden. Wie beim Krankenstand zählen pro Woche höchstens so viele Tage wie im Zyklus. Urlaub an einem Feiertag zählt nicht.'],
  za: ['abr', 'Zeitausgleich', 'Freie Tage aus dem Zeitausgleich-Guthaben. Sie bekommen die Tagesstunden laut Zyklus gutgeschrieben und werden vom Guthaben abgezogen.'],
  gesamt: ['abr', 'Gesamt / Ist', 'Gearbeitete Stunden plus die gutgeschriebenen Stunden für Krankenstand, Urlaub, Zeitausgleich und bezahlte Feiertage.'],
  ftbezahlt: ['abr', 'Feiertag bezahlt', 'Ein Feiertag, an dem du nicht gearbeitet hast, zählt mit den Tagesstunden laut Arbeitszyklus, aber nur solange in dieser Woche (Mo–So) noch Tage laut Zyklus fehlen. Beispiel 3 Tage pro Woche, zwei Feiertage: 2 Tage gearbeitet = 1 Feiertag zählt; 1 Tag gearbeitet = beide zählen; 3 Tage gearbeitet = keiner (die Woche ist schon voll), die Feiertage sind dann normale freie Tage. Krankenstand, Urlaub und ZA in der Woche zählen als geleistete Tage.'],
  soll: ['abr', 'Soll', 'So viele Arbeitstage und Stunden, wie laut Arbeitszyklus in diesem Monat zu arbeiten sind (ab dem Eintritt): Wochenwert × Kalendertage ÷ 7. Beispiel Oktober (31 Tage) bei 3 Tagen / 24 h: 13,3 Arbeitstage bzw. 106,29 h. Feiertage senken das Soll nicht, dafür zählt ein Feiertag ohne Dienst mit den Tagesstunden, solange in der Woche noch Tage laut Zyklus fehlen (siehe „Feiertag bezahlt“). Für Arbeit an einem Feiertag gibt es unter Umständen einen Guttag. Weil Monate selten aus ganzen Wochen bestehen, kann eine Kommazahl herauskommen. Beim Wechselsystem mit dem Zyklus des jeweiligen Monats.'],
  ist: ['abr', 'Ist', 'Gearbeitete Stunden plus Krankenstand, Urlaub, Zeitausgleich und bezahlte Feiertage. Im laufenden Monat nur bis heute.'],
  differenz: ['abr', 'Differenz', 'Ist minus Soll. Plus heißt mehr gearbeitet als vorgesehen, minus weniger. Im laufenden Monat wird nur bis heute verglichen.'],
  u_left: ['abr', 'Urlaub übrig', 'Resturlaub in Arbeitstagen, Stand heute. Im ersten halben Jahr wächst der Urlaub anteilig, danach gibt es den vollen Jahresanspruch, ab dem zweiten Jahr jeweils am Jahrestag des Eintritts. Bereits eingetragener Urlaub ist abgezogen. Mehr als übrig ist kann man nicht eintragen.'],
  za_left: ['abr', 'Zeitausgleich übrig', 'Guttage für Arbeit an Feiertagen (automatisch ab dem Stichtag, siehe „Guttag“) plus vom Chef gutgeschriebene Tage, minus die genommenen. Mehr als übrig ist kann man nicht eintragen.'],
  ot: ['abr', 'Überstunden-Konto', 'Alle monatlichen Differenzen (Ist minus Soll) seit dem Stichtag plus Buchungen vom Chef, z. B. Übertrag, Auszahlung oder Umwandlung in Zeitausgleich. Plus = Überstunden, minus = Minusstunden.'],
  t_nachtraege: ['todo', 'Nachträge zur Freigabe', 'Mitarbeiter haben einen gesperrten Tag nachgetragen. Freigeben übernimmt die Angaben in die Liste, Ablehnen nicht. Die Notiz sieht der Mitarbeiter. Ab zwei offenen Nachträgen gibt es „Alle freigeben“: vorher einzelne ablehnen, wenn etwas nicht stimmt.'],
  t_offen: ['todo', 'Dienste ohne Ende', 'Dienste, bei denen nur der Beginn eingetragen ist und der Tag schon gesperrt ist. Mit „Ende eintragen“ ergänzt der Chef die Uhrzeit.'],
  t_gesperrt: ['todo', 'Gesperrte Konten', 'Nach zu vielen falschen PINs ist das Konto gesperrt. „Sperre aufheben“ gibt es wieder frei.'],
  t_chefs: ['todo', 'Neue Chef-Konten', 'Neu angelegte Chef-Konten warten auf Freigabe durch einen Superadmin, bevor sie etwas sehen.'],
  t_heute: ['todo', 'Heute', 'Wer heute laut Dienstplan oder Eintrag da ist: im Dienst (Beginn eingetragen, Ende noch offen), geplant aber noch nicht eingetragen, schon fertig, krank oder auf Urlaub. Orange heißt: geplanter Beginn ist über eine halbe Stunde vorbei.'],
  t_wunsch: ['todo', 'Dienstplanwünsche', 'Mitarbeiter wünschen sich für einen Zeitraum frei, einen späteren Beginn, ein früheres Ende oder etwas anderes, auf Wunsch nur an bestimmten Wochentagen. „Berücksichtigen“ kann frei gewünschte Tage gleich auf FREI setzen bzw. den Beginn geplanter Dienste anpassen. Der Wunsch bleibt im Dienstplan mit ★ markiert, auch für spätere Wochen. Der Mitarbeiter bekommt eine Nachricht.'],
  t_urlaub: ['todo', 'Urlaubsanträge', 'Von Mitarbeitern beantragter Urlaub oder Zeitausgleich. Genehmigen trägt die Tage in Dienstplan und Stundenliste ein (ohne Feiertage und laut Plan freie Tage). „Zählt“ und „danach“ zeigen den Stand beim Antrag.'],
  t_krank: ['todo', 'Neue Krankmeldungen', 'Fotos oder PDFs von Krankmeldungen, die noch kein Chef angesehen hat. Ansehen markiert sie als gesehen. In der Tagesliste der Person steht bei dem Tag eine Büroklammer. Fotos und PDFs werden 12 Monate nach dem Krankenstandstag automatisch gelöscht (Datenschutz), der Krankenstand in der Stundenliste bleibt.'],
  p_range: ['plan', 'Zeitraum eintragen', 'Bei Frei, Urlaub, Guttag und Krankenstand kann man gleich mehrere Tage auf einmal eintragen: Ende wählen oder „1 Woche“, „2 Wochen“, „3 Wochen“ antippen. Bei Urlaub, Guttag und Krankenstand trägt die App pro Woche nur so viele Tage ein, wie die Person laut Arbeitszyklus arbeitet (z. B. 5 Tage: 5 × U und 2 × FREI). Feiertage, laut Plan freie Tage und Tage mit eingetragenem Dienst bleiben unberührt, damit nichts doppelt zählt. Höchstens drei Monate auf einmal.'],
  p_dept: ['plan', 'Abteilungen', 'Jede Abteilung (z. B. Küche, Service) hat ihren eigenen Plan mit eigener Reihenfolge. Am schnellsten: im Plan auf den Namen tippen und die Abteilungen anhaken. Unter jedem Namen steht klein, zu welchen Abteilungen die Person gehört. Oder oben die Abteilung antippen und bei „Mitarbeiter & Farben“ anhaken, wer dazugehört. Eine Person kann in mehreren Abteilungen sein: Sie hat trotzdem nur einen Plan pro Tag, also siehst du in jeder Abteilung, wenn sie schon woanders eingeteilt ist. „Vorwoche übernehmen“ und „Mitarbeiter benachrichtigen“ gelten nur für die gewählte Abteilung. „Alle“ zeigt alle, die bei „Mitarbeiter & Farben“ unter „Alle“ angehakt sind. Das Gerät merkt sich die zuletzt gewählte Abteilung.'],
  p_gt: ['plan', 'GT (Guttage)', 'Guttage bzw. Zeitausgleich, die die Person heute noch übrig hat.'],
  p_von: ['plan', 'Beginn im Plan', 'Steht bei „X“ eine Uhrzeit, ist sie beim Eintragen schon als Beginn ausgefüllt. Ohne Uhrzeit gilt der Standard-Beginn unter dem Plan (falls gesetzt).'],
  p_default: ['plan', 'Beginnzeiten', 'Pro Abteilung und Wochentag, z. B. Buffet Mo–Sa 14:00, So 12:00. Wenn du eine Zelle auf X setzt, ist dieser Beginn schon eingetragen. Du kannst ihn dort jederzeit ändern. Leer lassen, wo der Beginn wechselt (z. B. Wochenende oder Feiertage), dann wählst du ihn jedes Mal selbst. Für Feiertage gibt es eine eigene Zeile, sie geht vor dem Wochentag. In der Ansicht „Alle“ gilt die erste Abteilung der Person, sonst die Zeiten unter „Alle“.'],
  p_plan: ['plan', 'Wochenplan', 'Zelle antippen: X = Dienst (mit Beginn und Notiz, z. B. Buffet), FREI, U = Urlaub, GT = Guttag, KR = Krankenstand. FREI, U, GT und KR stehen sofort in der Stundenliste der Person. „Vorwoche übernehmen“ kopiert Dienste und freie Tage in leere Felder. „Mitarbeiter benachrichtigen“ schickt allen mit Änderungen eine Push-Nachricht mit ihren nächsten Diensten.'],
  p_cal: ['plan', 'Urlaubskalender', 'Ein Monat auf einen Blick: wer wann Urlaub, Guttag oder Krankenstand hat, dazu beantragter Urlaub mit „?“. Unten steht, wie viele an jedem Tag fehlen.'],
  m_arbeitstage: ['mon', 'Arbeitstage', 'Tage mit abgeschlossenem Dienst in diesem Monat.'],
  m_stunden: ['mon', 'Arbeitsstunden', 'Summe der gearbeiteten Stunden ohne Krankenstand, Urlaub und Zeitausgleich.'],
  m_best: ['mon', 'Bestätigt', 'Ob die Person die Liste dieses Monats bestätigt hat. „geändert“ heißt: nach der Bestätigung wurde noch etwas geändert.'],
  export: ['mon', 'Excel für die Lohnverrechnung', 'Blatt „Lohnverrechnung“: eine Zeile pro Person mit Arbeitstagen und -stunden, Sonntags-, Feiertags- und Nachtstunden (22–6 Uhr), Krankenstand, Urlaub, Zeitausgleich, Ist, Soll, Differenz, Konten und Bestätigung. „Einzelaufstellung“: jeder Eintrag. „Kalender“: Stunden pro Tag. Stunden sind Dezimalzahlen (7,50 = 7 h 30 min).'],
  m_letzter: ['mon', 'Letzter Eintrag', 'Der letzte Tag, für den die Person etwas eingetragen hat. Hilft, vergessene Einträge zu sehen.'],
  name: ['ma', 'Vor- und Nachname', 'So erscheint die Person in Listen, auf dem Tablet und in der Excel-Datei.'],
  username_new: ['ma', 'Benutzername', 'Wird aus dem Namen vorgeschlagen und kann geändert werden. Nur Kleinbuchstaben, Ziffern, Punkt, Minus und _. Später nicht mehr änderbar.'],
  svnr: ['ma', 'Sozialversicherungsnummer', 'Ist die PIN der Person. Die App prüft die Prüfziffer. Gespeichert wird nur verschlüsselt, danach ist die Nummer nirgends mehr sichtbar. Bei einem Tippfehler „SV-Nummer ändern“ verwenden.'],
  tage: ['ma', 'Arbeitstage pro Woche', 'An wie vielen Tagen pro Woche die Person laut Vertrag arbeitet. Bestimmt die Stunden pro Krankenstands-, Urlaubs- und Zeitausgleichstag und wie viele solche Tage pro Woche zählen.'],
  stunden: ['ma', 'Stunden pro Woche', 'Vereinbarte Wochenstunden. Daraus ergeben sich das Soll (÷ 7 je Kalendertag) und die Stunden pro Krankenstands- oder Urlaubstag (÷ Arbeitstage).'],
  alt: ['ma', 'Wechselsystem', 'Für Personen mit Sommer- und Winterzyklus. In den angetippten Monaten gelten die Tage und Stunden darunter, in den anderen der Zyklus oben. Beispiel: Nov–Mär 4 Tage / 32 h, sonst 5 Tage / 40 h.'],
  eintritt: ['ma', 'Eintrittsdatum', 'Erster Arbeitstag. Ab hier zählen Soll und Urlaubsanspruch. Daran hängt das Arbeitsjahr für den Urlaub.'],
  urlaubstage: ['ma', 'Urlaubstage pro Arbeitsjahr', 'Urlaubsanspruch in Arbeitstagen. Bei 5 Tagen pro Woche meist 25 (5 Wochen), nach 25 Dienstjahren 30.'],
  resturlaub_heute: ['ma', 'Resturlaub heute', 'Nur für Personen, die schon länger da sind: der Urlaub, der heute noch offen ist (aus der Lohnverrechnung). Die App rechnet dann ab heute weiter. Leer lassen, wenn sie ab dem Eintrittsdatum rechnen soll.'],
  za_start: ['ma', 'Guttage', 'Guttage (freie Tage als Zeitausgleich), die die Person beim Anlegen schon gut hat. Später unter „Urlaub, ZA & Überstunden“ buchen.'],
  ot_start: ['ma', 'Plus-Stunden', 'Überstunden, die die Person beim Anlegen schon gut hat, z. B. aus der alten Stundenliste. Sie sind der Startwert des Überstunden-Kontos. Minusstunden mit Minus davor eingeben (z. B. -4). Später unter „Urlaub, ZA & Überstunden“ buchen.'],
  stichtag: ['ma', 'Stichtag', 'Ab diesem Tag führt die App Urlaubskonto und Überstunden-Konto. Ältere Einträge zählen dafür nicht. Meist der Tag, an dem die Person in die App übernommen wurde.'],
  resturlaub_stichtag: ['ma', 'Resturlaub am Stichtag', 'Der Urlaub, der am Stichtag noch offen war. Darauf rechnet die App den weiteren Anspruch und zieht genommenen Urlaub ab.'],
  b_art: ['kto', 'Was wird gebucht', 'Zeitausgleich und Urlaub in Tagen, Überstunden in Stunden. Damit lassen sich Guttage vergeben, Konten korrigieren oder Überstunden übertragen, auszahlen oder in Zeitausgleich umwandeln.'],
  b_menge: ['kto', 'Tage bzw. Stunden', 'Positiv schreibt gut, negativ zieht ab. Beispiel Umwandlung: −8 Überstunden und +1 Zeitausgleich.'],
  b_notiz: ['kto', 'Notiz', 'Wofür die Buchung ist, z. B. „Überstunden Lese“ oder „ausbezahlt mit Novemberlohn“. Steht dauerhaft bei der Buchung, mit Name und Uhrzeit.'],
  sicherung: ['set', 'Sicherung', 'Lädt alle Daten als Datei herunter. Mindestens einmal im Monat machen und an zwei Orten aufheben. Solange im laufenden Monat keine Sicherung gemacht wurde, sehen Superadmins einen Hinweis und bekommen am 1., 8., 15., 22. und 29. eine Erinnerung. Krankmeldungen sind nur als Liste dabei, die Fotos bleiben in der Datenbank.'],
  push: ['set', 'Benachrichtigungen', 'Nachrichten aufs Handy, auch wenn die App zu ist. Mitarbeiter: Entscheidung über ihren Nachtrag und am Morgen eine Erinnerung, wenn für gestern ein Dienst ohne Ende oder gar nichts eingetragen ist (nur wenn die Woche laut Arbeitszyklus noch nicht voll ist). Außerdem: Urlaub genehmigt oder abgelehnt, neuer Dienstplan (wenn der Chef „Mitarbeiter benachrichtigen“ tippt) und am Monatsanfang die Bitte, den Vormonat zu bestätigen. Chefs: jeder neue Nachtrag, Urlaubsantrag und jede Krankmeldung, Superadmins zusätzlich neue Chef-Konten und die Erinnerung an die monatliche Sicherung. Einschalten muss es jede Person auf ihrem eigenen Gerät: Mitarbeiter unter „Menü“, Chefs hier. Am iPhone nur, wenn die App auf dem Home-Bildschirm liegt.'],
  push_hour: ['set', 'Uhrzeit der Erinnerung', 'Um diese Uhrzeit bekommen Mitarbeiter eine Erinnerung für den Vortag, falls dort etwas fehlt. Bis 10 Uhr können sie es noch selbst eintragen, danach nur mehr als Nachtrag.'],
  tablets: ['set', 'Betriebs-Tablets', 'Ein Gerät, auf dem alle Namen als Kacheln erscheinen. Mitarbeiter werden dort nach 90 Sekunden ohne Eingabe abgemeldet, Chefs nach 5 Minuten.'],
  chefs: ['set', 'Chefs', 'Chefs dürfen alles außer andere Chefs verwalten. Superadmins können zusätzlich Chefs freischalten, entfernen und zum Superadmin machen.']
};
function infoI(k) {
  var e = HELP[k]; if (!e) return '';
  return '<span class="info" role="button" tabindex="0" data-help="' + k + '" aria-label="Erklärung: ' + esc(e[1]) + '"><svg viewBox="0 0 16 16" aria-hidden="true"><circle cx="8" cy="8" r="7" fill="none" stroke="currentColor" stroke-width="1.5"/><circle cx="8" cy="4.8" r="1" fill="currentColor"/><path d="M8 7.2v4.6" stroke="currentColor" stroke-width="1.6" stroke-linecap="round"/></svg></span>';
}
var tipEl = null, tipFor = null;
function hideTip() { if (tipEl) tipEl.remove(); tipEl = null; tipFor = null; }
function showTip(el) {
  var e = HELP[el.getAttribute('data-help')]; if (!e) return;
  hideTip(); tipFor = el;
  tipEl = document.createElement('div'); tipEl.className = 'tip'; tipEl.setAttribute('role', 'tooltip');
  tipEl.innerHTML = '<b>' + esc(e[1]) + '</b>' + esc(e[2]);
  (dlg.open ? dlg : document.body).appendChild(tipEl);
  var r = el.getBoundingClientRect(), w = Math.min(300, window.innerWidth - 24);
  tipEl.style.width = w + 'px';
  var left = Math.max(12, Math.min(r.left + r.width / 2 - w / 2, window.innerWidth - w - 12));
  var top = r.bottom + 8;
  if (top + tipEl.offsetHeight > window.innerHeight - 8) top = Math.max(8, r.top - tipEl.offsetHeight - 8);
  tipEl.style.left = left + 'px'; tipEl.style.top = top + 'px';
}
var canHover = window.matchMedia && window.matchMedia('(hover: hover)').matches;
document.addEventListener('click', function (ev) {
  var i = ev.target.closest && ev.target.closest('[data-help]');
  if (i) { ev.preventDefault(); ev.stopPropagation(); if (tipFor === i && !canHover) hideTip(); else showTip(i); return; }
  if (tipEl && !ev.target.closest('.tip')) hideTip();
}, true);
document.addEventListener('keydown', function (ev) {
  if (ev.key === 'Escape' && tipEl) { ev.preventDefault(); ev.stopPropagation(); hideTip(); return; }
  if ((ev.key === 'Enter' || ev.key === ' ') && ev.target.matches && ev.target.matches('[data-help]')) { ev.preventDefault(); ev.stopPropagation(); tipFor === ev.target ? hideTip() : showTip(ev.target); }
}, true);
if (canHover) {
  document.addEventListener('mouseover', function (ev) { var i = ev.target.closest && ev.target.closest('[data-help]'); if (i && i !== tipFor) showTip(i); });
  document.addEventListener('mouseout', function (ev) { var i = ev.target.closest && ev.target.closest('[data-help]'); if (i && !i.contains(ev.relatedTarget)) hideTip(); });
}
window.addEventListener('scroll', hideTip, true);
window.addEventListener('resize', hideTip);
function helpHtml(chef) {
  return HELP_GROUPS.filter(function (g) { return chef || !g[2]; }).map(function (g) {
    return '<section class="panel helpsec"><h2>' + esc(g[1]) + '</h2><dl>' + Object.keys(HELP).filter(function (k) { return HELP[k][0] === g[0]; }).map(function (k) {
      return '<dt>' + esc(HELP[k][1]) + '</dt><dd>' + esc(HELP[k][2]) + '</dd>';
    }).join('') + '</dl></section>';
  }).join('');
}

/* Monatstabelle. mode 'emp' (Sperre gilt) oder 'chef' (alles änderbar) */
function sheetTable(entries, requests, mode, today, editable, c, extra) {
  var E = mapBy(entries), R = reqByDate(requests), H = holidays(st.y), ed = mapBy(editable || []), PL = extra && extra.plan || {}, SK = extra && extra.sick || {};
  var h = '<div class="tablewrap"><table class="sheet"><thead><tr><th>Tag</th><th>von</th><th>bis</th><th class="num">Pause</th><th class="num">Std.' + infoI('tagessumme') + '</th><th class="st noprint"><span class="printonly"></span></th></tr></thead><tbody>';
  for (var d = 1; d <= daysIn(st.y, st.m); d++) {
    var k = ymd(st.y, st.m, d), wd = dateObj(k).getDay(), x = E[k], r = R[k], cls = [];
    if (H[k]) cls.push('hol'); else if (wd === 0) cls.push('sun');
    if (k === today) cls.push('today');
    var future = k > today, isEd = !!ed[k];
    if (mode === 'emp') { if (future) cls.push('future'); else if (!isEd) cls.push('locked'); }
    var tap = mode === 'chef' || !future;
    h += '<tr class="' + cls.join(' ') + '"' + (tap ? ' data-day="' + k + '" tabindex="0" role="button" aria-label="' + WD[wd] + ' ' + d + '. öffnen"' : '') + '>' +
      '<td class="day"><span class="wd">' + WD[wd] + '</span>' + pad2(d) + '.' + (k === today ? '<span class="todaytag">Heute</span>' : '') + (H[k] ? '<span class="holname">' + esc(H[k]) + '</span>' : '') + '</td>';
    var hc = c.holCredit && c.holCredit[k];
    if (hc != null && (!x || x.kind === 'f')) h += '<td class="f" colspan="3"><span class="chip hol" title="Feiertag ohne Dienst, zählt mit den Tagesstunden laut Zyklus">Feiertag</span></td><td class="num sum credit">' + fmtH(hc) + '</td>';
    else if (!x && c.autoFree[k]) h += '<td class="f" colspan="3"><span class="chip f auto" title="Woche laut Arbeitszyklus voll, darum automatisch frei">Frei</span></td><td class="num sum"></td>';
    else if (!x && PL[k]) h += '<td class="f" colspan="3"><span class="chip plan' + (PL[k].code === 'w' && k < today ? ' miss' : '') + '" title="Dienstplan">Plan: ' + esc(planText(PL[k], true)) + '</span></td><td class="num sum"></td>';
    else if (!x) h += '<td class="f"></td><td class="f"></td><td class="f num"></td><td class="num sum"></td>';
    else if (x.kind === 'w') {
      var mins = minutesOf(x);
      h += '<td class="f">' + x.von + '</td><td class="f">' + (x.bis || '<span class="chip open">offen</span>') + '</td><td class="f num">' + (x.pause ? x.pause + '′' : '–') + '</td><td class="num sum">' + (x.bis ? fmtH(mins) : '') + '</td>';
    } else {
      var cr = hc != null ? hc : c.credit[x.date];
      h += '<td class="f" colspan="3"><span class="chip ' + x.kind + '">' + KIND[x.kind] + '</span></td><td class="num sum credit">' +
        (x.kind === 'f' ? '' : cr === 'hol' ? '<span title="Feiertag, zählt nicht">–</span>' : cr == null ? '<span title="über dem Wochen-Zyklus, wird nicht gerechnet">–</span>' : fmtH(cr)) + '</td>';
    }
    var stc = '';
    if (r && r.status === 'pending') stc = '<span class="chip pending">Nachtrag offen</span>';
    else if (r && r.status === 'rejected' && mode === 'emp') stc = '<span class="chip bad">abgelehnt</span>';
    else if (mode === 'emp' && !future && !isEd) stc = LOCK_SVG;
    if (SK[k]) stc += SK[k].map(function (n) { return '<button class="clip" data-sick="' + n.id + '" title="Krankmeldung ansehen" aria-label="Krankmeldung ansehen">' + CLIP_SVG + '</button>'; }).join('');
    h += '<td class="st noprint">' + stc + '</td></tr>';
  }
  h += '</tbody><tfoot><tr><td colspan="4">Monatssumme <span class="muted small" style="font-weight:500">· ' + plural(c.workDays, 'Arbeitstag', 'Arbeitstage') + (c.ks ? ' · ' + c.ks + ' KR' : '') + (c.u ? ' · ' + c.u + ' Urlaub' : '') + (c.za ? ' · ' + c.za + ' ZA' : '') + (c.holPaid ? ' · ' + c.holPaid + ' FT' : '') +
    '</span></td><td class="num big">' + fmtH(c.total) + ' h</td><td class="noprint"></td></tr></tfoot></table></div>';
  return h + summaryPanel(c);
}

function viewEmp() {
  var d = st.month, tablet = st.emp.tablet;
  var h = '<header class="top"><div class="who">' + LOGO_SM + '<h1>' + esc(st.emp.name) + '</h1></div><div class="row">' +
    (tablet ? '<button class="btn primary" data-act="emp-logout">Fertig</button>' : '<button class="btn sm" data-act="emp-menu" aria-label="Menü">Menü</button>') + '</div></header>';
  if (!d) return h + spinner();
  // Karten für die Tage, die gerade offen sind
  var E = mapBy(d.entries), P = mapBy(d.plan || [], 'day');
  if (d.editable.length && st.y === parts(d.today)[0] && st.m === parts(d.today)[1]) {
    h += '<div class="today-cards">' + d.editable.slice().reverse().map(function (x) {
      var e = E[x.date], p = P[x.date];
      return '<button class="tcard" data-day="' + x.date + '"><span class="lab">' + (x.date === d.today ? 'Heute' : 'Gestern') + ' · ' + esc(fmtDay(x.date)) + '</span>' +
        '<span class="val">' + (e ? esc(entryText(e)) : p && p.code === 'w' ? 'Laut Plan: ' + esc(planText(p, true)) + ' · antippen' : 'Noch nichts eingetragen') + '</span>' +
        '<span class="sub">Änderbar bis ' + esc(fmtDeadline.format(new Date(x.until))) + ' Uhr</span></button>';
    }).join('') + '</div>';
  }
  var pend = (d.requests || []).filter(function (r) { return r.status === 'pending'; }).length;
  if (pend) h += '<div class="notice"><span>' + pend + (pend === 1 ? ' Nachtrag wartet' : ' Nachträge warten') + ' auf die Freigabe vom Chef.</span></div>';
  h += empExtrasHtml(d);
  h += '<div class="row between">' + monthNav() + '</div>';
  var cm = calcMonth(d.entries, d, st.y, st.m), SK = {};
  (d.sick_notes || []).forEach(function (x) { (SK[x.day] = SK[x.day] || []).push(x); });
  h += sheetTable(d.entries, d.requests, 'emp', d.today, d.editable, cm, { plan: P, sick: SK });
  h += confirmPanel(d, cm);
  h += '<div class="legend noprint"><span><i style="background:var(--field)"></i>offen zum Eintragen</span><span><i style="background:var(--locked)"></i>gesperrt (Nachtrag beim Chef)' + infoI('sperre') + '</span><span><i style="background:var(--holiday)"></i>Feiertag</span><span>KR/Urlaub/ZA: gutgeschriebene Stunden, „–“ = zählt nicht</span></div>';
  return h;
}

function empDay(date) {
  var d = st.month, E = mapBy(d.entries), R = reqByDate(d.requests), ed = mapBy(d.editable), P = mapBy(d.plan || [], 'day');
  var tok = st.emp.token, p = P[date], lastKind = null;
  if (date > d.today) { toast('Dieser Tag liegt in der Zukunft.'); return; }
  // laut Dienstplan: Dienst mit Beginn vorausfüllen, dann fehlt nur noch das Ende
  var pre = !E[date] && p && p.code === 'w' ? { kind: 'w', von: p.von || d.default_von || '', bis: null, pause: 0 } : null;
  var pinfo = p ? 'Laut Dienstplan: ' + planText(p, true) : '';
  var hasSick = (d.sick_notes || []).some(function (x) { return x.day === date; });
  function after() {
    loadEmpMonth();
    if (lastKind === 'ks' && !hasSick && !st.emp.tablet) setTimeout(function () {
      confirmDlg('Krankmeldung schicken?', 'Hast du schon eine Krankmeldung? Du kannst sie gleich als Foto an den Chef schicken.', 'Foto schicken', function () { sickDlg(date); });
    }, 400);
  }
  if (ed[date]) {
    dayDlg({ date: date, entry: E[date], prefill: pre, planInfo: pinfo, mode: 'emp', until: ed[date].until, done: after,
      save: function (c) { lastKind = c.kind; return rpc('emp_save', { p_token: tok, p_date: date, p_kind: c.kind, p_von: c.von, p_bis: c.bis, p_pause: c.pause }); } });
  } else {
    var r = R[date];
    dayDlg({ date: date, entry: E[date], prefill: pre, planInfo: pinfo, mode: 'request', request: r, done: loadEmpMonth,
      save: function (c, note) { return rpc('emp_request', { p_token: tok, p_date: date, p_kind: c.kind, p_von: c.von, p_bis: c.bis, p_pause: c.pause, p_note: note }); },
      withdraw: function () { return rpc('emp_cancel_request', { p_token: tok, p_id: r.id }); } });
  }
}

/* ================================================================ Dienstplan, Urlaubsantrag, Krankmeldung, Monatsbestätigung (Mitarbeiter) */
var PCODE = { w: 'X', f: 'FREI', u: 'U', za: 'GT', ks: 'KR' };
var PNAME = { w: 'Dienst', f: 'Frei', u: 'Urlaub', za: 'Guttag', ks: 'Krankenstand' };
function planText(p, long) {
  if (!p) return '';
  if (p.code !== 'w') return long ? PNAME[p.code] : PCODE[p.code];
  return (long ? 'Dienst' : 'X') + (p.von ? (long ? ' ab ' : ' ') + p.von : '') + (p.note ? (long ? ' · ' : ' ') + p.note : '');
}
function addDays(k, n) { var d = dateObj(k); d.setDate(d.getDate() + n); return ymd(d.getFullYear(), d.getMonth() + 1, d.getDate()); }
function mondayOf(k) { return addDays(k, -((dateObj(k).getDay() + 6) % 7)); }
function isoWeek(k) {
  var d = dateObj(k); d.setDate(d.getDate() + 3 - (d.getDay() + 6) % 7);
  var w1 = new Date(d.getFullYear(), 0, 4);
  return 1 + Math.round(((d - w1) / 864e5 - 3 + (w1.getDay() + 6) % 7) / 7);
}
function rangeText(a, b) { return fmtDay(a) + (b && b !== a ? ' – ' + fmtDay(b) : ''); }
var LKIND = { u: 'Urlaub', za: 'Zeitausgleich (Guttage)' };
/* Dienstplanwünsche */
var WKIND = { frei: 'Frei', spaeter: 'Später anfangen', frueher: 'Früher gehen', sonst: 'Sonstiges' };
var WDS = ['Mo', 'Di', 'Mi', 'Do', 'Fr', 'Sa', 'So'];
function isoDow(k) { var g = dateObj(k).getDay(); return g === 0 ? 7 : g; }
function wishDaysText(w) { return w.weekdays && w.weekdays.length && w.weekdays.length < 7 ? 'nur ' + w.weekdays.map(function (x) { return WDS[x - 1]; }).join(', ') : ''; }
function wishText(w) {
  var t = w.kind === 'frei' ? 'frei' : w.kind === 'spaeter' ? 'erst ab ' + w.von : w.kind === 'frueher' ? 'nur bis ' + w.bis : (w.note || 'Wunsch');
  var dt = wishDaysText(w); return t + (dt ? ' · ' + dt : '');
}
function wishShort(w) { return w.kind === 'frei' ? 'frei' : w.kind === 'spaeter' ? 'ab ' + w.von : w.kind === 'frueher' ? 'bis ' + w.bis : 'Wunsch'; }
function wishOnDay(w, k) { return k >= w.from && k <= w.to && (!w.weekdays || !w.weekdays.length || w.weekdays.indexOf(isoDow(k)) >= 0); }
// passt der Plan-Eintrag nicht zum Wunsch?
function wishClash(w, p) {
  if (!p || p.code !== 'w') return false;
  return w.kind === 'frei' || (w.kind === 'spaeter' && !!p.von && p.von.slice(0, 5) < w.von);
}
var WSTAT = { pending: ['pending', 'wartet auf Chef'], accepted: ['ok', 'berücksichtigt'], rejected: ['bad', 'abgelehnt'] };
function wishListHtml(list, mine) {
  return list.map(function (w) {
    var c = WSTAT[w.status] || ['', w.status];
    return '<div class="lreq"><span class="name"><b>' + (mine ? '' : esc(empName(w.employee_id)) + ' · ') + esc(rangeText(w.from, w.to)) + ' · ' + esc(wishText(w)) + '</b>' +
      '<small>gewünscht ' + esc(stamp(w.created_at)) + (w.note && w.kind !== 'sonst' ? ' · „' + esc(w.note) + '“' : '') +
      (w.decision_note ? ' · Chef: „' + esc(w.decision_note) + '“' : '') + '</small></span><span class="chip ' + c[0] + '">' + esc(c[1]) + '</span>' +
      (mine && (w.status === 'pending' || w.status === 'accepted') ? '<button class="btn sm" data-wcancel="' + w.id + '">' + (w.status === 'pending' ? 'Zurückziehen' : 'Nicht mehr nötig') + '</button>' : '') + '</div>';
  }).join('');
}

// Die nächsten 14 Tage laut Dienstplan (ohne freie Tage)
function nextPlanHtml(d) {
  var P = mapBy(d.plan || [], 'day'), out = [];
  for (var i = 0; i < 14; i++) {
    var k = addDays(d.today, i), p = P[k];
    if (!p || p.code === 'f') continue;
    out.push('<span class="pday p-' + p.code + '"><small>' + (i === 0 ? 'Heute' : i === 1 ? 'Morgen' : esc(fmtDay(k))) + '</small><b>' + esc(planText(p, true)) + '</b></span>');
  }
  return out.length ? '<section class="panel nextplan noprint"><h2>Meine nächsten Dienste' + infoI('e_plan') + '</h2><div class="pstrip">' + out.join('') + '</div></section>' : '';
}
function leaveReqHtml(list, mine) {
  if (!list || !list.length) return '';
  return list.map(function (r) {
    var chip = r.status === 'pending' ? '<span class="chip pending">wartet auf Chef</span>' : r.status === 'approved' ? '<span class="chip ok">genehmigt</span>' : '<span class="chip bad">abgelehnt</span>';
    var cnt = r.chk && r.chk.counted != null ? ' · zählt ' + daysText(r.chk.counted) : '';
    return '<div class="lreq"><span class="name"><b>' + (mine ? '' : esc(empName(r.employee_id)) + ' · ') + esc(LKIND[r.kind]) + ' ' + esc(rangeText(r.from, r.to)) + '</b>' +
      '<small>' + (mine ? 'beantragt ' + esc(stamp(r.created_at)) : 'beantragt ' + esc(stamp(r.created_at))) + cnt +
      (r.note ? ' · „' + esc(r.note) + '“' : '') + (r.decision_note ? ' · Chef: „' + esc(r.decision_note) + '“' : '') + '</small></span>' + chip +
      (mine && r.status === 'pending' ? '<button class="btn sm" data-lcancel="' + r.id + '">Zurückziehen</button>' : '') + '</div>';
  }).join('');
}
/* Dienstplan der Kollegen: Tage antippen, darunter wer an dem Tag im Dienst ist */
function teamPlanHtml(d, t) {
  var P = mapBy(d.plan || [], 'day'), TP = {}, W = {}, i, k;
  (t.plan || []).forEach(function (p) { TP[p.e + '|' + p.day] = p; });
  (t.worked || []).forEach(function (x) { W[x.e + '|' + x.day] = x; });
  var any = false, chips = '';
  for (i = 0; i < 21; i++) {
    k = addDays(t.today, i);
    var p = P[k], on = k === t.sel, hol = isHoliday(k), mw = W[t.me + '|' + k];
    if (mw) p = { code: mw.kind, von: mw.von };
    chips += '<button class="tday' + (on ? ' on' : '') + (p ? ' p-' + p.code : '') + (hol ? ' hol' : '') + '" data-tday="' + k + '" aria-pressed="' + on + '">' +
      '<small>' + (i === 0 ? 'Heute' : i === 1 ? 'Morgen' : WD[dateObj(k).getDay()] + ' ' + fmtDM(k)) + '</small>' +
      '<b>' + (p ? esc(p.code === 'w' ? (p.von || 'Dienst') : PNAME[p.code]) : '–') + '</b></button>';
  }
  var day = t.sel, dl = day === t.today ? 'Heute' : day === addDays(t.today, 1) ? 'Morgen' : WDL[dateObj(day).getDay()] + ', ' + fmtDM(day);
  var body = (t.groups || []).map(function (g) {
    var on = [], off = { f: [], u: [], za: [] };
    g.members.forEach(function (id) {
      var pe = t.people[id]; if (!pe) return;
      var p = TP[id + '|' + day], w = W[id + '|' + day];
      if (w && w.kind !== 'w') { if (off[w.kind]) off[w.kind].push(pe.name); return; }
      if ((p && p.code === 'w') || w) on.push({ id: id, pe: pe, von: (p && p.code === 'w' && p.von) || (w && w.von) || '', note: p && p.note, w: w });
      else if (p && off[p.code]) off[p.code].push(pe.name);
    });
    if (on.length || off.f.length || off.u.length || off.za.length) any = true;
    on.sort(function (a, b) { return (a.von || '99').localeCompare(b.von || '99') || a.pe.name.localeCompare(b.pe.name); });
    var h = (t.groups.length > 1 ? '<h3>' + esc(g.name) + '</h3>' : '');
    h += on.length ? '<ul class="tlist">' + on.map(function (x) {
      var me = x.id === t.me, sub = x.w ? (x.w.bis ? 'war da ' + x.w.von + '–' + x.w.bis : 'da seit ' + x.w.von) : '';
      return '<li' + (me ? ' class="me"' : '') + ' style="--pc:' + planColor({ color: x.pe.color }, x.pe.ci) + '"><span class="tt">' + esc(x.von || '–') + '</span>' +
        '<span class="tn">' + esc(x.pe.name) + (me ? ' <small>(du)</small>' : '') + (x.note ? ' <small>· ' + esc(x.note) + '</small>' : '') + '</span>' +
        (sub ? '<small class="tw">' + esc(sub) + '</small>' : '') + '</li>';
    }).join('') + '</ul>' : '<p class="small muted">Niemand eingeteilt.</p>';
    var offt = [['f', 'Frei'], ['u', 'Urlaub'], ['za', 'Guttag']].filter(function (o) { return off[o[0]].length; })
      .map(function (o) { return '<b>' + o[1] + ':</b> ' + esc(off[o[0]].join(', ')); }).join(' · ');
    return h + (offt ? '<p class="small muted toff">' + offt + '</p>' : '');
  }).join('');
  if (!any) body = '<p class="small muted">Für diesen Tag ist noch nichts geplant.</p>';
  return '<section class="panel teamplan noprint"><h2>Dienstplan' + infoI('e_plan') + '</h2><div class="pstrip tstrip">' + chips + '</div>' +
    '<h3 class="tdl">' + esc(dl) + (isHoliday(day) ? ' · ' + esc(isHoliday(day)) : '') + '</h3>' + body + '</section>';
}
function empExtrasHtml(d) {
  var h = st.team ? teamPlanHtml(d, st.team) : nextPlanHtml(d);
  h += '<div class="row noprint empacts"><button class="btn" data-act="leave-req">Urlaub beantragen</button><button class="btn" data-act="wish-req">Dienstplanwunsch</button><button class="btn" data-act="sick-add">Krankmeldung schicken</button></div>';
  var lr = (d.leave_requests || []).filter(function (r) { return r.status === 'pending' || r.to >= d.today; });
  if (lr.length) h += '<section class="panel noprint"><h2>Meine Urlaubsanträge' + infoI('e_leave') + '</h2><div class="list">' + leaveReqHtml(lr, true) + '</div></section>';
  var wl = d.wishes || [];
  if (wl.length) h += '<section class="panel noprint"><h2>Meine Dienstplanwünsche' + infoI('e_wish') + '</h2><div class="list">' + wishListHtml(wl, true) + '</div></section>';
  return h;
}
function confirmPanel(d, c) {
  if (c.phase !== 'past') return '';
  var last = ymd(st.y, st.m, daysIn(st.y, st.m));
  if (mapBy(d.editable)[last]) return '';
  var cf = d.confirm, mn = MON[st.m - 1] + ' ' + st.y;
  if (cf && !cf.changed) return '<section class="panel confirmbox ok"><p><span class="chip ok">Bestätigt</span> Du hast die Liste für ' + esc(mn) + ' am ' + esc(stamp(cf.at)) + ' bestätigt.</p></section>';
  return '<section class="panel confirmbox noprint"><h2>Monat bestätigen' + infoI('confirm') + '</h2><p>' +
    (cf ? 'Nach deiner Bestätigung wurde noch etwas geändert. Bitte nochmal kontrollieren und bestätigen.' : 'Bitte kontrolliere die Liste oben. Stimmt alles, bestätige sie mit einem Tipp. Fehlt etwas, stell zuerst einen Nachtrag.') +
    '</p><button class="btn primary" data-act="confirm-month">Stunden für ' + esc(mn) + ' bestätigen</button></section>';
}
function confirmMonth() {
  var d = st.month;
  var c = calcMonth(d.entries, d, st.y, st.m), mn = MON[st.m - 1] + ' ' + st.y;
  confirmDlg('Stunden bestätigen?', 'Ich bestätige, dass meine Liste für ' + mn + ' stimmt: ' + plural(c.workDays, 'Arbeitstag', 'Arbeitstage') + ', ' + fmtH(c.total) + ' h gesamt.', 'Bestätigen', function () {
    rpc('emp_confirm_month', { p_token: st.emp.token, p_year: st.y, p_month: st.m }).then(function (r) {
      if (!r.ok) { toast(r.error); return; } toast('Danke, bestätigt'); loadEmpMonth();
    }).catch(handleErr);
  });
}

function leaveReqDlg() {
  var d = st.month, L = d.leave || {}, td = d.today, timer = null, seq = 0, lastKey = null;
  openDlg('<form id="lrform" class="stack" novalidate><h2>Urlaub beantragen</h2>' +
    '<div class="leavemini"><span>Urlaub übrig<b>' + esc(daysText(L.u_left || 0)) + '</b></span><span>Guttage übrig<b>' + esc(daysText(L.za_left || 0)) + '</b></span></div>' +
    '<p class="lbl">Was' + infoI('e_leave') + '</p><div class="seg"><label><input type="radio" name="lk" value="u" checked><span>Urlaub</span></label><label><input type="radio" name="lk" value="za"><span>Zeitausgleich</span></label></div>' +
    '<div class="two fields"><label class="lbl">Erster Tag<input type="date" id="lr-from" min="' + td + '" value="' + td + '"></label><label class="lbl">Letzter Tag<input type="date" id="lr-to" min="' + td + '" value="' + td + '"></label></div>' +
    '<p class="small" id="lr-prev" aria-live="polite"></p>' +
    '<label class="lbl">Notiz für den Chef (freiwillig)<textarea id="lr-note" maxlength="300" placeholder="z. B. Familienfeier"></textarea></label><p class="err" id="lr-err"></p>' +
    '<div class="row"><button type="button" class="btn grow" data-d="no">Abbrechen</button><button class="btn primary grow" id="lr-ok">Antrag senden</button></div></form>');
  var f = document.getElementById('lrform'), fr = document.getElementById('lr-from'), to = document.getElementById('lr-to'), prev = document.getElementById('lr-prev'), err = document.getElementById('lr-err');
  function kind() { return f.elements.lk.value; }
  function preview() {
    if (to.value && fr.value && to.value < fr.value) to.value = fr.value;
    to.min = fr.value || td;
    var key = kind() + fr.value + to.value;
    if (key === lastKey) return;
    lastKey = key; clearTimeout(timer); var my = ++seq;
    if (!fr.value || !to.value) { prev.textContent = ''; return; }
    prev.style.minHeight = prev.offsetHeight + 'px'; prev.textContent = 'Wird berechnet …';
    timer = setTimeout(function () {
      rpc('emp_leave_preview', { p_token: st.emp.token, p_kind: kind(), p_from: fr.value, p_to: to.value }).then(function (r) {
        if (my !== seq) return;
        if (!r.ok) { prev.innerHTML = '<span class="err">' + esc(r.error) + '</span>'; return; }
        var w = kind() === 'u' ? 'Urlaubstag' : 'Guttag', ws = kind() === 'u' ? 'Urlaubstage' : 'Guttage';
        prev.innerHTML = 'Zählt als <b>' + esc(fmtDays(r.counted)) + ' ' + (+r.counted === 1 ? w : ws) + '</b>' +
          (r.days > r.counted ? ' (Feiertage, laut Dienstplan freie Tage und Tage über deinem Wochen-Zyklus zählen nicht)' : '') +
          '. Danach übrig' + (+r.left_before !== +(kind() === 'u' ? L.u_left : L.za_left) ? ' (Stand ' + esc(to.value.split('-').reverse().join('.')) + ', anderes Urlaubsjahr)' : '') + ': <b class="' + (r.left_after < 0 ? 'neg' : '') + '">' + esc(daysText(r.left_after)) + '</b>.';
      }).catch(function (x) { if (my === seq) prev.textContent = x.message; });
    }, 350);
  }
  f.addEventListener('change', preview); fr.addEventListener('input', preview); to.addEventListener('input', preview); preview();
  dlg.onclick = function (ev) { if (ev.target.closest('[data-d=no]')) closeDlg(); };
  f.onsubmit = function (ev) {
    ev.preventDefault(); err.textContent = '';
    if (!fr.value || !to.value) { err.textContent = 'Bitte ersten und letzten Tag wählen.'; return; }
    var b = document.getElementById('lr-ok'); b.disabled = true;
    rpc('emp_leave_request', { p_token: st.emp.token, p_kind: kind(), p_from: fr.value, p_to: to.value, p_note: document.getElementById('lr-note').value.trim() }).then(function (r) {
      if (!r.ok) { b.disabled = false; err.textContent = r.error; return; }
      closeDlg(); toast('Antrag an den Chef gesendet'); loadEmpMonth();
    }).catch(function (x) { b.disabled = false; if (x.message === 'not_logged_in') { closeDlg(); handleErr(x); } else err.textContent = x.message; });
  };
}

function wishDlg() {
  var td = st.month.today;
  openDlg('<form id="wform" class="stack" novalidate><h2>Dienstplanwunsch</h2>' +
    '<p class="small muted">Für Tage, an denen du frei brauchst oder nur zu bestimmten Zeiten kannst. Der Chef sieht den Wunsch im Dienstplan. Für Urlaub bitte „Urlaub beantragen“.' + infoI('e_wish') + '</p>' +
    '<div class="seg wseg">' + [['frei', 'Frei'], ['spaeter', 'Später anfangen'], ['frueher', 'Früher gehen'], ['sonst', 'Sonstiges']].map(function (o, i) {
      return '<label><input type="radio" name="wk" value="' + o[0] + '"' + (i ? '' : ' checked') + '><span>' + o[1] + '</span></label>';
    }).join('') + '</div>' +
    '<div class="two fields"><label class="lbl">Erster Tag<input type="date" id="w-from" min="' + td + '" value="' + td + '"></label><label class="lbl">Letzter Tag<input type="date" id="w-to" min="' + td + '" value="' + td + '"></label></div>' +
    '<div class="lbl" id="w-vonbox">Frühestens ab' + timeSel('w-von', '', 'Frühestens ab') + '</div>' +
    '<div class="lbl" id="w-bisbox">Höchstens bis' + timeSel('w-bis', '', 'Höchstens bis') + '</div>' +
    '<div id="w-wdbox"><p class="lbl">Nur an diesen Wochentagen (freiwillig, leer = alle Tage)</p><div class="wdays">' +
      WDS.map(function (n, i) { return '<label><input type="checkbox" name="wd" value="' + (i + 1) + '"><span>' + n + '</span></label>'; }).join('') + '</div></div>' +
    '<label class="lbl" id="w-notelbl">Notiz für den Chef (freiwillig)<textarea id="w-note" maxlength="300" placeholder="z. B. Uni, Kinderbetreuung"></textarea></label><p class="err" id="w-err"></p>' +
    '<div class="row"><button type="button" class="btn grow" data-d="no">Abbrechen</button><button class="btn primary grow" id="w-ok">Wunsch senden</button></div></form>');
  var f = document.getElementById('wform'), fr = document.getElementById('w-from'), to = document.getElementById('w-to'), err = document.getElementById('w-err');
  function upd() {
    var k = f.elements.wk.value;
    document.getElementById('w-vonbox').hidden = k !== 'spaeter';
    document.getElementById('w-bisbox').hidden = k !== 'frueher';
    document.getElementById('w-notelbl').firstChild.nodeValue = k === 'sonst' ? 'Was wünschst du dir?' : 'Notiz für den Chef (freiwillig)';
    if (fr.value && to.value < fr.value) to.value = fr.value;
    to.min = fr.value || td;
  }
  f.addEventListener('change', upd); fr.addEventListener('input', upd); upd();
  dlg.onclick = function (ev) { if (ev.target.closest('[data-d=no]')) closeDlg(); };
  f.onsubmit = function (ev) {
    ev.preventDefault(); err.textContent = '';
    var k = f.elements.wk.value, wd = [].map.call(f.querySelectorAll('[name=wd]:checked'), function (x) { return +x.value; });
    if (!fr.value || !to.value) { err.textContent = 'Bitte ersten und letzten Tag wählen.'; return; }
    var von = k === 'spaeter' ? timeVal(document.getElementById('w-von')) : '', bis = k === 'frueher' ? timeVal(document.getElementById('w-bis')) : '';
    if (k === 'spaeter' && !von) { err.textContent = 'Bitte angeben, ab wann du frühestens anfangen kannst.'; return; }
    if (k === 'frueher' && !bis) { err.textContent = 'Bitte angeben, bis wann du höchstens bleiben kannst.'; return; }
    var b = document.getElementById('w-ok'); b.disabled = true;
    rpc('emp_wish_add', { p_token: st.emp.token, p_kind: k, p_from: fr.value, p_to: to.value, p_von: von || null, p_bis: bis || null,
      p_weekdays: wd.length ? wd : null, p_note: document.getElementById('w-note').value.trim() }).then(function (r) {
      if (!r.ok) { b.disabled = false; err.textContent = r.error; return; }
      closeDlg(); toast('Wunsch an den Chef gesendet'); loadEmpMonth();
    }).catch(function (x) { b.disabled = false; if (x.message === 'not_logged_in') { closeDlg(); handleErr(x); } else err.textContent = x.message; });
  };
}

/* Krankmeldung: Foto wird im Handy verkleinert (höchstens 1600 Pixel, JPEG), PDF bis 3 MB unverändert */
function readAsB64(file) {
  return new Promise(function (res, rej) {
    var r = new FileReader(); r.onload = function () { res(String(r.result).split(',')[1]); }; r.onerror = function () { rej(new Error('Die Datei konnte nicht gelesen werden.')); }; r.readAsDataURL(file);
  });
}
function prepSickFile(file) {
  if (!file) return Promise.reject(new Error('Bitte ein Foto aufnehmen oder auswählen.'));
  if (file.type === 'application/pdf') {
    if (file.size > 3e6) return Promise.reject(new Error('Die PDF-Datei ist zu groß (höchstens 3 MB).'));
    return readAsB64(file).then(function (b) { return { mime: 'application/pdf', b64: b }; });
  }
  if (!/^image\//.test(file.type)) return Promise.reject(new Error('Bitte ein Foto oder eine PDF-Datei wählen.'));
  return new Promise(function (res, rej) {
    var url = URL.createObjectURL(file), img = new Image();
    img.onload = function () {
      var s = Math.min(1, 1600 / Math.max(img.naturalWidth, img.naturalHeight)), c = document.createElement('canvas');
      c.width = Math.max(1, Math.round(img.naturalWidth * s)); c.height = Math.max(1, Math.round(img.naturalHeight * s));
      var g = c.getContext('2d'); g.fillStyle = '#fff'; g.fillRect(0, 0, c.width, c.height); g.drawImage(img, 0, 0, c.width, c.height);
      URL.revokeObjectURL(url);
      res({ mime: 'image/jpeg', b64: c.toDataURL('image/jpeg', 0.8).split(',')[1], preview: c.toDataURL('image/jpeg', 0.5) });
    };
    img.onerror = function () { URL.revokeObjectURL(url); rej(new Error('Dieses Bild kann nicht geöffnet werden. Bitte ein anderes Foto wählen.')); };
    img.src = url;
  });
}
function sickDlg(day) {
  var d = st.month, td = d.today, picked = null;
  var mine = (d.sick_notes || []).slice().reverse();
  openDlg('<form id="skform" class="stack" novalidate><h2>Krankmeldung schicken</h2>' +
    '<p class="small muted">Foto der Krankmeldung (oder PDF). Sie geht direkt an den Chef. Bitte so fotografieren, dass alles gut lesbar ist.</p>' +
    '<div class="two fields"><label class="lbl">Erster Krankenstandstag' + infoI('sick') + '<input type="date" id="sk-day" value="' + esc(day || td) + '" max="' + addDays(td, 30) + '"></label>' +
    '<label class="lbl">Krank bis (voraussichtlich)<input type="date" id="sk-to" value="' + esc(day || td) + '" min="' + esc(day || td) + '"></label></div>' +
    '<p class="small muted" id="sk-info">Die Tage werden gleich als KR in deinen Dienstplan und deine Stundenliste eingetragen.</p>' +
    '<label class="btn filebtn"><input type="file" id="sk-file" accept="image/*,application/pdf" hidden>Foto aufnehmen oder auswählen</label>' +
    '<div id="sk-prev" class="skprev"></div><p class="err" id="sk-err"></p>' +
    '<div class="row"><button type="button" class="btn grow" data-d="no">Abbrechen</button><button class="btn primary grow" id="sk-ok" disabled>Senden</button></div>' +
    (mine.length ? '<h3 class="sub">Schon geschickt</h3><div class="list">' + mine.map(function (s) {
      return '<div><span class="name"><b>' + esc(fmtDay(s.day)) + '</b><small>gesendet ' + esc(stamp(s.created_at)) + ' · ' + (s.seen ? 'vom Chef angesehen' : 'noch nicht angesehen') + '</small></span>' +
        '<span class="row"><button type="button" class="btn sm" data-skview="' + s.id + '">Ansehen</button>' +
        (s.seen ? '' : '<button type="button" class="btn sm danger" data-skdel="' + s.id + '">Löschen</button>') + '</span></div>';
    }).join('') + '</div>' : '') + '</form>');
  var inp = document.getElementById('sk-file'), pv = document.getElementById('sk-prev'), err = document.getElementById('sk-err'), ok = document.getElementById('sk-ok');
  var skd = document.getElementById('sk-day'), skt = document.getElementById('sk-to');
  function skUpd() {
    if (skd.value && (!skt.value || skt.value < skd.value)) skt.value = skd.value;
    skt.min = skd.value; skt.max = skd.value ? addDays(skd.value, 41) : '';
    var n = skd.value && skt.value ? Math.round((dateObj(skt.value) - dateObj(skd.value)) / 864e5) + 1 : 1;
    document.getElementById('sk-info').textContent = (n > 1 ? n + ' Kalendertage werden' : 'Der Tag wird') + ' gleich als KR in deinen Dienstplan und deine Stundenliste eingetragen' +
      (n > 1 ? ' (pro Woche so viele Tage wie laut deinem Arbeitszyklus, der Rest wird FREI; Feiertage und laut Plan freie Tage bleiben).' : '.') + ' Tage, an denen du schon gearbeitet hast, bleiben unverändert.';
  }
  skd.addEventListener('input', skUpd); skt.addEventListener('input', skUpd); skd.addEventListener('change', skUpd); skt.addEventListener('change', skUpd); skUpd();
  inp.onchange = function () {
    err.textContent = ''; ok.disabled = true; picked = null; pv.innerHTML = '<p class="small muted">Wird vorbereitet …</p>';
    prepSickFile(inp.files[0]).then(function (r) {
      picked = r; ok.disabled = false;
      pv.innerHTML = r.preview ? '<img src="' + r.preview + '" alt="Vorschau der Krankmeldung">' : '<p class="small"><span class="chip">PDF</span> ' + esc(inp.files[0].name) + '</p>';
    }).catch(function (x) { pv.innerHTML = ''; err.textContent = x.message; });
  };
  dlg.onclick = function (ev) {
    if (ev.target.closest('[data-d=no]')) { closeDlg(); return; }
    var sv = ev.target.closest('[data-skview]');
    if (sv) { sickView(sv.getAttribute('data-skview'), function () { sickDlg(day); }); return; }
    var del = ev.target.closest('[data-skdel]');
    if (del) {
      del.disabled = true;
      rpc('emp_sick_note_delete', { p_token: st.emp.token, p_id: del.getAttribute('data-skdel') }).then(function (r) {
        if (!r.ok) { toast(r.error); del.disabled = false; return; }
        toast('Gelöscht'); closeDlg(); loadEmpMonth();
      }).catch(handleErr);
    }
  };
  document.getElementById('skform').onsubmit = function (ev) {
    ev.preventDefault(); if (!picked) { err.textContent = 'Bitte zuerst ein Foto wählen.'; return; }
    ok.disabled = true; ok.textContent = 'Wird gesendet …';
    rpc('emp_sick_note_add', { p_token: st.emp.token, p_day: skd.value, p_mime: picked.mime, p_data: picked.b64, p_to: skt.value || skd.value }).then(function (r) {
      if (!r.ok) { ok.disabled = false; ok.textContent = 'Senden'; err.textContent = r.error; return; }
      closeDlg(); toast('Krankmeldung an den Chef gesendet' + (r.count ? ', ' + r.count + ' × KR eingetragen' : '') + (r.free ? ', ' + r.free + ' × FREI' : '')); loadEmpMonth();
    }).catch(function (x) { ok.disabled = false; ok.textContent = 'Senden'; if (x.message === 'not_logged_in') { closeDlg(); handleErr(x); } else err.textContent = x.message; });
  };
}
var CLIP_SVG = '<svg viewBox="0 0 16 16" aria-hidden="true"><path d="M10.5 4.5 5.8 9.2a1.4 1.4 0 0 0 2 2l5-5a2.8 2.8 0 0 0-4-4l-5.2 5.2a4.2 4.2 0 0 0 6 6L13.5 9" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round"/></svg>';

/* ================================================================ Push-Benachrichtigungen
   Das Gerät meldet sich beim Push-Dienst des Browsers an; die Adresse samt Schlüsseln liegt in push_subs.
   Abmelden aus der App löscht nur die Zuordnung in der Datenbank. Die Erlaubnis im Browser bleibt, damit nach dem
   nächsten Anmelden (auch einer anderen Person auf diesem Handy) das Gerät automatisch wieder zugeordnet wird. */
function pushState() {
  var ios = /iP(hone|ad|od)/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
  var home = (window.matchMedia && matchMedia('(display-mode: standalone)').matches) || navigator.standalone === true;
  if (!('serviceWorker' in navigator) || !('PushManager' in window) || !('Notification' in window) || !window.isSecureContext)
    return ios && !home ? 'ios-home' : 'unsupported';
  if (Notification.permission === 'denied') return 'denied';
  return 'ok';
}
function pushAllowed() { return !(st.emp && st.emp.tablet) && !(st.chef && LS.get('device')) && (st.emp || st.chef); }
function pushSub() { return navigator.serviceWorker.ready.then(function (reg) { return reg.pushManager.getSubscription(); }); }
function b64uBytes(b64) {
  var s = b64.replace(/-/g, '+').replace(/_/g, '/'); while (s.length % 4) s += '=';
  var bin = atob(s), out = new Uint8Array(bin.length); for (var i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i); return out;
}
function bytesB64u(buf) {
  var b = new Uint8Array(buf), s = ''; for (var i = 0; i < b.length; i++) s += String.fromCharCode(b[i]);
  return btoa(s).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}
function pushSave(sub) {
  var j = sub.toJSON(), a = { p_endpoint: j.endpoint, p_p256dh: j.keys.p256dh, p_auth: j.keys.auth };
  var call = st.emp && !st.emp.tablet ? rpc('emp_push_subscribe', Object.assign({ p_token: st.emp.token }, a)) : st.chef ? rpc('chef_push_subscribe', a) : Promise.reject(new Error('Bitte zuerst anmelden.'));
  return call.then(function (r) { if (r && r.ok === false) throw new Error(r.error); });
}
function pushEnable() {
  return Notification.requestPermission().then(function (p) {
    if (p !== 'granted') throw new Error('Benachrichtigungen wurden nicht erlaubt. Erlauben kann man sie in den Einstellungen des Handys bei „Stundenliste“.');
    return rpc('push_public_key');
  }).then(function (key) {
    if (!key) throw new Error('Benachrichtigungen werden gerade noch eingerichtet. Bitte in ein paar Minuten nochmal versuchen.');
    return navigator.serviceWorker.ready.then(function (reg) {
      return reg.pushManager.getSubscription().then(function (old) {
        // passt die vorhandene Anmeldung nicht mehr zum Schlüssel, neu anmelden
        if (old && old.options && old.options.applicationServerKey && bytesB64u(old.options.applicationServerKey) !== key) return old.unsubscribe().then(function () { return null; });
        return old;
      }).then(function (old) { return old || reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: b64uBytes(key) }); });
    });
  }).then(pushSave);
}
function pushDisable() {
  return pushSub().then(function (sub) {
    if (!sub) return;
    var ep = sub.endpoint;
    return sub.unsubscribe().catch(function () {}).then(function () { return rpc('push_unsubscribe', { p_endpoint: ep }).catch(function () {}); });
  });
}
// beim Abmelden: dieses Gerät bekommt keine Nachrichten mehr für die bisherige Person
function pushDetach() {
  if (pushState() !== 'ok') return;
  pushSub().then(function (sub) { if (sub) rpc('push_unsubscribe', { p_endpoint: sub.endpoint }).catch(function () {}); }).catch(function () {});
}
// nach dem Anmelden: ist das Gerät schon angemeldet, gehört es ab jetzt dieser Person
function pushResync() {
  if (!pushAllowed()) return;
  if (pushState() !== 'ok' || Notification.permission !== 'granted') { welcome(); return; }
  pushSub().then(function (sub) { if (sub) pushSave(sub).catch(function () {}); else welcome(); }).catch(function () {});
}
/* Nach dem Anmelden einmal nachfragen, solange auf diesem Gerät keine Benachrichtigungen eingeschaltet sind.
   „Später“ fragt nach 3 Tagen wieder, „Nicht mehr fragen“ nie wieder (umstellbar im Menü bzw. in den Einstellungen). */
function pushNudgeKey() { return 'pushAsk:' + (st.chef ? 'c:' + st.chef.email : st.emp ? 'e:' + st.emp.username : ''); }
function pushNudge() {
  if (pushState() !== 'ok') return;
  var k = pushNudgeKey(), until = LS.get(k);
  if (until === 'never' || (until && Date.now() < +until)) return;
  setTimeout(function () {
    if (dlg.open || !pushAllowed() || pushNudgeKey() !== k) return;
    var where = st.chef ? '<b>Einstellungen → Benachrichtigungen</b>' : 'oben rechts unter <b>Menü</b>';
    openDlg('<div class="stack"><h2>Benachrichtigungen</h2>' +
      '<div id="pushbox"></div>' +
      '<p class="small muted">Das geht auch später jederzeit ' + where + '.</p>' +
      '<div class="row"><button class="btn grow" data-n="later">Später</button><button class="btn quiet grow" data-n="never">Nicht mehr fragen</button></div></div>');
    var box = document.getElementById('pushbox');
    fillPushBox(box);
    var inner = box.onclick;
    box.onclick = function (ev) {
      inner(ev);
      var b = ev.target.closest('[data-push="on"]');
      if (b) var t = setInterval(function () { if (!dlg.open) return clearInterval(t); if (box.querySelector('[data-push="test"]')) { clearInterval(t); LS.set(k, null); closeDlg(); } }, 300);
    };
    dlg.onclick = function (ev) {
      var b = ev.target.closest('[data-n]'); if (!b) return;
      LS.set(k, b.getAttribute('data-n') === 'never' ? 'never' : String(Date.now() + 3 * 864e5));
      closeDlg();
    };
  }, 1200);
}
var PUSH_WHAT_EMP = 'Du bekommst eine Nachricht, wenn der Chef über deinen Nachtrag entschieden hat, und am Morgen eine Erinnerung, wenn für gestern noch etwas fehlt (bis 10 Uhr kannst du es selbst eintragen).';
var PUSH_WHAT_CHEF = 'Du bekommst eine Nachricht bei jedem neuen Nachtrag und (als Superadmin) wenn ein neues Chef-Konto auf Freigabe wartet.';
function fillPushBox(box) {
  if (!box) return;
  var what = st.chef ? PUSH_WHAT_CHEF : PUSH_WHAT_EMP, s = pushState();
  function show(h) { box.innerHTML = h; }
  if (!pushAllowed()) { show('<p class="small muted">Auf dem Betriebs-Tablet gibt es keine persönlichen Benachrichtigungen.</p>'); return; }
  if (s === 'ios-home') { show('<p class="small">Am iPhone gehen Benachrichtigungen nur, wenn die Stundenliste auf dem <b>Home-Bildschirm</b> liegt: in Safari unten auf <b>Teilen</b> → <b>„Zum Home-Bildschirm“</b>, dann die App von dort öffnen und hier einschalten.</p>'); return; }
  if (s === 'unsupported') { show('<p class="small muted">Dieser Browser unterstützt keine Benachrichtigungen.</p>'); return; }
  if (s === 'denied') { show('<p class="small">Benachrichtigungen sind für die Stundenliste <b>blockiert</b>. Erlauben kann man sie in den Einstellungen des Handys (bzw. des Browsers) bei „Stundenliste“.</p>'); return; }
  pushSub().then(function (sub) {
    var on = !!sub && Notification.permission === 'granted';
    show((on ? '<p class="small"><span class="chip ok">An</span> Benachrichtigungen sind auf diesem Gerät eingeschaltet.</p>' : '<p class="small muted">' + what + '</p>') +
      '<p class="err" data-push-err></p><div class="row">' +
      (on ? '<button type="button" class="btn sm" data-push="test">Test senden</button><button type="button" class="btn sm" data-push="off">Ausschalten</button>'
          : '<button type="button" class="btn primary" data-push="on">Benachrichtigungen einschalten</button>') + '</div>');
    if (on) pushSave(sub).catch(function () {});
  }).catch(function (e) { show('<p class="err">' + esc(e.message) + '</p>'); });
  box.onclick = function (ev) {
    var b = ev.target.closest('[data-push]'); if (!b) return;
    var a = b.getAttribute('data-push'), err = box.querySelector('[data-push-err]');
    if (a === 'off') {
      b.parentNode.outerHTML = '<div class="pushwarn"><p class="small"><b>Wirklich ausschalten?</b> Dann bekommst du auf diesem Gerät keine Push-Nachrichten mehr, ' +
        (st.chef ? 'z. B. zu neuen Nachträgen, Urlaubsanträgen und Krankmeldungen.' : 'z. B. keine Erinnerung bei fehlenden Einträgen, keine Antwort auf Nachträge und Urlaubsanträge und keinen neuen Dienstplan.') +
        '</p><div class="row"><button type="button" class="btn sm" data-push="keep">Abbrechen</button><button type="button" class="btn sm danger" data-push="off2">Ja, ausschalten</button></div></div>';
      return;
    }
    if (a === 'keep') { fillPushBox(box); return; }
    if (a === 'off2') a = 'off';
    b.disabled = true; if (err) err.textContent = '';
    var p = a === 'on' ? pushEnable().then(function () { toast('Benachrichtigungen eingeschaltet'); })
          : a === 'off' ? pushDisable().then(function () { toast('Benachrichtigungen ausgeschaltet'); })
          : (st.chef ? rpc('chef_push_test') : rpc('emp_push_test', { p_token: st.emp.token })).then(function (r) {
              if (r && r.ok === false) throw new Error(r.error); toast('Test gesendet, kommt in wenigen Sekunden');
            });
    p.then(function () { fillPushBox(box); fillPushInfo(document.getElementById('pushinfo')); }).catch(function (e) { b.disabled = false; if (err) err.textContent = e.message; else toast(e.message); });
  };
}
function fillPushInfo(el) {
  if (!el) return;
  rpc('chef_push_info').then(function (i) {
    if (!i) return;
    var hours = [6, 7, 8, 9].map(function (h) { return '<option value="' + h + '"' + (h === i.reminder_hour ? ' selected' : '') + '>' + h + ':00 Uhr</option>'; }).join('');
    el.innerHTML = (i.ready ? '' : '<div class="notice"><span>Die Benachrichtigungen sind in Supabase noch <b>nicht fertig eingerichtet</b> (Edge Function „push“ fehlt oder läuft nicht). Siehe ANLEITUNG.md, Abschnitt „Push-Benachrichtigungen“.</span></div>') +
      '<p class="small">Eingeschaltet bei <b>' + i.employees + '</b> ' + (i.employees === 1 ? 'Mitarbeiter' : 'Mitarbeitern') + ' und <b>' + i.chefs + '</b> ' + (i.chefs === 1 ? 'Chef' : 'Chefs') +
      ' · gesendet (24 h): ' + i.sent_24h + (i.waiting ? ' · wartend: ' + i.waiting : '') + (i.failed ? ' · <span class="err">nicht zustellbar: ' + i.failed + '</span>' : '') + '</p>' +
      '<label class="lbl">Morgen-Erinnerung an Mitarbeiter um' + infoI('push_hour') + '<select id="push-hour">' + hours + '</select></label>';
    var sel = document.getElementById('push-hour');
    sel.onchange = function () { rpc('chef_push_hour', { p_hour: +sel.value }).then(function (r) { toast(r.ok ? 'Gespeichert' : r.error); }).catch(function (e) { toast(e.message); }); };
  }).catch(function () {});
}

/* ================================================================ App auf den Home-Bildschirm
   Beim ersten Anmelden am Handy (im Browser, nicht schon als App geöffnet) kommt eine bebilderte Anleitung.
   Erst wenn die App installiert ist oder die Anleitung weggeklickt wurde, folgt die Frage nach Benachrichtigungen. */
var installEvt = null;
window.addEventListener('beforeinstallprompt', function (e) { e.preventDefault(); installEvt = e; });
window.addEventListener('appinstalled', function () { installEvt = null; LS.set('installAsk', 'never'); });
function isStandalone() { return (window.matchMedia && matchMedia('(display-mode: standalone)').matches) || navigator.standalone === true; }
function devKind() {
  var ua = navigator.userAgent;
  if (/iP(hone|ad|od)/.test(ua) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1)) return 'ios';
  if (/Android/i.test(ua)) return 'android';
  return 'desktop';
}
function welcome() {
  if (!pushAllowed()) return;
  var k = devKind(), until = LS.get('installAsk');
  if (k !== 'desktop' && !isStandalone() && until !== 'never' && !(until && Date.now() < +until)) {
    setTimeout(function () { if (!dlg.open && pushAllowed()) installGuide(true); }, 1200);
    return;
  }
  pushNudge();
}
/* kleine Zeichnungen der Handy-Bildschirme; die Stelle zum Tippen ist grün umkreist */
var G_HL = '#628854';
function gSvg(inner, h) { return '<svg class="gimg" viewBox="0 0 260 ' + (h || 120) + '" role="img" aria-hidden="true">' + inner + '</svg>'; }
function gTap(x, y, r) { return '<circle cx="' + x + '" cy="' + y + '" r="' + (r || 17) + '" fill="none" stroke="' + G_HL + '" stroke-width="3"><animate attributeName="r" values="' + (r || 17) + ';' + ((r || 17) + 5) + ';' + (r || 17) + '" dur="1.6s" repeatCount="indefinite"/></circle>'; }
function gRow(y, icon, text, hl) {
  return '<rect x="20" y="' + y + '" width="220" height="30" rx="8" fill="' + (hl ? '#e9f0e3' : '#f2f2ee') + '"' + (hl ? ' stroke="' + G_HL + '" stroke-width="2.5"' : '') + '/>' +
    '<text x="34" y="' + (y + 20) + '" font-size="13" fill="#1c2620" font-weight="' + (hl ? 700 : 400) + '">' + text + '</text>' + icon(214, y + 15);
}
function gIcoPlus(x, y) { return '<rect x="' + (x - 8) + '" y="' + (y - 8) + '" width="16" height="16" rx="4" fill="none" stroke="#1c2620" stroke-width="1.6"/><path d="M' + x + ' ' + (y - 4) + 'v8M' + (x - 4) + ' ' + y + 'h8" stroke="#1c2620" stroke-width="1.6"/>'; }
function gIcoCopy(x, y) { return '<rect x="' + (x - 6) + '" y="' + (y - 8) + '" width="12" height="14" rx="2" fill="none" stroke="#5f6b63" stroke-width="1.4"/>'; }
function gIcoBook(x, y) { return '<path d="M' + (x - 8) + ' ' + (y - 6) + 'h16v12h-16z" fill="none" stroke="#5f6b63" stroke-width="1.4"/>'; }
function gIcoPhone(x, y) { return '<rect x="' + (x - 5) + '" y="' + (y - 8) + '" width="10" height="16" rx="2" fill="none" stroke="#1c2620" stroke-width="1.6"/>'; }
function gShare(x, y, c) { c = c || '#2f6fdb'; return '<path d="M' + (x - 7) + ' ' + (y - 2) + 'v10h14v-10" fill="none" stroke="' + c + '" stroke-width="1.8"/><path d="M' + x + ' ' + (y + 3) + 'v-14M' + (x - 4) + ' ' + (y - 7) + 'l4-4 4 4" fill="none" stroke="' + c + '" stroke-width="1.8"/>'; }
function gHome() {
  var h = '<rect x="0" y="0" width="260" height="132" rx="14" fill="#cfe0ea"/>', cols = ['#f0a35e', '#6bb0e6', '#8ccf7e', '#e57b7b', '#b39ddb', '#f3d36b', '#7fc7c0'];
  for (var i = 0; i < 8; i++) {
    var x = 22 + (i % 4) * 58, y = 12 + Math.floor(i / 4) * 54;
    if (i === 5) h += '<image href="icons/icon-192.png" x="' + x + '" y="' + y + '" width="40" height="40"/><text x="' + (x + 20) + '" y="' + (y + 52) + '" font-size="9" text-anchor="middle" fill="#1c2620" font-weight="700">Stundenliste</text>' + gTapBox(x - 10, y - 6, 60, 66);
    else h += '<rect x="' + x + '" y="' + y + '" width="40" height="40" rx="10" fill="' + cols[i % cols.length] + '" opacity=".75"/>';
  }
  return gSvg(h, 132);
}
function gTapBox(x, y, w, h) { return '<rect x="' + x + '" y="' + y + '" width="' + w + '" height="' + h + '" rx="' + Math.min(h / 2, 14) + '" fill="none" stroke="' + G_HL + '" stroke-width="3"><animate attributeName="stroke-opacity" values="1;.35;1" dur="1.6s" repeatCount="indefinite"/></rect>'; }
function gStep(n, text, img) { return '<li class="gstep"><span class="gnum">' + n + '</span><div><p>' + text + '</p>' + (img || '') + '</div></li>'; }
function guideIos() {
  var bar = '<rect x="0" y="0" width="260" height="120" rx="14" fill="#f2f2ee"/><text x="130" y="42" font-size="12" text-anchor="middle" fill="#5f6b63">Stundenliste in Safari</text>' +
    '<rect x="0" y="70" width="260" height="50" rx="0" fill="#ffffff"/><rect x="12" y="78" width="236" height="30" rx="15" fill="#ececea"/>' +
    '<text x="108" y="98" font-size="11" text-anchor="middle" fill="#1c2620">ninostursa.github.io</text>' +
    '<text x="28" y="98" font-size="14" fill="#2f6fdb">‹</text>' + gShare(196, 92) + gTap(196, 92) +
    '<text x="228" y="97" font-size="14" fill="#2f6fdb" text-anchor="middle">···</text>';
  var sheet = '<rect x="0" y="0" width="260" height="128" rx="14" fill="#ffffff" stroke="#dcdfd6"/>' +
    gRow(8, gIcoCopy, 'Kopieren') + gRow(46, gIcoPlus, 'Zum Home-Bildschirm', true) + gRow(84, gIcoBook, 'Zur Leseliste hinzufügen');
  var add = '<rect x="0" y="0" width="260" height="110" rx="14" fill="#ffffff" stroke="#dcdfd6"/>' +
    '<text x="16" y="28" font-size="12" fill="#2f6fdb">Abbrechen</text>' +
    '<text x="240" y="28" font-size="12" fill="#2f6fdb" text-anchor="end" font-weight="700">Hinzufügen</text>' + gTapBox(164, 10, 86, 26) +
    '<image href="icons/icon-192.png" x="16" y="48" width="44" height="44"/><rect x="72" y="56" width="170" height="28" rx="6" fill="#f2f2ee"/><text x="80" y="75" font-size="13" fill="#1c2620">Stundenliste</text>';
  return '<ol class="guide">' +
    gStep(1, 'Diese Seite in <b>Safari</b> öffnen und unten auf <b>Teilen</b> tippen (Viereck mit Pfeil nach oben). Bei neuem iOS zuerst auf <b>···</b> tippen, dann auf <b>Teilen</b>.', gSvg(bar)) +
    gStep(2, 'Etwas nach unten wischen und <b>„Zum Home-Bildschirm“</b> antippen.', gSvg(sheet, 128)) +
    gStep(3, 'Oben rechts auf <b>„Hinzufügen“</b> tippen. Gibt es den Schalter „Als Web-App öffnen“, eingeschaltet lassen.', gSvg(add, 110)) +
    gStep(4, 'Ab jetzt die Stundenliste immer über das neue <b>Symbol am Home-Bildschirm</b> öffnen. Dort einmal anmelden, dann gehen auch Benachrichtigungen.', gHome()) +
    '</ol>';
}
function guideAndroid() {
  var bar = '<rect x="0" y="0" width="260" height="120" rx="14" fill="#f2f2ee"/><rect x="0" y="0" width="260" height="46" rx="0" fill="#ffffff"/>' +
    '<rect x="12" y="9" width="200" height="28" rx="14" fill="#ececea"/><text x="112" y="28" font-size="11" text-anchor="middle" fill="#1c2620">ninostursa.github.io</text>' +
    '<circle cx="238" cy="16" r="2.2" fill="#1c2620"/><circle cx="238" cy="23" r="2.2" fill="#1c2620"/><circle cx="238" cy="30" r="2.2" fill="#1c2620"/>' + gTap(238, 23) +
    '<text x="130" y="88" font-size="12" text-anchor="middle" fill="#5f6b63">Stundenliste in Chrome</text>';
  var menu = '<rect x="0" y="0" width="260" height="128" rx="14" fill="#ffffff" stroke="#dcdfd6"/>' +
    gRow(8, gIcoBook, 'Lesezeichen') + gRow(46, gIcoPhone, 'Zum Startbildschirm hinzuf.', true) + gRow(84, gIcoCopy, 'Teilen …');
  var ok = '<rect x="0" y="0" width="260" height="110" rx="14" fill="#ffffff" stroke="#dcdfd6"/><text x="20" y="30" font-size="13" fill="#1c2620" font-weight="700">App installieren?</text>' +
    '<image href="icons/icon-192.png" x="20" y="42" width="32" height="32"/><text x="62" y="63" font-size="12" fill="#1c2620">Stundenliste</text>' +
    '<text x="150" y="96" font-size="12" fill="#5f6b63" text-anchor="middle">Abbrechen</text><text x="216" y="96" font-size="12" fill="#2f6fdb" text-anchor="middle" font-weight="700">Installieren</text>' + gTapBox(176, 78, 80, 26);
  return '<ol class="guide">' +
    gStep(1, 'In <b>Chrome</b> oben rechts auf die <b>drei Punkte ⋮</b> tippen.', gSvg(bar)) +
    gStep(2, '<b>„Zum Startbildschirm hinzufügen“</b> oder <b>„App installieren“</b> antippen.', gSvg(menu, 128)) +
    gStep(3, 'Mit <b>„Installieren“</b> bzw. <b>„Hinzufügen“</b> bestätigen.', gSvg(ok, 110)) +
    gStep(4, 'Ab jetzt die Stundenliste immer über das neue <b>Symbol</b> öffnen.', gHome()) +
    '</ol>';
}
function installGuide(auto) {
  var k = devKind(), done = isStandalone();
  var body = done ? '<p><span class="chip ok">Erledigt</span> Die Stundenliste ist auf diesem Gerät schon als App geöffnet.</p>'
    : k === 'ios' ? guideIos()
    : k === 'android' ? (installEvt ? '<p>Mit einem Tipp als App installieren, dann liegt die Stundenliste wie jede andere App am Handy:</p><button type="button" class="btn primary" data-g="install">App installieren</button><p class="small muted">Klappt es nicht, so geht es von Hand:</p>' : '') + guideAndroid()
    : '<p>Am Computer reicht ein Lesezeichen. Am Handy die Stundenliste öffnen, dann erscheint hier die passende Anleitung (iPhone oder Android).</p>';
  openDlg('<div class="stack"><h2>Stundenliste aufs Handy</h2>' + (done ? '' : '<p class="small muted">Einmal einrichten, dann ist die Stundenliste mit einem Tipp offen, ohne Browser und Adresse. Am iPhone gehen Benachrichtigungen nur so.</p>') + body +
    (auto ? '<div class="row"><button class="btn primary grow" data-g="later">Später</button><button class="btn quiet grow" data-g="never">Schon erledigt</button></div><p class="small muted center">Die Anleitung gibt es jederzeit wieder ' + (st.chef ? 'unter Einstellungen' : 'oben rechts unter Menü') + '.</p>'
          : '<button class="btn" data-g="close">Schließen</button>') + '</div>');
  dlg.onclick = function (ev) {
    var b = ev.target.closest('[data-g]'); if (!b) return; var g = b.getAttribute('data-g');
    if (g === 'install' && installEvt) {
      var e = installEvt; installEvt = null; e.prompt();
      e.userChoice.then(function (c) { if (c && c.outcome === 'accepted') { LS.set('installAsk', 'never'); closeDlg(); toast('Die Stundenliste ist jetzt am Startbildschirm.'); } else installGuide(auto); });
      return;
    }
    if (g === 'later') LS.set('installAsk', String(Date.now() + 3 * 864e5));
    if (g === 'never') LS.set('installAsk', 'never');
    closeDlg();
    if (auto && g === 'never') pushNudge();
  };
}

function empMenu() {
  openDlg('<div class="stack"><h2>' + esc(st.emp.name) + '</h2><p class="muted small">Benutzername: ' + esc(st.emp.username) + '</p>' +
    '<div class="pushsec"><p class="lbl">Benachrichtigungen' + infoI('push') + '</p><div id="pushbox"></div></div>' +
    '<div class="menusec">' + (devKind() !== 'desktop' && !isStandalone() ? '<button class="btn" data-d="install">App aufs Handy legen</button>' : '') + '<button class="btn" data-d="help">Hilfe zu allen Feldern</button><button class="btn primary" data-d="out">Abmelden</button><button class="btn quiet" data-d="no">Schließen</button></div></div>');
  fillPushBox(document.getElementById('pushbox'));
  dlg.onclick = function (ev) {
    var b = ev.target.closest('[data-d]'); if (!b) return; var d = b.getAttribute('data-d');
    if (d === 'no') closeDlg();
    else if (d === 'out') confirmDlg('Wirklich abmelden?', 'Zum nächsten Eintragen musst du dich wieder mit Benutzername und PIN anmelden.', 'Abmelden', function () { empSignedOut('Abgemeldet'); });
    else if (d === 'install') installGuide(false);
    else if (d === 'help') { openDlg('<div class="stack helpdlg"><h2>Hilfe</h2>' + helpHtml(false) + '<button class="btn" data-d="no">Schließen</button></div>'); }
  };
}
/* Tablet: nach kurzer Zeit ohne Eingabe abmelden */
var idleT;
function armIdle() {
  clearTimeout(idleT);
  if (st.emp && st.emp.tablet) idleT = setTimeout(function () { if (st.emp && st.emp.tablet) empSignedOut(); }, TABLET_IDLE_MS);
  // Chef am Betriebs-Tablet: nach 5 Minuten ohne Eingabe abmelden
  else if (st.chef && LS.get('device')) idleT = setTimeout(function () { if (st.chef && LS.get('device')) { closeDlg(); chefLogout(); } }, 5 * 60 * 1000);
}
['pointerdown', 'keydown', 'input'].forEach(function (n) { document.addEventListener(n, armIdle, true); });

/* ================================================================ Chef: Anmeldung */
function viewChefLogin() {
  var mode = st.chefMode || 'in';
  var t = { in: 'Anmeldung für Chefs', up: 'Chef-Konto anlegen', reset: 'Passwort zurücksetzen' }[mode];
  return '<section class="panel card-login"><form id="cheflogin" class="stack" novalidate>' + brand() + '<h2>' + t + '</h2>' +
    (mode === 'up' ? '<p class="muted small">Das erste Chef-Konto ist sofort aktiv und wird Superadmin. Jedes weitere muss ein Superadmin freigeben.</p>' : '') +
    '<label class="lbl">E-Mail<input type="email" id="chef-email" autocomplete="email" autocapitalize="none" value="' + esc(LS.get('chefEmail') || '') + '"></label>' +
    (mode !== 'reset' ? '<label class="lbl">Passwort' + (mode === 'up' ? ' (mindestens 8 Zeichen)' : '') + '<input type="password" id="chef-pw" autocomplete="' + (mode === 'up' ? 'new-password' : 'current-password') + '"></label>' : '') +
    '<p class="err" id="chef-err"></p>' +
    '<button class="btn primary">' + { in: 'Anmelden', up: 'Konto anlegen', reset: 'Link senden' }[mode] + '</button>' +
    '<div class="row between small">' +
      (mode !== 'in' ? '<button type="button" class="btn quiet sm" data-act="chefmode-in">Zur Anmeldung</button>' : '<button type="button" class="btn quiet sm" data-act="chefmode-up">Konto anlegen</button><button type="button" class="btn quiet sm" data-act="chefmode-reset">Passwort vergessen?</button>') +
    '</div></form></section><p class="center"><button class="btn quiet sm" data-act="to-login">Zurück zur Mitarbeiter-Anmeldung</button></p>';
}
function chefLoginSubmit() {
  var mode = st.chefMode || 'in', email = document.getElementById('chef-email').value.trim(), pwEl = document.getElementById('chef-pw'), pw = pwEl ? pwEl.value : '';
  var err = document.getElementById('chef-err'), btn = document.querySelector('#cheflogin .primary');
  if (!/^\S+@\S+\.\S+$/.test(email)) { err.textContent = 'Bitte eine gültige E-Mail eingeben.'; return; }
  if (mode === 'up' && pw.length < 8) { err.textContent = 'Das Passwort muss mindestens 8 Zeichen haben.'; return; }
  LS.set('chefEmail', email); btn.disabled = true; err.textContent = '';
  var back = location.origin + location.pathname;
  var p = mode === 'in' ? sb.auth.signInWithPassword({ email: email, password: pw })
    : mode === 'up' ? sb.auth.signUp({ email: email, password: pw, options: { emailRedirectTo: back } })
    : sb.auth.resetPasswordForEmail(email, { redirectTo: back });
  p.then(function (r) {
    btn.disabled = false;
    if (r.error) { err.textContent = errText(r.error); return; }
    if (mode === 'reset') { toast('Falls es das Konto gibt, kommt gleich eine E-Mail mit einem Link.'); st.chefMode = 'in'; render(); return; }
    if (mode === 'up' && !r.data.session) {
      openDlg('<div class="stack"><h2>Fast geschafft</h2><p>Wir haben eine E-Mail an <b>' + esc(email) + '</b> geschickt. Bitte den Link darin anklicken und danach hier anmelden.</p><button class="btn primary" data-d="no">OK</button></div>');
      dlg.onclick = function (ev) { if (ev.target.closest('[data-d]')) closeDlg(); };
      st.chefMode = 'in'; render(); return;
    }
    chefEnter();
  }, function (x) { btn.disabled = false; err.textContent = errText(x); });
}
function chefEnter() {
  return rpc('chef_status').then(function (s) {
    if (!s.signed_in) { go('chef-login'); return; }
    st.chef = { email: s.email, admin: !!s.admin };
    if (!s.approved) { go('chef-wait'); return; }
    if (st.emp) { st.emp = null; }
    thisMonth(); st.tab = st.tab || 'todo'; go('chef'); loadOverview(); armIdle(); pushResync();
  }).catch(function (e) { toast(e.message); go('chef-login'); });
}
function viewChefWait() {
  return '<section class="panel card-login stack">' + brand() + '<h2>Konto wartet auf Freigabe</h2><p>Das Chef-Konto <b>' + esc(st.chef && st.chef.email) + '</b> ist angelegt. Ein Superadmin muss es noch freigeben (Einstellungen → Chefs).</p>' +
    '<div class="row"><button class="btn primary grow" data-act="chef-recheck">Nochmal prüfen</button><button class="btn grow" data-act="chef-logout">Abmelden</button></div></section>';
}
function chefLogout() { clearDrafts(); pushDetach(); sb.auth.signOut().finally(function () { st.chef = null; st.ov = null; go(LS.get('device') ? 'tablet' : 'login'); }); }

/* ================================================================ Chef: Dashboard */
function loadOverview() {
  return rpc('chef_overview', { p_year: st.y, p_month: st.m }).then(function (d) {
    st.ov = d; if (st.view === 'chef') render();
  }).catch(function (e) { toast(e.message); });
}
function empById(id) { var l = st.ov ? st.ov.employees : []; for (var i = 0; i < l.length; i++) if (l[i].id === id) return l[i]; return null; }
function empName(id) { var e = empById(id); return e ? e.name : '?'; }
function sums(d) {
  var by = {}, s = {};
  d.entries.forEach(function (x) { (by[x.employee_id] = by[x.employee_id] || []).push(x); });
  d.employees.forEach(function (e) { if (by[e.id]) s[e.id] = calcMonth(by[e.id], e, st.y, st.m); });
  return s;
}
function hasMonth(c) { return c && (c.workDays || c.open || c.ks || c.u || c.za); }
function cycleText(e) {
  if (!e || !e.days_per_week || !e.hours_per_week) return 'Kein Arbeitszyklus hinterlegt';
  var t = e.days_per_week + ' Tage / ' + fmtNum(e.hours_per_week) + ' h pro Woche (' + fmtH(Math.round(e.hours_per_week * 60 / e.days_per_week)) + ' h pro Tag)';
  if (e.alt_months && e.alt_months.length) t += ', in ' + monthsText(e.alt_months) + ': ' + e.alt_days + ' Tage / ' + fmtNum(e.alt_hours) + ' h (' + fmtH(Math.round(e.alt_hours * 60 / e.alt_days)) + ' h pro Tag)';
  return t;
}
// [11,12,1,2,3] -> "Nov–Mär"; zusammenhängende Monate (auch über den Jahreswechsel) werden zusammengefasst
function monthsText(ms) {
  var on = {}; ms.forEach(function (x) { on[x] = 1; });
  var start = 1; for (var i = 1; i <= 12; i++) if (on[i] && !on[i === 1 ? 12 : i - 1]) { start = i; break; }
  var parts2 = [], run = [];
  for (var j = 0; j < 12; j++) {
    var mo = ((start - 1 + j) % 12) + 1;
    if (on[mo]) run.push(mo); else if (run.length) { parts2.push(run); run = []; }
  }
  if (run.length) parts2.push(run);
  function sh(x) { return MON[x - 1].slice(0, 3); }
  return parts2.map(function (r) { return r.length === 1 ? sh(r[0]) : sh(r[0]) + '–' + sh(r[r.length - 1]); }).join(', ');
}
function altFields(p, e) {
  var on = !!(e && e.alt_months && e.alt_months.length), ms = on ? e.alt_months : [11, 12, 1, 2, 3];
  return '<label class="check"><input type="checkbox" id="' + p + '-alt"' + (on ? ' checked' : '') + '> Wechselsystem: in bestimmten Monaten ein anderer Zyklus' + infoI('alt') + '</label>' +
    '<div id="' + p + '-altbox" class="stack altbox"' + (on ? '' : ' hidden') + '><div class="months">' + MON.map(function (n, i) {
      return '<label><input type="checkbox" name="' + p + '-m" value="' + (i + 1) + '"' + (ms.indexOf(i + 1) >= 0 ? ' checked' : '') + '><span>' + n.slice(0, 3) + '</span></label>';
    }).join('') + '</div>' +
    '<div class="two fields"><label class="lbl">Arbeitstage pro Woche in diesen Monaten<input type="number" id="' + p + '-adays" min="1" max="7" step="1" inputmode="numeric" value="' + (on ? e.alt_days : 4) + '"></label>' +
    '<label class="lbl">Stunden pro Woche in diesen Monaten<input type="number" id="' + p + '-ahours" min="1" max="80" step="0.5" inputmode="decimal" value="' + (on ? +e.alt_hours : 32) + '"></label></div>' +
    '<p class="small muted">In den nicht angehakten Monaten gilt der Zyklus oben.</p></div>';
}
function readAlt(p) {
  if (!document.getElementById(p + '-alt').checked) return { months: [] };
  var ms = Array.prototype.map.call(document.querySelectorAll('input[name=' + p + '-m]:checked'), function (x) { return +x.value; });
  var d = num(document.getElementById(p + '-adays').value), h = num(document.getElementById(p + '-ahours').value);
  if (!ms.length) return { error: 'Wechselsystem: Bitte mindestens einen Monat anhaken.' };
  if (ms.length === 12) return { error: 'Wechselsystem: Mindestens ein Monat muss beim Grundzyklus bleiben.' };
  if (!(d >= 1 && d <= 7) || !(h >= 1 && h <= 80)) return { error: 'Wechselsystem: Arbeitstage 1 bis 7, Stunden 1 bis 80.' };
  return { months: ms, days: d, hours: h };
}
document.addEventListener('change', function (ev) {
  var m = /^(add|ed)-alt$/.exec(ev.target.id || '');
  if (m) document.getElementById(m[1] + '-altbox').hidden = !ev.target.checked;
});
function fmtNum(v) { return (+v).toLocaleString('de-AT', { maximumFractionDigits: 2 }); }
function todoCount(d) {
  return d.pending.length + d.open_shifts.length + d.employees.filter(function (e) { return e.locked; }).length + d.leave_pending.length + (d.wish_pending || []).length + d.sick_new.length +
    (d.is_admin ? d.chefs.filter(function (c) { return !c.approved; }).length : 0);
}
function backupAge(d) {
  if (!d.last_backup || !d.last_backup.at) return Infinity;
  return (Date.now() - new Date(d.last_backup.at).getTime()) / 864e5;
}

function viewChef() {
  var d = st.ov;
  var h = '<header class="top noprint"><div class="who">' + LOGO_SM + '<h1>' + (st.sheetEmp ? esc(empName(st.sheetEmp)) : 'Chef-Bereich') + '</h1></div>' +
    '<div class="row"><button class="btn sm" data-act="refresh">Aktualisieren</button><button class="btn sm primary" data-act="chef-logout">Abmelden</button></div></header>';
  if (!d) return h + spinner();
  if (st.sheetEmp) return h + chefSheet();
  var n = todoCount(d);
  var tabs = [['todo', 'Zu erledigen', n], ['plan', 'Dienstplan'], ['month', 'Monat'], ['people', 'Mitarbeiter'], ['settings', 'Einstellungen'], ['help', 'Hilfe']];
  h += '<nav class="tabs noprint" role="tablist">' + tabs.map(function (t) {
    return '<button class="tab" role="tab" data-tab="' + t[0] + '" aria-selected="' + (st.tab === t[0]) + '">' + t[1] + (t[2] ? ' <span class="badge">' + t[2] + '</span>' : '') + '</button>';
  }).join('') + '</nav>';
  if (d.is_admin && !d.backup_month_done) h += '<div class="notice noprint"><span><b>Sicherung für ' + MON[+d.today.slice(5, 7) - 1] + ' fehlt noch.</b> Superadmins werden daran erinnert, bis jemand gesichert hat.</span><button class="btn sm" data-act="backup">Jetzt sichern</button></div>';
  else if (backupAge(d) > 31) h += '<div class="notice noprint"><span>' + (d.last_backup ? 'Die letzte Sicherung ist über einen Monat alt.' : 'Es gibt noch keine Sicherung.') + '</span><button class="btn sm" data-act="backup">Jetzt sichern</button></div>';
  if (st.tab === 'todo') h += chefTodo(d);
  else if (st.tab === 'plan') h += chefPlan();
  else if (st.tab === 'month') h += chefMonth(d);
  else if (st.tab === 'people') h += chefPeople(d);
  else if (st.tab === 'help') h += '<p class="muted">Erklärungen zu allen Feldern. Dieselben Texte erscheinen beim grauen i-Symbol neben den Feldern.</p>' + helpHtml(true);
  else h += chefSettings(d);
  return h;
}

function chefTodo(d) {
  var lockedEmps = d.employees.filter(function (e) { return e.locked; }), waitingChefs = d.is_admin ? d.chefs.filter(function (c) { return !c.approved; }) : [];
  var h = '<div class="kpis"><div class="kpi' + (d.pending.length ? ' alert' : '') + '"><b>' + d.pending.length + '</b><span>Nachträge zur Freigabe</span></div>' +
    '<div class="kpi' + (d.leave_pending.length ? ' alert' : '') + '"><b>' + d.leave_pending.length + '</b><span>Urlaubsanträge</span></div>' +
    '<div class="kpi' + (d.open_shifts.length ? ' alert' : '') + '"><b>' + d.open_shifts.length + '</b><span>Dienste ohne Ende</span></div>' +
    '<div class="kpi"><b>' + d.employees.filter(function (e) { return e.active; }).length + '</b><span>aktive Mitarbeiter</span></div></div>';
  h += todayPanel(d) + sickPanel(d);

  h += '<section class="panel"><h2>Nachträge zur Freigabe' + infoI('t_nachtraege') + '</h2>';
  if (!d.pending.length) h += '<p class="muted">Keine offenen Anträge.</p>';
  if (d.pending.length > 1) h += '<div class="row noprint" style="justify-content:flex-end;margin-bottom:8px"><button class="btn sm primary" data-approveall="1">Alle ' + d.pending.length + ' freigeben</button></div>';
  if (d.pending.length) h += '<div>' + d.pending.map(function (r) {
    var cur = r.current;
    return '<div class="req"><div class="what"><b>' + esc(empName(r.employee_id)) + ' · ' + esc(fmtDayLong(r.date)) + '</b>' +
      '<span class="cmp">' + (cur ? '<s>' + esc(entryText(cur)) + '</s> → ' : '') + '<b>' + esc(entryText(r)) + '</b></span>' +
      (r.note ? '<span class="note">„' + esc(r.note) + '“</span>' : '') +
      '<span class="small muted">beantragt am ' + esc(stamp(r.created_at)) + '</span></div>' +
      '<div class="acts"><button class="btn sm danger" data-reject="' + r.id + '">Ablehnen</button><button class="btn sm primary" data-approve="' + r.id + '">Freigeben</button></div></div>';
  }).join('') + '</div>';
  h += '</section>';
  h += leavePendingPanel(d) + wishPanel(d);

  h += '<section class="panel"><h2>Dienste ohne Ende' + infoI('t_offen') + '</h2><p class="muted small">Beginn ist eingetragen, das Ende fehlt und der Tag ist schon gesperrt. Antippen zum Ergänzen.</p>';
  if (!d.open_shifts.length) h += '<p class="muted">Alles vollständig.</p>';
  else h += '<div class="list">' + d.open_shifts.map(function (o) {
    return '<div><span class="name"><b>' + esc(empName(o.employee_id)) + '</b><small>' + esc(fmtDayLong(o.date)) + ' · Beginn ' + esc(o.von) + '</small></span>' +
      '<button class="btn sm primary" data-fix="' + o.employee_id + '|' + o.date + '">Ende eintragen</button></div>';
  }).join('') + '</div>';
  h += '</section>';

  if (lockedEmps.length) h += '<section class="panel"><h2>Gesperrte Konten' + infoI('t_gesperrt') + '</h2><p class="muted small">Zu viele falsche Anmeldeversuche. Wenn es wirklich die Person selbst war (z. B. vertippt), die Sperre aufheben. Sonst lieber nachfragen.</p><div class="list">' +
    lockedEmps.map(function (e) { return '<div><span class="name"><b>' + esc(e.name) + '</b><small>' + esc(e.username) + '</small></span><button class="btn sm primary" data-unlock="' + e.id + '">Sperre aufheben</button></div>'; }).join('') + '</div></section>';
  if (waitingChefs.length) h += '<section class="panel"><h2>Neue Chef-Konten' + infoI('t_chefs') + '</h2><div class="list">' +
    waitingChefs.map(function (c) { return '<div><span class="name"><b>' + esc(c.email) + '</b></span><button class="btn sm danger" data-chefdel="' + c.user_id + '">Ablehnen</button><button class="btn sm primary" data-chefok="' + c.user_id + '">Freigeben</button></div>'; }).join('') + '</div></section>';

  if (d.leave_recent.length) h += '<section class="panel"><h3>Urlaub zuletzt entschieden</h3><div class="list">' + leaveReqHtml(d.leave_recent, false) + '</div></section>';
  if (d.recent_decisions.length) h += '<section class="panel"><h3>Zuletzt entschieden</h3><div class="list">' + d.recent_decisions.slice(0, 8).map(function (r) {
    return '<div><span class="name">' + esc(empName(r.employee_id)) + ' · ' + esc(fmtDay(r.date)) + '<small>' + esc(entryText(r)) + ' · ' + esc(r.decided_by || '') + ', ' + esc(stamp(r.decided_at)) + '</small></span>' +
      '<span class="chip ' + (r.status === 'approved' ? 'ok' : 'bad') + '">' + (r.status === 'approved' ? 'freigegeben' : 'abgelehnt') + '</span></div>';
  }).join('') + '</div></section>';
  return h;
}

function chefMonth(d) {
  var S = sums(d), tot = 0, q = st.q.toLowerCase();
  var emps = d.employees.filter(function (e) { return (e.active || hasMonth(S[e.id])) && (!q || e.name.toLowerCase().indexOf(q) >= 0); });
  var h = '<div class="row between monthbar">' + monthNav() + '<input type="search" id="search" class="grow noprint" style="max-width:260px" placeholder="Mitarbeiter suchen" aria-label="Mitarbeiter suchen" value="' + esc(st.q) + '"></div>';
  h += '<div class="tablewrap"><table class="clickrows"><thead><tr><th>Mitarbeiter</th><th class="num">Arbeitstage' + infoI('m_arbeitstage') + '</th><th class="num">Arbeits&shy;stunden' + infoI('m_stunden') + '</th><th class="num">Feiertage gearb.' + infoI('feiertage') + '</th><th class="num">KR' + infoI('ks') + '</th><th class="num">Urlaub' + infoI('urlaub') + '</th><th class="num">ZA' + infoI('za') + '</th><th class="num">Ist' + infoI('ist') + '</th><th class="num">Soll' + infoI('soll') + '</th><th class="num">Differenz' + infoI('differenz') + '</th><th class="num">Überstd.-Konto' + infoI('ot') + '</th><th>Bestätigt' + infoI('m_best') + '</th><th class="noprint">Letzter Eintrag' + infoI('m_letzter') + '</th></tr></thead><tbody>';
  if (!emps.length) h += '<tr><td colspan="13" class="muted">Keine Mitarbeiter.</td></tr>';
  var CF = d.confirms || {};
  var cur = false;
  function dh(cnt, min) { return cnt ? cnt + ' <span class="small muted">(' + fmtH(min) + ')</span>' : '–'; }
  emps.forEach(function (e) {
    var s = S[e.id] || calcMonth([], e, st.y, st.m); tot += s.total; if (s.phase === 'current') cur = true;
    h += '<tr data-sheet="' + e.id + '" tabindex="0" role="button"><td><b>' + esc(e.name) + '</b>' + (s.open ? ' <span class="chip open">' + s.open + ' offen</span>' : '') + (!e.active ? ' <span class="chip">inaktiv</span>' : '') +
      (s.noCycle && (s.ks || s.u) ? ' <span class="chip bad">kein Zyklus</span>' : '') + '</td>' +
      '<td class="num">' + s.workDays + '</td><td class="num">' + fmtH(s.workMin) + '</td><td class="num">' + dh(s.holDays, s.holMin) + '</td><td class="num">' + dh(s.ks, s.ksMin) + '</td><td class="num">' + dh(s.u, s.uMin) + '</td><td class="num">' + dh(s.za, s.zaMin) + '</td><td class="num"><b>' + fmtH(s.total) + '</b></td>' +
      '<td class="num">' + (s.noCycle ? '–' : fmtH(s.soll)) + '</td><td class="num ' + (s.noCycle ? '' : diffCls(s.diff)) + '">' + (s.noCycle || s.phase === 'future' ? '–' : fmtSigned(s.diff) + (s.phase === 'current' ? '*' : '')) + '</td>' +
      '<td class="num ' + (s.ot && !s.ot.no_cycle ? diffCls(s.ot.balance_min) : '') + '">' + (s.ot && !s.ot.no_cycle ? fmtSigned(s.ot.balance_min) : '–') + '</td>' +
      '<td class="small">' + (CF[e.id] ? (CF[e.id].changed ? '<span class="chip pending" title="Nach der Bestätigung wurde etwas geändert">geändert</span>' : '<span class="chip ok" title="' + esc(stamp(CF[e.id].at)) + '">✓ ' + esc(stamp(CF[e.id].at).slice(0, 6)) + '</span>') : '<span class="muted">–</span>') + '</td>' +
      '<td class="noprint small muted">' + (e.last_entry ? esc(fmtDay(e.last_entry)) : '–') + '</td></tr>';
  });
  h += '</tbody><tfoot><tr><td colspan="7">Alle zusammen</td><td class="num big">' + fmtH(tot) + ' h</td><td colspan="4"></td><td class="noprint"></td></tr></tfoot></table></div>';
  h += '<p class="muted small noprint">Soll: Wochenstunden × Kalendertage ÷ 7, Feiertage senken das Soll nicht. ' + (cur ? '* Im laufenden Monat: Differenz bis heute. ' : '') + 'Überstunden-Konto: Stand am Monatsende (bzw. heute) inklusive Buchungen.</p>';
  h += '<p class="muted small noprint">In Klammern die Stunden. KR, Urlaub und Zeitausgleich (ZA) mit gutgeschriebenen Stunden laut Arbeitszyklus (höchstens so viele Tage pro Woche wie im Zyklus).</p>';
  h += '<p class="muted small noprint">Zeile antippen für die Tagesliste. Dort kann der Chef jeden Tag ändern, auch gesperrte.</p>';
  h += '<div class="row noprint"><button class="btn primary" data-act="xlsx">Excel für die Lohnverrechnung</button><button class="btn" data-act="csv">CSV-Datei</button><button class="btn" data-act="print">Drucken</button></div>';
  h += '<p class="muted small noprint">Die Excel-Datei hat drei Blätter: eine Zeile pro Person mit allen Summen (inklusive Sonntags-, Feiertags- und Nachtstunden), alle Einträge einzeln und eine Kalenderansicht.' + infoI('export') + '</p>';
  return h;
}

function chefSheet() {
  var d = st.ov, id = st.sheetEmp, e = empById(id);
  var ents = d.entries.filter(function (x) { return x.employee_id === id; });
  var reqs = d.pending.filter(function (r) { return r.employee_id === id; });
  var h = '<div class="row between noprint"><button class="btn" data-act="sheet-back">‹ Zur Übersicht</button>' + monthNav() + '</div>';
  h += '<p class="printonly"><b>' + esc(e ? e.name : '') + '</b></p>';
  h += '<p class="muted small">' + esc(cycleText(e)) + '</p>';
  var SK = {}; (d.sick_notes || []).forEach(function (x) { if (x.employee_id === id) (SK[x.day] = SK[x.day] || []).push(x); });
  h += sheetTable(ents, reqs, 'chef', d.today, [], calcMonth(ents, e, st.y, st.m), { sick: SK });
  var cf = (d.confirms || {})[id];
  h += '<p class="small">' + (cf ? (cf.changed ? '<span class="chip pending">Bestätigt am ' + esc(stamp(cf.at)) + ', danach geändert</span>' : '<span class="chip ok">Vom Mitarbeiter bestätigt am ' + esc(stamp(cf.at)) + '</span>') : '<span class="muted">Vom Mitarbeiter noch nicht bestätigt.</span>') + '</p>';
  h += '<div class="legend noprint"><span><i style="background:var(--holiday)"></i>Feiertag</span><span><span class="chip pending">Nachtrag offen</span> wartet auf Freigabe (Reiter „Zu erledigen“)</span></div>';
  h += '<div class="row noprint"><button class="btn" data-act="print">Diese Liste drucken</button></div>';
  h += '<div class="printonly sign" style="display:none"><span>Name: ' + esc(e ? e.name : '') + '</span><span>Unterschrift</span></div>';
  return h;
}
function chefDay(empId, date) {
  var E = mapBy(st.ov.entries.filter(function (x) { return x.employee_id === empId; }));
  dayDlg({ date: date, entry: E[date], mode: 'chef', who: empName(empId), done: loadOverview,
    save: function (c) { return rpc('chef_save_entry', { p_emp: empId, p_date: date, p_kind: c.kind, p_von: c.von, p_bis: c.bis, p_pause: c.pause }); },
    saveRange: function (kind, to) { return rpc('chef_plan_set_range', { p_emp: empId, p_from: date, p_to: to, p_code: kind }); },
    history: function () { return rpc('chef_history', { p_emp: empId, p_date: date }); } });
}
function fixOpenShift(empId, date) {
  // Offener Dienst kann in einem anderen Monat liegen: Eintrag aus open_shifts nehmen
  var o = st.ov.open_shifts.filter(function (x) { return x.employee_id === empId && x.date === date; })[0];
  dayDlg({ date: date, entry: { kind: 'w', von: o.von, bis: null, pause: 0 }, mode: 'chef', who: empName(empId), done: loadOverview,
    save: function (c) { return rpc('chef_save_entry', { p_emp: empId, p_date: date, p_kind: c.kind, p_von: c.von, p_bis: c.bis, p_pause: c.pause }); },
    history: function () { return rpc('chef_history', { p_emp: empId, p_date: date }); } });
}
function decide(id, approve) {
  var r = st.ov.pending.filter(function (x) { return x.id === id; })[0]; if (!r) return;
  openDlg('<form class="stack" id="decform"><h2>' + (approve ? 'Nachtrag freigeben' : 'Nachtrag ablehnen') + '</h2>' +
    '<p><b>' + esc(empName(r.employee_id)) + '</b>, ' + esc(fmtDayLong(r.date)) + '<br>' + esc(entryText(r)) + '</p>' +
    '<label class="lbl">Notiz an den Mitarbeiter (freiwillig)<textarea id="dec-note" maxlength="300"></textarea></label><p class="err" id="dec-err"></p>' +
    '<div class="row"><button type="button" class="btn grow" data-d="no">Abbrechen</button><button class="btn grow ' + (approve ? 'primary' : 'danger') + '">' + (approve ? 'Freigeben' : 'Ablehnen') + '</button></div></form>');
  dlg.onclick = function (ev) { if (ev.target.closest('[data-d=no]')) closeDlg(); };
  document.getElementById('decform').onsubmit = function (ev) {
    ev.preventDefault();
    rpc('chef_decide', { p_id: id, p_approve: approve, p_note: document.getElementById('dec-note').value }).then(function (res) {
      if (!res.ok) { document.getElementById('dec-err').textContent = res.error; return; }
      closeDlg(); toast(res.warning || (approve ? 'Freigegeben' : 'Abgelehnt')); loadOverview();
    }).catch(function (x) { document.getElementById('dec-err').textContent = x.message; });
  };
}

function decideAll() {
  var list = (st.ov.pending || []).slice(); if (!list.length) return;
  var names = {}; list.forEach(function (r) { names[empName(r.employee_id)] = (names[empName(r.employee_id)] || 0) + 1; });
  openDlg('<form class="stack" id="decallform"><h2>Alle ' + list.length + ' Nachträge freigeben?</h2>' +
    '<p class="small">' + Object.keys(names).map(function (n) { return esc(n) + (names[n] > 1 ? ' (' + names[n] + ')' : ''); }).join(', ') + '</p>' +
    '<p class="small muted">Alle Angaben werden so in die Stundenlisten übernommen, wie die Mitarbeiter sie eingetragen haben. Einzelne vorher ablehnen, wenn etwas nicht stimmt.</p>' +
    '<label class="lbl">Notiz an alle (freiwillig)<textarea id="decall-note" maxlength="300"></textarea></label><p class="err" id="decall-err"></p>' +
    '<div class="row"><button type="button" class="btn grow" data-d="no">Abbrechen</button><button class="btn grow primary" id="decall-go">Alle freigeben</button></div></form>');
  dlg.onclick = function (ev) { if (ev.target.closest('[data-d=no]')) closeDlg(); };
  document.getElementById('decallform').onsubmit = function (ev) {
    ev.preventDefault();
    var btn = document.getElementById('decall-go'), note = document.getElementById('decall-note').value, ok = 0, warns = [], errs = [], i = 0;
    btn.disabled = true;
    (function next() {
      if (i >= list.length) {
        closeDlg(); loadOverview();
        var msg = ok + (ok === 1 ? ' Nachtrag freigegeben' : ' Nachträge freigegeben');
        if (errs.length) msg += ', ' + errs.length + ' nicht (schon erledigt?)';
        toast(warns.length ? msg + '. ' + warns.join(' ') : msg);
        return;
      }
      var r = list[i++]; btn.textContent = 'Freigeben … ' + i + '/' + list.length;
      rpc('chef_decide', { p_id: r.id, p_approve: true, p_note: note }).then(function (res) {
        if (res.ok) { ok++; if (res.warning) warns.push(empName(r.employee_id) + ': ' + res.warning.replace(/^Freigegeben\. /, '')); }
        else errs.push(r.id);
        next();
      }).catch(function (x) {
        btn.disabled = false; btn.textContent = 'Alle freigeben';
        document.getElementById('decall-err').textContent = 'Abgebrochen nach ' + ok + ' von ' + list.length + ': ' + x.message;
        loadOverview();
      });
    })();
  };
}

/* Mitarbeiter verwalten */
function suggestUser(name) {
  return name.toLowerCase().replace(/ä/g, 'ae').replace(/ö/g, 'oe').replace(/ü/g, 'ue').replace(/ß/g, 'ss')
    .normalize('NFD').replace(/[̀-ͯ]/g, '').trim().replace(/\s+/g, '.').replace(/[^a-z0-9._-]/g, '').slice(0, 40);
}
// Österreichische Sozialversicherungsnummer: 10 Ziffern, die 4. ist die Prüfziffer.
function svnrDigits(v) { return String(v || '').replace(/\D/g, ''); }
function svnrOk(v) {
  var n = svnrDigits(v), w = [3, 7, 9, 0, 5, 8, 4, 2, 1, 6], s = 0;
  if (!/^\d{10}$/.test(n)) return false;
  for (var i = 0; i < 10; i++) s += w[i] * +n.charAt(i);
  return s % 11 !== 10 && s % 11 === +n.charAt(3);
}
var SVNR_ERR = 'Die Sozialversicherungsnummer ist ungültig. Sie hat 10 Ziffern, bitte nochmal kontrollieren.';
function perDayText(days, hours) {
  days = +days; hours = +String(hours).replace(',', '.');
  if (!(days >= 1 && days <= 7) || !(hours >= 1 && hours <= 80)) return 'Tage 1 bis 7, Stunden 1 bis 80.';
  return '= ' + fmtH(Math.round(hours * 60 / days)) + ' h pro Tag für Krankenstand und Urlaub';
}
function editEmpDlg(e) {
  var L = e.leave || {};
  openDlg('<form class="stack" id="edform"><h2>' + esc(e.name) + ' bearbeiten</h2>' +
    '<label class="lbl">Vor- und Nachname' + infoI('name') + '<input type="text" id="ed-name" maxlength="60" autocomplete="off" value="' + esc(e.name) + '"></label>' +
    '<div class="two fields"><label class="lbl">Arbeitstage pro Woche' + infoI('tage') + '<input type="number" id="ed-days" min="1" max="7" step="1" inputmode="numeric" value="' + (e.days_per_week || 5) + '"></label>' +
    '<label class="lbl">Stunden pro Woche' + infoI('stunden') + '<input type="number" id="ed-hours" min="1" max="80" step="0.5" inputmode="decimal" value="' + (e.hours_per_week != null ? +e.hours_per_week : 40) + '"></label></div>' +
    '<p class="small muted" id="ed-perday"></p>' + altFields('ed', e) + '<p class="small muted">Eine Änderung des Zyklus gilt für alle Monate, auch für bereits vergangene.</p>' +
    '<div class="two fields"><label class="lbl">Eintrittsdatum' + infoI('eintritt') + '<input type="date" id="ed-entry" value="' + esc(L.entry_date || '') + '"></label>' +
    '<label class="lbl">Urlaubstage pro Arbeitsjahr' + infoI('urlaubstage') + '<input type="number" id="ed-vac" min="0" max="60" step="0.5" inputmode="decimal" value="' + (L.vac_per_year != null ? +L.vac_per_year : 25) + '"></label></div>' +
    '<div class="two fields"><label class="lbl">Urlaub rechnen ab (Stichtag)' + infoI('stichtag') + '<input type="date" id="ed-from" value="' + esc(L.leave_from || '') + '"></label>' +
    '<label class="lbl">Resturlaub am Stichtag (Tage)' + infoI('resturlaub_stichtag') + '<input type="number" id="ed-open" step="0.5" inputmode="decimal" value="' + (+L.vac_open || 0) + '"></label></div>' +
    '<p class="err" id="ed-err"></p>' +
    '<div class="row"><button type="button" class="btn grow" data-d="no">Abbrechen</button><button class="btn primary grow">Speichern</button></div></form>');
  var dd = document.getElementById('ed-days'), hh = document.getElementById('ed-hours'), pd = document.getElementById('ed-perday');
  function upd() { pd.textContent = perDayText(dd.value, hh.value); } upd();
  dd.oninput = hh.oninput = upd;
  dlg.onclick = function (ev) { if (ev.target.closest('[data-d=no]')) closeDlg(); };
  document.getElementById('edform').onsubmit = function (ev) {
    ev.preventDefault(); var er = document.getElementById('ed-err');
    var nm = document.getElementById('ed-name').value.trim(), days = +dd.value, hours = +String(hh.value).replace(',', '.');
    if (!nm) { er.textContent = 'Bitte einen Namen eingeben.'; return; }
    if (!(days >= 1 && days <= 7) || !(hours >= 1 && hours <= 80)) { er.textContent = 'Arbeitstage 1 bis 7, Stunden pro Woche 1 bis 80.'; return; }
    var entry = document.getElementById('ed-entry').value, vac = num(document.getElementById('ed-vac').value), from = document.getElementById('ed-from').value, open = num(document.getElementById('ed-open').value);
    if (!entry) { er.textContent = 'Bitte das Eintrittsdatum angeben.'; return; }
    var alt = readAlt('ed'); if (alt.error) { er.textContent = alt.error; return; }
    if (!(vac >= 0 && vac <= 60)) { er.textContent = 'Urlaubstage pro Jahr: 0 bis 60.'; return; }
    rpc('chef_update_employee', { p_id: e.id, p_name: nm, p_active: null, p_days: days, p_hours: hours,
      p_entry: entry, p_vac: vac, p_leave_from: from || entry, p_vac_open: isNaN(open) ? 0 : open,
      p_alt_days: alt.days || null, p_alt_hours: alt.hours || null, p_alt_months: alt.months }).then(function (r) {
      if (!r.ok) { er.textContent = r.error || 'Fehler'; return; } closeDlg(); toast('Gespeichert'); loadOverview();
    }).catch(function (x) { er.textContent = x.message; });
  };
}
function num(v) { v = String(v == null ? '' : v).trim().replace(',', '.'); return v === '' ? NaN : +v; }
function leaveDlg(e) {
  openDlg('<div class="stack"><h2>Konten: ' + esc(e.name) + '</h2>' + spinner() + '</div>');
  rpc('chef_leave', { p_emp: e.id }).then(function (d) {
    if (!dlg.open) return;
    openDlg('<form class="stack" id="lvform"><h2>Konten: ' + esc(e.name) + '</h2>' + leaveBox(d.leave, d.ot) +
      '<h3>Gutschrift oder Korrektur buchen' + infoI('b_art') + '</h3>' +
      '<div class="seg seg3"><label><input type="radio" name="lk" value="za" checked><span>Zeitausgleich</span></label><label><input type="radio" name="lk" value="u"><span>Urlaub</span></label><label><input type="radio" name="lk" value="ot"><span>Überstunden</span></label></div>' +
      '<div class="two fields"><label class="lbl"><span id="lv-unit">Tage</span> (minus zum Abziehen)' + infoI('b_menge') + '<input type="number" id="lv-days" step="0.25" inputmode="decimal" placeholder="z. B. 2 oder -1"></label>' +
      '<label class="lbl">Notiz' + infoI('b_notiz') + '<input type="text" id="lv-note" maxlength="120" placeholder="z. B. Überstunden Lese"></label></div><p class="err" id="lv-err"></p>' +
      '<div class="row"><button type="button" class="btn grow" data-d="no">Schließen</button><button class="btn primary grow">Buchen</button></div>' +
      '<h3>Bisherige Buchungen</h3>' + (d.adjust.length ? '<div class="hist">' + d.adjust.map(function (a) {
        return '<div><b>' + (a.days > 0 ? '+' : '') + esc(fmtDays(a.days)) + ' ' + (a.kind === 'za' ? 'Tage ZA' : a.kind === 'ot' ? 'h Überstunden' : 'Tage Urlaub') + '</b> · ' + esc(stamp(a.at)) + ' · ' + esc(a.by) + (a.note ? '<br><span class="muted">' + esc(a.note) + '</span>' : '') + '</div>';
      }).join('') + '</div>' : '<p class="muted small">Noch keine.</p>') + '</form>');
    dlg.onclick = function (ev) { if (ev.target.closest('[data-d=no]')) closeDlg(); };
    dlg.onchange = function (ev) { if (ev.target.name === 'lk') document.getElementById('lv-unit').textContent = ev.target.value === 'ot' ? 'Stunden' : 'Tage'; };
    document.getElementById('lvform').onsubmit = function (ev) {
      ev.preventDefault(); var er = document.getElementById('lv-err'), days = num(document.getElementById('lv-days').value);
      if (!days || isNaN(days)) { er.textContent = 'Bitte eine Zahl eingeben.'; return; }
      var kind = document.querySelector('#lvform input[name=lk]:checked').value;
      rpc('chef_leave_adjust', { p_emp: e.id, p_kind: kind, p_days: days, p_note: document.getElementById('lv-note').value }).then(function (r) {
        if (!r.ok) { er.textContent = r.error; return; } toast('Gebucht'); loadOverview(); leaveDlg(e);
      }).catch(function (x) { er.textContent = x.message; });
    };
  }).catch(function (x) { closeDlg(); toast(x.message); });
}
function showCreds(name, user) {
  openDlg('<div class="stack"><h2>' + esc(name) + ' ist angelegt</h2><div class="creds"><span>Benutzername</span><b>' + esc(user) + '</b><span>PIN</span><b>Sozialversicherungsnummer</b></div>' +
    '<p class="small muted">Bitte den Benutzernamen weitergeben. Die Sozialversicherungsnummer wird verschlüsselt gespeichert und ist nirgends mehr sichtbar.</p>' +
    '<button class="btn primary" data-d="no">Erledigt</button></div>');
  dlg.onclick = function (ev) { if (ev.target.closest('[data-d]')) closeDlg(); };
}
function chefPeople(d) {
  var q = st.q.toLowerCase();
  var list = d.employees.filter(function (e) { return !q || e.name.toLowerCase().indexOf(q) >= 0 || e.username.indexOf(q) >= 0; });
  return '<section class="panel"><h2>Neuen Mitarbeiter anlegen</h2><form id="addemp" class="stack" novalidate>' +
    '<div class="two fields"><label class="lbl">Vor- und Nachname' + infoI('name') + '<input type="text" id="add-name" maxlength="60" autocomplete="off"></label>' +
    '<label class="lbl">Benutzername (wird vorgeschlagen)' + infoI('username_new') + '<input type="text" id="add-user" maxlength="40" autocomplete="off" autocapitalize="none" spellcheck="false"></label></div>' +
    '<label class="lbl">Sozialversicherungsnummer (= PIN)' + infoI('svnr') + '<input type="text" id="add-svnr" inputmode="numeric" maxlength="12" autocomplete="off" placeholder="z. B. 1237 010180"></label>' +
    '<div class="two fields"><label class="lbl">Arbeitstage pro Woche' + infoI('tage') + '<input type="number" id="add-days" min="1" max="7" step="1" value="5" inputmode="numeric"></label>' +
    '<label class="lbl">Stunden pro Woche' + infoI('stunden') + '<input type="number" id="add-hours" min="1" max="80" step="0.5" value="40" inputmode="decimal"></label></div>' +
    '<p class="small muted" id="add-perday">' + perDayText(5, 40) + '</p>' + altFields('add', null) +
    '<div class="two fields"><label class="lbl">Eintrittsdatum' + infoI('eintritt') + '<input type="date" id="add-entry" value="' + d.today + '"></label>' +
    '<label class="lbl">Urlaubstage pro Arbeitsjahr' + infoI('urlaubstage') + '<input type="number" id="add-vac" min="0" max="60" step="0.5" value="25" inputmode="decimal"></label></div>' +
    '<div class="two fields"><label class="lbl">Resturlaub heute (Tage)' + infoI('resturlaub_heute') + '<input type="number" id="add-vacopen" step="0.5" inputmode="decimal" placeholder="leer = ab Eintritt rechnen"></label>' +
    '<label class="lbl">Guttage' + infoI('za_start') + '<input type="number" id="add-za" step="0.5" value="0" inputmode="decimal"></label></div>' +
    '<label class="lbl">Plus-Stunden' + infoI('ot_start') + '<input type="number" id="add-ot" step="0.25" value="0" inputmode="decimal" placeholder="z. B. 12,5 oder -4"></label>' +
    '<p class="small muted">Resturlaub nur ausfüllen, wenn die Person schon länger da ist: Dann rechnet die App ab heute mit diesem Wert weiter. Bleibt das Feld leer, rechnet sie ab dem Eintrittsdatum.</p>' +
    '<p class="err" id="add-err"></p><div class="row end"><button class="btn primary">Mitarbeiter anlegen</button></div></form></section>' +
    '<section class="panel"><div class="row between"><h2>Alle Mitarbeiter (' + d.employees.length + ')</h2><input type="search" id="search" class="grow" style="max-width:260px" placeholder="Suchen" aria-label="Mitarbeiter suchen" value="' + esc(st.q) + '"></div>' +
    '<div class="list">' + (list.length ? list.map(function (e) {
      var noC = !e.days_per_week || !e.hours_per_week;
      return '<div class="' + (e.active ? '' : 'inactive') + '"><span class="name"><b>' + esc(e.name) + '</b><small>' + esc(e.username) + ' · ' + (noC ? '<span class="err">kein Arbeitszyklus</span>' : esc(e.days_per_week + ' Tage / ' + fmtNum(e.hours_per_week) + ' h' +
          (e.alt_months && e.alt_months.length ? ' (' + monthsText(e.alt_months) + ': ' + e.alt_days + ' Tage / ' + fmtNum(e.alt_hours) + ' h)' : ''))) +
        (e.leave ? ' · Urlaub ' + esc(fmtDays(e.leave.u_left)) + ' · ZA ' + esc(fmtDays(e.leave.za_left)) : '') + (e.active ? '' : ' · inaktiv') + (e.locked ? ' · gesperrt' : '') + '</small></span><span class="acts">' +
        (e.locked ? '<button class="btn sm primary" data-unlock="' + e.id + '">Sperre aufheben</button>' : '') +
        '<button class="btn sm' + (noC ? ' primary' : '') + '" data-ren="' + e.id + '">Bearbeiten</button><button class="btn sm" data-leave="' + e.id + '">Urlaub, ZA &amp; Überstunden</button><button class="btn sm" data-newpin="' + e.id + '">SV-Nummer ändern</button>' +
        (e.active ? '<button class="btn sm danger" data-deact="' + e.id + '">Deaktivieren</button>' : '<button class="btn sm" data-react="' + e.id + '">Aktivieren</button>') + '</span></div>';
    }).join('') : '<p class="muted">Keine Mitarbeiter gefunden.</p>') + '</div>' +
    '<p class="muted small">Ausgeschiedene Mitarbeiter deaktivieren statt löschen: Sie können sich dann nicht mehr anmelden, ihre Stunden bleiben aber für die Aufbewahrungspflicht erhalten.</p></section>';
}

function chefSettings(d) {
  var dev = LS.get('device');
  return '<section class="panel"><h2>Benachrichtigungen' + infoI('push') + '</h2><div id="pushbox"></div><div id="pushinfo" class="stack"></div>' +
    '<div class="row"><button class="btn sm" data-act="install-guide">Anleitung: App aufs Handy legen</button></div></section>' +
    '<section class="panel"><h2>Sicherung' + infoI('sicherung') + '</h2><p class="muted small">Speichert alle Mitarbeiter, Einträge, Anträge und das Änderungsprotokoll als Datei. Bitte mindestens einmal im Monat machen und die Datei gut aufheben (z. B. auf dem Büro-PC und einem USB-Stick).</p>' +
    '<p class="small">' + (d.backup_month_done ? '<span class="chip ok">' + MON[+d.today.slice(5, 7) - 1] + ': gesichert</span>' : '<span class="chip bad">' + MON[+d.today.slice(5, 7) - 1] + ': noch keine Sicherung</span>') + '</p>' +
    '<p class="small">Letzte Sicherung: <b>' + (d.last_backup ? esc(stamp(d.last_backup.at)) + ' · ' + esc(d.last_backup.by) : 'noch keine') + '</b></p>' +
    (d.backups && d.backups.length > 1 ? '<details class="small"><summary>Frühere Sicherungen</summary><ul>' + d.backups.slice(1).map(function (b) { return '<li>' + esc(stamp(b.at)) + ' · ' + esc(b.by || '') + '</li>'; }).join('') + '</ul></details>' : '') +
    '<p class="small muted">Superadmins bekommen am 1., 8., 15., 22. und 29. eine Push-Erinnerung, solange im laufenden Monat noch keine Sicherung gemacht wurde.</p>' +
    '<div class="row"><button class="btn primary" data-act="backup">Sicherung herunterladen</button></div></section>' +
    '<section class="panel"><h2>Betriebs-Tablets' + infoI('tablets') + '</h2><p class="muted small">Auf einem freigeschalteten Tablet sieht man alle Namen als Kacheln. Mitarbeiter-Anmeldungen dort enden nach kurzer Zeit automatisch.</p>' +
    '<div class="list">' + (d.devices.length ? d.devices.map(function (x) {
      return '<div><span class="name"><b>' + esc(x.name) + '</b><small>seit ' + esc(stamp(x.created_at)) + '</small></span><button class="btn sm danger" data-devdel="' + esc(x.id) + '">Entfernen</button></div>';
    }).join('') : '<p class="muted">Noch kein Tablet freigeschaltet.</p>') + '</div>' +
    '<div class="row">' + (dev ? '<span class="chip ok">Dieses Gerät ist ein Betriebs-Tablet</span><button class="btn sm" data-act="dev-forget">Auf diesem Gerät beenden</button>' : '<button class="btn" data-act="dev-add">Dieses Gerät als Betriebs-Tablet einrichten</button>') + '</div></section>' +
    '<section class="panel"><h2>Chefs' + infoI('chefs') + '</h2><p class="muted small">Weitere Chefs legen unter „Anmeldung für Chefs → Konto anlegen“ selbst ein Konto an. ' +
    (d.is_admin ? 'Danach hier freigeben. <b>Chefs</b> können alles außer Chefs verwalten. <b>Superadmins</b> können zusätzlich Chefs freischalten, entfernen und zum Superadmin machen.'
                : 'Freischalten kann sie nur ein Superadmin.') + '</p><div class="list">' +
    d.chefs.map(function (c) {
      var role = !c.approved ? 'wartet auf Freigabe' : c.role === 'admin' ? 'Superadmin' : 'Chef';
      var btns = '';
      if (d.is_admin && !c.me) {
        if (!c.approved) btns += '<button class="btn sm primary" data-chefok="' + c.user_id + '">Freigeben</button>';
        else if (c.role === 'admin') btns += '<button class="btn sm" data-role="' + c.user_id + '|chef">Superadmin entziehen</button>';
        else btns += '<button class="btn sm" data-role="' + c.user_id + '|admin">Zum Superadmin machen</button>';
        btns += '<button class="btn sm danger" data-chefdel="' + c.user_id + '">Entfernen</button>';
      }
      return '<div><span class="name"><b>' + esc(c.email) + '</b><small>' + role + (c.me ? ' · du' : '') + '</small></span>' + btns + '</div>';
    }).join('') + '</div></section>';
}

/* ================================================================ Chef: Dienstplan und Urlaubskalender */
var PLAN_COLORS = ['#f8cfa4', '#bfe0a9', '#cfd3f0', '#f3bfcf', '#ffffff', '#f8eca6', '#f2d27e', '#e8cddc', '#dcdcdc', '#a9d0ee', '#bfe8df', '#f6bfb1'];
function planColor(e, i) { return e.color || PLAN_COLORS[i % PLAN_COLORS.length]; }
function fmtDM(k) { return k.slice(8, 10) + '.' + k.slice(5, 7) + '.'; }
function pvInit() {
  if (!st.pv) { var t = curToday(); st.pv = { mode: 'week', week: mondayOf(t), cy: +t.slice(0, 4), cm: +t.slice(5, 7), data: null, key: '' }; }
  return st.pv;
}
function pvRange(pv) { return pv.mode === 'week' ? [pv.week, addDays(pv.week, 6)] : [ymd(pv.cy, pv.cm, 1), ymd(pv.cy, pv.cm, daysIn(pv.cy, pv.cm))]; }
function loadPlan() {
  var pv = pvInit(), r = pvRange(pv), key = pv.mode + r[0];
  pv.loading = key;
  return rpc('chef_plan_range', { p_from: r[0], p_to: r[1] }).then(function (d) {
    if (pv.loading !== key) return; pv.data = d; pv.key = key; pv.loading = null;
    if (st.view === 'chef' && st.tab === 'plan') render();
  }).catch(function (e) { pv.loading = null; toast(e.message); });
}
function planStale() { if (st.pv) st.pv.key = ''; }
/* Abteilung: '' = alle im Plan. Merkt sich das Gerät. */
function pvDept(d) {
  var pv = pvInit();
  if (pv.dept == null) { try { pv.dept = localStorage.getItem('sl.planDept') || ''; } catch (e) { pv.dept = ''; } }
  if (pv.dept && d && !(d.depts || []).some(function (x) { return x.id === pv.dept; })) pv.dept = '';
  return d && pv.dept ? d.depts.filter(function (x) { return x.id === pv.dept; })[0] : null;
}
function planEmps(d) {
  var dp = pvDept(d), M = {};
  d.employees.forEach(function (e, i) { M[e.id] = e; e._ci = i; });
  if (!dp) return d.employees.filter(function (e) { return e.in_plan; });
  return dp.members.map(function (id) { return M[id]; }).filter(Boolean);
}
function deptBar(d) {
  var dp = pvDept(d), L = d.depts || [];
  var h = '<div class="row deptbar noprint" role="group" aria-label="Abteilung">';
  if (L.length) h += '<button class="btn sm' + (dp ? '' : ' on') + '" data-pvd="" aria-pressed="' + !dp + '">Alle</button>' + L.map(function (x) {
    var on = dp && dp.id === x.id;
    return '<button class="btn sm' + (on ? ' on' : '') + '" data-pvd="' + x.id + '" aria-pressed="' + !!on + '">' + esc(x.name) + ' <small>' + x.members.length + '</small></button>';
  }).join('');
  return h + '<button class="btn sm ghost" data-act="pv-depts">' + (L.length ? 'Abteilungen bearbeiten' : '+ Abteilungen anlegen') + '</button>' + infoI('p_dept') + '</div>';
}
function chefPlan() {
  var pv = pvInit(), r = pvRange(pv), key = pv.mode + r[0];
  var nav = pv.mode === 'week'
    ? '<div class="month"><button class="btn" data-act="pv-prev" aria-label="Vorige Woche">‹</button><b>KW ' + isoWeek(pv.week) + ' · ' + fmtDM(r[0]) + '–' + fmtDM(r[1]) + r[1].slice(0, 4) + '</b><button class="btn" data-act="pv-next" aria-label="Nächste Woche">›</button></div>'
    : '<div class="month"><button class="btn" data-act="pv-prev" aria-label="Voriger Monat">‹</button><b>' + MON[pv.cm - 1] + ' ' + pv.cy + '</b><button class="btn" data-act="pv-next" aria-label="Nächster Monat">›</button></div>';
  var h = '<div class="row between planbar noprint"><nav class="tabs sub" role="tablist"><button class="tab" role="tab" data-act="pv-week" aria-selected="' + (pv.mode === 'week') + '">Wochenplan</button>' +
    '<button class="tab" role="tab" data-act="pv-cal" aria-selected="' + (pv.mode === 'cal') + '">Urlaubskalender</button></nav><div class="row">' + nav + '<button class="btn sm" data-act="pv-today">Heute</button></div></div>';
  var dpn = pv.data && pv.key === key ? pvDept(pv.data) : null;
  h += '<p class="printonly"><b>Dienstplan ' + (dpn ? dpn.name + ' · ' : '') + (pv.mode === 'week' ? 'KW ' + isoWeek(pv.week) + ' · ' + fmtDM(r[0]) + '–' + fmtDM(r[1]) + r[1].slice(0, 4) : 'Abwesenheiten ' + MON[pv.cm - 1] + ' ' + pv.cy) + '</b></p>';
  if (pv.key !== key || !pv.data) { if (pv.loading !== key) loadPlan(); return h + spinner(); }
  return h + deptBar(pv.data) + (pv.mode === 'week' ? planWeek(pv.data, pv) : planCal(pv.data, pv));
}
function pendingLeaveMap(list) {
  var o = {};
  (list || []).forEach(function (r) { if (r.status === 'pending') for (var k = r.from; k <= r.to; k = addDays(k, 1)) o[r.employee_id + '|' + k] = r; });
  return o;
}
function planWeek(d, pv) {
  var days = [], td = d.today, i;
  for (i = 0; i < 7; i++) days.push(addDays(pv.week, i));
  var P = {}, E = {}, LR = pendingLeaveMap(d.leave_requests);
  d.plan.forEach(function (p) { P[p.employee_id + '|' + p.day] = p; });
  d.entries.forEach(function (x) { E[x.employee_id + '|' + x.date] = x; });
  var dp = pvDept(d), emps = planEmps(d), hidden = dp ? 0 : d.employees.length - emps.length;
  var changed = emps.filter(function (e) { return e.changed; }).length, cnt = [0, 0, 0, 0, 0, 0, 0];
  var h = '<div class="tablewrap planwrap"><table class="plan"><thead><tr><th class="pn"></th>' + days.map(function (k) {
    var hn = isHoliday(k);
    return '<th class="' + (hn ? 'hol' : '') + (k === td ? ' today' : '') + '">' + WDL[dateObj(k).getDay()] + '<small>' + fmtDM(k) + (hn ? ' ' + esc(hn) : '') + '</small></th>';
  }).join('') + '<th class="pg">GT' + infoI('p_gt') + '</th></tr></thead><tbody>';
  emps.forEach(function (e, n) {
    var tags = (d.depts || []).filter(function (x) { return x.members.indexOf(e.id) >= 0; }).map(function (x) { return x.name; });
    h += '<tr style="--pc:' + planColor(e, e._ci) + '"><th class="pn" data-pvn="' + e.id + '" tabindex="0" role="button" title="Abteilungen zuweisen" aria-label="' + esc(e.name + ': Abteilungen ' + (tags.length ? tags.join(', ') : 'keine')) + '">' + esc(e.name) +
      '<span class="ptags noprint">' + (tags.length ? tags.map(function (t) { return '<i>' + esc(t) + '</i>'; }).join('') : '<i class="none">+ Abteilung</i>') + '</span></th>';
    days.forEach(function (k, j) {
      var key = e.id + '|' + k, p = P[key], x = E[key], lr = LR[key], cls = ['pc'], txt = '', sub = '';
      if (p) { txt = planText(p); cls.push('p-' + p.code); if (p.code === 'w') cnt[j]++; }
      else if (lr) { txt = (lr.kind === 'u' ? 'U' : 'GT') + '?'; cls.push('p-req'); sub = 'beantragt'; }
      else if (isHoliday(k)) { txt = 'FT'; cls.push('p-ft'); }
      if (e.entry_date && k < e.entry_date) cls.push('pre');
      var ws = (d.wishes || []).filter(function (w) { return w.employee_id === e.id && wishOnDay(w, k); }), wtxt = '';
      if (ws.length) {
        cls.push('p-wish'); if (ws.some(function (w) { return wishClash(w, p); })) cls.push('wclash');
        wtxt = ws.map(function (w) { return (w.status === 'pending' ? '? ' : '') + wishShort(w); }).join(', ');
      }
      if (x && x.kind === 'w') sub = x.von + '–' + (x.bis || '…');
      else if (k < td && p && p.code === 'w' && !x) { sub = 'fehlt'; cls.push('miss'); }
      else if (x && (!p || p.code !== x.kind)) sub = KIND[x.kind];
      h += '<td class="' + cls.join(' ') + '" data-pc="' + key + '" tabindex="0" role="button" aria-label="' + esc(e.name + ', ' + fmtDay(k) + ': ' + (txt || 'leer') + (wtxt ? ', Wunsch: ' + wtxt : '')) + '">' + esc(txt) + (sub ? '<small>' + esc(sub) + '</small>' : '') + (wtxt ? '<small class="pw noprint">★ ' + esc(wtxt) + '</small>' : '') + '</td>';
    });
    h += '<td class="pg">' + esc(fmtDays((e.leave || {}).za_left || 0)) + '</td></tr>';
  });
  if (!emps.length) h += '<tr><td colspan="9" class="muted">' + (dp ? 'Noch niemand in „' + esc(dp.name) + '“.' : 'Noch niemand im Dienstplan.') + ' Unten bei „Mitarbeiter &amp; Farben“ auswählen.</td></tr>';
  h += '</tbody><tfoot><tr><th class="pn">Im Dienst</th>' + cnt.map(function (c) { return '<td class="num">' + c + '</td>'; }).join('') + '<td></td></tr></tfoot></table></div>';
  h += '<div class="row noprint"><button class="btn" data-act="pv-copy">Vorwoche übernehmen</button>' +
    '<button class="btn' + (changed ? ' primary' : '') + '" data-act="pv-notify"' + (changed ? '' : ' disabled') + '>Mitarbeiter benachrichtigen' + (changed ? ' (' + changed + ')' : '') + '</button>' +
    '<button class="btn" data-act="pv-people">Mitarbeiter &amp; Farben</button><button class="btn" data-act="pv-print">Drucken</button><button class="btn" data-act="pv-share">Als Bild teilen</button></div>';
  var tdp = pvDept(d), tt = tdp ? tdp.times : d.default_times;
  h += '<div class="row noprint ptimes"><span class="small"><b>Beginn bei X' + (tdp ? ' (' + esc(tdp.name) + ')' : '') + ':</b> ' + esc(fmtTimes(tt)) + infoI('p_default') + '</span><button class="btn sm" data-act="pv-times">Beginnzeiten ändern</button></div>';
  h += '<p class="muted small noprint">Zelle antippen zum Planen. FREI, U (Urlaub), GT (Guttag) und KR (Krankenstand) stehen sofort in der Stundenliste der Person. FT = Feiertag ohne Eintrag. ★ = Dienstplanwunsch (mit ? noch offen, rot umrandet = passt nicht zum Plan). Bei X (Dienst) ist der Beginn beim Eintragen schon ausgefüllt, die Person ergänzt nur das Ende. Klein darunter steht, was tatsächlich eingetragen ist.' + infoI('p_plan') +
    (hidden ? ' ' + plural(hidden, 'Mitarbeiter ist', 'Mitarbeiter sind') + ' ausgeblendet („Mitarbeiter & Farben“).' : '') + '</p>';
  return h;
}
function planCal(d, pv) {
  var n = daysIn(pv.cy, pv.cm), days = [], i, td = d.today;
  for (i = 1; i <= n; i++) days.push(ymd(pv.cy, pv.cm, i));
  var A = {}, LR = pendingLeaveMap(d.leave_requests), abs = ['u', 'za', 'ks'];
  d.plan.forEach(function (p) { if (abs.indexOf(p.code) >= 0) A[p.employee_id + '|' + p.day] = p.code; });
  d.entries.forEach(function (x) { var k = x.employee_id + '|' + x.date; if (abs.indexOf(x.kind) >= 0) A[k] = x.kind; else delete A[k]; });
  var cnt = days.map(function () { return 0; }), dp = pvDept(d);
  var rows = (dp ? planEmps(d) : d.employees).map(function (e) {
    var any = false, cells = days.map(function (k, j) {
      var key = e.id + '|' + k, c = A[key], r = LR[key], hol = isHoliday(k), wd = dateObj(k).getDay(), cls = [];
      if (hol) cls.push('hol'); else if (wd === 0 || wd === 6) cls.push('we');
      if (c) { any = true; cnt[j]++; cls.push('c-' + c); return '<td class="' + cls.join(' ') + '" title="' + esc(e.name + ', ' + fmtDay(k) + ': ' + KIND[c]) + '">' + PCODE[c] + '</td>'; }
      if (r) { any = true; cls.push('c-req'); return '<td class="' + cls.join(' ') + '" title="' + esc(e.name + ', ' + fmtDay(k) + ': beantragt') + '">?</td>'; }
      return '<td class="' + cls.join(' ') + '"></td>';
    }).join('');
    return any ? '<tr><th class="pn">' + esc(e.name) + '</th>' + cells + '</tr>' : '';
  }).join('');
  var h = '<div class="tablewrap planwrap"><table class="cal"><thead><tr><th class="pn"></th>' + days.map(function (k) {
    var wd = dateObj(k).getDay(), hol = isHoliday(k);
    return '<th class="' + (hol ? 'hol' : wd === 0 || wd === 6 ? 'we' : '') + (k === td ? ' today' : '') + '" title="' + esc(fmtDayLong(k) + (hol ? ', ' + hol : '')) + '">' + WD[wd].charAt(0) + '<small>' + (+k.slice(8)) + '</small></th>';
  }).join('') + '</tr></thead><tbody>' + (rows || '<tr><td colspan="' + (n + 1) + '" class="muted">In diesem Monat ist niemand abwesend.</td></tr>') + '</tbody>' +
    '<tfoot><tr><th class="pn">Abwesend</th>' + cnt.map(function (c) { return '<td>' + (c || '') + '</td>'; }).join('') + '</tr></tfoot></table></div>';
  h += '<div class="legend"><span><i class="c-u"></i>U Urlaub</span><span><i class="c-za"></i>GT Guttag/Zeitausgleich</span><span><i class="c-ks"></i>KR Krankenstand</span><span><i class="c-req"></i>? beantragt, noch nicht genehmigt</span><span><i style="background:var(--holiday)"></i>Feiertag</span></div>';
  h += '<p class="muted small noprint">Es erscheinen nur Personen' + (dp ? ' aus „' + esc(dp.name) + '“' : '') + ', die in diesem Monat abwesend sind. Urlaubsanträge genehmigst du im Reiter „Zu erledigen“.' + infoI('p_cal') + '</p>';
  h += '<div class="row noprint"><button class="btn" data-act="pv-print">Drucken</button><button class="btn" data-act="pv-share">Als Bild teilen</button></div>';
  return h;
}

/* Beginnzeiten je Wochentag: {"1": "14:00", ..., "7": "12:00", "h": "11:00"} (1 = Montag, h = Feiertag) */
var TKEYS = ['1', '2', '3', '4', '5', '6', '7'];
function timeKey(day) { return isHoliday(day) ? 'h' : String(dateObj(day).getDay() || 7); }
function fmtTimes(t) {
  t = t || {}; var parts = [], i = 0;
  while (i < 7) {
    var v = t[TKEYS[i]] || '', j = i;
    while (j < 6 && (t[TKEYS[j + 1]] || '') === v) j++;
    if (v) parts.push(WD[(i + 1) % 7] + (j > i ? (j > i + 1 ? '–' : ', ') + WD[(j + 1) % 7] : '') + ' ' + v);
    i = j + 1;
  }
  var s = parts.length ? parts.join(' · ') : 'keine festen Zeiten';
  return s + ' · Feiertag ' + (t.h || 'frei wählbar');
}
function planDefault(d, empId, day) {
  var k = timeKey(day), dp = pvDept(d);
  if (dp) return dp.times[k] ? [dp.times[k], dp.name] : null;
  var hit = (d.depts || []).filter(function (x) { return x.members.indexOf(empId) >= 0 && x.times[k]; })[0];
  if (hit) return [hit.times[k], hit.name];
  if ((d.default_times || {})[k]) return [d.default_times[k], ''];
  return null;
}
function timesDlg() {
  var d = st.pv.data, dp = pvDept(d), t = (dp ? dp.times : d.default_times) || {};
  var rows = TKEYS.map(function (k) { return [k, WDL[+k % 7]]; }).concat([['h', 'Feiertag']]);
  openDlg('<form id="ptform" class="stack" novalidate><h2>Beginnzeiten' + (dp ? ' · ' + esc(dp.name) : '') + '</h2>' +
    '<p class="small muted">Wird beim Setzen von X schon eingetragen. Leer lassen, wo der Beginn wechselt, dann wählst du ihn jedes Mal selbst.' + (dp ? '' : ' Gilt für die Ansicht „Alle“ und Personen ohne Abteilung.') + '</p>' +
    '<div class="ptrows">' + rows.map(function (r) {
      return '<div class="ptrow"><span>' + r[1] + '</span>' + timeSel('pt-' + r[0], t[r[0]] || null, r[1]) + '</div>';
    }).join('') + '</div><button type="button" class="btn sm" data-ptcopy="1">Montag für Mo–Fr übernehmen</button>' +
    '<p class="err" id="pt-err"></p><div class="row"><button type="button" class="btn grow" data-d="no">Abbrechen</button><button class="btn primary grow">Speichern</button></div></form>');
  var f = document.getElementById('ptform');
  dlg.onclick = function (ev) {
    var b = ev.target.closest('button'); if (!b) return;
    if (b.getAttribute('data-d') === 'no') closeDlg();
    else if (b.hasAttribute('data-ptcopy')) {
      var src = document.getElementById('pt-1');
      ['2', '3', '4', '5'].forEach(function (k) {
        var dst = document.getElementById('pt-' + k);
        dst.querySelector('[data-h]').value = src.querySelector('[data-h]').value; dst.querySelector('[data-m]').value = src.querySelector('[data-m]').value;
      });
    }
  };
  f.onsubmit = function (ev) {
    ev.preventDefault(); var o = {};
    rows.forEach(function (r) { var v = timeVal(document.getElementById('pt-' + r[0])); if (v) o[r[0]] = v; });
    rpc('chef_plan_times', { p_dept: dp ? dp.id : null, p_times: o }).then(function (r) {
      if (!r.ok) { document.getElementById('pt-err').textContent = r.error; return; }
      closeDlg(); toast('Beginnzeiten gespeichert'); planStale(); loadPlan();
    }).catch(function (x) { document.getElementById('pt-err').textContent = x.message; });
  };
}
function planCellDlg(key) {
  var d = st.pv.data, ix = key.split('|'), empId = ix[0], day = ix[1];
  var e = d.employees.filter(function (x) { return x.id === empId; })[0]; if (!e) return;
  var p = d.plan.filter(function (x) { return x.employee_id === empId && x.day === day; })[0];
  var notes = {}; d.plan.forEach(function (x) { if (x.note) notes[x.note] = (notes[x.note] || 0) + 1; });
  var nl = Object.keys(notes).sort(function (a, b) { return notes[b] - notes[a]; }).slice(0, 6);
  var cur = p ? p.code : 'w', last = addDays(st.pv.week, 6), hn = isHoliday(day);
  var dv = p && p.code === 'w' ? null : planDefault(d, empId, day), von0 = p && p.code === 'w' ? p.von : dv && dv[0];
  var wsh = (d.wishes || []).filter(function (w) { return w.employee_id === empId && wishOnDay(w, day); });
  openDlg('<form id="pcform" class="stack" novalidate><h2>' + esc(e.name) + '</h2><p class="muted">' + esc(fmtDayLong(day)) + (hn ? ' · Feiertag: ' + esc(hn) : '') + '</p>' +
    wsh.map(function (w) { return '<div class="notice wishnote"><span>★ <b>Wunsch' + (w.status === 'pending' ? ' (offen)' : ' (berücksichtigt)') + ':</b> ' + esc(wishText(w)) + ' · ' + esc(rangeText(w.from, w.to)) + (w.note && w.kind !== 'sonst' ? ' · „' + esc(w.note) + '“' : '') + '</span></div>'; }).join('') +
    '<div class="seg pcseg" role="radiogroup" aria-label="Plan für diesen Tag">' + [['w', 'X', 'Dienst'], ['f', 'FREI', 'frei'], ['u', 'U', 'Urlaub'], ['za', 'GT', 'Guttag'], ['ks', 'KR', 'krank'], ['', '–', 'leer']].map(function (o) {
      return '<label><input type="radio" name="pk" value="' + o[0] + '"' + (o[0] === cur ? ' checked' : '') + '><span><b>' + o[1] + '</b><small>' + o[2] + '</small></span></label>';
    }).join('') + '</div>' +
    '<div id="pc-w" class="stack"><div class="lbl">Beginn (freiwillig)' + infoI('p_von') + timeSel('pc-von', von0, 'Beginn') + '</div>' +
    (dv ? '<p class="small muted">Vorschlag laut Beginnzeiten' + (dv[1] ? ' ' + esc(dv[1]) : '') + ' (' + (hn ? 'Feiertag' : WDL[dateObj(day).getDay()]) + ').</p>' : (!p || p.code !== 'w' ? '<p class="small muted">Für diesen Tag gibt es keine feste Beginnzeit, bitte wählen.</p>' : '')) +
    '<label class="lbl">Notiz (freiwillig, z. B. Buffet)<input type="text" id="pc-note" maxlength="40" value="' + esc(p && p.note || '') + '" autocomplete="off"></label>' +
    (nl.length ? '<div class="row">' + nl.map(function (n2) { return '<button type="button" class="btn sm" data-pn="' + esc(n2) + '">' + esc(n2) + '</button>'; }).join('') + '</div>' : '') + '</div>' +
    '<div id="pc-range" class="stack"><label class="lbl">bis einschließlich' + infoI('p_range') + '<input type="date" id="pc-to" value="' + day + '" min="' + day + '" max="' + addDays(day, 92) + '"></label>' +
    '<div class="row">' + [['1 Woche', 6], ['2 Wochen', 13], ['3 Wochen', 20]].map(function (o) { return '<button type="button" class="btn sm" data-pto="' + addDays(day, o[1]) + '">' + o[0] + '</button>'; }).join('') + '</div>' +
    '<p class="small muted" id="pc-rinfo"></p></div>' +
    '<p class="err" id="pc-err"></p><div class="row"><button type="button" class="btn grow" data-d="no">Abbrechen</button>' +
    (day < last ? '<button type="submit" class="btn grow" data-next="1">Speichern, nächster Tag ›</button>' : '') +
    '<button type="submit" class="btn primary grow">Speichern</button></div></form>');
  var f = document.getElementById('pcform'), err = document.getElementById('pc-err'), next = false;
  var toEl = document.getElementById('pc-to');
  function upd() {
    var k = f.elements.pk.value, rng = ['f', 'u', 'za', 'ks'].indexOf(k) >= 0;
    document.getElementById('pc-w').hidden = k !== 'w';
    document.getElementById('pc-range').hidden = !rng;
    var to = toEl.value, n = to > day ? Math.round((dateObj(to) - dateObj(day)) / 864e5) + 1 : 1;
    document.getElementById('pc-rinfo').textContent = !rng || n < 2 ? 'Nur dieser Tag. Für mehrere Tage das Ende wählen.' :
      n + ' Kalendertage, ' + fmtDay(day) + ' bis ' + fmtDay(to) + (k === 'f' ? '' : ' Pro Woche so viele Tage wie laut Arbeitszyklus, der Rest wird FREI. Feiertage und laut Plan freie Tage bleiben frei.');
    var nb = f.querySelector('[data-next]'); if (nb) nb.hidden = rng && to > day;
  }
  f.addEventListener('change', upd); f.addEventListener('input', upd); upd();
  dlg.onclick = function (ev) {
    var b = ev.target.closest('button'); if (!b) return;
    if (b.hasAttribute('data-pto')) { toEl.value = b.getAttribute('data-pto'); upd(); return; }
    if (b.getAttribute('data-d') === 'no') closeDlg();
    else if (b.hasAttribute('data-pn')) document.getElementById('pc-note').value = b.getAttribute('data-pn');
    next = b.hasAttribute('data-next');
  };
  f.onsubmit = function (ev) {
    ev.preventDefault(); err.textContent = '';
    var code = f.elements.pk.value || null, von = code === 'w' ? timeVal(document.getElementById('pc-von')) || null : null;
    var to = toEl.value, rng = code && code !== 'w' && to && to > day;
    if (rng && to > addDays(day, 92)) { err.textContent = 'Höchstens drei Monate auf einmal.'; return; }
    Array.prototype.forEach.call(f.querySelectorAll('button'), function (x) { x.disabled = true; });
    (rng ? rpc('chef_plan_set_range', { p_emp: empId, p_from: day, p_to: to, p_code: code })
         : rpc('chef_plan_set', { p_emp: empId, p_day: day, p_code: code, p_von: von, p_note: code === 'w' ? document.getElementById('pc-note').value.trim() : null })).then(function (r) {
      if (!r.ok) { err.textContent = r.error; Array.prototype.forEach.call(f.querySelectorAll('button'), function (x) { x.disabled = false; }); return; }
      if (r.warning) toast(r.warning);
      else if (rng) toast(rangeToast(r));
      if (rng) next = false;
      var go2 = next;
      loadPlan().then(function () { if (go2) planCellDlg(empId + '|' + addDays(day, 1)); else closeDlg(); });
      if (code !== 'w') loadOverviewQuiet();
    }).catch(function (x) { err.textContent = x.message; Array.prototype.forEach.call(f.querySelectorAll('button'), function (y) { y.disabled = false; }); });
  };
}
function rangeToast(r) {
  return plural(r.count, 'Tag', 'Tage') + ' eingetragen' + (r.free ? ', ' + r.free + ' × FREI (über dem Wochen-Zyklus)' : '') +
    (r.skipped ? ', ' + plural(r.skipped, 'Tag', 'Tage') + ' unverändert (Feiertag, frei laut Plan oder schon gearbeitet)' : '') + '.';
}
function loadOverviewQuiet() { rpc('chef_overview', { p_year: st.y, p_month: st.m }).then(function (d) { st.ov = d; }).catch(function () {}); }
function planPeopleDlg() {
  var d = st.pv.data, dp = pvDept(d), list;
  if (dp) {
    var mem = planEmps(d), M = {}; mem.forEach(function (e) { M[e.id] = 1; });
    list = mem.concat(d.employees.filter(function (e) { return !M[e.id]; })).map(function (e) { return { id: e.id, name: e.name, in_plan: !!M[e.id], color: planColor(e, d.employees.indexOf(e)) }; });
  } else list = d.employees.map(function (e, i) { return { id: e.id, name: e.name, in_plan: e.in_plan, color: planColor(e, i) }; });
  function draw() {
    var box = document.getElementById('pp-list');
    box.innerHTML = list.map(function (e, i) {
      return '<div class="pprow" style="--pc:' + e.color + '"><label class="check"><input type="checkbox" data-ppin="' + i + '"' + (e.in_plan ? ' checked' : '') + '> ' + esc(e.name) + '</label>' +
        '<span class="acts"><button type="button" class="swatch" data-ppc="' + i + '" aria-label="Farbe wechseln" title="Farbe wechseln"></button>' +
        '<button type="button" class="btn sm" data-ppm="' + i + '|-1"' + (i ? '' : ' disabled') + ' aria-label="nach oben">↑</button><button type="button" class="btn sm" data-ppm="' + i + '|1"' + (i < list.length - 1 ? '' : ' disabled') + ' aria-label="nach unten">↓</button></span></div>';
    }).join('');
  }
  openDlg('<div class="stack"><h2>' + (dp ? 'Mitarbeiter in „' + esc(dp.name) + '“' : 'Mitarbeiter &amp; Farben') + '</h2><p class="small muted">' + (dp ? 'Angehakt = gehört zu dieser Abteilung. Eine Person kann in mehreren Abteilungen sein.' : 'Angehakt = erscheint im Plan „Alle“.') + ' Farbfeld antippen wechselt die Farbe, mit den Pfeilen die Reihenfolge ändern.</p>' +
    '<div id="pp-list" class="pplist"></div><p class="err" id="pp-err"></p><div class="row"><button class="btn grow" data-d="no">Abbrechen</button><button class="btn primary grow" data-d="ok">Speichern</button></div></div>');
  draw();
  dlg.onclick = function (ev) {
    var b = ev.target.closest('button,input'); if (!b) return; var v;
    if ((v = b.getAttribute('data-ppin')) != null) { list[+v].in_plan = b.checked; return; }
    if ((v = b.getAttribute('data-ppc')) != null) { var c = PLAN_COLORS.indexOf(list[+v].color); list[+v].color = PLAN_COLORS[(c + 1) % PLAN_COLORS.length]; draw(); return; }
    if ((v = b.getAttribute('data-ppm')) != null) { var a = v.split('|'), i = +a[0], j = i + (+a[1]), t = list[i]; list[i] = list[j]; list[j] = t; draw(); return; }
    var d2 = b.getAttribute('data-d');
    if (d2 === 'no') closeDlg();
    else if (d2 === 'ok') {
      b.disabled = true;
      rpc('chef_plan_people', { p_items: { dept: dp ? dp.id : null, items: list.map(function (e, i) { return { id: e.id, in_plan: e.in_plan, color: e.color, pos: i + 1 }; }) } }).then(function () {
        closeDlg(); toast('Gespeichert'); planStale(); loadPlan();
      }).catch(function (x) { b.disabled = false; document.getElementById('pp-err').textContent = x.message; });
    }
  };
}
function empDeptDlg(empId) {
  var d = st.pv.data, e = d.employees.filter(function (x) { return x.id === empId; })[0], L = d.depts || [];
  if (!e) return;
  if (!L.length) { confirmDlg('Noch keine Abteilungen', 'Lege zuerst Abteilungen an, zum Beispiel Service, Buffet oder Küche. Danach kannst du sie hier zuweisen.', 'Abteilungen anlegen', deptsDlg); return; }
  openDlg('<div class="stack"><h2>' + esc(e.name) + '</h2><p class="small muted">Abteilungen anhaken, zu denen die Person gehört. Mehrere sind möglich.</p>' +
    '<div class="deptchecks">' + L.map(function (x) {
      return '<label class="check"><input type="checkbox" value="' + x.id + '"' + (x.members.indexOf(empId) >= 0 ? ' checked' : '') + '> ' + esc(x.name) + '</label>';
    }).join('') + '</div><p class="err" id="ed-err"></p>' +
    '<div class="row"><button class="btn grow" data-d="no">Abbrechen</button><button class="btn primary grow" data-d="ok">Speichern</button></div></div>');
  dlg.onclick = function (ev) {
    var b = ev.target.closest('[data-d]'); if (!b) return;
    if (b.getAttribute('data-d') === 'no') { closeDlg(); return; }
    var ids = Array.prototype.map.call(dlg.querySelectorAll('.deptchecks input:checked'), function (i) { return i.value; });
    b.disabled = true;
    rpc('chef_plan_emp_depts', { p_emp: empId, p_depts: ids }).then(function (r) {
      if (r && r.ok === false) { b.disabled = false; document.getElementById('ed-err').textContent = r.error; return; }
      closeDlg(); toast('Gespeichert'); planStale(); loadPlan();
    }).catch(function (x) { b.disabled = false; document.getElementById('ed-err').textContent = x.message; });
  };
}
function setPlanDept(id) {
  var pv = pvInit(); pv.dept = id || '';
  try { localStorage.setItem('sl.planDept', pv.dept); } catch (e) { /* egal */ }
  render();
}
function deptsDlg() {
  var list = (st.pv.data.depts || []).map(function (x) { return { id: x.id, name: x.name, n: x.members.length }; });
  if (!list.length) list.push({ id: null, name: '', n: 0 });
  function draw() {
    document.getElementById('dp-list').innerHTML = list.map(function (x, i) {
      return '<div class="pprow"><input type="text" data-dpn="' + i + '" value="' + esc(x.name) + '" maxlength="40" placeholder="z. B. Küche" aria-label="Name der Abteilung" autocomplete="off">' +
        '<span class="acts"><button type="button" class="btn sm" data-dpm="' + i + '|-1"' + (i ? '' : ' disabled') + ' aria-label="nach oben">↑</button><button type="button" class="btn sm" data-dpm="' + i + '|1"' + (i < list.length - 1 ? '' : ' disabled') + ' aria-label="nach unten">↓</button>' +
        '<button type="button" class="btn sm" data-dpx="' + i + '" aria-label="Löschen">✕</button></span></div>';
    }).join('');
  }
  openDlg('<div class="stack"><h2>Abteilungen</h2><p class="small muted">Zum Beispiel Küche, Service, Buffet. Danach im Dienstplan die Abteilung antippen und bei „Mitarbeiter &amp; Farben“ die Personen anhaken. Löschen entfernt nur die Abteilung, geplante Dienste bleiben.</p>' +
    '<div id="dp-list" class="pplist"></div><button type="button" class="btn" data-dpa="1">+ Abteilung</button><p class="err" id="dp-err"></p>' +
    '<div class="row"><button class="btn grow" data-d="no">Abbrechen</button><button class="btn primary grow" data-d="ok">Speichern</button></div></div>');
  draw();
  dlg.oninput = function (ev) { var v = ev.target.getAttribute('data-dpn'); if (v != null) list[+v].name = ev.target.value; };
  dlg.onclick = function (ev) {
    var b = ev.target.closest('button'); if (!b) return; var v;
    if (b.hasAttribute('data-dpa')) { list.push({ id: null, name: '', n: 0 }); draw(); var ins = dlg.querySelectorAll('[data-dpn]'); ins[ins.length - 1].focus(); return; }
    if ((v = b.getAttribute('data-dpm')) != null) { var a = v.split('|'), i = +a[0], j = i + (+a[1]), t = list[i]; list[i] = list[j]; list[j] = t; draw(); return; }
    if ((v = b.getAttribute('data-dpx')) != null) {
      var x = list[+v];
      if (x.n && !window.confirm('„' + x.name + '“ mit ' + plural(x.n, 'Person', 'Personen') + ' löschen? Die geplanten Dienste bleiben.')) return;
      list.splice(+v, 1); draw(); return;
    }
    var d2 = b.getAttribute('data-d');
    if (d2 === 'no') { dlg.oninput = null; closeDlg(); }
    else if (d2 === 'ok') {
      var names = {}, dup = null;
      list.forEach(function (x) { var k = x.name.trim().toLowerCase(); if (k && names[k]) dup = x.name.trim(); names[k] = 1; });
      if (dup) { document.getElementById('dp-err').textContent = '„' + dup + '“ steht doppelt in der Liste.'; return; }
      b.disabled = true;
      rpc('chef_plan_depts', { p_items: { items: list.map(function (x) { return { id: x.id, name: x.name.trim() }; }) } }).then(function (r) {
        if (!r.ok) { b.disabled = false; document.getElementById('dp-err').textContent = r.error; return; }
        dlg.oninput = null; closeDlg(); toast('Gespeichert'); planStale(); loadPlan();
      }).catch(function (x) { b.disabled = false; document.getElementById('dp-err').textContent = x.message; });
    }
  };
}
function planAction(a) {
  var pv = pvInit();
  if (a === 'pv-week' || a === 'pv-cal') { pv.mode = a === 'pv-week' ? 'week' : 'cal'; render(); return; }
  if (a === 'pv-today') { var t = curToday(); pv.week = mondayOf(t); pv.cy = +t.slice(0, 4); pv.cm = +t.slice(5, 7); render(); return; }
  if (a === 'pv-prev' || a === 'pv-next') {
    var s = a === 'pv-prev' ? -1 : 1;
    if (pv.mode === 'week') pv.week = addDays(pv.week, 7 * s);
    else { var dt = new Date(pv.cy, pv.cm - 1 + s, 1); pv.cy = dt.getFullYear(); pv.cm = dt.getMonth() + 1; }
    render(); return;
  }
  if (a === 'pv-copy') {
    confirmDlg('Vorwoche übernehmen?', 'Dienste und freie Tage aus KW ' + isoWeek(addDays(pv.week, -7)) + ' werden in diese Woche kopiert, nur in leere Felder. Urlaub und Krankenstand werden nicht kopiert.', 'Übernehmen', function () {
      rpc('chef_plan_copy', { p_week: pv.week, p_dept: pv.dept || null }).then(function (r) { toast(r.count ? plural(r.count, 'Feld', 'Felder') + ' übernommen' : 'Nichts zu übernehmen'); planStale(); loadPlan(); loadOverviewQuiet(); }).catch(function (e) { toast(e.message); });
    });
    return;
  }
  if (a === 'pv-notify') {
    var n = planEmps(pv.data).filter(function (e) { return e.changed; });
    confirmDlg('Mitarbeiter benachrichtigen?', n.map(function (e) { return e.name; }).join(', ') + ' ' + (n.length === 1 ? 'bekommt' : 'bekommen') + ' eine Push-Nachricht mit den Diensten der nächsten zwei Wochen.', 'Senden', function () {
      rpc('chef_plan_notify', { p_dept: pv.dept || null }).then(function (r) {
        toast(r.messages ? 'Gesendet an ' + plural(r.employees, 'Person', 'Personen') : 'Erledigt. Keine der Personen hat Benachrichtigungen eingeschaltet.');
        planStale(); loadPlan();
      }).catch(function (e) { toast(e.message); });
    });
    return;
  }
  if (a === 'pv-people') { planPeopleDlg(); return; }
  if (a === 'pv-depts') { deptsDlg(); return; }
  if (a === 'pv-times') { timesDlg(); return; }
  if (a === 'pv-print' || a === 'pv-share') {
    var dpx = pvDept(pv.data), r = pvRange(pv);
    var ttl = (pv.mode === 'week' ? 'Dienstplan ' : 'Abwesenheiten ') + (dpx ? dpx.name + ' · ' : '') + (pv.mode === 'week' ? 'KW ' + isoWeek(pv.week) + ' · ' + fmtDM(r[0]) + '–' + fmtDM(r[1]) + r[1].slice(0, 4) : MON[pv.cm - 1] + ' ' + pv.cy);
    var fn = (pv.mode === 'week' ? 'Dienstplan_' + (dpx ? dpx.name.replace(/[^\wäöüÄÖÜß-]+/g, '_') + '_' : '') + 'KW' + isoWeek(pv.week) : 'Abwesenheiten_' + pv.cy + '-' + pad2(pv.cm)) + '.png';
    var sel = pv.mode === 'week' ? 'table.plan' : 'table.cal';
    if (a === 'pv-share') { shareTable(sel, ttl, fn); return; }
    if (printOrShare(sel, ttl, fn)) return;
    document.body.classList.add(pv.mode === 'week' ? 'print-plan' : 'print-cal');
    setTimeout(function () { window.print(); document.body.classList.remove('print-plan', 'print-cal'); }, 50);
  }
}


/* Tabelle als Bild (PNG) zum Teilen. Am iPhone geht Drucken in der App vom Home-Bildschirm nicht,
   im Teilen-Menü gibt es aber „Drucken“, und das Bild lässt sich z. B. per WhatsApp schicken. */
function iosHome() { return /iP(hone|ad|od)/.test(navigator.userAgent) && isStandalone() || (navigator.maxTouchPoints > 1 && /Macintosh/.test(navigator.userAgent) && isStandalone()); }
function tableImage(table, title) {
  var wrap = table.parentNode, sl = wrap.scrollLeft; wrap.scrollLeft = 0;
  var tr0 = table.getBoundingClientRect(), pad = 16, head = title ? 34 : 0, sc = 2;
  var W = Math.ceil(table.scrollWidth) + pad * 2, H = Math.ceil(tr0.height) + pad * 2 + head;
  var cv = document.createElement('canvas'); cv.width = W * sc; cv.height = H * sc;
  var g = cv.getContext('2d'); g.scale(sc, sc);
  var cs0 = getComputedStyle(document.body);
  g.fillStyle = '#ffffff'; g.fillRect(0, 0, W, H);
  if (title) { g.fillStyle = '#1c2620'; g.font = '700 18px ' + cs0.fontFamily; g.textBaseline = 'middle'; g.fillText(title, pad, pad + 12); }
  function bg(el) {
    for (var x = el; x && x !== table.parentNode; x = x.parentNode) {
      var c = getComputedStyle(x).backgroundColor;
      if (c && c !== 'transparent' && !/rgba\(.*,\s*0\)$/.test(c)) return c;
    }
    return '#ffffff';
  }
  Array.prototype.forEach.call(table.querySelectorAll('th,td'), function (el) {
    var r = el.getBoundingClientRect(), x = r.left - tr0.left + pad, y = r.top - tr0.top + pad + head, w = r.width, h = r.height;
    if (!w || !h) return;
    var cs = getComputedStyle(el);
    g.fillStyle = bg(el); g.fillRect(x, y, w, h);
    g.strokeStyle = '#555'; g.lineWidth = 1; g.strokeRect(x + .5, y + .5, w, h);
    var main = '', small = [];
    Array.prototype.forEach.call(el.childNodes, function (n) {
      if (n.nodeType === 3) main += n.textContent;
      else if (n.nodeType === 1 && !n.classList.contains('info') && !n.classList.contains('noprint') && n.tagName !== 'BUTTON' && n.tagName !== 'svg') {
        if (n.tagName === 'SMALL') small.push(n.textContent.trim()); else main += n.textContent;
      }
    });
    main = main.trim(); small = small.filter(Boolean);
    var lines = [], fsz = Math.min(parseFloat(cs.fontSize) || 14, 15);
    if (main) lines.push([main, cs.fontWeight + ' ' + fsz + 'px ' + cs.fontFamily, cs.color]);
    small.forEach(function (t) { lines.push([t, '500 ' + Math.round(fsz * .78) + 'px ' + cs0.fontFamily, '#5f6b63']); });
    if (!lines.length) return;
    var lh = fsz * 1.2, left = cs.textAlign === 'left' || cs.textAlign === 'start';
    var y0 = y + h / 2 - (lines.length - 1) * lh / 2;
    g.save(); g.beginPath(); g.rect(x + 2, y, w - 4, h); g.clip();
    lines.forEach(function (L, i) {
      g.font = L[1]; g.fillStyle = L[2]; g.textBaseline = 'middle'; g.textAlign = left ? 'left' : 'center';
      g.fillText(L[0], left ? x + 8 : x + w / 2, y0 + i * lh);
    });
    g.restore();
  });
  wrap.scrollLeft = sl;
  var u = cv.toDataURL('image/png'), bin = atob(u.split(',')[1]), arr = new Uint8Array(bin.length);
  for (var i = 0; i < bin.length; i++) arr[i] = bin.charCodeAt(i);
  return new Blob([arr], { type: 'image/png' });
}
function shareFile(blob, name, hint) {
  var file = null;
  try { file = new File([blob], name, { type: blob.type }); } catch (e) { file = null; }
  function save() {
    var a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = name; document.body.appendChild(a); a.click();
    setTimeout(function () { URL.revokeObjectURL(a.href); a.remove(); }, 2000); toast('Bild gespeichert: ' + name);
  }
  if (file && navigator.canShare && navigator.canShare({ files: [file] })) {
    navigator.share({ files: [file], title: name.replace(/\.png$/, '') }).catch(function (e) { if (e && e.name !== 'AbortError') save(); });
    if (hint) toast(hint);
  } else save();
}
function shareTable(sel, title, name, hint) {
  var t = document.querySelector(sel);
  if (!t) { toast('Nichts zum Teilen gefunden.'); return; }
  try { shareFile(tableImage(t, title), name, hint); } catch (e) { toast('Das Bild konnte nicht erstellt werden.'); }
}
function printOrShare(sel, title, name) {
  if (iosHome()) { shareTable(sel, title, name, 'Zum Drucken im Teilen-Menü „Drucken“ wählen.'); return true; }
  return false;
}

/* ================================================================ Chef: Heute, Urlaubsanträge, Krankmeldungen */
function todayPanel(d) {
  var td = d.today, E = {}, P = {}, rows = [], order = { dienst: 0, geplant: 1, fertig: 2, ks: 3, u: 4, za: 5 };
  (d.today_entries || []).forEach(function (x) { if (x.date === td) E[x.employee_id] = x; });
  (d.today_plan || []).forEach(function (p) { P[p.employee_id] = p; });
  var nowMin = (function () { var n = new Date(); return n.getHours() * 60 + n.getMinutes(); })();
  d.employees.forEach(function (e) {
    if (!e.active) return;
    var x = E[e.id], p = P[e.id], s = null;
    if (x && x.kind === 'w' && !x.bis) s = ['dienst', 'im Dienst seit ' + x.von];
    else if (x && x.kind === 'w') s = ['fertig', 'war da ' + x.von + '–' + x.bis];
    else if (x && x.kind !== 'f') s = [x.kind, KIND[x.kind]];
    else if (!x && p && p.code === 'w') s = ['geplant', 'geplant' + (p.von ? ' ab ' + p.von : '') + (p.note ? ' · ' + p.note : '') + ' · noch nicht eingetragen', p.von && toMin(p.von) + 30 < nowMin];
    if (s) rows.push({ e: e, s: s });
  });
  rows.sort(function (a, b) { return order[a.s[0]] - order[b.s[0]] || a.e.name.localeCompare(b.e.name); });
  var c = {}; rows.forEach(function (r) { c[r.s[0]] = (c[r.s[0]] || 0) + 1; });
  var sum = [[c.dienst, 'im Dienst'], [c.geplant, 'geplant'], [c.fertig, 'fertig'], [c.ks, 'krank'], [(c.u || 0) + (c.za || 0), 'Urlaub/ZA']]
    .filter(function (x) { return x[0]; }).map(function (x) { return '<b>' + x[0] + '</b> ' + x[1]; }).join(' · ');
  var h = '<section class="panel"><h2>Heute · ' + esc(fmtDay(td)) + infoI('t_heute') + '</h2>';
  if (!rows.length) return h + '<p class="muted">Für heute ist niemand geplant oder eingetragen.</p></section>';
  return h + '<p class="small">' + sum + '</p><div class="list today-list">' + rows.map(function (r) {
    return '<div><span class="name"><b>' + esc(r.e.name) + '</b></span><span class="chip st-' + r.s[0] + (r.s[2] ? ' late' : '') + '">' + esc(r.s[1]) + '</span></div>';
  }).join('') + '</div></section>';
}
function leavePendingPanel(d) {
  var h = '<section class="panel"><h2>Urlaubsanträge' + infoI('t_urlaub') + '</h2>';
  if (!d.leave_pending.length) h += '<p class="muted">Keine offenen Urlaubsanträge.</p>';
  else h += '<div>' + d.leave_pending.map(function (r) {
    var k = r.chk || {}, word = r.kind === 'u' ? 'Urlaub' : 'Guttage';
    return '<div class="req"><div class="what"><b>' + esc(empName(r.employee_id)) + ' · ' + esc(LKIND[r.kind]) + '</b>' +
      '<span class="cmp"><b>' + esc(rangeText(r.from, r.to)) + '</b>' + (k.counted != null ? ' · zählt ' + esc(daysText(k.counted)) + ' · ' + word + ' danach ' + esc(daysText(k.left_after)) : '') + '</span>' +
      (r.note ? '<span class="note">„' + esc(r.note) + '“</span>' : '') + '<span class="small muted">beantragt am ' + esc(stamp(r.created_at)) + '</span></div>' +
      '<div class="acts"><button class="btn sm danger" data-lreject="' + r.id + '">Ablehnen</button><button class="btn sm primary" data-lapprove="' + r.id + '">Genehmigen</button></div></div>';
  }).join('') + '</div>';
  return h + '</section>';
}
function wishPanel(d) {
  var list = d.wish_pending || [];
  if (!list.length) return '';
  return '<section class="panel"><h2>Dienstplanwünsche' + infoI('t_wunsch') + '</h2><div>' + list.map(function (w) {
    return '<div class="req"><div class="what"><b>' + esc(empName(w.employee_id)) + ' · ' + esc(WKIND[w.kind]) + '</b>' +
      '<span class="cmp"><b>' + esc(rangeText(w.from, w.to)) + '</b> · ' + esc(wishText(w)) + '</span>' +
      (w.note && w.kind !== 'sonst' ? '<span class="note">„' + esc(w.note) + '“</span>' : '') + '<span class="small muted">gewünscht am ' + esc(stamp(w.created_at)) + '</span></div>' +
      '<div class="acts"><button class="btn sm danger" data-wreject="' + w.id + '">Ablehnen</button><button class="btn sm primary" data-waccept="' + w.id + '">Berücksichtigen</button></div></div>';
  }).join('') + '</div></section>';
}
function decideWish(id, accept) {
  var w = (st.ov.wish_pending || []).filter(function (x) { return x.id === id; })[0]; if (!w) return;
  var canApply = accept && (w.kind === 'frei' || w.kind === 'spaeter');
  openDlg('<form class="stack" id="wdform"><h2>' + (accept ? 'Wunsch berücksichtigen' : 'Wunsch ablehnen') + '</h2>' +
    '<p><b>' + esc(empName(w.employee_id)) + '</b>, ' + esc(rangeText(w.from, w.to)) + '<br>' + esc(wishText(w)) + '</p>' +
    (canApply ? '<label class="check"><input type="checkbox" id="wd-apply" checked> ' + (w.kind === 'frei' ? 'Gleich im Dienstplan umsetzen: geplante Dienste an diesen Tagen werden FREI' : 'Gleich im Dienstplan umsetzen: geplante Dienste beginnen frühestens um ' + esc(w.von)) + '</label>' +
      '<p class="small muted">Urlaub, Guttage, Krankenstand und schon eingetragene Tage bleiben unverändert.</p>' : '') +
    (accept ? '<p class="small muted">Der Wunsch bleibt im Dienstplan markiert, damit er beim Planen der nächsten Wochen sichtbar ist.</p>' : '') +
    '<label class="lbl">Notiz an den Mitarbeiter (freiwillig)<textarea id="wd-note" maxlength="300"></textarea></label><p class="err" id="wd-err"></p>' +
    '<div class="row"><button type="button" class="btn grow" data-d="no">Abbrechen</button><button class="btn grow ' + (accept ? 'primary' : 'danger') + '">' + (accept ? 'Berücksichtigen' : 'Ablehnen') + '</button></div></form>');
  dlg.onclick = function (ev) { if (ev.target.closest('[data-d=no]')) closeDlg(); };
  document.getElementById('wdform').onsubmit = function (ev) {
    ev.preventDefault(); var b = ev.target.querySelector('button.grow:last-child'); b.disabled = true;
    var ap = document.getElementById('wd-apply');
    rpc('chef_wish_decide', { p_id: id, p_accept: accept, p_note: document.getElementById('wd-note').value, p_apply: !!(ap && ap.checked) }).then(function (x) {
      if (!x.ok) { b.disabled = false; document.getElementById('wd-err').textContent = x.error; return; }
      closeDlg(); toast(accept ? 'Berücksichtigt' + (x.changed ? ', ' + plural(x.changed, 'Tag', 'Tage') + ' im Dienstplan angepasst' : '') : 'Abgelehnt');
      planStale(); loadOverview();
    }).catch(function (x) { b.disabled = false; document.getElementById('wd-err').textContent = x.message; });
  };
}
function sickPanel(d) {
  if (!d.sick_new.length) return '';
  return '<section class="panel"><h2>Neue Krankmeldungen' + infoI('t_krank') + '</h2><div class="list">' + d.sick_new.map(function (s) {
    return '<div><span class="name"><b>' + esc(empName(s.employee_id)) + '</b><small>für ' + esc(fmtDay(s.day)) + ' · gesendet ' + esc(stamp(s.created_at)) + '</small></span><button class="btn sm primary" data-sick="' + s.id + '">Ansehen</button></div>';
  }).join('') + '</div></section>';
}
function decideLeave(id, approve) {
  var r = st.ov.leave_pending.filter(function (x) { return x.id === id; })[0]; if (!r) return;
  openDlg('<form class="stack" id="ldform"><h2>' + (approve ? 'Urlaub genehmigen' : 'Urlaub ablehnen') + '</h2>' +
    '<p><b>' + esc(empName(r.employee_id)) + '</b>, ' + esc(LKIND[r.kind]) + '<br>' + esc(rangeText(r.from, r.to)) + '</p>' +
    (approve ? '<p class="small muted">Die Tage kommen in den Dienstplan und in die Stundenliste. Feiertage und laut Plan freie Tage bleiben frei.</p>' : '') +
    '<label class="lbl">Notiz an den Mitarbeiter (freiwillig)<textarea id="ld-note" maxlength="300"></textarea></label><p class="err" id="ld-err"></p>' +
    '<div class="row"><button type="button" class="btn grow" data-d="no">Abbrechen</button><button class="btn grow ' + (approve ? 'primary' : 'danger') + '">' + (approve ? 'Genehmigen' : 'Ablehnen') + '</button></div></form>');
  dlg.onclick = function (ev) { if (ev.target.closest('[data-d=no]')) closeDlg(); };
  document.getElementById('ldform').onsubmit = function (ev) {
    ev.preventDefault(); var b = ev.target.querySelector('button.grow:last-child'); b.disabled = true;
    rpc('chef_leave_decide', { p_id: id, p_approve: approve, p_note: document.getElementById('ld-note').value }).then(function (x) {
      if (!x.ok) { b.disabled = false; document.getElementById('ld-err').textContent = x.error; return; }
      closeDlg(); toast(x.warning || (approve ? 'Genehmigt' : 'Abgelehnt')); planStale(); loadOverview();
    }).catch(function (x) { b.disabled = false; document.getElementById('ld-err').textContent = x.message; });
  };
}
function b64Blob(b64, mime) { var bin = atob(b64), u = new Uint8Array(bin.length); for (var i = 0; i < bin.length; i++) u[i] = bin.charCodeAt(i); return new Blob([u], { type: mime }); }
function sickView(id, back) {
  var emp = st.view === 'emp' && st.emp;
  openDlg('<div class="stack"><h2>Krankmeldung</h2>' + spinner() + '</div>');
  (emp ? rpc('emp_sick_note', { p_token: st.emp.token, p_id: id }) : rpc('chef_sick_note', { p_id: id })).then(function (r) {
    if (!r.ok) { closeDlg(); toast(r.error); return; }
    var url = URL.createObjectURL(b64Blob(r.data, r.mime)), ext = r.mime === 'application/pdf' ? 'pdf' : 'jpg';
    var fname = 'Krankmeldung_' + r.employee.replace(/[^A-Za-z0-9ÄÖÜäöüß_-]+/g, '_') + '_' + r.day + '.' + ext;
    openDlg('<div class="stack"><h2>Krankmeldung</h2><p><b>' + esc(r.employee) + '</b> · für ' + esc(fmtDayLong(r.day)) + '<br><span class="small muted">gesendet ' + esc(stamp(r.created_at)) + '</span></p>' +
      (r.mime === 'application/pdf' ? '<p><a class="btn primary" href="' + url + '" target="_blank" rel="noopener">PDF öffnen</a></p>' : '<img class="sickimg" src="' + url + '" alt="Krankmeldung">') +
      '<div class="row"><a class="btn grow" href="' + url + '" download="' + esc(fname) + '">Herunterladen</a>' + (emp ? '' : '<button class="btn danger grow" data-d="del">Löschen</button>') + '<button class="btn primary grow" data-d="no">' + (back ? 'Zurück' : 'Schließen') + '</button></div>' +
      (emp ? '<p class="small muted">' + (r.seen ? 'Vom Chef angesehen.' : 'Noch nicht vom Chef angesehen.') + '</p>' : '') + '</div>');
    dlg.onclick = function (ev) {
      var b = ev.target.closest('[data-d]'); if (!b) return;
      if (b.getAttribute('data-d') === 'no') { closeDlg(); URL.revokeObjectURL(url); if (emp) { if (back) back(); } else loadOverview(); }
      else confirmDlg('Krankmeldung löschen?', 'Die Datei ist danach weg. Vorher herunterladen, falls sie aufgehoben werden muss.', 'Löschen', function () {
        act(rpc('chef_sick_note_delete', { p_id: id }), 'Gelöscht'); URL.revokeObjectURL(url);
      }, true);
    };
  }).catch(function (x) { closeDlg(); toast(x.message); });
}

/* ================================================================ Excel-Datei (xlsx) ohne Zusatzbibliothek
   Ein xlsx ist ein ZIP mit XML-Dateien. Gespeichert wird unkomprimiert, das reicht für ein paar hundert Zeilen. */
var CRC_T = (function () { var t = [], c, n, k; for (n = 0; n < 256; n++) { c = n; for (k = 0; k < 8; k++) c = c & 1 ? 0xEDB88320 ^ (c >>> 1) : c >>> 1; t[n] = c >>> 0; } return t; })();
function crc32(u) { var c = 0xFFFFFFFF; for (var i = 0; i < u.length; i++) c = CRC_T[(c ^ u[i]) & 0xFF] ^ (c >>> 8); return (c ^ 0xFFFFFFFF) >>> 0; }
function zipStore(files) {
  var enc = new TextEncoder(), parts = [], central = [], off = 0, now = new Date();
  var dt = ((now.getHours() << 11) | (now.getMinutes() << 5) | (now.getSeconds() >> 1)) & 0xFFFF, dd = (((now.getFullYear() - 1980) << 9) | ((now.getMonth() + 1) << 5) | now.getDate()) & 0xFFFF;
  function hdr(size) { return new DataView(new ArrayBuffer(size)); }
  files.forEach(function (f) {
    var name = enc.encode(f.name), data = typeof f.data === 'string' ? enc.encode(f.data) : f.data, crc = crc32(data);
    var l = hdr(30); l.setUint32(0, 0x04034b50, true); l.setUint16(4, 20, true); l.setUint16(6, 0x0800, true); l.setUint16(8, 0, true);
    l.setUint16(10, dt, true); l.setUint16(12, dd, true); l.setUint32(14, crc, true); l.setUint32(18, data.length, true); l.setUint32(22, data.length, true);
    l.setUint16(26, name.length, true); l.setUint16(28, 0, true);
    parts.push(new Uint8Array(l.buffer), name, data);
    var c = hdr(46); c.setUint32(0, 0x02014b50, true); c.setUint16(4, 20, true); c.setUint16(6, 20, true); c.setUint16(8, 0x0800, true); c.setUint16(10, 0, true);
    c.setUint16(12, dt, true); c.setUint16(14, dd, true); c.setUint32(16, crc, true); c.setUint32(20, data.length, true); c.setUint32(24, data.length, true);
    c.setUint16(28, name.length, true); c.setUint32(42, off, true);
    central.push(new Uint8Array(c.buffer), name);
    off += 30 + name.length + data.length;
  });
  var csize = central.reduce(function (s, x) { return s + x.length; }, 0), e = hdr(22);
  e.setUint32(0, 0x06054b50, true); e.setUint16(8, files.length, true); e.setUint16(10, files.length, true); e.setUint32(12, csize, true); e.setUint32(16, off, true);
  return new Blob(parts.concat(central, [new Uint8Array(e.buffer)]), { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' });
}
function xEsc(s) { return String(s).replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F]/g, '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;'); }
function colName(i) { var s = ''; i++; while (i) { var m = (i - 1) % 26; s = String.fromCharCode(65 + m) + s; i = Math.floor((i - 1) / 26); } return s; }
// Zelle: Text, Zahl, null oder { v, s (Stil), f (Formel) }. Stile: 1 Kopf, 2 Zahl 0,00, 3 fett, 4 Datum, 5 Titel, 6 fett 0,00
function xSheet(sh) {
  var rows = sh.rows.map(function (r, ri) {
    return '<row r="' + (ri + 1) + '">' + r.map(function (c, ci) {
      if (c == null || c === '') return '';
      var ref = colName(ci) + (ri + 1), o = typeof c === 'object' ? c : { v: c }, s = o.s ? ' s="' + o.s + '"' : '';
      if (o.f) return '<c r="' + ref + '"' + s + '><f>' + xEsc(o.f) + '</f>' + (typeof o.v === 'number' ? '<v>' + o.v + '</v>' : '') + '</c>';
      if (typeof o.v === 'number' && isFinite(o.v)) return '<c r="' + ref + '"' + s + '><v>' + o.v + '</v></c>';
      return '<c r="' + ref + '"' + s + ' t="inlineStr"><is><t xml:space="preserve">' + xEsc(o.v) + '</t></is></c>';
    }).join('') + '</row>';
  }).join('');
  var fr = sh.freeze ? '<sheetViews><sheetView workbookViewId="0"><pane xSplit="' + (sh.freezeCol || 0) + '" ySplit="' + sh.freeze + '" topLeftCell="' + colName(sh.freezeCol || 0) + (sh.freeze + 1) + '" activePane="bottomRight" state="frozen"/></sheetView></sheetViews>' : '';
  var cols = sh.widths ? '<cols>' + sh.widths.map(function (w, i) { return '<col min="' + (i + 1) + '" max="' + (i + 1) + '" width="' + w + '" customWidth="1"/>'; }).join('') + '</cols>' : '';
  return '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships">' +
    fr + cols + '<sheetData>' + rows + '</sheetData>' + (sh.landscape ? '<pageSetup orientation="landscape" paperSize="9" fitToWidth="1" fitToHeight="0"/>' : '') + '</worksheet>';
}
function buildXlsx(sheets) {
  var ns = 'http://schemas.openxmlformats.org/', files = [];
  files.push({ name: '[Content_Types].xml', data: '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Types xmlns="' + ns + 'package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/>' +
    '<Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/><Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/>' +
    sheets.map(function (s, i) { return '<Override PartName="/xl/worksheets/sheet' + (i + 1) + '.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>'; }).join('') + '</Types>' });
  files.push({ name: '_rels/.rels', data: '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="' + ns + 'package/2006/relationships"><Relationship Id="rId1" Type="' + ns + 'officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/></Relationships>' });
  files.push({ name: 'xl/workbook.xml', data: '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><workbook xmlns="' + ns + 'spreadsheetml/2006/main" xmlns:r="' + ns + 'officeDocument/2006/relationships"><sheets>' +
    sheets.map(function (s, i) { return '<sheet name="' + xEsc(s.name) + '" sheetId="' + (i + 1) + '" r:id="rId' + (i + 1) + '"/>'; }).join('') + '</sheets></workbook>' });
  files.push({ name: 'xl/_rels/workbook.xml.rels', data: '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="' + ns + 'package/2006/relationships">' +
    sheets.map(function (s, i) { return '<Relationship Id="rId' + (i + 1) + '" Type="' + ns + 'officeDocument/2006/relationships/worksheet" Target="worksheets/sheet' + (i + 1) + '.xml"/>'; }).join('') +
    '<Relationship Id="rId' + (sheets.length + 1) + '" Type="' + ns + 'officeDocument/2006/relationships/styles" Target="styles.xml"/></Relationships>' });
  files.push({ name: 'xl/styles.xml', data: '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><styleSheet xmlns="' + ns + 'spreadsheetml/2006/main">' +
    '<numFmts count="2"><numFmt numFmtId="164" formatCode="0.00"/><numFmt numFmtId="165" formatCode="dd.mm.yyyy"/></numFmts>' +
    '<fonts count="3"><font><sz val="11"/><name val="Calibri"/></font><font><b/><sz val="11"/><name val="Calibri"/></font><font><b/><sz val="14"/><name val="Calibri"/></font></fonts>' +
    '<fills count="3"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill><fill><patternFill patternType="solid"><fgColor rgb="FFE9F0E3"/><bgColor indexed="64"/></patternFill></fill></fills>' +
    '<borders count="1"><border><left/><right/><top/><bottom/><diagonal/></border></borders><cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs>' +
    '<cellXfs count="7"><xf numFmtId="0" fontId="0" fillId="0" borderId="0" xfId="0"/>' +
    '<xf numFmtId="0" fontId="1" fillId="2" borderId="0" xfId="0" applyFont="1" applyFill="1" applyAlignment="1"><alignment wrapText="1" vertical="top"/></xf>' +
    '<xf numFmtId="164" fontId="0" fillId="0" borderId="0" xfId="0" applyNumberFormat="1"/>' +
    '<xf numFmtId="0" fontId="1" fillId="0" borderId="0" xfId="0" applyFont="1"/>' +
    '<xf numFmtId="165" fontId="0" fillId="0" borderId="0" xfId="0" applyNumberFormat="1"/>' +
    '<xf numFmtId="0" fontId="2" fillId="0" borderId="0" xfId="0" applyFont="1"/>' +
    '<xf numFmtId="164" fontId="1" fillId="0" borderId="0" xfId="0" applyNumberFormat="1" applyFont="1"/></cellXfs>' +
    '<cellStyles count="1"><cellStyle name="Normal" xfId="0" builtinId="0"/></cellStyles></styleSheet>' });
  sheets.forEach(function (s, i) { files.push({ name: 'xl/worksheets/sheet' + (i + 1) + '.xml', data: xSheet(s) }); });
  return zipStore(files);
}
function xDate(k) { var p = parts(k); return (Date.UTC(p[0], p[1] - 1, p[2]) - Date.UTC(1899, 11, 30)) / 864e5; }
function hrs(min) { return Math.round(min / 60 * 100) / 100; }
// Nachtstunden 22:00–06:00 eines Dienstes (ohne Pausenabzug)
function nightMin(x) {
  if (!x || x.kind !== 'w' || !x.von || !x.bis) return 0;
  var a = toMin(x.von), b = toMin(x.bis); if (b <= a) b += 1440;
  return [[0, 360], [1320, 1800], [2760, 2880]].reduce(function (s, w) { return s + Math.max(0, Math.min(b, w[1]) - Math.max(a, w[0])); }, 0);
}
function exportXlsx() {
  var d = st.ov, S = sums(d), H = holidays(st.y), pre = ymd(st.y, st.m, 1).slice(0, 8), mn = MON[st.m - 1] + ' ' + st.y, n = daysIn(st.y, st.m);
  var byEmp = {}; d.entries.forEach(function (x) { if (x.date.slice(0, 8) === pre) (byEmp[x.employee_id] = byEmp[x.employee_id] || []).push(x); });
  var emps = d.employees.filter(function (e) { return e.active || hasMonth(S[e.id]); });
  var conf = d.confirms || {};
  // Blatt 1: Lohnverrechnung (eine Zeile pro Person)
  var head = ['Mitarbeiter', 'Benutzername', 'Eintritt', 'Tage/Woche', 'Std./Woche', 'Arbeitstage', 'Arbeitsstunden', 'davon Sonntag (h)', 'davon Feiertag (h)', 'davon Nacht 22–6 (h)',
    'Krankenstand Tage', 'Krankenstand h', 'Urlaub Tage', 'Urlaub h', 'ZA Tage', 'ZA h', 'Feiertag bezahlt Tage', 'Feiertag bezahlt h', 'Ist gesamt (h)', 'Soll (h)', 'Differenz (h)', 'Überstunden-Konto (h)', 'Urlaub übrig (Tage)', 'Guttage übrig', 'Dienste ohne Ende', 'Vom Mitarbeiter bestätigt'];
  var r1 = [[{ v: 'Stundenliste Weingut Feuerwehr Wagner · ' + mn, s: 5 }], ['Erstellt am ' + stamp(new Date().toISOString()) + ' · Stunden als Dezimalzahl (7,50 = 7 Stunden 30 Minuten)'], [], head.map(function (t) { return { v: t, s: 1 }; })];
  emps.forEach(function (e) {
    var s = S[e.id] || calcMonth([], e, st.y, st.m), list = byEmp[e.id] || [], sun = 0, hol = 0, night = 0, cyc = cycleFor(e, ymd(st.y, st.m, 1));
    list.forEach(function (x) { if (x.kind !== 'w' || !x.bis) return; var m = minutesOf(x); if (H[x.date]) hol += m; else if (dateObj(x.date).getDay() === 0) sun += m; night += nightMin(x); });
    var cf = conf[e.id];
    r1.push([e.name, e.username, e.leave && e.leave.entry_date ? { v: xDate(e.leave.entry_date), s: 4 } : '', cyc.days || '', cyc.hours || '',
      s.workDays, { v: hrs(s.workMin), s: 2 }, { v: hrs(sun), s: 2 }, { v: hrs(hol), s: 2 }, { v: hrs(night), s: 2 },
      s.ks, { v: hrs(s.ksMin), s: 2 }, s.u, { v: hrs(s.uMin), s: 2 }, s.za, { v: hrs(s.zaMin), s: 2 }, s.holPaid || 0, { v: hrs(s.holPaidMin || 0), s: 2 }, { v: hrs(s.total), s: 2 },
      s.noCycle ? '' : { v: hrs(s.soll), s: 2 }, s.noCycle || s.phase === 'future' ? '' : { v: hrs(s.diff), s: 2 },
      s.ot && !s.ot.no_cycle ? { v: hrs(s.ot.balance_min), s: 2 } : '', e.leave ? +e.leave.u_left : '', e.leave ? +e.leave.za_left : '', s.open || '',
      cf ? stamp(cf.at) + (cf.changed ? ' (danach geändert)' : '') : 'nein']);
  });
  var last = r1.length, first = 5;
  if (emps.length) r1.push([{ v: 'Summe', s: 3 }, '', '', '', ''].concat([5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15, 16, 17, 18].map(function (ci) {
    var col = colName(ci), sty = [5, 10, 12, 14, 16].indexOf(ci) >= 0 ? 3 : 6;
    return { f: 'SUM(' + col + first + ':' + col + last + ')', s: sty };
  })));
  r1.push([]); r1.push(['Hinweise: Sonntags- und Feiertagsstunden zählen Dienste, die an diesem Tag beginnen. Nachtstunden ohne Pausenabzug. Krankenstand, Urlaub, ZA und bezahlte Feiertage (Feiertag ohne Dienst, solange in der Woche Tage laut Zyklus fehlen) mit den Stunden laut Arbeitszyklus.']);
  r1.push(['Soll = Wochenstunden × Kalendertage ÷ 7. Differenz im laufenden Monat bis heute. Überstunden-Konto: Stand Monatsende (bzw. heute) inklusive Buchungen.']);
  // Blatt 2: Einzelaufstellung
  var r2 = [['Mitarbeiter', 'Datum', 'Tag', 'Art', 'von', 'bis', 'Pause (min)', 'Stunden', 'Nacht 22–6 (h)', 'Feiertag', 'Sonntag'].map(function (t) { return { v: t, s: 1 }; })];
  emps.forEach(function (e) {
    var cr = S[e.id] ? S[e.id].credit : {}, hcr = S[e.id] && S[e.id].holCredit || {}, li = (byEmp[e.id] || []).slice(), hadE = mapBy(li);
    Object.keys(hcr).forEach(function (k) { if (!hadE[k]) li.push({ date: k, kind: 'f' }); });
    li.sort(function (a, b) { return a.date < b.date ? -1 : 1; }).forEach(function (x) {
      var hp = hcr[x.date] != null && x.kind !== 'w' && x.kind !== 'ks';
      var h2 = hp ? hrs(hcr[x.date]) : x.kind === 'w' && x.bis ? hrs(minutesOf(x)) : (x.kind === 'ks' || x.kind === 'u' || x.kind === 'za') ? hrs(+cr[x.date] || 0) : '';
      r2.push([e.name, { v: xDate(x.date), s: 4 }, WD[dateObj(x.date).getDay()], (hp ? 'Feiertag bezahlt' + (x.kind !== 'f' ? ' (' + KIND[x.kind] + ')' : '') : KIND[x.kind]) + (x.kind === 'w' && !x.bis ? ' (Ende fehlt)' : ''), x.von || '', x.bis || '',
        x.kind === 'w' ? x.pause : '', h2 === '' ? '' : { v: h2, s: 2 }, x.kind === 'w' && x.bis ? { v: hrs(nightMin(x)), s: 2 } : '', H[x.date] || '', dateObj(x.date).getDay() === 0 ? 'ja' : '']);
    });
  });
  // Blatt 3: Monatsübersicht wie ein Kalender (Stunden oder Kürzel)
  var r3 = [[{ v: 'Mitarbeiter', s: 1 }]], i;
  for (i = 1; i <= n; i++) { var k = ymd(st.y, st.m, i); r3[0].push({ v: WD[dateObj(k).getDay()] + ' ' + i + (H[k] ? ' FT' : ''), s: 1 }); }
  r3[0].push({ v: 'Summe h', s: 1 });
  var KUR = { f: 'F', ks: 'KR', u: 'U', za: 'ZA' };
  emps.forEach(function (e) {
    var E = mapBy(byEmp[e.id] || []), row = [e.name], HC = S[e.id] && S[e.id].holCredit || {};
    for (i = 1; i <= n; i++) { var kk = ymd(st.y, st.m, i), x = E[kk]; row.push(HC[kk] != null && (!x || x.kind !== 'w' && x.kind !== 'ks') ? 'FT' : !x ? '' : x.kind === 'w' ? (x.bis ? { v: hrs(minutesOf(x)), s: 2 } : 'offen') : KUR[x.kind]); }
    row.push({ v: hrs((S[e.id] || { total: 0 }).total), s: 6 }); r3.push(row);
  });
  r3.push([]); r3.push(['Zahl = gearbeitete Stunden, F = frei, KR = Krankenstand, U = Urlaub, ZA = Zeitausgleich, FT = Feiertag bezahlt (ohne Dienst, zählt mit den Tagesstunden). Summe inklusive KR, Urlaub, ZA und FT.']);
  var widths3 = [24]; for (i = 0; i < n; i++) widths3.push(6.5); widths3.push(9);
  var blob = buildXlsx([
    { name: 'Lohnverrechnung', rows: r1, freeze: 4, freezeCol: 1, landscape: true, widths: [24, 16, 11, 9, 9, 10, 11, 10, 10, 10, 10, 10, 9, 9, 8, 8, 10, 10, 11, 9, 10, 12, 10, 10, 9, 22] },
    { name: 'Einzelaufstellung', rows: r2, freeze: 1, widths: [24, 11, 5, 16, 7, 7, 9, 9, 11, 18, 8] },
    { name: 'Kalender', rows: r3, freeze: 1, freezeCol: 1, landscape: true, widths: widths3 }
  ]);
  var a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = 'Lohnverrechnung_' + st.y + '-' + pad2(st.m) + '.xlsx';
  document.body.appendChild(a); a.click(); a.remove(); setTimeout(function () { URL.revokeObjectURL(a.href); }, 3000);
  toast('Excel-Datei wird gespeichert');
}

/* Exporte */
function download(name, text, mime) {
  var a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([text], { type: mime })); a.download = name;
  document.body.appendChild(a); a.click(); a.remove(); setTimeout(function () { URL.revokeObjectURL(a.href); }, 3000);
}
function exportCsv() {
  var d = st.ov, S = sums(d), H = holidays(st.y), pre = ymd(st.y, st.m, 1).slice(0, 8);
  var rows = [['Mitarbeiter', 'Benutzername', 'Datum', 'Tag', 'Art', 'von', 'bis', 'Pause (min)', 'Stunden', 'Feiertag']];
  var byEmp = {};
  d.entries.forEach(function (x) { if (x.date.slice(0, 8) === pre) (byEmp[x.employee_id] = byEmp[x.employee_id] || []).push(x); });
  d.employees.forEach(function (e) {
    var cr = S[e.id] ? S[e.id].credit : {};
    (byEmp[e.id] || []).sort(function (a, b) { return a.date < b.date ? -1 : 1; }).forEach(function (x) {
      var dt = dateObj(x.date), hrs = '';
      if (x.kind === 'w' && x.bis) hrs = fmtH(minutesOf(x)); else if (x.kind === 'ks' || x.kind === 'u' || x.kind === 'za') hrs = fmtH(+cr[x.date] || 0);
      rows.push([e.name, e.username, pad2(dt.getDate()) + '.' + pad2(dt.getMonth() + 1) + '.' + dt.getFullYear(), WD[dt.getDay()], KIND[x.kind],
        x.von || '', x.bis || '', x.kind === 'w' ? x.pause : '', hrs, H[x.date] || '']);
    });
  });
  rows.push([]); rows.push(['Summe ' + MON[st.m - 1] + ' ' + st.y, 'Arbeitszyklus', 'Arbeitstage', 'Arbeitsstunden', 'Feiertage gearbeitet', 'Feiertagsstunden',
    'KR-Tage', 'KR-Stunden', 'Urlaubstage', 'Urlaubsstunden', 'ZA-Tage', 'ZA-Stunden', 'Feiertag bezahlt Tage', 'Feiertag bezahlt Stunden', 'Ist-Stunden', 'Soll-Stunden', 'Differenz', 'Überstunden-Konto', 'Urlaub übrig (heute)', 'ZA übrig (heute)']);
  d.employees.forEach(function (e) {
    var s = S[e.id]; if (!hasMonth(s) && !e.active) return; s = s || calcMonth([], e, st.y, st.m);
    rows.push([e.name, cycleText(e), s.workDays, fmtH(s.workMin), s.holDays, fmtH(s.holMin), s.ks, fmtH(s.ksMin), s.u, fmtH(s.uMin), s.za, fmtH(s.zaMin), s.holPaid || 0, fmtH(s.holPaidMin || 0), fmtH(s.total),
      s.noCycle ? '' : fmtH(s.soll), s.noCycle || s.phase === 'future' ? '' : (s.diff < 0 ? '-' : '') + fmtH(Math.abs(s.diff)),
      s.ot && !s.ot.no_cycle ? (s.ot.balance_min < 0 ? '-' : '') + fmtH(Math.abs(s.ot.balance_min)) : '',
      e.leave ? fmtDays(e.leave.u_left) : '', e.leave ? fmtDays(e.leave.za_left) : '']);
  });
  var csv = rows.map(function (r) { return r.map(function (c) { return '"' + String(c).replace(/"/g, '""') + '"'; }).join(';'); }).join('\r\n');
  download('Stunden_' + st.y + '-' + pad2(st.m) + '.csv', '﻿' + csv, 'text/csv;charset=utf-8');
  toast('Datei wird gespeichert');
}
function doBackup() {
  rpc('chef_backup').then(function (b) {
    var n = new Date();
    download('Stundenliste_Sicherung_' + ymd(n.getFullYear(), n.getMonth() + 1, n.getDate()) + '.json', JSON.stringify(b, null, 1), 'application/json');
    toast('Sicherung gespeichert'); loadOverview();
  }).catch(function (e) { toast(e.message); });
}
function textDlg(title, label, value, cb) {
  openDlg('<form class="stack" id="txtform"><h2>' + esc(title) + '</h2><label class="lbl">' + esc(label) + '<input type="text" id="txt-val" maxlength="60" value="' + esc(value) + '" autocomplete="off"></label><p class="err" id="txt-err"></p>' +
    '<div class="row"><button type="button" class="btn grow" data-d="no">Abbrechen</button><button class="btn primary grow">Speichern</button></div></form>');
  var inp = document.getElementById('txt-val'); inp.focus(); inp.select();
  dlg.onclick = function (ev) { if (ev.target.closest('[data-d=no]')) closeDlg(); };
  document.getElementById('txtform').onsubmit = function (ev) {
    ev.preventDefault(); var v = inp.value.trim();
    if (!v) { document.getElementById('txt-err').textContent = 'Bitte etwas eingeben.'; return; }
    closeDlg(); cb(v);
  };
}
function act(promise, okMsg) {
  return promise.then(function (r) { if (r && r.ok === false) { toast(r.error); return; } if (okMsg) toast(okMsg); loadOverview(); }).catch(function (e) { toast(e.message); });
}

/* ================================================================ Ereignisse */
app.addEventListener('click', function (ev) {
  var t = ev.target.closest('[data-act],[data-sick],[data-pc],[data-pvd],[data-pvn],[data-tday],[data-lapprove],[data-lreject],[data-lcancel],[data-waccept],[data-wreject],[data-wcancel],[data-day],[data-login],[data-tab],[data-sheet],[data-approveall],[data-approve],[data-reject],[data-fix],[data-newpin],[data-ren],[data-deact],[data-react],[data-chefok],[data-chefdel],[data-devdel],[data-role],[data-unlock],[data-leave]');
  if (!t) return;
  var a = t.getAttribute('data-act'), v;
  if (a) {
    if (a === 'prev') shiftMonth(-1);
    else if (a === 'next') shiftMonth(1);
    else if (a === 'install-guide') installGuide(false);
    else if (a.indexOf('pv-') === 0) planAction(a);
    else if (a === 'leave-req') leaveReqDlg();
    else if (a === 'wish-req') wishDlg();
    else if (a === 'sick-add') sickDlg();
    else if (a === 'confirm-month') confirmMonth();
    else if (a === 'xlsx') exportXlsx();
    else if (a === 'chef-login') { st.chefMode = 'in'; sb.auth.getSession().then(function (r) { if (r.data.session) chefEnter(); else go('chef-login'); }); }
    else if (a === 'to-login') go(LS.get('device') ? 'tablet' : 'login');
    else if (a.indexOf('chefmode-') === 0) { st.chefMode = a.slice(9); render(); }
    else if (a === 'chef-logout') confirmDlg('Wirklich abmelden?', 'Zum nächsten Mal musst du dich wieder mit E-Mail und Passwort anmelden.', 'Abmelden', chefLogout);
    else if (a === 'chef-recheck') chefEnter();
    else if (a === 'emp-logout') empSignedOut();
    else if (a === 'emp-menu') empMenu();
    else if (a === 'refresh') { loadOverview().then(function () { toast('Aktualisiert'); }); }
    else if (a === 'sheet-back') { st.sheetEmp = null; render(); }
    else if (a === 'csv') exportCsv();
    else if (a === 'print') { if (!printOrShare('main table', document.title, 'Stundenliste.png')) window.print(); }
    else if (a === 'backup') doBackup();
    else if (a === 'dev-add') textDlg('Betriebs-Tablet einrichten', 'Name für dieses Gerät', 'Tablet', function (name) {
      rpc('chef_register_device', { p_name: name }).then(function (r) { LS.set('device', r.token); st.tabletList = null; toast('Dieses Gerät ist jetzt ein Betriebs-Tablet'); loadOverview(); }).catch(function (e) { toast(e.message); });
    });
    else if (a === 'dev-forget') confirmDlg('Tablet-Modus beenden?', 'Dieses Gerät zeigt dann keine Namenskacheln mehr. Das Gerät bleibt in der Liste, bis du es entfernst.', 'Beenden', function () { LS.set('device', null); st.tabletList = null; render(); });
    return;
  }
  if ((v = t.getAttribute('data-sick'))) { sickView(v); return; }
  if ((v = t.getAttribute('data-pc'))) { planCellDlg(v); return; }
  if ((v = t.getAttribute('data-pvd')) != null) { setPlanDept(v); return; }
  if ((v = t.getAttribute('data-pvn'))) { empDeptDlg(v); return; }
  if ((v = t.getAttribute('data-tday'))) { if (st.team) { st.team.sel = v; render(); } return; }
  if ((v = t.getAttribute('data-lapprove'))) { decideLeave(v, true); return; }
  if ((v = t.getAttribute('data-lreject'))) { decideLeave(v, false); return; }
  if ((v = t.getAttribute('data-waccept'))) { decideWish(v, true); return; }
  if ((v = t.getAttribute('data-wreject'))) { decideWish(v, false); return; }
  if ((v = t.getAttribute('data-wcancel'))) {
    confirmDlg('Wunsch zurückziehen?', 'Der Chef sieht den Wunsch dann nicht mehr im Dienstplan.', 'Zurückziehen', function () {
      rpc('emp_wish_cancel', { p_token: st.emp.token, p_id: v }).then(function (r) { if (!r.ok) { toast(r.error); return; } toast('Zurückgezogen'); loadEmpMonth(); }).catch(handleErr);
    });
    return;
  }
  if ((v = t.getAttribute('data-lcancel'))) {
    confirmDlg('Antrag zurückziehen?', 'Der Chef sieht den Antrag dann nicht mehr.', 'Zurückziehen', function () {
      rpc('emp_leave_cancel', { p_token: st.emp.token, p_id: v }).then(function (r) { if (!r.ok) { toast(r.error); return; } toast('Zurückgezogen'); loadEmpMonth(); }).catch(handleErr);
    });
    return;
  }
  if ((v = t.getAttribute('data-day'))) { if (st.view === 'emp') empDay(v); else if (st.view === 'chef' && st.sheetEmp) chefDay(st.sheetEmp, v); return; }
  if ((v = t.getAttribute('data-login'))) {
    var nm = t.getAttribute('data-name');
    pinPad(nm, 'Sozialversicherungsnummer eingeben (10 Ziffern)', 10, function (pin) { return empLogin(v, pin, LS.get('device')); });
    return;
  }
  if ((v = t.getAttribute('data-tab'))) { st.tab = v; st.q = ''; if (v === 'plan') planStale(); render(); return; }
  if ((v = t.getAttribute('data-sheet'))) { st.sheetEmp = v; render(); window.scrollTo(0, 0); return; }
  if (t.hasAttribute('data-approveall')) { decideAll(); return; }
  if ((v = t.getAttribute('data-approve'))) { decide(v, true); return; }
  if ((v = t.getAttribute('data-reject'))) { decide(v, false); return; }
  if ((v = t.getAttribute('data-fix'))) { var p = v.split('|'); fixOpenShift(p[0], p[1]); return; }
  if ((v = t.getAttribute('data-newpin'))) {
    var e = empById(v);
    openDlg('<form class="stack" id="svform"><h2>SV-Nummer für ' + esc(e.name) + '</h2><p class="small muted">Nur nötig, wenn beim Anlegen ein Tippfehler passiert ist. Alle Anmeldungen dieser Person werden beendet.</p>' +
      '<label class="lbl">Sozialversicherungsnummer' + infoI('svnr') + '<input type="text" id="sv-val" inputmode="numeric" maxlength="12" autocomplete="off"></label><p class="err" id="sv-err"></p>' +
      '<div class="row"><button type="button" class="btn grow" data-d="no">Abbrechen</button><button class="btn primary grow">Speichern</button></div></form>');
    dlg.onclick = function (ev2) { if (ev2.target.closest('[data-d=no]')) closeDlg(); };
    document.getElementById('svform').onsubmit = function (ev2) {
      ev2.preventDefault(); var val = document.getElementById('sv-val').value, er = document.getElementById('sv-err');
      if (!svnrOk(val)) { er.textContent = SVNR_ERR; return; }
      rpc('chef_set_pin', { p_id: v, p_pin: svnrDigits(val) }).then(function (r) { if (!r.ok) { er.textContent = r.error; return; } closeDlg(); toast('Gespeichert'); loadOverview(); }).catch(function (x) { er.textContent = x.message; });
    };
    return;
  }
  if ((v = t.getAttribute('data-unlock'))) { act(rpc('chef_unlock', { p_id: v }), 'Sperre aufgehoben'); return; }
  if ((v = t.getAttribute('data-ren'))) { editEmpDlg(empById(v)); return; }
  if ((v = t.getAttribute('data-leave'))) { leaveDlg(empById(v)); return; }
  if ((v = t.getAttribute('data-deact'))) { var e3 = empById(v); confirmDlg(e3.name + ' deaktivieren?', 'Die Person kann sich nicht mehr anmelden. Alle Stunden bleiben gespeichert.', 'Deaktivieren', function () { act(rpc('chef_update_employee', { p_id: v, p_name: null, p_active: false }), 'Deaktiviert'); }, true); return; }
  if ((v = t.getAttribute('data-react'))) { act(rpc('chef_update_employee', { p_id: v, p_name: null, p_active: true }), 'Aktiviert'); return; }
  if ((v = t.getAttribute('data-chefok'))) { act(rpc('chef_set_chef', { p_user: v, p_approved: true }), 'Chef freigegeben'); return; }
  if ((v = t.getAttribute('data-chefdel'))) { confirmDlg('Chef-Zugang entfernen?', 'Diese Person kann den Chef-Bereich danach nicht mehr öffnen.', 'Entfernen', function () { act(rpc('chef_set_chef', { p_user: v, p_approved: false }), 'Entfernt'); }, true); return; }
  if ((v = t.getAttribute('data-role'))) {
    var rp = v.split('|');
    if (rp[1] === 'admin') confirmDlg('Zum Superadmin machen?', 'Diese Person kann dann auch Chefs freischalten, entfernen und andere zum Superadmin machen.', 'Superadmin machen', function () { act(rpc('chef_set_role', { p_user: rp[0], p_role: 'admin' }), 'Ist jetzt Superadmin'); });
    else act(rpc('chef_set_role', { p_user: rp[0], p_role: 'chef' }), 'Ist jetzt Chef');
    return;
  }
  if ((v = t.getAttribute('data-devdel'))) { confirmDlg('Tablet entfernen?', 'Auf diesem Gerät erscheinen dann keine Namenskacheln mehr.', 'Entfernen', function () { act(rpc('chef_remove_device', { p_id: v }), 'Tablet entfernt'); }, true); return; }
});
app.addEventListener('keydown', function (ev) {
  if ((ev.key === 'Enter' || ev.key === ' ') && ev.target.matches('tr[role=button], td[role=button], th[role=button]')) { ev.preventDefault(); ev.target.click(); }
});
app.addEventListener('change', function (ev) {
  saveDraft(ev.target);
});
app.addEventListener('input', function (ev) {
  if (ev.target.id === 'search') { st.q = ev.target.value; render(); }
  else if (ev.target.id === 'add-name') {
    var u = document.getElementById('add-user');
    if (!u.dataset.touched) u.value = suggestUser(ev.target.value);
  } else if (ev.target.id === 'add-user') ev.target.dataset.touched = '1';
  else if (ev.target.id === 'add-days' || ev.target.id === 'add-hours') {
    document.getElementById('add-perday').textContent = perDayText(document.getElementById('add-days').value, document.getElementById('add-hours').value);
    var va = document.getElementById('add-vac'), dd = +document.getElementById('add-days').value;
    if (ev.target.id === 'add-days' && !va.dataset.touched && dd >= 1 && dd <= 7) va.value = dd * 5;
  } else if (ev.target.id === 'add-vac') ev.target.dataset.touched = '1';
  saveDraft(ev.target);
});
app.addEventListener('submit', function (ev) {
  ev.preventDefault();
  var id = ev.target.id;
  if (id === 'loginform') {
    var u = document.getElementById('login-user').value.trim().toLowerCase(), p = document.getElementById('login-pin').value, err = document.getElementById('login-err'), b = document.getElementById('login-ok');
    if (!u || !p) { err.textContent = 'Bitte Benutzername und PIN eingeben.'; return; }
    b.disabled = true; err.textContent = '';
    empLogin(u, p, null).then(function (r) { if (r !== true) { b.disabled = false; err.textContent = r; document.getElementById('login-pin').value = ''; } });
  } else if (id === 'cheflogin') chefLoginSubmit();
  else if (id === 'addemp') {
    var name = document.getElementById('add-name').value.trim(), user = document.getElementById('add-user').value.trim().toLowerCase(), e = document.getElementById('add-err');
    var svnr = document.getElementById('add-svnr').value;
    if (!name) { e.textContent = 'Bitte einen Namen eingeben.'; return; }
    if (!svnrOk(svnr)) { e.textContent = SVNR_ERR; return; }
    var days = +document.getElementById('add-days').value, hours = +String(document.getElementById('add-hours').value).replace(',', '.');
    if (!(days >= 1 && days <= 7) || !(hours >= 1 && hours <= 80)) { e.textContent = 'Bitte Arbeitstage (1 bis 7) und Stunden pro Woche (1 bis 80) angeben.'; return; }
    var entry = document.getElementById('add-entry').value, vac = num(document.getElementById('add-vac').value);
    var vopen = num(document.getElementById('add-vacopen').value), za = num(document.getElementById('add-za').value), ot = num(document.getElementById('add-ot').value);
    if (!entry) { e.textContent = 'Bitte das Eintrittsdatum angeben.'; return; }
    var alt = readAlt('add'); if (alt.error) { e.textContent = alt.error; return; }
    if (!(vac >= 0 && vac <= 60)) { e.textContent = 'Bitte die Urlaubstage pro Arbeitsjahr angeben (0 bis 60).'; return; }
    if (!isNaN(ot) && Math.abs(ot) > 2000) { e.textContent = 'Die Plus-Stunden sind ungültig (-2000 bis 2000).'; return; }
    rpc('chef_add_employee', { p_name: name, p_username: user, p_pin: svnrDigits(svnr), p_days: days, p_hours: hours,
      p_entry: entry, p_vac: vac, p_vac_open: isNaN(vopen) ? null : vopen, p_za: isNaN(za) ? 0 : za,
      p_alt_days: alt.days || null, p_alt_hours: alt.hours || null, p_alt_months: alt.months.length ? alt.months : null, p_ot: isNaN(ot) ? 0 : ot }).then(function (r) {
      if (!r.ok) { e.textContent = r.error; return; }
      clearDrafts('add-'); loadOverview(); showCreds(name, user);
    }).catch(function (x) { e.textContent = x.message; });
  }
});
document.addEventListener('visibilitychange', function () {
  if (document.visibilityState === 'visible' && !dlg.open) {
    if (st.view === 'emp' && st.emp) loadEmpMonth();
    else if (st.view === 'chef') { loadOverview(); if (st.tab === 'plan') { planStale(); loadPlan(); } }
  }
});

/* ================================================================ Start */
function boot() {
  render();
  if (!CFG.supabaseUrl || !CFG.supabaseAnonKey || /DEIN|YOUR/.test(CFG.supabaseUrl + CFG.supabaseAnonKey) || !window.supabase) { go('setup'); return; }
  sb = window.supabase.createClient(CFG.supabaseUrl, CFG.supabaseAnonKey, { auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: true } });
  sb.auth.onAuthStateChange(function (event) {
    if (event === 'PASSWORD_RECOVERY') setTimeout(newPasswordDlg, 0);
  });
  sb.auth.getSession().then(function (r) {
    // Auf dem Betriebs-Tablet bleibt kein Chef angemeldet
    if (r.data.session && LS.get('device') && !/type=recovery/.test(location.hash)) { sb.auth.signOut(); go('tablet'); return; }
    if (r.data.session && !/type=recovery/.test(location.hash)) { chefEnter(); return; }
    var tok = LS.get('empToken');
    if (tok && !LS.get('device')) {
      st.emp = { token: tok, name: LS.get('empName') || '', username: LS.get('lastUser') || '', tablet: false };
      thisMonth(); go('emp'); loadEmpMonth(); pushResync();
    } else go(LS.get('device') ? 'tablet' : 'login');
  });
}
function newPasswordDlg() {
  openDlg('<form class="stack" id="npform"><h2>Neues Passwort festlegen</h2><label class="lbl">Neues Passwort (mindestens 8 Zeichen)<input type="password" id="np-pw" autocomplete="new-password"></label><p class="err" id="np-err"></p><button class="btn primary">Speichern</button></form>');
  document.getElementById('npform').onsubmit = function (ev) {
    ev.preventDefault(); var pw = document.getElementById('np-pw').value;
    if (pw.length < 8) { document.getElementById('np-err').textContent = 'Mindestens 8 Zeichen.'; return; }
    sb.auth.updateUser({ password: pw }).then(function (r) {
      if (r.error) { document.getElementById('np-err').textContent = errText(r.error); return; }
      closeDlg(); history.replaceState(null, '', location.pathname); toast('Passwort gespeichert'); chefEnter();
    });
  };
}

if ('serviceWorker' in navigator && location.protocol === 'https:') navigator.serviceWorker.register('sw.js').catch(function () {});
boot();
})();
