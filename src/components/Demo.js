import React, { useState, useEffect } from 'react';
import { LayoutDashboard, BookOpen, Users, Repeat, LogOut, GraduationCap } from 'lucide-react';
import { startDemo, logout } from '../lib/store';
import { countVisit } from '../lib/analytics';

// "Try the demo" (server/demo.js): a private, made-up madrasah that deletes itself after
// a day. The visitor picks who to be — the head, a teacher or a parent — and can switch
// at any time from the bar shown on every page while in a demo.

const ROLES = [
  { role: 'head', icon: LayoutDashboard, title: 'Headteacher', who: 'Demo Madrasah',
    text: 'Everything: students, attendance, fees, Qur\'aan progress, reports and settings.' },
  { role: 'teacher', icon: BookOpen, title: 'Teacher', who: 'Ustadh Yusuf · Hifdh Class',
    text: 'Their own class: the register, daily records and Qur\'aan progress, ticking fees paid.' },
  { role: 'parent', icon: Users, title: 'Parent', who: 'The Rahman family · two children',
    text: 'Their children\'s attendance, fees, reports and Qur\'aan progress; reporting an absence.' },
];
// The made-up Darul Uloom (?demo=darul-uloom, server/demo.js createDarulUloomDemo).
const DU_ROLES = [
  { role: 'head', icon: LayoutDashboard, title: 'Head', who: 'Demo Darul Uloom',
    text: 'Everything: the Aalim years and books, the timetable, students, attendance, fees, reports and settings.' },
  { role: 'teacher', icon: BookOpen, title: 'Teacher', who: 'Maulana Yusuf · 1st year',
    text: 'His lessons today, his own year\'s register, daily records and ticking fees paid.' },
  { role: 'parent', icon: Users, title: 'Parent', who: 'The Patel family · two sons',
    text: 'Their sons\' attendance, fees, reports and Hifdh progress; reporting an absence.' },
];
// The made-up school's Islamic Studies department (?demo=school, server/demo.js createSchoolDemo).
const SCHOOL_ROLES = [
  { role: 'head', icon: LayoutDashboard, title: 'Head of Islamic Studies', who: 'Demo School',
    text: 'Every class from Reception to Year 10, some in several forms (6A, 6B, 6C): surahs, du\'aas and practicals, the lists, pupils and teachers.' },
  { role: 'teacher', icon: BookOpen, title: 'Teacher', who: 'Ustadh Bilal · 4A',
    text: 'His own class: marking surahs, du\'aas and practicals — one pupil or the whole class at once.' },
  { role: 'parent', icon: Users, title: 'Parent', who: 'The Hussain family · 2B and 6A',
    text: 'Their children\'s surahs, du\'aas and practicals — what\'s achieved and what\'s completed with help.' },
  { role: 'pupil', icon: GraduationCap, title: 'Pupil', who: 'A pupil in 6A',
    text: 'What a pupil sees when they sign in at home: their homework and their own surahs, du\'aas and practicals.' },
];
const rolesFor = kind => (kind === 'darul_uloom' ? DU_ROLES : kind === 'school' ? SCHOOL_ROLES : ROLES);

const SIGNED_IN_ROLE = { owner: 'head', teacher: 'teacher', parent: 'parent', pupil: 'pupil' };

// Start (or switch within) a demo, then open the app afresh as that person.
async function enter(role, kind) {
  await startDemo(role, kind);
  window.location.assign('/');
}

export function DemoChooser({ current, kind = 'maktab' }) {
  const [busy, setBusy] = useState('');
  const [error, setError] = useState('');
  // Count a new visitor opening the demo, and who they chose to be (not switches inside one) — the Darul Uloom demo
  // under its own name (/demo/darul-uloom, /demo/darul-uloom/head …), the maktab one as before (/demo, /demo/head …).
  const base = kind === 'darul_uloom' ? '/demo/darul-uloom' : kind === 'school' ? '/demo/school' : '/demo';
  useEffect(() => { if (!current) countVisit(base); }, [current, base]);

  async function choose(role) {
    setBusy(role); setError('');
    if (!current) countVisit(`${base}/${role}`);
    try { await enter(role, kind); }
    catch (err) { setError(err.message || 'Could not open the demo — try again.'); setBusy(''); }
  }

  return (
    <div style={{ display: 'grid', gap: 10, textAlign: 'left' }}>
      {rolesFor(kind).map(({ role, icon: Icon, title, who, text }) => {
        const here = current === role;
        return (
          <button key={role} type="button" onClick={() => choose(role)} disabled={!!busy || here}
            style={{ display: 'flex', gap: 12, alignItems: 'flex-start', textAlign: 'left', width: '100%', padding: '14px 14px', borderRadius: 14,
              border: `1px solid ${here ? 'var(--green)' : '#dfe3e8'}`, background: here ? 'var(--green-light)' : 'var(--surface)',
              cursor: busy || here ? 'default' : 'pointer', fontFamily: 'var(--font)', color: 'var(--text)', opacity: busy && busy !== role ? 0.6 : 1 }}>
            <span className="demo-role-icon" style={{ flexShrink: 0, width: 38, height: 38, borderRadius: 10, display: 'flex', alignItems: 'center', justifyContent: 'center', background: 'var(--ink)', color: '#fff' }}>
              <Icon size={18} />
            </span>
            <span style={{ minWidth: 0 }}>
              <span style={{ display: 'block', fontWeight: 700, fontSize: 14.5 }}>
                {title}{here && <span style={{ fontWeight: 600, fontSize: 11.5, color: 'var(--green-text)', marginLeft: 8 }}>You're here</span>}
                {busy === role && <span style={{ fontWeight: 500, fontSize: 11.5, color: 'var(--text-muted)', marginLeft: 8 }}>Opening…</span>}
              </span>
              <span style={{ display: 'block', fontSize: 12, color: 'var(--text-muted)', marginBottom: 4 }}>{who}</span>
              <span style={{ display: 'block', fontSize: 12.5, lineHeight: 1.4 }}>{text}</span>
            </span>
          </button>
        );
      })}
      {error && <div style={{ fontSize: 12.5, color: 'var(--red)' }}>{error}</div>}
    </div>
  );
}

// A demo link (?demo, ?demo=darul-uloom) opened by someone already signed in — to their own
// madrasah, or to the other kind of demo — still offers the demo, rather than quietly opening
// their own madrasah. Starting it signs them in to the demo instead on this device.
export function DemoScreen({ kind, signedInAs }) {
  useEffect(() => { document.title = 'Suhuf demo'; }, []);
  return (
    <div style={{ minHeight: '100vh', background: 'var(--page)', display: 'flex', alignItems: 'center', justifyContent: 'center', padding: 16 }}>
      <div className="card" style={{ width: '100%', maxWidth: 440, textAlign: 'center' }}>
        <div style={{ fontWeight: 700, fontSize: 18, marginBottom: 4 }}>Try the demo</div>
        <div style={{ fontSize: 12.5, color: 'var(--text-muted)', marginBottom: 16 }}>
          A made-up {kind === 'darul_uloom' ? 'Darul Uloom' : kind === 'school' ? 'school' : 'madrasah'} with made-up children — change anything; it's deleted after a day.
          {signedInAs && <> You're signed in to {signedInAs}; opening the demo signs you out of it on this device.</>}
        </div>
        <DemoChooser kind={kind} />
        <button type="button" className="btn" style={{ width: '100%', justifyContent: 'center', marginTop: 12 }}
          onClick={() => window.location.assign('/')}>{signedInAs ? `Back to ${signedInAs}` : 'Back'}</button>
      </div>
    </div>
  );
}

// Leaving a demo forgets its name and settings on this device, so the sign-in screen
// goes back to normal.
export async function leaveDemo() {
  await logout().catch(() => {});
  try { localStorage.removeItem('madrasah_branding'); } catch {}
  window.location.assign('/');
}

// The strip across the top of every page while in a demo.
export function DemoBar({ user }) {
  const [switching, setSwitching] = useState(false);
  if (!user?.demo) return null;
  const btn = { display: 'inline-flex', alignItems: 'center', gap: 5, background: 'rgba(255,255,255,0.16)', color: '#fff', border: 'none', borderRadius: 999,
    padding: '5px 11px', fontSize: 12, fontWeight: 600, cursor: 'pointer', fontFamily: 'var(--font)', whiteSpace: 'nowrap' };
  const role = SIGNED_IN_ROLE[user.role];
  return (
    <>
      <div style={{ background: 'var(--green-text)', color: '#fff', padding: '7px 16px', display: 'flex', alignItems: 'center', gap: 8, fontSize: 12.5, flexShrink: 0 }}>
        <span style={{ flex: 1, minWidth: 0 }} title="Made-up data — change anything; it's deleted after a day.">
          <strong>Demo</strong> · {rolesFor(user.madrasah?.kind).find(r => r.role === role)?.title || user.login} view
        </span>
        <button type="button" style={btn} onClick={() => setSwitching(true)}><Repeat size={13} />Switch view</button>
        <button type="button" style={btn} onClick={leaveDemo}><LogOut size={13} />Leave</button>
      </div>
      {switching && (
        <div className="modal-overlay" onClick={e => e.target === e.currentTarget && setSwitching(false)}>
          <div className="modal" style={{ maxWidth: 440, padding: 20 }}>
            <div style={{ fontWeight: 700, fontSize: 16, marginBottom: 4 }}>Switch view</div>
            <div style={{ fontSize: 12.5, color: 'var(--text-muted)', marginBottom: 14 }}>Same demo madrasah — see it as someone else.</div>
            <DemoChooser current={role} kind={user.madrasah?.kind} />
            <button type="button" className="btn" style={{ width: '100%', justifyContent: 'center', marginTop: 12 }} onClick={() => setSwitching(false)}>Cancel</button>
          </div>
        </div>
      )}
    </>
  );
}
