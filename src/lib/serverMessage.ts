// 서버 오류를 화면 문구로 — 서버는 { resultCode, resultMessage(한국어 문장) } 를 준다.
//  · 한국어 화면 : 서버 문장이 가장 자세하니 그대로 쓴다. 한글이 없는 문장('suspicious play')과 내부 오류(99)는 사전 문구로 바꾼다.
//  · 그 밖의 언어: 코드로 사전(serverErrors)에서 고른다. 서버 문장은 절대 그대로 내보내지 않는다.
// 같은 코드라도 주소마다 뜻이 달라 표를 주소별로 둔다. 서버에 코드를 새로 만들면 여기와 사전 두 언어에 같이 넣을 것.
// 규칙·빠진 문구 검사: scripts/serverMessage.test.mjs (Node 가 바로 읽는다 — import 를 늘리지 말 것)

export const SERVER_ERROR_KEYS = [
  'generic', 'network', 'loginRequired', 'tooMany', 'tooManyMails',
  'badEmail', 'emailTaken', 'shortPassword', 'badNickname', 'wrongLogin', 'disabled', 'socialAccount', 'needVerify', 'wrongPassword',
  'sameEmail', 'mailFailed', 'refreshPage', 'linkInvalid', 'linkUsed', 'linkExpired', 'badBio', 'badImage',
  'classNotFound', 'classClosed', 'classLocked', 'badClassNick', 'nickTaken', 'classLimit', 'badClass', 'classDailyMax', 'notOwner',
  'suspicious', 'badResult', 'dailyPreparing', 'dailyChanged', 'challengeGone', 'drawNotFound', 'drawExpired', 'contactIncomplete',
] as const;

export type ServerErrorKey = (typeof SERVER_ERROR_KEYS)[number];
type CodeTable = Readonly<Record<string, ServerErrorKey>>;

const INTERNAL_ERROR = '99';
const HANGUL = /[\u3130-\u318F\uAC00-\uD7A3]/;

/** 어느 주소에서나 뜻이 같은 코드 */
const ANYWHERE: CodeTable = { '01': 'loginRequired', '40': 'loginRequired', '42': 'tooMany' };

const MAIL_REQUEST: CodeTable = { '10': 'badEmail', '42': 'tooManyMails' };
const CLASS_LOOKUP: CodeTable = { '10': 'classNotFound', '20': 'classNotFound' };
const CLASS_ENTRY: CodeTable = { '12': 'nickTaken', '20': 'classNotFound', '21': 'classClosed', '22': 'classLocked', '43': 'classLimit' };
const CLASS_OWNER: CodeTable = { '20': 'classNotFound', '41': 'notOwner' };
const DRAW: CodeTable = { '10': 'drawNotFound', '20': 'drawNotFound', '21': 'drawExpired' };
const PLAY_RESULT: CodeTable = { '10': 'badResult', '11': 'suspicious' };

const BY_PATH: ReadonlyMap<string, CodeTable> = new Map<string, CodeTable>([
  ['/auth/signup_email', { ...MAIL_REQUEST, '11': 'shortPassword', '12': 'badNickname', '20': 'emailTaken' }],
  ['/auth/resend_verification', MAIL_REQUEST],
  ['/auth/request_password_reset', MAIL_REQUEST],
  ['/auth/login_email', { '10': 'wrongLogin', '30': 'wrongLogin', '31': 'disabled', '32': 'socialAccount', '33': 'needVerify' }],
  ['/auth/reset_password', { '10': 'linkInvalid', '11': 'shortPassword', '30': 'linkInvalid', '31': 'linkUsed', '32': 'linkExpired' }],
  ['/auth/change_password', { '11': 'shortPassword', '32': 'socialAccount', '33': 'wrongPassword' }],
  ['/auth/request_email_change', { ...MAIL_REQUEST, '20': 'emailTaken', '21': 'sameEmail', '33': 'wrongPassword', '50': 'mailFailed' }],
  ['/auth/confirm_email_change', { '20': 'emailTaken', '30': 'linkInvalid', '31': 'linkUsed', '32': 'linkExpired' }],
  [
    '/auth/update_profile',
    { '11': 'badNickname', '12': 'badNickname', '13': 'badBio', '14': 'badBio', '15': 'badImage', '16': 'badImage', '17': 'refreshPage' },
  ],
  ['/class/info', CLASS_LOOKUP],
  ['/class/board', CLASS_LOOKUP],
  ['/class/check', { ...CLASS_ENTRY, '10': 'badClassNick' }],
  ['/class/score', { ...CLASS_ENTRY, ...PLAY_RESULT }],
  ['/class/create', { '10': 'badClass', '42': 'classDailyMax' }],
  ['/class/status', CLASS_OWNER],
  ['/class/entry', CLASS_OWNER],
  ['/score_save', PLAY_RESULT],
  ['/typing/result', PLAY_RESULT],
  ['/daily', { '20': 'dailyPreparing' }],
  ['/daily/score', { ...PLAY_RESULT, '21': 'dailyChanged' }],
  ['/daily/claim', { '10': 'badResult', '21': 'dailyChanged' }],
  ['/challenge', { ...PLAY_RESULT, '44': 'challengeGone' }],
  ['/draw', DRAW],
  ['/draw_winners', DRAW],
  ['/contact', { '10': 'contactIncomplete', '29': 'tooMany' }],
]);

function lookUp(table: CodeTable | undefined, code: string): ServerErrorKey | undefined {
  return table && Object.prototype.hasOwnProperty.call(table, code) ? table[code] : undefined;
}

/** 주소(질의 제외) + 결과 코드 → 사전 열쇠 */
export function serverErrorKey(path: string, code: string): ServerErrorKey {
  return lookUp(BY_PATH.get(path.split('?')[0]), code) ?? lookUp(ANYWHERE, code) ?? 'generic';
}

export interface ServerError {
  /** 화면 언어 */
  lang: string;
  path: string;
  code: string;
  /** 서버가 준 문장(한국어) */
  message: string;
}

/** 화면에 보여 줄 문장. say 는 사전에서 serverErrors.<열쇠> 를 읽어 주는 함수. */
export function serverErrorText({ lang, path, code, message }: ServerError, say: (key: ServerErrorKey) => string): string {
  const isReadable = code !== INTERNAL_ERROR && lang === 'ko' && HANGUL.test(message);
  return isReadable ? message : say(serverErrorKey(path, code));
}
