import { useEffect, useMemo, useState, type FormEvent } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { useAuth } from '../contexts/AuthContext';
import { api } from '../api/client';
import type { Category } from '../api/types';
import { classroomApi, type MyClass } from '../api/classroom';
import { SOCIAL_PROVIDERS, startSocialLogin } from '../lib/socialLogin';
import { classJoinUrl } from '../lib/classroomCtx';
import { SCHOOL_LEAGUE_CODES } from './SchoolPage';
import '../components/heist/heistMenu.css';
import '../components/heist/heistRental.css';

// 선생님 — 수업 만들기 + 내 수업 목록. /school/manage (로그인 필요, 학생은 오지 않는다)
// 생김새는 선생님 안내(/school)와 같은 도둑 런 소개 페이지 짜임(.hr-*) — 크림 판 안에 만들기, 그 아래 내 수업(2026-12-02).
const RETURN_PATH = '/school/manage';

export default function ClassManagePage() {
  const { t } = useTranslation();
  const { user, loading } = useAuth();

  return (
    <div className="min-h-screen px-5 pt-14 pb-16 max-w-3xl mx-auto">
      <Link to="/school" className="text-sm text-white/60 hover:text-white rounded focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/70">
        ← {t('classroom.schoolTitle')}
      </Link>
      <header className="hr-hero mt-5">
        <p className="hr-kicker">{t('classroom.schoolKicker')}</p>
        <h1 className="hr-title">{t('classroom.manageTitle')}</h1>
        {loading && <p className="hr-sub">{t('classroom.loading')}</p>}
        {!loading && !user && <TeacherLogin />}
        {!loading && user && <CreateClassForm />}
      </header>
      {!loading && user && <MyClassList />}
    </div>
  );
}

function TeacherLogin() {
  const { t } = useTranslation();
  const nav = useNavigate();
  return (
    <>
      <p className="hr-sub">{t('classroom.loginLead')}</p>
      <div className="hr-form">
        {SOCIAL_PROVIDERS.map((p) => (
          <button
            key={p.id}
            type="button"
            className={`hr-social ${p.cls}`}
            onClick={() => startSocialLogin(p.id, RETURN_PATH)}
          >
            <span aria-hidden>{p.icon}</span>
            {p.name}
          </button>
        ))}
        <button type="button" className="hr-textlink justify-self-center" onClick={() => nav('/login', { state: { from: RETURN_PATH } })}>
          {t('classroom.emailLogin')}
        </button>
      </div>
    </>
  );
}

function CreateClassForm() {
  const { t } = useTranslation();
  const nav = useNavigate();
  const [cats, setCats] = useState<Category[]>([]);
  const [title, setTitle] = useState('');
  const [categorySeq, setCategorySeq] = useState<number>(0);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);

  useEffect(() => {
    api
      .categories()
      .then((list) => {
        const playable = list.filter((c) => c.status === 'active');
        setCats(playable);
        const first = SCHOOL_LEAGUE_CODES.map((code) => playable.find((c) => c.code === code)).find(Boolean);
        setCategorySeq((first ?? playable[0])?.seq ?? 0);
      })
      .catch((e: unknown) => setErr(e instanceof Error ? e.message : String(e)));
  }, []);

  const [recommended, others] = useMemo(() => {
    const rec = SCHOOL_LEAGUE_CODES.map((code) => cats.find((c) => c.code === code)).filter((c): c is Category => !!c);
    const recSeqs = new Set(rec.map((c) => c.seq));
    return [rec, cats.filter((c) => !recSeqs.has(c.seq))];
  }, [cats]);

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    if (!categorySeq || busy) return;
    setBusy(true);
    setErr(null);
    try {
      const room = await classroomApi.create(categorySeq, title.trim());
      nav(`/class/${room.code}/board`);
    } catch (e2) {
      setErr(e2 instanceof Error ? e2.message : String(e2));
      setBusy(false);
    }
  };

  return (
    <form onSubmit={submit} className="hr-form">
      <label className="hr-field">
        <span className="hr-field-label">{t('classroom.titleLabel')}</span>
        <input
          className="hr-input"
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          placeholder={t('classroom.titlePlaceholder')}
          maxLength={40}
        />
      </label>
      <label className="hr-field">
        <span className="hr-field-label">{t('classroom.leagueLabel')}</span>
        <select
          className="hr-input"
          value={categorySeq || ''}
          onChange={(e) => setCategorySeq(Number(e.target.value))}
        >
          {recommended.length > 0 && (
            <optgroup label={t('classroom.recommended')}>
              {recommended.map((c) => <option key={c.seq} value={c.seq}>{c.name}</option>)}
            </optgroup>
          )}
          {others.length > 0 && (
            <optgroup label={t('classroom.others')}>
              {others.map((c) => <option key={c.seq} value={c.seq}>{c.name}</option>)}
            </optgroup>
          )}
        </select>
      </label>
      {err && <p className="hr-join-err" role="alert">{t('classroom.error', { msg: err })}</p>}
      <button type="submit" className="hm-btn hm-btn--go" disabled={busy || !categorySeq}>
        {busy ? t('classroom.creating') : t('classroom.createClass')}
      </button>
    </form>
  );
}

function MyClassList() {
  const { t } = useTranslation();
  const [rows, setRows] = useState<MyClass[] | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const [copied, setCopied] = useState<string | null>(null);
  const [opening, setOpening] = useState<string | null>(null); // 입장을 여는 중인 수업 코드
  const [openErr, setOpenErr] = useState<{ code: string; message: string } | null>(null); // 누른 줄 아래에 보여 준다

  useEffect(() => {
    classroomApi
      .mine()
      .then((d) => setRows(d.rows))
      .catch((e: unknown) => setErr(e instanceof Error ? e.message : String(e)));
  }, []);

  const openEntry = async (code: string) => {
    setOpening(code);
    setOpenErr(null);
    try {
      const res = await classroomApi.setEntryLock(code, false);
      setRows((prev) => prev?.map((r) => (r.code === code ? { ...r, entry_lock: res.entry_lock } : r)) ?? prev);
    } catch (e) {
      setOpenErr({ code, message: e instanceof Error ? e.message : String(e) });
    } finally {
      setOpening(null);
    }
  };

  const copy = async (code: string) => {
    try {
      await navigator.clipboard.writeText(classJoinUrl(code));
      setCopied(code);
      setTimeout(() => setCopied(null), 1500);
    } catch {
      window.prompt(t('classroom.copyLink'), classJoinUrl(code)); // 클립보드 막힌 브라우저 — 직접 복사
    }
  };

  return (
    <section className="mt-10" aria-labelledby="my-classes">
      <h2 id="my-classes" className="hr-h2">{t('classroom.myClasses')}</h2>
      {err && <p className="text-sm text-red-300">{t('classroom.error', { msg: err })}</p>}
      {rows === null && !err && <p className="text-white/60">{t('classroom.loading')}</p>}
      {rows?.length === 0 && <p className="text-white/60">{t('classroom.noClasses')}</p>}
      <ul className="grid grid-cols-[minmax(0,1fr)] gap-2">
        {rows?.map((r) => (
          <li key={r.code} className="hm-panel hr-class-row min-w-0">
            {/* 폰 폭에서는 이름이 한 줄을 다 쓰고, 상태·코드·버튼은 아랫줄로 내려간다 */}
            <div className="min-w-0 flex-1 basis-full sm:basis-0">
              <p className="font-bold truncate">{r.title}</p>
              <p className="text-xs text-white/60 mt-0.5">
                {r.category_name} · {t('classroom.players', { count: r.players })} · {t('classroom.plays', { count: r.plays })} ·{' '}
                <span className="whitespace-nowrap">{t('classroom.createdAt', { date: r.reg_date.slice(0, 10) })}</span>
              </p>
            </div>
            <span className={`hr-badge ${r.status === 'open' ? 'hr-badge--open' : 'hr-badge--closed'}`}>
              {r.status === 'open' ? t('classroom.openBadge') : t('classroom.closedBadge')}
            </span>
            {r.status === 'open' && r.entry_lock && (
              <>
                <span className="hr-badge hr-badge--locked">{t('classroom.lockedBadge')}</span>
                <button type="button" className="hr-mini hr-mini--line" onClick={() => void openEntry(r.code)} disabled={opening !== null}>
                  {t('classroom.unlockEntry')}
                </button>
              </>
            )}
            <span className="hr-class-code">{r.code}</span>
            <button type="button" className="hr-mini hr-mini--line" onClick={() => copy(r.code)}>
              {copied === r.code ? t('classroom.copied') : t('classroom.copyLink')}
            </button>
            <Link to={`/class/${r.code}/board`} className="hr-mini hr-mini--cream">
              {t('classroom.openBoard')}
            </Link>
            {openErr?.code === r.code && (
              <p className="basis-full text-sm text-red-300 [word-break:keep-all]" role="alert">{t('classroom.error', { msg: openErr.message })}</p>
            )}
          </li>
        ))}
      </ul>
    </section>
  );
}
