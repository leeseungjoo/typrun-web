// 게임 아이템의 이름·설명 — 문구는 사전(i18n items.*)에만 둔다. 아이템 정의(lib/items.ts)에 적으면 화면 언어를 따르지 않는다.
import type { TFunction } from 'i18next';
import type { ItemEffect } from './items';

export const itemName = (t: TFunction, effect: ItemEffect): string => t(`items.${effect}.name`);
export const itemHint = (t: TFunction, effect: ItemEffect): string => t(`items.${effect}.hint`);
