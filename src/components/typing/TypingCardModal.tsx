import { useEffect, useMemo, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useModalDialog } from '../../hooks/useModalDialog';
import { SOCIAL_PROVIDERS, type SocialProvider } from '../../lib/socialLogin';
import { track } from '../../lib/track';
import { cardFileName, renderTypingCard } from '../../lib/typingCard';
import { buildCardModel, type CardInput, type CardLabels } from '../../lib/typingCardModel';

interface TypingCardModalProps {
  /** nickname 이 null 이면 비회원 미리 보기(저장 대신 로그인 버튼이 나온다) */
  input: CardInput;
  onClose: () => void;
  /** 비회원 미리 보기에서 로그인 버튼을 눌렀을 때 */
  onLogin?: (provider: SocialProvider) => void;
}

type CardState = { status: 'drawing' } | { status: 'ready'; blob: Blob; url: string } | { status: 'error' };

/** 이 브라우저가 그림 파일 공유(폰의 공유 창)를 할 수 있는지 */
function canShareFile(file: File): boolean {
  try {
    return typeof navigator.share === 'function' && typeof navigator.canShare === 'function' && navigator.canShare({ files: [file] });
  } catch {
    return false;
  }
}

/**
 * 타수 인증 카드 창 — 기록을 그림 한 장으로 보여 주고 저장·공유하게 한다.
 * 회원은 자기 이름이 들어간 카드를 받고, 비회원은 이름 자리가 빈 미리 보기와 로그인 버튼을 본다.
 */
export default function TypingCardModal({ input, onClose, onLogin }: TypingCardModalProps) {
  const { t } = useTranslation();
  const closeRef = useRef<HTMLButtonElement>(null);
  const boxRef = useRef<HTMLDivElement>(null);
  const [card, setCard] = useState<CardState>({ status: 'drawing' });
  useModalDialog(boxRef, closeRef, onClose);

  const model = useMemo(() => {
    const labels: CardLabels = {
      title: t('card.title'),
      langKo: t('test.langKo'),
      langEn: t('test.langEn'),
      unitKo: t('card.unitKo'),
      unitEn: t('test.unitEn'),
      accuracy: t('card.accuracy', { n: '{{n}}' }),
      duration: t('card.duration', { n: '{{n}}' }),
      disclaimer: t('card.disclaimer'),
      preview: t('card.previewMark'),
      guestName: t('card.guestName'),
    };
    return buildCardModel(input, labels);
  }, [input, t]);

  useEffect(() => {
    let alive = true;
    let url: string | null = null;
    setCard({ status: 'drawing' });
    renderTypingCard(model)
      .then((blob) => {
        if (!alive) return;
        url = URL.createObjectURL(blob);
        setCard({ status: 'ready', blob, url });
      })
      .catch(() => {
        if (alive) setCard({ status: 'error' });
      });
    return () => {
      alive = false;
      if (url) URL.revokeObjectURL(url);
    };
  }, [model]);

  // 집계: 카드 창을 연 횟수(회원 / 비회원 미리 보기) — 창이 열릴 때 한 번
  const openedAsPreviewRef = useRef(model.isPreview);
  useEffect(() => {
    track('card_open', openedAsPreviewRef.current ? 'guest' : 'member');
  }, []);

  const fileName = cardFileName(model);
  const shareFile = useMemo(
    () => (card.status === 'ready' ? new File([card.blob], fileName, { type: 'image/png' }) : null),
    [card, fileName],
  );
  const isShareable = !model.isPreview && !!shareFile && canShareFile(shareFile);

  const share = () => {
    if (!shareFile) return;
    track('card_save', 'share');
    // 공유 창을 닫는 것(AbortError)은 오류가 아니다
    navigator.share({ files: [shareFile], title: t('card.title'), text: t('card.shareText', { speed: `${model.speed}${model.unit}` }) }).catch(() => {});
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 px-4 py-6"
      role="dialog"
      aria-modal="true"
      aria-label={t('card.title')}
      onClick={onClose}
    >
      <div
        ref={boxRef}
        className="w-full max-w-sm max-h-full overflow-y-auto rounded-2xl bg-ink border border-white/15 p-4 flex flex-col items-center gap-3"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="w-full flex items-center justify-between">
          <h2 className="text-base font-bold">{t('card.title')}</h2>
          <button ref={closeRef} type="button" className="px-2 py-1 text-white/60 hover:text-white" onClick={onClose} aria-label={t('card.close')}>
            ✕
          </button>
        </div>

        {/* 카드 그림 — 4:5. 그리는 동안에도 자리를 잡아 둔다 */}
        <div className="w-full aspect-[4/5] rounded-xl overflow-hidden bg-white/5 flex items-center justify-center">
          {card.status === 'drawing' && <span className="text-white/45 text-sm">{t('card.drawing')}</span>}
          {card.status === 'error' && <span className="text-red-300 text-sm px-4 text-center">{t('card.failed')}</span>}
          {card.status === 'ready' && (
            <img
              src={card.url}
              alt={t('card.alt', { name: model.name, speed: `${model.speed}${model.unit}`, date: model.date })}
              className="w-full h-full object-contain"
            />
          )}
        </div>

        {model.isPreview ? (
          <>
            <p className="text-sm text-white/80 text-center [word-break:keep-all]">{t('card.guestHint')}</p>
            <div className="w-full grid grid-cols-3 gap-2">
              {SOCIAL_PROVIDERS.map((p) => (
                <button
                  key={p.id}
                  type="button"
                  onClick={() => onLogin?.(p.id)}
                  aria-label={t('auth.continueWith', { provider: p.name })}
                  className={`py-2.5 rounded-xl font-bold text-sm flex items-center justify-center gap-1.5 active:scale-[0.98] ${p.cls}`}
                >
                  <span aria-hidden>{p.icon}</span>
                  <span aria-hidden>{p.name}</span>
                </button>
              ))}
            </div>
          </>
        ) : (
          <div className="w-full flex flex-wrap items-center justify-center gap-2">
            {card.status === 'ready' && (
              <a className="btn-primary !py-2.5 text-sm" href={card.url} download={fileName} onClick={() => track('card_save', 'save')}>
                {t('card.save')}
              </a>
            )}
            {isShareable && (
              <button type="button" className="btn-ghost !py-2.5 text-sm" onClick={share}>
                {t('card.share')}
              </button>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
