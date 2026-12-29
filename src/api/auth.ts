import { localizeLeagueName } from '../lib/leagueName';
import { ApiError, currentLang, request } from './envelope';
import { foreignLeagueNames } from './leagueNames';
import type { ScoreHistoryEntry } from './types';

export interface AuthUser {
  seq: number;
  email: string;
  nickname: string;
  provider: 'email' | 'google' | 'kakao' | 'naver';
  bio?: string;
  profile_image?: string;       // provider 가 준 외부 URL
  profile_image_data?: string;  // 사용자가 업로드한 BASE64 data URL
  best_score?: number;
  total_play_count?: number;
  email_verified?: 'Y' | 'N';
}

// 이메일 회원가입 결과 (하드 정책: 인증 전이라 로그인 안 됨)
export interface SignupResult {
  pending: boolean;
  email: string;
  nickname?: string;
  mail_sent?: boolean;
}

/** 이메일 변경이 끝난 결과 — 로그인 방법 안내가 가입 방법마다 다르다 */
export interface EmailChanged {
  email: string;
  provider: AuthUser['provider'];
}

// 이메일은 여기로 바꾸지 않는다 — requestEmailChange
export interface UpdateProfileForm {
  nickname?: string;
  bio?: string;
  profile_image_data?: string;  // 빈 문자열 = 삭제
}

// 표시용 이미지 URL 선택 (data URL 우선, 없으면 provider URL)
export function pickProfileImage(user: { profile_image_data?: string; profile_image?: string } | null | undefined): string | null {
  if (!user) return null;
  if (user.profile_image_data && user.profile_image_data.length > 0) return user.profile_image_data;
  if (user.profile_image && user.profile_image.length > 0) return user.profile_image;
  return null;
}

interface SignupForm {
  email: string;
  password: string;
  nickname: string;
  ref?: number;  // 초대자 seq (있으면 백엔드로 전달)
}

interface LoginForm {
  email: string;
  password: string;
}

const NOT_LOGGED_IN = '40';

/** 이메일 인증을 아직 안 한 계정으로 로그인했을 때의 결과 코드 — 로그인 화면이 '인증 메일 다시 받기'를 띄운다. */
export const EMAIL_NOT_VERIFIED = '33';

function postForm<T>(path: string, form: object): Promise<T> {
  const body = new FormData();
  for (const [k, v] of Object.entries(form as Record<string, unknown>)) {
    if (v != null) body.append(k, String(v));
  }
  return request<T>(path, { method: 'POST', body });
}

/** 로그인하지 않았으면 null — 오류가 아니다. */
async function getJson<T>(path: string): Promise<T | null> {
  try {
    return await request<T>(path);
  } catch (e) {
    if (e instanceof ApiError && e.code === NOT_LOGGED_IN) return null;
    throw e;
  }
}

export const authApi = {
  me(): Promise<AuthUser | null> {
    return getJson<AuthUser>('/auth/me');
  },
  signupEmail(form: SignupForm): Promise<SignupResult> {
    return postForm<SignupResult>('/auth/signup_email', { ...form, lang: currentLang() }); // lang = 인증 메일의 언어
  },
  resendVerification(email: string): Promise<{ email: string }> {
    return postForm<{ email: string }>('/auth/resend_verification', { email, lang: currentLang() });
  },
  requestPasswordReset(email: string): Promise<{ email: string }> {
    return postForm<{ email: string }>('/auth/request_password_reset', { email, lang: currentLang() });
  },
  resetPassword(token: string, password: string): Promise<{ email: string }> {
    return postForm<{ email: string }>('/auth/reset_password', { token, password });
  },
  changePassword(currentPassword: string, newPassword: string): Promise<{ seq: number }> {
    return postForm<{ seq: number }>('/auth/change_password', {
      current_password: currentPassword,
      new_password: newPassword,
    });
  },
  /** 새 주소로 확인 메일을 보낸다. 비밀번호는 이메일로 가입한 회원만. */
  requestEmailChange(email: string, currentPassword?: string): Promise<{ email: string }> {
    return postForm<{ email: string }>('/auth/request_email_change', { email, current_password: currentPassword, lang: currentLang() });
  },
  confirmEmailChange(token: string): Promise<EmailChanged> {
    return postForm<EmailChanged>('/auth/confirm_email_change', { token, lang: currentLang() });
  },
  loginEmail(form: LoginForm): Promise<AuthUser> {
    return postForm<AuthUser>('/auth/login_email', form);
  },
  logout(): Promise<void> {
    return postForm<void>('/auth/logout', {});
  },
  updateProfile(form: UpdateProfileForm): Promise<AuthUser> {
    return postForm<AuthUser>('/auth/update_profile', form);
  },
  inviteStats(): Promise<{ user_seq: number; invited_count: number } | null> {
    return getJson<{ user_seq: number; invited_count: number }>('/auth/invite_stats');
  },
  // 내 참여 이력 (최근 N판) — 비로그인이면 null
  async myScores(limit = 30): Promise<ScoreHistoryEntry[] | null> {
    const rows = await getJson<ScoreHistoryEntry[]>(`/auth/my_scores?limit=${limit}`);
    const names = foreignLeagueNames();
    return rows
      ? rows.map((r) => ({ ...r, accuracy: Number(r.accuracy), category_name: localizeLeagueName(r.category_code, r.category_name, names) }))
      : null;
  },
};

// ===== 클라이언트 욕설 필터 (UI 즉시 피드백용; 최종 검증은 서버) =====
const CLIENT_BANNED_WORDS = [
  '자지','보지','좆','씹','시발','씨발','시바','씨바','ㅅㅂ',
  '개새끼','새끼','병신','븅신','ㅂㅅ','미친','ㅁㅊ','좇같','좆같',
  'fuck','shit','bitch','asshole','dick','pussy','퍼큐','퍽','fck', // fuk 은 넣지 않는다 — Fukuda 같은 이름이 걸린다(서버가 낱말째로만 막는다)
  '애미','에미','느금마','느금'
];

function normalizeForFilter(s: string): string {
  // 영문/숫자/한글만 유지 (공백·특수문자·이모지 제거)
  // ⚠ \W 는 JS 정규식에서 한글까지 비단어로 처리하므로 사용 X
  return (s || '')
    .toLowerCase()
    .replace(/[^a-z0-9ㄱ-ㆎ가-힣]/g, '');
}

export function containsProfanity(input: string | undefined | null): boolean {
  if (!input) return false;
  const n = normalizeForFilter(input);
  return CLIENT_BANNED_WORDS.some((w) => {
    const nw = normalizeForFilter(w);
    return nw.length > 0 && n.includes(nw);
  });
}

// 합성 이메일 판정 — 카카오 사용자 중 이메일 권한 없이 가입된 케이스
export function isSyntheticEmail(email: string | undefined | null): boolean {
  if (!email) return false;
  return /^kakao_\d+@typrun\.com$/i.test(email);
}
