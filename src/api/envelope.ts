// 서버 응답 봉투 { resultCode, resultMessage, data } 를 읽는 한 곳 — 모든 api 모듈이 쓴다.
// 오류 문장은 여기서 화면 언어로 바뀐다(lib/serverMessage). 화면은 e.message 를 그대로 보여 주면 되고,
// 어떤 실패인지 갈라야 할 때는 문장이 아니라 ApiError.code 를 볼 것.
import i18n from '../i18n';
import { serverErrorText, type ServerErrorKey } from '../lib/serverMessage';

export const BASE = import.meta.env.VITE_API_BASE_URL;
export const OK = '00';

/** 현재 화면 언어(en=루트 / ko=/kr) — 서버에 리그·배너·메일 언어로도 전달한다. */
export function currentLang(): 'ko' | 'en' {
  return i18n.language === 'ko' ? 'ko' : 'en';
}

export class ApiError extends Error {
  /** 서버 결과 코드. 서버에 닿지 못했거나 응답이 깨졌으면 'network' · 'http_<상태>' · 'bad_body' */
  readonly code: string;

  constructor(code: string, message: string) {
    super(message);
    this.name = 'ApiError';
    this.code = code;
  }
}

export interface Envelope<T> {
  code: string; // '00' 성공
  message: string; // 실패일 때 화면에 보여 줄 문장(화면 언어)
  data: T | null;
}

const say = (key: ServerErrorKey): string => i18n.t(`serverErrors.${key}`);

/** 네트워크·HTTP 오류는 ApiError 로 던지고, 서버가 준 결과는 실패까지 코드째 돌려준다. */
export async function fetchEnvelope<T>(path: string, init?: RequestInit): Promise<Envelope<T>> {
  let res: Response;
  try {
    res = await fetch(`${BASE}${path}`, { ...init, credentials: 'include' });
  } catch (e) {
    console.error(`[API] ${path}`, e);
    throw new ApiError('network', say('network'));
  }
  if (!res.ok) {
    // 내부 경로·상태 코드는 콘솔에만 — 사용자에게는 일반 문구
    console.error(`[API] ${res.status} ${path}`);
    throw new ApiError(`http_${res.status}`, say('generic'));
  }
  const body = (await res.json().catch(() => null)) as { resultCode?: unknown; resultMessage?: string; data?: T } | null;
  if (typeof body?.resultCode !== 'string') {
    console.error(`[API] 응답 형식 오류 ${path}`);
    throw new ApiError('bad_body', say('generic'));
  }
  const code = body.resultCode;
  const message = code === OK ? '' : serverErrorText({ lang: currentLang(), path, code, message: body.resultMessage ?? '' }, say);
  return { code, message, data: body.data ?? null };
}

/** 성공이면 data, 아니면 ApiError. */
export async function request<T>(path: string, init?: RequestInit): Promise<T> {
  const env = await fetchEnvelope<T>(path, init);
  if (env.code !== OK) throw new ApiError(env.code, env.message);
  return env.data as T;
}
