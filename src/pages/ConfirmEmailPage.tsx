import { useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import BrandLogo from '../components/BrandLogo';
import { useAuth } from '../contexts/AuthContext';
import { authApi, type EmailChanged } from '../api/auth';

/**
 * 이메일 변경 확인 — 새 주소로 간 메일의 링크가 여기로 온다.
 * 열기만 해서는 바뀌지 않는다: 메일 검사기가 링크를 먼저 열어 보기 때문에 사람이 단추를 눌러야 한다(자동으로 부르지 말 것).
 */
export default function ConfirmEmailPage() {
  const nav = useNavigate();
  const [params] = useSearchParams();
  const { t } = useTranslation();
  const { user, refresh } = useAuth();
  const token = params.get('token') ?? '';

  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(token ? null : t('serverErrors.linkInvalid'));
  const [done, setDone] = useState<EmailChanged | null>(null);

  const onConfirm = async () => {
    setErr(null);
    setBusy(true);
    try {
      setDone(await authApi.confirmEmailChange(token));
    } catch (e) {
      setErr(e instanceof Error ? e.message : String(e));
      return;
    } finally {
      setBusy(false);
    }
    await refresh(); // 이 브라우저에 로그인돼 있으면 화면의 이메일도 새것으로
  };

  const goOn = user ? { to: '/profile', label: t('auth.toProfile') } : { to: '/login', label: t('auth.toLoginPlain') };

  return (
    <div className="min-h-screen flex flex-col items-center justify-center px-6 py-12">
      <div className="w-full max-w-sm text-center">
        <h1 className="mb-2">
          <BrandLogo />
        </h1>
        <p className="text-white/60 text-sm mb-6">{t('auth.emailChangeTitle')}</p>

        {/* 글이 배경 그림(도둑 얼굴)과 겹치지 않게 판 위에 올린다 */}
        <div className="card break-keep">
          {done ? (
            <div role="status">
              <h2 className="text-lg font-bold mb-2">{t('auth.emailChangeDone')}</h2>
              <p className="text-sm font-semibold break-all mb-2">{done.email}</p>
              <p className="text-sm text-white/70 leading-relaxed">
                {t(done.provider === 'email' ? 'auth.emailChangeDoneEmail' : 'auth.emailChangeDoneSocial')}
              </p>
            </div>
          ) : (
            token && <p className="text-sm text-white/80 leading-relaxed">{t('auth.emailChangeAsk')}</p>
          )}

          {err && <p role="alert" className="text-sm text-red-400 mt-3 first:mt-0">{err}</p>}

          {!done && token && (
            <button type="button" disabled={busy} onClick={onConfirm} className="btn-primary w-full mt-5 disabled:opacity-50 disabled:cursor-not-allowed">
              {busy ? t('auth.changing') : t('auth.emailChangeConfirm')}
            </button>
          )}
          {(done || err) && (
            <button type="button" className={`${done ? 'btn-primary' : 'btn-ghost'} w-full mt-4`} onClick={() => nav(goOn.to, { replace: true })}>
              {goOn.label}
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
