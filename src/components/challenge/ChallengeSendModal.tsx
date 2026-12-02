import { useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { challengeApi, type ChallengeSource } from '../../api/challenge';
import { useModalDialog } from '../../hooks/useModalDialog';
import { challengePath } from '../../lib/challengeCtx';

interface ChallengeSendModalProps {
  /** 도전장으로 보낼 한 판 결과 */
  source: ChallengeSource;
  onClose: () => void;
}

type LinkState = { status: 'making' } | { status: 'ready'; url: string } | { status: 'error'; message: string };

const COPIED_MS = 2000;

/**
 * 도전장 보내기 창 — 방금 판의 점수로 "내 점수 넘어 봐" 링크를 만들어 복사·공유하게 한다.
 * 링크를 먼저 만들어 보여 주고, 복사·공유는 버튼을 누를 때 한다(누르는 순간이어야 브라우저가 복사·공유를 허락한다).
 */
export default function ChallengeSendModal({ source, onClose }: ChallengeSendModalProps) {
  const { t } = useTranslation();
  const boxRef = useRef<HTMLDivElement>(null);
  const closeRef = useRef<HTMLButtonElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const [link, setLink] = useState<LinkState>({ status: 'making' });
  const [attempt, setAttempt] = useState(0);
  const [isCopied, setIsCopied] = useState(false);
  useModalDialog(boxRef, closeRef, onClose);

  // 같은 판으로 다시 만들면 서버가 같은 코드를 준다 — 창을 다시 열거나 개발 모드에서 두 번 실행돼도 줄이 늘지 않는다
  useEffect(() => {
    let alive = true;
    setLink({ status: 'making' });
    challengeApi
      .create(source)
      .then(({ code }) => {
        if (alive) setLink({ status: 'ready', url: `${window.location.origin}${challengePath(window.location.pathname, code)}` });
      })
      .catch((e: unknown) => {
        if (alive) setLink({ status: 'error', message: e instanceof Error ? e.message : String(e) });
      });
    return () => {
      alive = false;
    };
  }, [source, attempt]);

  useEffect(() => {
    if (!isCopied) return undefined;
    const id = window.setTimeout(() => setIsCopied(false), COPIED_MS);
    return () => window.clearTimeout(id);
  }, [isCopied]);

  const score = source.score.toLocaleString();
  const shareText = t('challenge.shareText', { score });
  const canShare = typeof navigator.share === 'function';

  const copy = async (url: string) => {
    try {
      await navigator.clipboard.writeText(`${shareText}\n${url}`);
      setIsCopied(true);
    } catch {
      // 복사를 못 하는 브라우저 — 주소 칸을 골라 줘서 직접 복사하게 한다
      inputRef.current?.select();
    }
  };
  const share = (url: string) => {
    // 공유 창을 닫는 것(AbortError)은 오류가 아니다
    navigator.share({ title: t('challenge.modalTitle'), text: shareText, url }).catch(() => {});
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 px-4 py-6"
      role="dialog"
      aria-modal="true"
      aria-label={t('challenge.modalTitle')}
      onClick={onClose}
    >
      <div
        ref={boxRef}
        className="w-full max-w-sm max-h-full overflow-y-auto rounded-2xl bg-ink border border-white/15 p-4 flex flex-col gap-3"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between">
          <h2 className="text-base font-bold">{t('challenge.modalTitle')}</h2>
          <button ref={closeRef} type="button" className="px-2 py-1 text-white/60 hover:text-white" onClick={onClose} aria-label={t('card.close')}>
            ✕
          </button>
        </div>

        <div className="rounded-xl bg-white/5 border border-white/10 px-4 py-3 text-center">
          <div className="text-xs text-white/60">{t('challenge.targetLabel')}</div>
          <div className="font-impact text-5xl text-accent leading-none mt-1 tabular-nums">{score}</div>
        </div>
        <p className="text-sm text-white/80 [word-break:keep-all]">{t('challenge.intro')}</p>

        <div className="min-h-[5.5rem] flex flex-col justify-center gap-2">
          {link.status === 'making' && <span role="status" className="text-white/50 text-sm text-center">{t('challenge.making')}</span>}
          {link.status === 'error' && (
            <>
              <span role="alert" className="text-red-300 text-sm text-center [word-break:keep-all]">{t('challenge.failed', { msg: link.message })}</span>
              <button type="button" className="btn-ghost !py-2 text-sm self-center" onClick={() => setAttempt((n) => n + 1)}>
                {t('challenge.retry')}
              </button>
            </>
          )}
          {link.status === 'ready' && (
            <>
              <input
                ref={inputRef}
                readOnly
                value={link.url}
                aria-label={t('challenge.linkLabel')}
                onFocus={(e) => e.currentTarget.select()}
                className="input !py-2 text-sm w-full"
              />
              <div className="grid grid-cols-2 gap-2">
                <button type="button" className={`btn-primary !py-2.5 text-sm ${canShare ? '' : 'col-span-2'}`} onClick={() => void copy(link.url)}>
                  <span aria-live="polite">{isCopied ? t('challenge.copied') : t('challenge.copy')}</span>
                </button>
                {canShare && (
                  <button type="button" className="btn-ghost !py-2.5 text-sm" onClick={() => share(link.url)}>
                    {t('challenge.share')}
                  </button>
                )}
              </div>
            </>
          )}
        </div>
        <p className="text-[11px] text-white/50 text-center">{t('challenge.expires')}</p>
      </div>
    </div>
  );
}
