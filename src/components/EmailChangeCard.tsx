import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { authApi, isSyntheticEmail, type AuthUser } from '../api/auth';

const FIELD = 'w-full px-4 py-2.5 rounded-xl bg-white/10 border border-white/20 outline-none focus:border-white/50';

/**
 * 내 정보의 이메일 칸 — 여기서는 신청만 한다. 새 주소로 간 메일에서 확인해야 바뀐다(ConfirmEmailPage).
 * 이메일로 가입한 회원만 비밀번호를 묻는다(소셜 회원은 비밀번호가 없다).
 */
export default function EmailChangeCard({ user }: { user: AuthUser }) {
  const nav = useNavigate();
  const { t } = useTranslation();
  const synthetic = isSyntheticEmail(user.email);
  const needsPassword = user.provider === 'email';

  const [open, setOpen] = useState(synthetic); // 임시 주소로 가입한 회원에게는 처음부터 펼쳐 둔다
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const [sentTo, setSentTo] = useState<string | null>(null);

  const onSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErr(null);
    setSentTo(null);
    setBusy(true);
    try {
      const r = await authApi.requestEmailChange(email.trim(), needsPassword ? password : undefined);
      setSentTo(r.email);
      setPassword('');
    } catch (e2) {
      setErr(e2 instanceof Error ? e2.message : String(e2));
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="card mb-4">
      <div className="flex items-center justify-between gap-3">
        <div className="min-w-0">
          <div className="text-xs text-white/50 tracking-wider">{t('profile.email')}</div>
          <div className="text-sm font-semibold break-all mt-0.5">{synthetic ? t('profile.emailNone') : user.email}</div>
        </div>
        {!open && (
          <button type="button" className="shrink-0 text-sm text-white/70 hover:text-white underline underline-offset-4 py-2" onClick={() => setOpen(true)}>
            {t('profile.emailChange')}
          </button>
        )}
      </div>

      {open && (
        <form onSubmit={onSubmit} className="space-y-3 mt-3">
          <input
            type="email"
            autoComplete="email"
            required
            maxLength={100}
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder={t('profile.emailNew')}
            aria-label={t('profile.emailNew')}
            className={FIELD}
          />
          {needsPassword && (
            <input
              type="password"
              autoComplete="current-password"
              required
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder={t('profile.currentPassword')}
              aria-label={t('profile.currentPassword')}
              className={FIELD}
            />
          )}
          <p className="text-xs text-white/60 leading-relaxed break-keep">{t('profile.emailChangeHint')}</p>
          {err && <p role="alert" className="text-sm text-red-400">{err}</p>}
          {sentTo && (
            <p role="status" className="text-sm text-emerald-300 leading-relaxed break-keep [overflow-wrap:anywhere]">
              ✓ {t('profile.emailChangeSent', { email: sentTo })}
            </p>
          )}
          <button type="submit" disabled={busy} className="btn-primary w-full disabled:opacity-50 disabled:cursor-not-allowed">
            {busy ? t('auth.sending') : t('profile.emailChangeSend')}
          </button>
          {/* 예전 방식으로 이메일을 바꾼 회원은 맞는 비밀번호도 거절된다 — 새로 정하면 풀린다 */}
          {needsPassword && (
            <button type="button" className="block mx-auto py-1 text-xs text-white/60 hover:text-white" onClick={() => nav('/forgot-password')}>
              {t('auth.forgotPassword')}
            </button>
          )}
        </form>
      )}
    </div>
  );
}
