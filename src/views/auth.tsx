'use client';
/**
 * 01 Admin Auth (P0) — sign-in, MFA enrollment, MFA challenge, recovery.
 * Real contract: POST /api/v1/admin/auth/{sign-in/email, two-factor/enable,
 * two-factor/verify-totp, two-factor/verify-backup-code}, GET /admin/session.
 * Passwords, TOTP secrets and backup codes live only in component memory.
 */
import QRCode from 'qrcode';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { useEffect, useState, type ReactNode } from 'react';
import { Button, Icon } from '@/components/og';
import { Chk, Fld, Inp, Otp, Sel, Ta } from '@/components/admin/forms';
import { Box, Steps } from '@/components/admin/primitives';
import { useToast } from '@/components/admin/overlay';
import { asFailure, type ApiFailure } from '@/api/errors';
import { useAuth } from '@/core/auth';
import { useMode, useRateLimitReset, useTransport } from '@/core/data';
import { useI18n } from '@/core/prefs';
import { safeNext } from '@/shell/AdminApp';

export function AuthCard({ children, width }: { children: ReactNode; width?: number }) {
  const { t } = useI18n();
  return (
    <div className="card authcard col" style={{ gap: 16, ...(width ? { width: `min(${width}px,100%)` } : null) }}>
      <div className="row" style={{ gap: 10 }}>
        <span className="kpi" style={{ padding: 0 }}>
          <span className="ib">
            <Icon name="cal" />
          </span>
        </span>
        <div className="col">
          <b className="h2">Mehran Planner</b>
          <span className="sub">{t('Platform Admin · separate from the Planner app')}</span>
        </div>
      </div>
      {children}
    </div>
  );
}

function Countdown({ seconds }: { seconds: number }) {
  const [left, setLeft] = useState(seconds);
  useEffect(() => {
    if (left <= 0) return;
    const id = setTimeout(() => setLeft((s) => s - 1), 1000);
    return () => clearTimeout(id);
  }, [left]);
  return <span dir="ltr">{`${Math.floor(left / 60)}:${String(left % 60).padStart(2, '0')}`}</span>;
}

function SignInError({ f }: { f: ApiFailure }) {
  const { t, tf } = useI18n();
  if (f.kind === 'unauthorized' || f.kind === 'validation') return <Box tone="danger">{t('Email or password is not correct. For your security we don’t say which.')}</Box>;
  if (f.kind === 'rate_limited')
    return (
      <Box tone="warning">
        {t('Too many attempts. Try again in')} <Countdown seconds={f.retryAfter ?? 300} />. {t('Attempts are limited per account and network.')}
      </Box>
    );
  if (f.kind === 'forbidden')
    return (
      <Box tone="danger">
        {t('This operator account is inactive. Contact a Super Admin; access is restored only through the operator process.')} {t('This sign-in came from an unexpected origin and was rejected. Open the admin app from its official address.')}
      </Box>
    );
  if (f.kind === 'network' || f.kind === 'offline') return <Box tone="danger">{tf('Could not reach the admin API at {origin}. Check that the backend is running and that this origin is allowed (CORS).', { origin: '' })}</Box>;
  return <Box tone="danger">{tf('Server returned {status}. Nothing was changed.', { status: f.status ?? 500 })}</Box>;
}

function MockAccounts({ onPick }: { onPick: (email: string) => void }) {
  const { t } = useI18n();
  const mode = useMode();
  const [accts, setAccts] = useState<Array<{ email: string; label: string }>>([]);
  useEffect(() => {
    if (process.env.NODE_ENV === 'production' || mode !== 'mock') return;
    import('@/api/mock/transport').then((m) => setAccts(m.MOCK_ACCOUNTS));
  }, [mode]);
  if (!accts.length) return null;
  return (
    <Box tone="info">
      <b>{t('Mock mode')}</b> · {t('Synthetic data · no requests are sent to the backend')}
      <div style={{ marginTop: 8 }}>
        <Fld label="Sign in as (mock)">
          <Sel raw opts={[['', '—'] as [string, string]].concat(accts.map((a) => [a.email, `${a.label} · ${a.email}`] as [string, string]))} defaultValue="" onValue={(v) => v && onPick(v)} />
        </Fld>
      </div>
    </Box>
  );
}

export function SignInPage() {
  const { t } = useI18n();
  const tr = useTransport();
  const auth = useAuth();
  const router = useRouter();
  const rawNext = useSearchParams()?.get('next');
  const next = safeNext(rawNext);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<ApiFailure | null>(null);
  useRateLimitReset(err, setErr);
  const submit = async () => {
    setBusy(true);
    setErr(null);
    try {
      const r = await tr.auth.signIn(email.trim(), password);
      setPassword('');
      if (r.twoFactorRedirect) {
        router.push(rawNext ? `/auth/mfa/challenge?next=${encodeURIComponent(next)}` : '/auth/mfa/challenge');
        return;
      }
      const s = await auth.refresh();
      router.push(s === 'authenticated' ? rawNext ? next : '/' : '/auth/mfa/enroll');
    } catch (e) {
      setErr(asFailure(e));
    } finally {
      setBusy(false);
    }
  };
  return (
    <AuthCard>
      <h1 className="h1" style={{ fontSize: 22 }}>
        {t('Sign in to Platform Admin')}
      </h1>
      <MockAccounts onPick={setEmail} />
      {err ? <SignInError f={err} /> : null}
      <form
        className="col"
        style={{ gap: 16 }}
        onSubmit={(e) => {
          e.preventDefault();
          void submit();
        }}
      >
        <Fld label="Work email" req>
          <Inp type="email" ltr required autoComplete="username" value={email} onValue={setEmail} />
        </Fld>
        <Fld label="Password" req>
          <Inp type="password" required autoComplete="current-password" value={password} onValue={setPassword} />
        </Fld>
        <Button type="submit" variant="primary" size="lg" icon="arrow" loading={busy} disabled={!email || !password || err?.kind === 'rate_limited'}>
          {t('Continue to MFA')}
        </Button>
      </form>
      <span className="sub">
        <Icon name="info" size="sm" /> {t('No public registration. Operators are provisioned through a secured operator process. Your Planner app session is never used here.')}
      </span>
    </AuthCard>
  );
}

function QrImage({ uri }: { uri: string }) {
  const { t } = useI18n();
  const [src, setSrc] = useState<string | null>(null);
  useEffect(() => {
    let alive = true;
    QRCode.toDataURL(uri, { margin: 0, width: 148, color: { dark: '#0A1E25', light: '#FFFFFF' } }).then((d) => alive && setSrc(d));
    return () => {
      alive = false;
    };
  }, [uri]);
  return (
    <div className="qr" role="img" aria-label={t('QR code for your authenticator app')} style={{ display: 'block' }}>
      {/* eslint-disable-next-line @next/next/no-img-element */}
      {src ? <img src={src} alt="" width={148} height={148} style={{ display: 'block' }} /> : null}
    </div>
  );
}

/** Shows only the first and last group of the setup key. */
export function maskSecret(s: string): string {
  const g = s.split(' ');
  return g.length <= 2 ? '•'.repeat(s.length) : [g[0], ...g.slice(1, -1).map((x) => '•'.repeat(x.length)), g[g.length - 1]].join(' ');
}

function secretFrom(uri: string): string {
  try {
    const s = new URL(uri).searchParams.get('secret') ?? '';
    return s.replace(/(.{4})/g, '$1 ').trim();
  } catch {
    return '';
  }
}

export function EnrollPage() {
  const { t } = useI18n();
  const tr = useTransport();
  const auth = useAuth();
  const [stage, setStage] = useState(0);
  const [password, setPassword] = useState('');
  const [enroll, setEnroll] = useState<{ totpURI: string; backupCodes: string[] } | null>(null);
  const [reveal, setReveal] = useState(false);
  const [code, setCode] = useState('');
  const [ack, setAck] = useState(false);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<ApiFailure | null>(null);
  useRateLimitReset(err, setErr);
  const toast = useToast();

  // Only a password-only session may enroll; anything else goes back to sign-in.
  const blocked = auth.status === 'signed_out' && stage < 2;

  const start = async () => {
    setBusy(true);
    setErr(null);
    try {
      const r = await tr.auth.enableTwoFactor(password);
      setPassword('');
      setEnroll(r);
    } catch (e) {
      setErr(asFailure(e));
    } finally {
      setBusy(false);
    }
  };
  const verify = async () => {
    setBusy(true);
    setErr(null);
    try {
      await tr.auth.verifyTotp(code);
      setStage(2);
    } catch (e) {
      setErr(asFailure(e));
    } finally {
      setBusy(false);
    }
  };
  const finish = async () => {
    setEnroll(null); // drop codes and secret from memory
    setCode('');
    setBusy(true);
    try {
      await auth.signOut();
      setStage(3);
    } catch (e) {
      setErr(asFailure(e));
      setStage(0);
    } finally { setBusy(false); }
  };
  const copyCodes = () => {
    if (!enroll) return;
    void navigator.clipboard?.writeText(enroll.backupCodes.join('\n'));
    toast(t('Copied to clipboard'));
  };
  const downloadCodes = () => {
    if (!enroll) return;
    const url = URL.createObjectURL(new Blob([enroll.backupCodes.join('\r\n')], { type: 'text/plain' }));
    const a = document.createElement('a');
    a.href = url;
    a.download = 'mehran-admin-backup-codes.txt';
    a.click();
    URL.revokeObjectURL(url);
    toast(t('Downloaded'));
  };

  if (blocked)
    return (
      <AuthCard>
        <Box tone="warning" action={<Link className="btn sm" href="/auth/sign-in">{t('Sign in')}</Link>}>
          {t('Your admin session expired')}
        </Box>
      </AuthCard>
    );

  const bodies = [
    enroll ? (
      <div className="row wrap" style={{ gap: 18, alignItems: 'flex-start' }}>
        <QrImage uri={enroll.totpURI} />
        <div className="col f1" style={{ gap: 10, minWidth: 200 }}>
          <b>{t('Scan with your authenticator app')}</b>
          <span className="sub">{t('Or enter the setup key manually. It is shown once and is not stored in this browser.')}</span>
          <Fld label="Setup key">
            <div className="row" style={{ gap: 6 }}>
              <Inp mono readOnly value={reveal ? secretFrom(enroll.totpURI) : maskSecret(secretFrom(enroll.totpURI))} />
              <Button size="sm" icon="eye" onClick={() => setReveal((r) => !r)}>
                {t(reveal ? 'Hide' : 'Reveal')}
              </Button>
            </div>
          </Fld>
        </div>
      </div>
    ) : (
      <form
        className="col"
        style={{ gap: 12 }}
        onSubmit={(e) => {
          e.preventDefault();
          void start();
        }}
      >
        <Fld label="Password (required again to start enrollment)" req>
          <Inp type="password" required autoComplete="current-password" value={password} onValue={setPassword} />
        </Fld>
        <Button type="submit" variant="primary" loading={busy} disabled={!password}>
          {t('Start enrollment')}
        </Button>
      </form>
    ),
    <Fld key="v" label="6-digit code from the app" err={err && (err.kind === 'unauthorized' || err.kind === 'validation') ? 'That code is not valid. Check the time on your phone and try the newest code.' : null}>
      <Otp value={code} onValue={setCode} />
    </Fld>,
    enroll ? (
      <>
        <Box tone="warning">{t('Save these one-time backup codes now. They are shown only once and each works one time. We never send them by email.')}</Box>
        <div className="codes">
          {enroll.backupCodes.map((c) => (
            <code key={c} className="code" style={{ textAlign: 'center' }}>
              {c}
            </code>
          ))}
        </div>
        <div className="row wrap" style={{ gap: 8 }}>
          <Button size="sm" icon="copy" onClick={copyCodes}>
            {t('Copy codes')}
          </Button>
          <Button size="sm" icon="download" onClick={downloadCodes}>
            {t('Download .txt')}
          </Button>
        </div>
        <Chk label="I stored the backup codes in a safe place (password manager or printed copy)" on={ack} onToggle={setAck} />
      </>
    ) : null,
    <div key="d" className="lockbox" style={{ padding: 16 }}>
      <Icon name="checkc" size="lg" className="ok-c" />
      <b className="h2">{t('MFA is set up')}</b>
      <span className="sub">{t('For security, this session was ended. Sign in again with your password and a fresh MFA code. A password-only session never reaches admin pages.')}</span>
      <Link className="btn p" href="/auth/sign-in">
        {t('Sign in again')}
      </Link>
    </div>,
  ];

  return (
    <AuthCard width={560}>
      <h1 className="h1" style={{ fontSize: 22 }}>
        {t('Set up multi-factor authentication')}
      </h1>
      <span className="sub">{t('Required for every admin operator before any admin page opens.')}</span>
      <Steps list={['Scan', 'Verify', 'Backup codes', 'Sign in again']} cur={stage} />
      {err && stage === 0 ? <SignInError f={err} /> : null}
      {err && stage === 1 && err.kind === 'conflict' ? <Box tone="warning">{t('Enrollment was interrupted in another tab. Only the newest enrollment can be confirmed.')}</Box> : null}
      {err && stage === 1 && err.kind === 'rate_limited' ? <SignInError f={err} /> : null}
      {bodies[stage]}
      <div className="row" style={{ gap: 8, justifyContent: 'flex-end' }}>
        {stage === 1 ? <Button onClick={() => setStage(0)}>{t('Back')}</Button> : null}
        {stage === 0 && enroll ? (
          <Button variant="primary" onClick={() => setStage(1)}>
            {t('Continue')}
          </Button>
        ) : null}
        {stage === 1 ? (
          <Button variant="primary" loading={busy} disabled={code.length !== 6} onClick={verify}>
            {t('Continue')}
          </Button>
        ) : null}
        {stage === 2 ? (
          <Button variant="primary" disabled={!ack} onClick={finish}>
            {t('Finish enrollment')}
          </Button>
        ) : null}
      </div>
    </AuthCard>
  );
}

export function ChallengePage() {
  const { t } = useI18n();
  const tr = useTransport();
  const auth = useAuth();
  const router = useRouter();
  const toast = useToast();
  const rawNext = useSearchParams()?.get('next');
  const next = safeNext(rawNext);
  const [backup, setBackup] = useState(false);
  const [code, setCode] = useState('');
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<ApiFailure | null>(null);
  useRateLimitReset(err, setErr);
  const submit = async () => {
    setBusy(true);
    setErr(null);
    try {
      if (backup) await tr.auth.verifyBackupCode(code.trim());
      else await tr.auth.verifyTotp(code);
      setCode('');
      const s = await auth.refresh();
      if (s === 'authenticated') {
        router.replace(rawNext ? next : '/');
        toast(t('Verified · returned to your original destination'));
      } else router.replace('/auth/sign-in');
    } catch (e) {
      setErr(asFailure(e));
    } finally {
      setBusy(false);
    }
  };
  const msg = !err ? null : err.kind === 'unauthorized' || err.kind === 'validation' ? (
    <Box tone="danger">{backup ? t('This backup code was already used. Each code works once. Use another code or your authenticator.') : t('That code is not valid. Check the time on your phone and try the newest code.')}</Box>
  ) : err.kind === 'rate_limited' ? (
    <Box tone="warning">
      {t('Too many attempts. Wait')} <Countdown seconds={err.retryAfter ?? 150} /> {t('before trying again.')}
    </Box>
  ) : err.kind === 'conflict' ? (
    <Box tone="warning" action={<Link className="btn sm" href="/auth/sign-in">{t('Sign in')}</Link>}>
      {t('Your MFA enrollment changed in another session. Sign in again to continue.')}
    </Box>
  ) : err.kind === 'forbidden' ? (
    <Box tone="danger">{t('Rejected: unexpected origin. Open the admin app from its official address.')}</Box>
  ) : (
    <SignInError f={err} />
  );
  return (
    <AuthCard>
      <h1 className="h1" style={{ fontSize: 22 }}>
        {t('Verify it’s you')}
      </h1>
      <span className="sub">{t('Password accepted. No admin content is available until MFA succeeds.')}</span>
      {msg}
      <form
        className="col"
        style={{ gap: 16 }}
        onSubmit={(e) => {
          e.preventDefault();
          void submit();
        }}
      >
        {backup ? (
          <Fld label="Backup code" help="Each backup code works only once.">
            <Inp mono ph="XXXX-XXXX" autoComplete="off" value={code} onValue={setCode} />
          </Fld>
        ) : (
          <Fld label="Code from your authenticator app">
            <Otp value={code} onValue={setCode} />
          </Fld>
        )}
        <Button type="submit" variant="primary" size="lg" loading={busy} disabled={busy || err?.kind === 'rate_limited' || (backup ? !code.trim() : code.length !== 6)}>
          {t('Verify and continue')}
        </Button>
      </form>
      <div className="row wrap" style={{ gap: 8 }}>
        <Button
          variant="ghost"
          size="sm"
          onClick={() => {
            setBackup((b) => !b);
            setCode('');
            setErr(null);
          }}
        >
          {t(backup ? 'Use authenticator code' : 'Use a backup code instead')}
        </Button>
        <Link className="btn g sm" href="/auth/recovery">
          {t('Lost access to MFA?')}
        </Link>
      </div>
    </AuthCard>
  );
}

export function RecoveryPage() {
  const { t } = useI18n();
  const tr = useTransport();
  const mode = useMode();
  const toast = useToast();
  const [email, setEmail] = useState('');
  const [what, setWhat] = useState('');
  const [busy, setBusy] = useState(false);
  const live = mode === 'live';
  return (
    <AuthCard>
      <h1 className="h1" style={{ fontSize: 22 }}>
        {t('Lost access to your MFA device')}
      </h1>
      <Box tone="info">{t('There is no self-service MFA reset. Recovery goes through the approved P2 workflow: identity verification, evidence review and approval by a second Super Admin. No bypass link is ever generated in the browser.')}</Box>
      {live ? <Box tone="warning">{t('MFA recovery requires independently reviewed identity evidence and a different authorized approver. The locked-out operator contacts an authorized operator.')}</Box> : null}
      <Fld label="Work email">
        <Inp type="email" ltr value={email} onValue={setEmail} />
      </Fld>
      <Fld label="What happened">
        <Ta value={what} onValue={setWhat} ph="For example: phone lost on 22 Nov, backup codes stored in office safe" />
      </Fld>
      <Steps list={['Request', 'Identity check', 'Second approval', 'Re-enroll MFA']} cur={0} />
      <Button
        variant="primary"
        disabled={live || busy || !email || !what}
        title={live ? t('Unauthenticated MFA recovery submissions are unavailable. Contact an authorized operator.') : undefined}
        loading={busy}
        onClick={async () => {
          setBusy(true);
          try {
            await tr.provisional.mutate('auth.recoveryRequest', email);
            toast(t('Recovery request submitted · pending identity verification'), 'info');
          } catch (e) {
            toast(asFailure(e).message, 'danger');
          } finally {
            setBusy(false);
          }
        }}
      >
        {t('Submit recovery request')}
      </Button>
      <Link className="btn g sm" href="/auth/sign-in" style={{ alignSelf: 'flex-start' }}>
        {t('Back to sign-in')}
      </Link>
    </AuthCard>
  );
}
