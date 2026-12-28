import { useCallback, useEffect, useState, type FormEvent } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { classroomApi, type ClassInfo } from '../api/classroom';
import { ApiError } from '../api/envelope';
import { ENTRY_LOCKED_CODE, NICKNAME_MAX, cleanNickname, isNicknameShapeOk, normalizeClassCode } from '../lib/classRules';
import { loadClassCtx, saveClassCtx, studentToken } from '../lib/classroomCtx';
import { track } from '../lib/track';
import '../components/heist/heistMenu.css';

// 학생 입장 — /class/:code. 계정 없이 번호·별명만 받고 리그 게임으로 보낸다(router state 에 classCode).
// 시작 전에 서버 check 로 별명(형식·금칙어·같은 반 중복)과 수업 열림을 확인 — 다 하고 나서 거절되지 않게.

// 입장이 잠긴 동안 선생님이 열었는지 다시 묻는 간격. 한 반이 학교 공인 IP 하나로 나와 서버 조회 상한(분당 600)을 같이 쓰므로 자주 묻지 않는다.
const LOCK_RECHECK_MS = 15_000;

/** 입력칸 아래 안내. 서버가 막은 것이면 결과 코드도 함께 — 입장이 열릴 때 '잠겼어요'만 골라 지운다. */
interface EntryError {
  message: string;
  code?: string;
}

export default function ClassJoinPage() {
  const { t } = useTranslation();
  const nav = useNavigate();
  const params = useParams();
  const code = normalizeClassCode(params.code ?? '');
  const [info, setInfo] = useState<ClassInfo | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const [nickname, setNickname] = useState(() => loadClassCtx(code)?.nickname ?? '');
  const [nickErr, setNickErr] = useState<EntryError | null>(null);
  const [checking, setChecking] = useState(false);

  useEffect(() => {
    if (!code) {
      setErr(t('classroom.notFound'));
      return;
    }
    let alive = true;
    classroomApi
      .info(code)
      .then((d) => { if (alive) setInfo(d); })
      .catch((e: unknown) => { if (alive) setErr(e instanceof Error ? e.message : String(e)); });
    return () => { alive = false; };
  }, [code, t]);

  // 수업 상태만 다시 받는다 — 못 받으면 지금 보이는 안내를 그대로 두고 다음 차례에 다시 묻는다.
  // 그 사이 다른 수업 화면으로 옮겼으면 늦게 온 옛 수업 답은 버린다.
  const refreshInfo = useCallback(() => {
    if (!code) return;
    classroomApi
      .info(code)
      .then((d) => setInfo((shown) => (shown?.code === d.code ? d : shown)))
      .catch(() => undefined);
  }, [code]);

  const isLocked = info?.status === 'open' && !!info.entry_lock;
  useEffect(() => {
    if (!isLocked) {
      setNickErr((shown) => (shown?.code === ENTRY_LOCKED_CODE ? null : shown)); // 열렸다 — '잠겼어요'만 지운다
      return;
    }
    const timer = window.setInterval(() => {
      if (document.visibilityState === 'visible') refreshInfo();
    }, LOCK_RECHECK_MS);
    return () => window.clearInterval(timer);
  }, [isLocked, refreshInfo]);

  const start = async (e: FormEvent) => {
    e.preventDefault();
    if (!info || checking) return;
    const nick = cleanNickname(nickname);
    if (!nick) {
      setNickErr({ message: t('classroom.nicknameEmpty') });
      return;
    }
    if (!isNicknameShapeOk(nick)) {
      setNickErr({ message: t('classroom.nicknameShape', { n: NICKNAME_MAX }) });
      return;
    }
    setChecking(true);
    try {
      const ok = await classroomApi.check(info.code, nick, studentToken());
      saveClassCtx({ code: info.code, nickname: ok.nickname, categorySeq: info.category_seq, title: info.title, ticket: ok.ticket });
      track('class_join', info.code);
      nav(`/game/${info.category_seq}`, { state: { classCode: info.code } });
    } catch (e2) {
      setNickErr({ message: e2 instanceof Error ? e2.message : String(e2), code: e2 instanceof ApiError ? e2.code : undefined });
      setChecking(false);
      refreshInfo(); // 이 화면을 연 뒤에 잠기거나 끝났을 수 있다 — 위쪽 안내도 맞춘다
    }
  };

  return (
    <div className="min-h-screen px-5 pt-14 pb-16 max-w-md mx-auto flex flex-col">
      <Link to="/school" className="text-sm text-white/55 hover:text-white">← {t('classroom.schoolTitle')}</Link>

      {!info && !err && <p className="text-white/60 mt-10 text-center">{t('classroom.loading')}</p>}
      {err && (
        <div className="hm-panel p-5 mt-10 text-center">
          <p className="text-white/85 [word-break:keep-all]">{err}</p>
        </div>
      )}

      {info && (
        <div className="mt-8">
          <p className="text-sm text-white/60">{info.category_name}</p>
          <h1 className="hm-ink-shadow text-3xl font-extrabold mt-1 [word-break:keep-all]">{info.title}</h1>
          <p className="font-mono tracking-[0.3em] text-amber-100/80 mt-2">{info.code}</p>

          {/* 새 입장이 잠긴 수업 — 전에 참여한 학생은 계속할 수 있어 입력칸은 그대로 둔다 */}
          {isLocked && (
            <div className="mt-6 px-4 py-3 rounded-xl bg-amber-300/15 border border-amber-200/30 text-amber-50 text-sm [word-break:keep-all]">
              <p className="font-bold">{t('classroom.lockedHeading')}</p>
              <p className="mt-1 leading-relaxed">
                {t(info.entry_lock === 'idle' ? 'classroom.lockedIdleStudent' : 'classroom.lockedStudent')}
              </p>
            </div>
          )}

          {info.status === 'open' ? (
            <form onSubmit={start} className="hm-panel p-5 mt-6 grid gap-3">
              <p className="text-white/80">{t('classroom.joinLead')}</p>
              <label className="grid gap-1.5">
                <span className="text-sm font-bold text-white/80">{t('classroom.nicknameLabel')}</span>
                <input
                  className="input text-xl"
                  value={nickname}
                  onChange={(e) => { setNickname(e.target.value); setNickErr(null); }}
                  placeholder={t('classroom.nicknamePlaceholder')}
                  maxLength={NICKNAME_MAX}
                  autoComplete="off"
                  autoFocus
                />
              </label>
              <p className="text-xs text-white/55 [word-break:keep-all]">{t('classroom.nicknameHint')}</p>
              {nickErr && <p className="text-sm text-red-300 [word-break:keep-all]" role="alert">{nickErr.message}</p>}
              <button type="submit" className="btn-primary text-lg" disabled={checking}>
                {checking ? t('classroom.checking') : t('classroom.start')}
              </button>
            </form>
          ) : (
            <div className="hm-panel p-5 mt-6">
              <p className="text-white/85 [word-break:keep-all]">{t('classroom.closedNotice')}</p>
            </div>
          )}

          <div className="flex flex-wrap gap-2 mt-4">
            <Link to={`/class/${info.code}/board`} className="btn-ghost text-sm">
              {info.is_owner ? t('classroom.teacherView') : t('classroom.viewBoard')}
            </Link>
          </div>
        </div>
      )}
    </div>
  );
}
