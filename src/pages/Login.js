import React, { useState, useEffect } from 'react';
import { LegalLinks } from '../components/Legal';
import { login, setupOwner, recoverOwner, getSettings } from '../lib/store';
import { getBranding, setBranding, isNeutralBranding, APP_NAME, APP_NAME_ARABIC, APP_TAGLINE } from '../lib/branding';
import { getMadrasahCode, setMadrasahCode } from '../lib/madrasahCode';
import { devicePupils, forgetPupil } from '../lib/devicePupils';
import { LogIn, KeyRound, UserPlus, PlayCircle, Rocket } from 'lucide-react';
import { DemoChooser } from '../components/Demo';

// Three screens share this card:
//  - sign in (madrasah code + username or email + password)
//  - first-time setup: the old shared password, once, to create the very first owner
//    account — shown when the server says no owner exists yet
//  - recovery: the recovery key (that same password) to reset a forgotten platform-owner
//    password
// Many madaaris share this site, so a device remembers the code of the madrasah it
// signs in to (src/lib/madrasahCode.js): the code is typed once, and the screen then
// shows that madrasah's name.
// A fourth screen, "Try the demo" (also opened by a link ending ?demo), offers a made-up
// madrasah to look around as its head, a teacher or a parent (components/Demo.js).
const recoverLink = () => { try { return new URLSearchParams(window.location.search).has('recover'); } catch { return false; } };
const demoLink = () => { try { return new URLSearchParams(window.location.search).has('demo'); } catch { return false; } };
// ?demo=darul-uloom opens a made-up full-time Darul Uloom instead (its years, kitaabs and Hifdh class); ?demo=school a
// school's Islamic Studies department.
const demoKind = () => { try { return { 'darul-uloom': 'darul_uloom', school: 'school' }[new URLSearchParams(window.location.search).get('demo')] || 'maktab'; } catch { return 'maktab'; } };

// add: "Add another madrasah or school" (Switch, components/Places.js) — someone already signed in signs in to one more
// place; the one in use stays signed in on this device (login's keep). Blank code, Suhuf's own look, Cancel goes back.
export default function Login({ setupRequired, notice, onSuccess, add = false }) {
  const [mode, setMode] = useState(() => (!add && !setupRequired && demoLink() ? 'demo' : 'signin')); // 'signin' | 'setup' | 'recover' | 'demo'
  const [code, setCode] = useState(add ? '' : getMadrasahCode());
  const [editingCode, setEditingCode] = useState(add || !getMadrasahCode());
  const [loginName, setLoginName] = useState('');
  // Pupils who have signed in on this device before (brothers and sisters sharing it): tap a name, type the password.
  const [pupils, setPupils] = useState(() => (add ? [] : devicePupils(getMadrasahCode())));
  const [password, setPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [recoveryKey, setRecoveryKey] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const [branding, setBrandingState] = useState(getBranding());
  // The browser tab on the demo page says Suhuf too, never the madrasah this device remembers.
  useEffect(() => { if (mode === 'demo') document.title = `${APP_NAME} demo`; }, [mode, branding]);

  // A madrasah's name is public (api/settings serves it before sign-in, by code), so the
  // login screen shows the madrasah this device belongs to — or a neutral name.
  useEffect(() => {
    if (add) return;
    getSettings().then(s => {
      if (s.schoolName) { setBranding({ schoolName: s.schoolName, schoolNameArabic: s.schoolNameArabic }); setBrandingState(getBranding()); }
    }).catch(() => {});
  }, []);

  function switchMode(next) {
    setMode(next); setError(''); setNewPassword(''); setConfirm('');
  }

  async function run(fn) {
    setLoading(true);
    setError('');
    try { await fn(); }
    catch (err) { setError(err.message || 'Something went wrong — try again.'); }
    setLoading(false);
  }

  // Remember which madrasah this device signs in to.
  function remember(result) {
    if (result?.madrasah?.code) setMadrasahCode(result.madrasah.code);
  }

  function submitSignIn(e) {
    e.preventDefault();
    // The button stays in full colour (a greyed one looked switched off) — say what's missing instead.
    const missing = !setupRequired && !code.trim() ? 'your school or madrasah code' : !setupRequired && !loginName.trim() ? 'your username or email' : !password ? 'your password' : '';
    if (missing) { setError(`Type ${missing} first.`); return; }
    run(async () => {
      const result = await login(code.trim().toLowerCase(), loginName, password, add);
      if (add) { // straight into the place just added (its code remembered, so its name and logo show)
        if (result.setupRequired || !result.madrasah?.code) throw new Error("That didn't sign in — check the code, username and password.");
        setMadrasahCode(result.madrasah.code);
        window.location.assign('/');
        return;
      }
      if (result.setupRequired) {
        // The school password was right, but there's no owner account yet.
        setRecoveryKey(password);
        setPassword('');
        switchMode('setup');
        return;
      }
      remember(result);
      onSuccess();
    });
  }

  function submitNewPassword(e) {
    e.preventDefault();
    if (newPassword !== confirm) { setError("The two passwords don't match."); return; }
    run(async () => {
      const result = mode === 'setup' ? await setupOwner(recoveryKey, loginName, newPassword) : await recoverOwner(recoveryKey, newPassword);
      remember(result);
      onSuccess();
    });
  }

  const field = (label, value, onChange, props = {}) => (
    <div className="form-group" style={{ textAlign: 'left', marginBottom: 14 }}>
      <label>{label}</label>
      <input value={value} onChange={e => { onChange(e.target.value); setError(''); }} {...props} />
    </div>
  );

  const submitBtn = (icon, idle, busy, disabled) => (
    <button type="submit" className="btn btn-primary" disabled={loading || disabled} style={{ width: '100%', justifyContent: 'center', padding: '10px' }}>
      {icon}{loading ? busy : idle}
    </button>
  );

  const usernameProps = { autoCapitalize: 'none', autoCorrect: 'off', autoComplete: 'username', spellCheck: false };
  // A demo never shows the madrasah this device remembers — it's Suhuf's own made-up madrasah, Darul Uloom or school.
  const neutral = add || isNeutralBranding() || mode === 'demo';
  const linkBtn = { background: 'none', border: 'none', color: 'var(--text-muted)', fontSize: 12.5, cursor: 'pointer', fontFamily: 'var(--font)' };

  return (
    // The owner's pick (A, with the website's soft gradient): a split page — a gradient side with the name (Suhuf's, or the
    // madrasah's own once the device knows its code), the form beside it; on phones the side is a band on top.
    <div className="signin-page">
      <div className={`signin-shell ${mode === 'demo' ? 'wide' : ''}`}>
        <div className="signin-side">
          {neutral ? <>
            {/* No madrasah on this device yet: the app's own name. */}
            <div className="signin-ar">{APP_NAME_ARABIC}</div>
            <div className="signin-name">{APP_NAME}</div>
            <p>{add ? 'Add another madrasah, Darul Uloom or school you belong to, then switch between them from the menu.' : mode === 'demo' ? `Look around a made-up ${{ darul_uloom: 'Darul Uloom', school: 'school' }[demoKind()] || 'madrasah'} — nothing real is shown.` : 'Sign in to your madrasah, Darul Uloom or school.'}</p>
            <div className="signin-chips"><span>Maktabs</span><span>Darul Ulooms</span><span>Schools</span></div>
          </> : <>
            {branding.schoolNameArabic && <div className="signin-ar">{branding.schoolNameArabic}</div>}
            <div className="signin-name">{branding.schoolName}</div>
            <p>Welcome back.</p>
          </>}
          <div className="signin-foot">{neutral ? APP_TAGLINE : `Runs on ${APP_NAME}`}</div>
        </div>
        <div className="signin-form">

        {mode === 'demo' && (
          <>
            <div className="signin-title" style={{ textAlign: 'center', marginBottom: 4 }}>Try the demo</div>
            <div style={{ fontSize: 12.5, color: 'var(--text-muted)', marginBottom: 16 }}>
              A made-up {{ darul_uloom: 'Darul Uloom', school: 'school' }[demoKind()] || 'madrasah'}, just for you. Change anything — it's deleted after a day. Who would you like to be?
            </div>
            <DemoChooser kind={demoKind()} />
            <button type="button" onClick={() => switchMode('signin')} style={{ ...linkBtn, marginTop: 14 }}>Back to sign in</button>
          </>
        )}

        {mode === 'signin' && (
          <form onSubmit={submitSignIn}>
            {add ? <div className="signin-title" style={{ marginBottom: 4 }}>Add another madrasah or school</div>
              : !setupRequired && <h1 className="signin-title">Sign in</h1>}
            {add && <div style={{ fontSize: 12.5, color: 'var(--text-muted)', marginBottom: 16, textAlign: 'left' }}>Sign in with the code, username and password from that place. You stay signed in to this one too.</div>}
            {notice && <div style={{ fontSize: 12.5, background: 'var(--red-light)', color: 'var(--red-text)', borderRadius: 'var(--r-md)', padding: '8px 12px', marginBottom: 14, textAlign: 'left' }}>{notice}</div>}
            {setupRequired ? (
              <div style={{ fontSize: 12.5, color: 'var(--text-muted)', marginBottom: 16, textAlign: 'left' }}>
                <strong>First time with individual logins?</strong> Enter the school password to set up your own account.
              </div>
            ) : (
              <>
                {editingCode ? (
                  <div className="form-group signin-code" style={{ textAlign: 'left', marginBottom: 14 }}>
                    <label>School or madrasah code</label>
                    <input value={code} onChange={e => { setCode(e.target.value); setError(''); }} placeholder="e.g. al-noor" autoCapitalize="none" autoCorrect="off" spellCheck={false} />
                    <span style={{ fontSize: 11.5, color: 'var(--text-soft)', marginTop: 4 }}>From your school or madrasah office. This device remembers it after you sign in.</span>
                  </div>
                ) : (
                  <div style={{ fontSize: 12, color: 'var(--text-muted)', marginBottom: 14, textAlign: 'left' }}>
                    Code: <strong>{code}</strong>{' '}
                    <button type="button" style={{ ...linkBtn, fontSize: 12, textDecoration: 'underline', padding: 0 }} onClick={() => setEditingCode(true)}>change</button>
                  </div>
                )}
                {!editingCode && pupils.length > 0 && (
                  <div className="who-signin">
                    <div className="who-signin-label">Who's signing in?</div>
                    <div className="who-signin-list">
                      {pupils.map(p => (
                        <span key={p.login} className={`who-chip ${loginName === p.login ? 'on' : ''}`}>
                          <button type="button" onClick={() => { setLoginName(p.login); setError(''); setTimeout(() => document.getElementById('signin-password')?.focus(), 0); }}>{p.name || p.login}</button>
                          <button type="button" className="who-x" aria-label={`Forget ${p.name || p.login} on this device`}
                            onClick={() => { forgetPupil(code, p.login); setPupils(devicePupils(code)); if (loginName === p.login) setLoginName(''); }}>×</button>
                        </span>
                      ))}
                    </div>
                  </div>
                )}
                {field('Username or email', loginName, setLoginName, { ...usernameProps, autoFocus: !editingCode && !pupils.length })}
              </>
            )}
            {field(setupRequired ? 'School password' : 'Password', password, setPassword, { id: 'signin-password', type: 'password', autoComplete: 'current-password', autoFocus: setupRequired })}
            {error && <div style={{ fontSize: 12.5, color: 'var(--red)', marginBottom: 14, textAlign: 'left' }}>{error}</div>}
            {submitBtn(<LogIn size={14} />, 'Sign in', 'Signing in…', false)}
            {add && <a href="/" style={{ ...linkBtn, display: 'inline-block', marginTop: 14, textDecoration: 'underline' }}>Cancel</a>}
            {/* The platform owner's recovery is only at /?signin&recover — never shown to parents, teachers and pupils. */}
            {!add && !setupRequired && recoverLink() && (
              <button type="button" onClick={() => switchMode('recover')} style={{ ...linkBtn, marginTop: 14 }}>
                Reset the platform owner password
              </button>
            )}
            {!add && !setupRequired && (
              <div style={{ fontSize: 12, color: 'var(--text-soft)', marginTop: 12 }}>Forgotten your password? Ask your school or madrasah office to reset it.</div>
            )}
            {/* Only on a device that isn't any madrasah's yet, so a madrasah's own people
                don't see it; the ?demo link works anywhere. */}
            {!add && !setupRequired && !getMadrasahCode() && (<>
              <a href="/?start" className="btn btn-primary signin-start" style={{ width: '100%', justifyContent: 'center', marginTop: 18, boxSizing: 'border-box', textDecoration: 'none' }}>
                <Rocket size={14} />New madrasah? Start free
              </a>
              <button type="button" className="btn" onClick={() => switchMode('demo')} style={{ width: '100%', justifyContent: 'center', marginTop: 8 }}>
                <PlayCircle size={14} />Try the demo
              </button>
              <a href="/about" style={{ ...linkBtn, display: 'inline-block', marginTop: 12, textDecoration: 'underline' }}>What is {APP_NAME}?</a>
            </>)}
          </form>
        )}

        {mode === 'setup' && (
          <form onSubmit={submitNewPassword}>
            <div style={{ fontSize: 13.5, fontWeight: 600, marginBottom: 6 }}>Create your owner account</div>
            <div style={{ fontSize: 12.5, color: 'var(--text-muted)', marginBottom: 16, textAlign: 'left' }}>
              This is your own super-admin login from now on. The school password won't sign anyone in after this — keep it as your recovery key.
            </div>
            {field('Your email address or a username', loginName, setLoginName, { ...usernameProps, autoFocus: true })}
            {field('Choose a password (8+ characters)', newPassword, setNewPassword, { type: 'password', autoComplete: 'new-password' })}
            {field('Type the password again', confirm, setConfirm, { type: 'password', autoComplete: 'new-password' })}
            {error && <div style={{ fontSize: 12.5, color: 'var(--red)', marginBottom: 14, textAlign: 'left' }}>{error}</div>}
            {submitBtn(<UserPlus size={14} />, 'Create account', 'Creating…', !loginName || !newPassword || !confirm)}
          </form>
        )}

        {mode === 'recover' && (
          <form onSubmit={submitNewPassword}>
            <div style={{ fontSize: 13.5, fontWeight: 600, marginBottom: 6 }}>Reset the platform owner password</div>
            <div style={{ fontSize: 12.5, color: 'var(--text-muted)', marginBottom: 16, textAlign: 'left' }}>
              Enter the recovery key (the school password kept in Vercel) and choose a new password.
            </div>
            {field('Recovery key', recoveryKey, setRecoveryKey, { type: 'password', autoFocus: true, autoComplete: 'off' })}
            {field('New password (8+ characters)', newPassword, setNewPassword, { type: 'password', autoComplete: 'new-password' })}
            {field('Type it again', confirm, setConfirm, { type: 'password', autoComplete: 'new-password' })}
            {error && <div style={{ fontSize: 12.5, color: 'var(--red)', marginBottom: 14, textAlign: 'left' }}>{error}</div>}
            {submitBtn(<KeyRound size={14} />, 'Reset password', 'Resetting…', !recoveryKey || !newPassword || !confirm)}
            <button type="button" onClick={() => switchMode('signin')} style={{ ...linkBtn, marginTop: 14 }}>
              Back to sign in
            </button>
          </form>
        )}
        </div>
      </div>
      <LegalLinks style={{ marginTop: 14 }} />
    </div>
  );
}
