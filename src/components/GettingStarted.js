import React, { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Check, ChevronRight, X, MessageCircle, PlayCircle } from 'lucide-react';
import { getUsers, getTeachers, addStudent, deleteStudent, getDefaultWeeklyFee, getTimetable, getPupilLogins, addClass, deleteClass } from '../lib/store';
import { WHATSAPP_NUMBER, APP_NAME } from '../lib/branding';
import { useAuth } from '../lib/AuthContext';
import { appNavigate } from './BackToExit';

// "Getting started" on a new madrasah's Dashboard (one that signed itself up, or any head
// with steps left): teachers & classes → fees & days → children → teacher logins. A Darul Uloom
// gets its own order: Settings → teachers → classes (Hifz, Nazarah…) → Aalim years & books →
// timetable → students → logins. A school (the owner's order): teachers → classes with their year groups → import pupils →
// put them into their classes → set the year plan → bring in marks they already have (or start fresh) →
// pupil logins (or not using them) → teacher logins. Each ticks itself off from the madrasah's own data; the card goes once
// everything's done or it's hidden. The students step can add a few made-up students to try
// things with (marked in their notes, MADE_UP) — they don't tick the step, and one tap removes them.
const key = (code, what) => `getting_started_${what}:${code}`;
const read = k => { try { return localStorage.getItem(k); } catch { return null; } };
const write = (k, v) => { try { localStorage.setItem(k, v); } catch {} };

// Settings page calls this when it's opened, which ticks "Set your fees and days".
export function markSettingsVisited(code) { if (code) write(key(code, 'settings'), '1'); }
// The Year plan (Islamic Studies) calls this when opened, which ticks "Set your year plan".
export function markStudiesVisited(code) { if (code) write(key(code, 'studies'), '1'); }
// Islamic Studies → Import calls this once marks are brought in, which ticks "Bring in the marks you already have".
export function markMarksImported(code) { if (code) write(key(code, 'marks'), '1'); }

const MADE_UP = 'Made-up student to try the app';
// "Try it first": with no classes yet, the made-up students go into this class, removed with them.
const PRACTICE = 'Practice class';
const isMadeUp = s => (s.notes || '').startsWith(MADE_UP);
const PRETEND = [['Adam', 'Example'], ['Yusuf', 'Sample'], ['Maryam', 'Example'], ['Ibrahim', 'Test'], ['Aisha', 'Sample'], ['Zaid', 'Test']];
const PRETEND_DU = [['Adam', 'Example'], ['Yusuf', 'Sample'], ['Ibrahim', 'Test'], ['Zaid', 'Example'], ['Bilal', 'Sample'], ['Hamza', 'Test']];

export default function GettingStarted({ students, classes, onChanged }) {
  const navigate = useNavigate();
  const { user, isDarulUloom, isSchool } = useAuth();
  const code = user?.madrasah?.code || '';
  const [hidden, setHidden] = useState(() => !!read(key(code, 'hidden')));
  const [teacherLogins, setTeacherLogins] = useState(null);
  const [teacherCount, setTeacherCount] = useState(null);
  const [hasTimetable, setHasTimetable] = useState(null);
  const [noOthers, setNoOthers] = useState(() => !!read(key(code, 'no_other_classes')));
  const [pupilLogins, setPupilLogins] = useState(null); // a school: how many pupils have a login
  const [marksDone, setMarksDone] = useState(() => !!read(key(code, 'marks')));
  const [noPupilLogins, setNoPupilLogins] = useState(() => !!read(key(code, 'no_pupil_logins')));
  const [busy, setBusy] = useState(false);
  useEffect(() => {
    if (hidden || user?.demo) return;
    getUsers().then(us => setTeacherLogins((us.users || us).some(u => u.role === 'teacher'))).catch(() => setTeacherLogins(false));
    if (isDarulUloom || isSchool) getTeachers().then(t => setTeacherCount(t.length)).catch(() => setTeacherCount(0));
    if (isSchool) getPupilLogins().then(l => setPupilLogins(l.length)).catch(() => setPupilLogins(0));
    if (isDarulUloom) {
      getTimetable().then(t => setHasTimetable(t.lessons.length > 0)).catch(() => setHasTimetable(false));
    }
  }, [hidden, user, isDarulUloom, isSchool]);
  if (hidden || user?.demo || teacherLogins === null || (isDarulUloom && (teacherCount === null || hasTimetable === null)) || (isSchool && (teacherCount === null || pupilLogins === null))) return null;

  // A few made-up students, spread over the classes, to try attendance, fees and records with.
  const madeUp = students.filter(isMadeUp);
  const real = students.length - madeUp.length;
  const addPretend = async (thenRegister = false) => {
    setBusy(true);
    try {
      const fee = await getDefaultWeeklyFee().catch(() => undefined);
      if (!classes.length) await addClass({ name: PRACTICE, quranType: 'nazira' });
      const names = classes.length ? classes.map(c => c.name) : [PRACTICE];
      const enrollDate = new Date().toISOString().slice(0, 10);
      const list = isDarulUloom ? PRETEND_DU : PRETEND;
      for (let i = 0; i < list.length; i++) {
        await addStudent({ forename: list[i][0], surname: list[i][1], class: names[i % names.length], enrollDate, status: 'Active',
          ...(fee ? { weeklyFee: Number(fee) } : {}), notes: `${MADE_UP} — delete before adding your real students.` });
      }
    } catch {}
    setBusy(false);
    if (thenRegister) { appNavigate(navigate, '/attendance'); return; }
    onChanged?.();
  };
  const removePretend = async () => {
    setBusy(true);
    for (const s of madeUp) { try { await deleteStudent(s.id); } catch {} }
    // The practice class goes too, once nobody real is in it.
    const practice = classes.find(c => c.name === PRACTICE);
    if (practice && !students.some(s => s.class === PRACTICE && !isMadeUp(s))) { try { await deleteClass(practice.id); } catch {} }
    setBusy(false); onChanged?.();
  };
  const studentsStep = { label: 'Add your students', path: '/students', done: real > 0 && !madeUp.length,
    sub: madeUp.length
      ? `${madeUp.length} made-up students are in to try things with (surnames Example, Sample, Test). Remove them before adding your real students.`
      : 'Type them in, or paste from a spreadsheet (Students → Import)',
    extra: madeUp.length ? { label: busy ? 'Removing…' : 'Remove the made-up students', onClick: removePretend }
      : classes.length ? { label: busy ? 'Adding…' : 'Try it with 6 made-up students', onClick: () => addPretend() } : null };
  const settingsStep = { label: 'Set your fees, days and reports', sub: 'Fee, how often you charge, which days you\'re open, and how often reports are made', path: '/settings', done: !!read(key(code, 'settings')) };
  const loginsStep = { label: 'Give your teachers logins', sub: 'One for each teacher, or one shared login for each class — whichever suits you', done: teacherLogins,
    choices: [{ label: 'Teacher logins', path: '/classes?tab=teachers' }, { label: 'Class logins', path: '/classes?tab=classes' }] };
  const duLoginsStep = { ...loginsStep, label: 'Give your staff logins', sub: 'One for each member of staff, or one shared login for each class — whichever suits you',
    choices: [{ label: 'Staff logins', path: '/classes?tab=teachers' }, loginsStep.choices[1]] };
  // A school's pupils still waiting for a class (just imported, or their class gone).
  const classNamesSet = new Set(classes.map(c => c.name));
  const realPupils = students.filter(s => !isMadeUp(s) && s.status !== 'Inactive');
  const notInClass = realPupils.filter(s => !classNamesSet.has(s.class)).length;
  const steps = isSchool ? [
    { label: 'Add your teachers', sub: 'Everyone who teaches Islamic Studies — first, so each class can be given its teacher', path: '/classes?tab=teachers', done: teacherCount > 0 },
    { label: 'Add your classes', sub: 'Each with its year group (2A → Year 2), so it gets that year\'s surahs, du\'aas and practicals', path: '/classes?tab=classes', done: classes.some(c => c.yearGroup !== null && c.yearGroup !== undefined) },
    { ...studentsStep, label: 'Import your pupils', sub: madeUp.length ? studentsStep.sub : 'Pupils → Import: paste or upload a spreadsheet — an export from your school\'s pupil database works' },
    { label: 'Put your pupils into their classes', sub: notInClass ? `${notInClass} waiting in "Not in a class" — tick a whole group and choose "Move to"` : 'Imported pupils wait in "Not in a class" — tick a whole group and move them together', path: '/students', done: realPupils.length > 0 && !notInClass },
    { label: 'Set your year plan', sub: 'Islamic Studies → Year plan: tick what each year learns — ours is ticked to start, change what\'s different', path: '/studies', done: !!read(key(code, 'studies')) },
    { label: 'Bring in the marks you already have', sub: 'Islamic Studies → Import: your assessment workbook (1 / 2 / 3 for each surah or du\'aa) — marks only, after the year plan', path: '/studies', done: marksDone,
      extra: { label: "We're starting fresh", onClick: () => { write(key(code, 'marks'), '1'); setMarksDone(true); } } },
    { label: 'Give your pupils their logins', sub: 'The usernames and passwords your school gives them — the "Pupil logins" card at the bottom of Pupils imports a spreadsheet', path: '/students', done: pupilLogins > 0 || noPupilLogins,
      extra: { label: 'Not using pupil logins', onClick: () => { write(key(code, 'no_pupil_logins'), '1'); setNoPupilLogins(true); } } },
    { ...loginsStep, label: 'Give your teachers their logins', sub: 'One for each teacher, so they mark their own classes and set homework' },
  ] : isDarulUloom ? [
    settingsStep,
    { label: 'Add your staff', sub: 'Teachers and other staff — first, so each class, year and book can be given its teacher', path: '/classes?tab=teachers', done: teacherCount > 0 },
    { label: 'Add your classes', sub: 'Hifz, Nazarah, Qaa\'idah… — any class that isn\'t an Aalim year', path: '/classes?tab=classes', done: noOthers || classes.some(c => !c.courseOrder && c.name !== PRACTICE),
      extra: { label: "We don't have any", onClick: () => { write(key(code, 'no_other_classes'), '1'); setNoOthers(true); } } },
    { label: 'Set up your Aalim years and books', sub: 'Your own year names and books — or start from the usual years and classical Islamic core texts and change them', path: '/course', done: classes.some(c => c.courseOrder) },
    { label: 'Make your timetable', sub: 'Your periods and times, then which book each class has when — fill one day and copy it', path: '/timetable', done: hasTimetable },
    studentsStep, duLoginsStep,
  ] : [
    { label: 'Add your teachers, then your classes', sub: 'Teachers first, so each new class can be given its teacher', path: '/classes?tab=teachers', done: classes.some(c => c.name !== PRACTICE) },
    { label: 'Set your fees and madrasah days', sub: 'Default fee, how often you charge, and which days you\'re open', path: '/settings', done: !!read(key(code, 'settings')) },
    { ...studentsStep, label: 'Add your children' },
    loginsStep,
  ];
  const left = steps.filter(s => !s.done).length;
  if (!left) return null;
  const hide = () => { write(key(code, 'hidden'), '1'); setHidden(true); };
  // "Two ways to start" (the design review: a new head's first minutes should be a win, not a list of chores) — until
  // there are real children: we set it up for them (WhatsApp to Suhuf, the message written with their name and code), or
  // a practice class with 6 made-up children and straight to today's register (not a school — no registers there).
  const kindWord = isSchool ? 'school' : isDarulUloom ? 'Darul Uloom' : 'madrasah';
  const listWord = isSchool ? 'pupils' : 'children';
  const setUpHref = `https://wa.me/${WHATSAPP_NUMBER}?text=${encodeURIComponent(
    `Salaam, I've just signed up ${user?.madrasah?.name || `our ${kindWord}`} on ${APP_NAME} (code: ${code}). Could you set us up? I'll send our list of ${listWord} and classes.`)}`;
  const showStart = real === 0 && !madeUp.length;

  return (
    <div className="card" style={{ marginBottom: 20, borderLeft: '4px solid var(--blue)' }}>
      <div className="card-header" style={{ marginBottom: 4 }}>
        <div className="card-title">Getting started</div>
        <button className="btn btn-icon btn-sm" onClick={hide} title="Hide this" aria-label="Hide getting started"><X size={14} /></button>
      </div>
      {showStart && (<>
        <div className="card-sub" style={{ marginBottom: 10 }}>Two ways to start:</div>
        <div style={{ display: 'grid', gap: 8, marginBottom: 16 }}>
          <a className="line-row gs-start" href={setUpHref} target="_blank" rel="noopener noreferrer">
            <MessageCircle size={18} color="var(--green-text)" />
            <span className="gs-start-text">
              <span className="line-row-name">We'll set it up for you</span>
              <span className="line-row-sub">Send us your list of {listWord} on WhatsApp — a spreadsheet, or a photo of your register — and we'll put everything in.</span>
            </span>
            <ChevronRight size={16} color="var(--text-soft)" />
          </a>
          {!isSchool && (
            <button type="button" className="line-row gs-start" disabled={busy} onClick={() => addPretend(true)}>
              <PlayCircle size={18} color="var(--blue)" />
              <span className="gs-start-text">
                <span className="line-row-name">{busy ? 'Getting it ready…' : 'Try it first — takes 2 minutes'}</span>
                <span className="line-row-sub">We'll add 6 made-up children{classes.length ? '' : ' in a practice class'} and open today's register. Remove them in one tap when you're ready.</span>
              </span>
              <ChevronRight size={16} color="var(--text-soft)" />
            </button>
          )}
        </div>
        <div className="card-sub" style={{ marginBottom: 12 }}>Or do it yourself — {left} step{left === 1 ? '' : 's'}:</div>
      </>)}
      {!showStart && <div className="card-sub" style={{ marginBottom: 12 }}>{left} step{left === 1 ? '' : 's'} left to get everything ready.</div>}
      <div style={{ display: 'grid', gap: 8 }}>
        {steps.map((s, i) => {
          const Row = s.choices ? 'div' : 'button';
          return (
          <Row key={s.label} {...(s.choices ? {} : { type: 'button', onClick: () => appNavigate(navigate, s.path) })}
            style={{ display: 'flex', alignItems: 'center', gap: 12, padding: '10px 12px', border: '1px solid var(--border)', borderRadius: 12,
              background: s.done ? '#f7fbf2' : '#fff', cursor: s.choices ? 'default' : 'pointer', textAlign: 'left', fontFamily: 'var(--font)' }}>
            <span style={{ width: 26, height: 26, borderRadius: '50%', flexShrink: 0, display: 'flex', alignItems: 'center', justifyContent: 'center',
              background: s.done ? 'var(--green)' : '#f3f4f6', color: s.done ? '#fff' : 'var(--text-soft)', fontWeight: 700, fontSize: 12.5 }}>
              {s.done ? <Check size={14} /> : i + 1}
            </span>
            <span style={{ flex: 1, minWidth: 0 }}>
              <span style={{ display: 'block', fontWeight: 600, fontSize: 13.5, color: 'var(--ink)', textDecoration: s.done ? 'line-through' : 'none' }}>{s.label}</span>
              <span style={{ display: 'block', fontSize: 12, color: 'var(--text-muted)' }}>{s.sub}</span>
              {s.extra && !s.done && (
                <span style={{ display: 'flex', marginTop: 8 }}>
                  <span role="button" tabIndex={0} className="btn btn-sm" onClick={e => { e.stopPropagation(); if (!busy) s.extra.onClick(); }}
                    onKeyDown={e => { if (e.key === 'Enter') { e.stopPropagation(); if (!busy) s.extra.onClick(); } }}>{s.extra.label}</span>
                </span>
              )}
              {s.choices && (
                <span style={{ display: 'flex', gap: 8, flexWrap: 'wrap', marginTop: 8 }}>
                  {s.choices.map(c => <button key={c.label} type="button" className="btn btn-sm" onClick={() => appNavigate(navigate, c.path)}>{c.label}<ChevronRight size={13} /></button>)}
                </span>
              )}
            </span>
            {!s.done && !s.choices && <ChevronRight size={16} color="var(--text-soft)" />}
          </Row>
          );
        })}
      </div>
    </div>
  );
}
