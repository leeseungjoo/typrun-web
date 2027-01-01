import { useCallback, useEffect, useRef, useState } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { motion, AnimatePresence } from 'framer-motion';
import { api, currentLang } from '../api/client';
import type { Category, RankingEntry } from '../api/types';
import { leaguesAround } from '../lib/leagueList';
import { ENTER_STAGGER_S, useEnterMotion } from '../lib/enterMotion';
import ContactModal from '../components/ContactModal';
import { TrophyIcon } from '../components/heist/HeistIcons';
import { ChatIcon, RefreshIcon, SwordsIcon } from '../components/heist/LineIcons';
import '../components/heist/nightPage.css';
import Segmented from '../components/typing/Segmented';
import BattleRankings from '../components/ranking/BattleRankings';
import LeaguePager, { EventBanner, type ScoreMeta } from '../components/ranking/LeaguePager';
import RankDetail from '../components/ranking/RankDetail';
import RankMessage from '../components/ranking/RankMessage';
import { LoadingBlock } from '../components/ranking/RankMotion';
import ScoreRankings from '../components/ranking/ScoreRankings';
import StartButton from '../components/ranking/StartButton';
import '../components/ranking/ranking.css';

type View = 'score' | 'battle';

/*
 * 등장 순서(lib/enterMotion 계약: 알파 0 + 아래에서 + expo 1.4~1.6초 + 0.2초 간격)
 *   점수 탭 첫 진입: 리그 페이저 → 1등 → 2등 → 3등 → 4등~ 목록 → 하단 버튼
 *   리그 넘김·새로고침: 옛 리그 글은 즉시 감추고(자리는 유지) 새 랭킹이 오면 1등부터 다시 등장. 틀(페이저·버튼)은 그대로
 */
export default function RankingsPage() {
  const { t } = useTranslation();
  const { categorySeq } = useParams();
  const nav = useNavigate();

  const [view, setView] = useState<View>('score');

  // 운영중(active/ended) 랭킹 리그 목록 — 페이징 대상
  const [leagues, setLeagues] = useState<Category[]>([]);
  // 리그 목록을 받았는지 — 받기 전엔 '운영 중인 랭킹 리그가 없어요'·하단 버튼을 띄우지 않는다(받기 전 깜빡 노출 방지)
  const [leaguesReady, setLeaguesReady] = useState(false);
  const [idx, setIdx] = useState(0);

  const [rows, setRows] = useState<RankingEntry[]>([]);
  const [scoreMeta, setScoreMeta] = useState<ScoreMeta | null>(null);
  const [scoreLoad, setScoreLoad] = useState(true);
  const [scoreErr, setScoreErr] = useState<string | null>(null);
  // 랭킹을 새로 받을 때마다 +1 — 1~3등·목록이 이 값을 key 로 다시 등장한다(0 = 아직 한 번도 못 받음)
  const [scoreVersion, setScoreVersion] = useState(0);
  const scoreReq = useRef(0);

  const [detail, setDetail] = useState<RankingEntry | null>(null);
  const [showContact, setShowContact] = useState(false);
  const [reloadKey, setReloadKey] = useState(0);

  const current = leagues[idx];

  // 1) 리그 목록 로드 + 진입 카테고리로 시작 인덱스 결정. 목록이 없을 때(실패·0개)만 새로고침(reloadKey)으로 다시 받는다
  useEffect(() => {
    if (leagues.length > 0) return;
    setLeaguesReady(false);
    setScoreErr(null);
    api.categories()
      .then((cats) => {
        // 지목한 리그와 같은 묶음(연습할 언어)을 넘겨 본다. 수업에서만 쓰는 리그는 주소로 직접 열었을 때만 보여 준다
        const running = leaguesAround(cats, currentLang(), Number(categorySeq)).filter(
          (c) => c.is_ranking_league === 'Y' && (c.status === 'active' || c.status === 'ended'),
        );
        const start = running.findIndex((c) => String(c.seq) === String(categorySeq));
        setLeagues(running);
        setIdx(start >= 0 ? start : 0);
        setLeaguesReady(true);
      })
      .catch((e) => {
        setScoreErr(e instanceof Error ? e.message : String(e));
        setLeaguesReady(true);
      });
    // categorySeq 는 최초 진입에만 사용 — 이후 페이징은 내부 idx 로 제어
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [reloadKey]);

  // 2) 현재 리그 점수 랭킹 로드
  const loadScore = useCallback(() => {
    if (!current) {
      // 운영 중 랭킹 리그가 0개 — 로딩을 종료해 하단 버튼(리그선택/문의)이 정상 노출되게
      setScoreLoad(false);
      return;
    }
    const req = ++scoreReq.current;
    setScoreLoad(true);
    setScoreErr(null);
    const seq = current.seq;
    api.rankings(seq, 50)
      .then((d) => {
        // 리그를 빨리 넘기면 늦게 도착한 옛 리그 응답은 버린다
        if (req !== scoreReq.current) return;
        // 새 랭킹·기간·로딩 끝을 한 번에 — 사이에 그려지면 새 글이 감춰진 채 등장 모션을 다 써 버린다
        setRows(d.rankings);
        setScoreMeta({ seq, mode: d.mode, start: d.window_start, end: d.window_end });
        setScoreVersion((v) => v + 1);
        setScoreLoad(false);
      })
      .catch((e) => {
        if (req !== scoreReq.current) return;
        setScoreErr(e instanceof Error ? e.message : String(e));
        setScoreLoad(false);
      });
  }, [current]);

  useEffect(() => {
    loadScore();
    // URL 동기화 (뒤로가기/공유용)
    if (current) nav(`/rankings/${current.seq}`, { replace: true });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [loadScore, reloadKey]);

  const reload = () => setReloadKey((k) => k + 1);
  const goPrev = () => setIdx((i) => Math.max(0, i - 1));
  const goNext = () => setIdx((i) => Math.min(leagues.length - 1, i + 1));

  // 하단 버튼 — 첫 랭킹이 온 뒤에 한 번 들어오고, 리그를 넘겨도 그 자리에 그대로 둔다(들썩임 방지)
  const showActions = leaguesReady && (!current || scoreVersion > 0 || !!scoreErr);
  const actionsEnter = useEnterMotion(4, ENTER_STAGGER_S);

  return (
    <div className="np-page rk-page">
      {/* 홈은 공용 상단바(우상단)에 있으므로 제목과 새로고침만 */}
      <div className="np-head">
        <h1 className="hm-page-title">{t('rankings.title')}</h1>
        <button type="button" className="hm-roundbtn" onClick={reload} title={t('rankings.refresh')} aria-label={t('rankings.refresh')}>
          <RefreshIcon />
        </button>
      </div>

      {/* 점수/배틀 + 게임 시작 — 랭킹이 길면 맨 아래 버튼이 안 보여 맨 위 탭 줄 오른쪽에 둔다(2026-11-18 사장) */}
      <div className="rk-tabs">
        <Segmented<View>
          options={[
            { value: 'score', label: <><TrophyIcon />{t('rankings.tabScore')}</> },
            { value: 'battle', label: <><SwordsIcon />{t('rankings.tabBattle')}</> },
          ]}
          value={view}
          onChange={setView}
        />
        {/* 점수 탭 = 보고 있는 리그로 바로 시작, 배틀 탭 = 리그 선택(메인의 게임 시작과 같음) */}
        <StartButton onClick={() => nav(view === 'score' && current ? `/game/${current.seq}` : '/league')} />
      </div>

      {view === 'score' ? (
        <>
          {!leaguesReady && <LoadingBlock />}

          {current && (
            <LeaguePager current={current} position={idx + 1} total={leagues.length} meta={scoreMeta} onPrev={goPrev} onNext={goNext} />
          )}

          {current && (current.event_title || current.event_body) && (
            <EventBanner key={current.seq} title={current.event_title} body={current.event_body} />
          )}

          {leaguesReady && !current && (
            scoreErr ? (
              <RankMessage title={t('rankings.errorPrefix', { msg: scoreErr })} isError>
                <button type="button" className="np-btn" onClick={reload}><RefreshIcon />{t('rankings.retry')}</button>
              </RankMessage>
            ) : (
              <RankMessage title={t('rankings.noActiveLeague')} />
            )
          )}

          {current && (
            <ScoreRankings
              rows={rows}
              load={scoreLoad}
              err={scoreErr}
              version={scoreVersion}
              onRetry={reload}
              onPlay={() => nav(`/game/${current.seq}`)}
              onSelect={setDetail}
            />
          )}

          {showActions && (
            <motion.div {...actionsEnter} className="rk-actions">
              <button type="button" className="np-btn" onClick={() => nav('/league')}>{t('rankings.selectLeague')}</button>
              <button type="button" className="np-btn" onClick={() => setShowContact(true)}><ChatIcon />{t('rankings.inquiry')}</button>
            </motion.div>
          )}
        </>
      ) : (
        <BattleRankings onLeague={() => nav('/league')} reloadKey={reloadKey} />
      )}

      <AnimatePresence>
        {detail && <RankDetail entry={detail} onClose={() => setDetail(null)} />}
      </AnimatePresence>
      <AnimatePresence>
        {showContact && <ContactModal onClose={() => setShowContact(false)} />}
      </AnimatePresence>
    </div>
  );
}
