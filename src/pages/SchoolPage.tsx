import { useEffect, useState, type FormEvent } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { api } from '../api/client';
import type { Category } from '../api/types';
import { normalizeClassCode } from '../lib/classRules';
import { trackOnce } from '../lib/track';
import { RENTAL_PATH, rentalLinkState } from '../lib/rental';
import '../components/heist/heistMenu.css';
import '../components/heist/heistRental.css';

// 선생님 소개 페이지 /kr/school — 교실 모드 안내 + 수업 만들기 진입 + 학생 코드 입장.
// 생김새는 행사·렌탈 소개(/kiosk)와 같은 도둑 런 소개 페이지 짜임(.hr-*). 칠판 배경은 수업 도구 화면에만 남는다(lib/theme.ts).
// ⚠ scripts/prerender.mjs 의 'kr/school' 본문과 같은 내용을 유지할 것(콘텐츠 패리티 — 다르면 클로킹으로 보인다).
// 수업에 어울리는 리그(코드 기준 — seq 는 환경마다 다르다)
export const SCHOOL_LEAGUE_CODES = [
  'ko_words',
  'eng_elem_high',
  'eng_elem_low',
  'prev_school_violence',
  'prev_cyber_violence',
  'digital_citizen',
  'prev_drug',
  'anti_gambling',
];

const STEPS = [1, 2, 3] as const;
const WHYS = [1, 2, 3, 4] as const;
// 이유 카드 배치: 첫 장(핵심)과 끝 장은 한 줄을 다 쓰고 가운데 둘은 나란히 — 행사·렌탈 소개(/kiosk)와 같은 짜임
const LEAD_WHY = 1;
const WIDE_WHYS: ReadonlySet<number> = new Set([1, 4]);
const FAQS = [1, 2, 3, 4, 5] as const;
const MANAGE_PATH = '/school/manage';

export default function SchoolPage() {
  const { t } = useTranslation();
  const nav = useNavigate();
  const [leagues, setLeagues] = useState<Category[]>([]);

  useEffect(() => {
    trackOnce('school_visit');
    api
      .categories()
      .then((cats) => {
        const byCode = new Map(cats.map((c) => [c.code, c]));
        setLeagues(SCHOOL_LEAGUE_CODES.map((code) => byCode.get(code)).filter((c): c is Category => !!c));
      })
      .catch(() => setLeagues([])); // 리그 칩은 부가 정보 — 실패해도 페이지는 그대로
  }, []);

  const goManage = () => nav(MANAGE_PATH);

  return (
    <div className="min-h-screen px-5 pt-14 pb-16 max-w-3xl mx-auto">
      <Link to="/" className="text-sm text-white/60 hover:text-white rounded focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/70">
        {t('classroom.backHome')}
      </Link>

      <header className="hr-hero mt-5">
        <p className="hr-kicker">{t('classroom.schoolKicker')}</p>
        <h1 className="hr-title">{t('classroom.schoolTitle')}</h1>
        <p className="hr-sub">{t('classroom.schoolSubtitle')}</p>
        <div className="hr-hero-actions hr-hero-actions--school">
          <button type="button" className="hm-btn hm-btn--go" onClick={goManage}>
            {t('classroom.createClass')}
          </button>
          <StudentCodeForm />
        </div>
        <p className="hr-proof">{t('classroom.usedBy')}</p>
      </header>

      <section className="mt-10" aria-labelledby="school-steps">
        <h2 id="school-steps" className="hr-h2">{t('classroom.stepsTitle')}</h2>
        <ol className="grid grid-cols-1 gap-3 sm:grid-cols-3">
          {STEPS.map((n) => (
            <li key={n} className="hm-panel hr-card">
              <span className="hr-step-no" aria-hidden>{n}</span>
              <h3 className="hr-h3">{t(`classroom.step${n}Title`)}</h3>
              <p className="hr-body">{t(`classroom.step${n}Body`)}</p>
            </li>
          ))}
        </ol>
      </section>

      <section className="mt-10" aria-labelledby="school-why">
        <h2 id="school-why" className="hr-h2">{t('classroom.whyTitle')}</h2>
        <ul className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          {WHYS.map((n) => (
            <li key={n} className={`hm-panel hr-card ${WIDE_WHYS.has(n) ? 'sm:col-span-2' : ''} ${n === LEAD_WHY ? 'hr-card--lead' : ''}`}>
              <h3 className="hr-h3">{t(`classroom.why${n}Title`)}</h3>
              <p className="hr-body">{t(`classroom.why${n}Body`)}</p>
            </li>
          ))}
        </ul>
      </section>

      <section className="mt-10" aria-labelledby="school-leagues">
        <h2 id="school-leagues" className="hr-h2 !mb-1">{t('classroom.leaguesTitle')}</h2>
        <p className="hr-lead">{t('classroom.leaguesLead')}</p>
        {leagues.length > 0 && (
          <ul className="flex flex-wrap gap-2">
            {leagues.map((c) => (
              <li key={c.seq}>
                <Link to={`/league/${c.seq}`} className="hr-use hr-use--link">
                  {c.name}
                </Link>
              </li>
            ))}
          </ul>
        )}
      </section>

      <section className="mt-10" aria-labelledby="school-faq">
        <h2 id="school-faq" className="hr-h2">{t('classroom.faqTitle')}</h2>
        <dl className="space-y-3">
          {FAQS.map((n) => (
            <div key={n} className="hm-panel hr-card">
              <dt className="hr-h3">{t(`classroom.faq${n}Q`)}</dt>
              <dd className="hr-body">{t(`classroom.faq${n}A`)}</dd>
            </div>
          ))}
        </dl>
      </section>

      <div className="hr-school-bottom mt-10">
        <button type="button" className="hm-btn hm-btn--go" onClick={goManage}>
          {t('classroom.createClass')}
        </button>
      </div>

      {/* 학교 축제·행사용 키오스크 렌탈 안내로 가는 입구 */}
      <aside className="hm-panel hr-card mt-10" aria-labelledby="school-festival">
        <h2 id="school-festival" className="hr-h3">{t('classroom.festivalTitle')}</h2>
        <p className="hr-body">{t('classroom.festivalBody')}</p>
        <Link to={RENTAL_PATH} state={rentalLinkState('school')} className="hr-darklink">
          {t('classroom.festivalLink')}
        </Link>
      </aside>
    </div>
  );
}

/** 학생용 — 수업 코드 입력 → /class/CODE. 코드는 서버와 같은 규칙으로 정규화. */
export function StudentCodeForm({ className = '' }: { className?: string }) {
  const { t } = useTranslation();
  const nav = useNavigate();
  const [raw, setRaw] = useState('');
  const [err, setErr] = useState<string | null>(null);

  const submit = (e: FormEvent) => {
    e.preventDefault();
    const code = normalizeClassCode(raw);
    if (!code) {
      setErr(t('classroom.joinInvalid'));
      return;
    }
    nav(`/class/${code}`);
  };

  return (
    <form onSubmit={submit} className={`hr-join ${className}`} aria-labelledby="school-join-label">
      <label id="school-join-label" htmlFor="school-join-code" className="hr-join-label">{t('classroom.joinTitle')}</label>
      <div className="hr-join-row">
        <input
          id="school-join-code"
          className="hr-join-input"
          value={raw}
          onChange={(e) => { setRaw(e.target.value); setErr(null); }}
          placeholder={t('classroom.joinPlaceholder')}
          maxLength={8}
          autoCapitalize="characters"
          autoComplete="off"
          spellCheck={false}
          aria-invalid={!!err}
          aria-describedby={err ? 'school-join-err' : undefined}
        />
        <button type="submit" className="hr-join-btn">{t('classroom.joinButton')}</button>
      </div>
      {err && <p id="school-join-err" className="hr-join-err" role="alert">{err}</p>}
    </form>
  );
}
