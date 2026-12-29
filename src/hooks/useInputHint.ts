import { useCallback, useMemo, useSyncExternalStore } from 'react';
import { useTranslation } from 'react-i18next';
import { PHONE_LAYOUT, inputHintKey, type InputHintKind } from '../lib/inputHint';

/** 게임 입력칸 안내 문구 — 폰을 돌리거나 창 크기를 바꾸면 따라 바뀐다. */
export function useInputHint(kind: InputHintKind): string {
  const { t } = useTranslation();
  const phoneLayout = useMemo(() => window.matchMedia?.(PHONE_LAYOUT), []);
  const subscribe = useCallback(
    (onChange: () => void) => {
      // 옛 사파리(iOS 13)에는 addEventListener 가 없다 — 문구만 안 바뀔 뿐 게임은 돈다
      phoneLayout?.addEventListener?.('change', onChange);
      return () => phoneLayout?.removeEventListener?.('change', onChange);
    },
    [phoneLayout],
  );
  const isPhone = useSyncExternalStore(subscribe, () => phoneLayout?.matches ?? false);
  return t(inputHintKey(kind, isPhone));
}
