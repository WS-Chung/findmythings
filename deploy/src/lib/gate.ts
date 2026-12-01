/**
 * 진입 다이얼패드의 확인 로직.
 *
 * 비밀번호를 코드에 적지 않고 SHA-256 값(GATE_DIGEST)만 둔다. 앞에 붙이는 문자열
 * (GATE_SALT)은 흔한 숫자의 해시를 검색해 알아내지 못하게 하려는 것이다.
 * 자릿수도 코드에 적지 않는다. 누를 때마다 최근 입력의 모든 끝부분을 해시해 비교한다.
 * 따라서 "마지막에 누른 키들이 비밀번호와 같으면 통과"다.
 *
 * 보안 장치가 아니다. 키가 12개뿐이라 해시를 읽은 사람은 프로그램으로 금방 알아낼 수 있고,
 * 브라우저에서 통과 표식을 직접 넣을 수도 있다. (CLAUDE.md "알려진 문제")
 *
 * 비밀번호 바꾸기: 아래 명령의 출력(64자리)을 GATE_DIGEST에 넣는다. 0-9, *, # 만 쓴다.
 *   node -e "console.log(require('crypto').createHash('sha256').update('fmt-gate:'+process.argv[1]).digest('hex'))" 새번호
 */

/** 다이얼패드 키. 3열로 놓는 순서: 123 / 456 / 789 / *0# */
export const DIAL_KEYS = [
  "1",
  "2",
  "3",
  "4",
  "5",
  "6",
  "7",
  "8",
  "9",
  "*",
  "0",
  "#",
] as const;

export type DialKey = (typeof DIAL_KEYS)[number];

export const GATE_SALT = "fmt-gate:";
export const GATE_DIGEST =
  "f42c1e16d4e4fcc8f46e0eb27ced8ca4eecd7464b41e32451cf146dca8ea7d92";

/** 기억하는 최근 입력의 길이. 비밀번호는 이보다 길 수 없다(실제 길이가 아니다). */
export const GATE_MAX_ENTRY = 12;

/** 최근 입력에 키를 하나 더한다. 오래된 것부터 버린다. */
export function appendKey(entry: string, key: DialKey): string {
  return (entry + key).slice(-GATE_MAX_ENTRY);
}

/**
 * 브라우저의 해시 기능을 쓸 수 있는지.
 * Web Crypto는 HTTPS와 localhost에서만 제공된다(예: http://192.168.x.x 에서는 없다).
 */
export function canHash(): boolean {
  return typeof globalThis.crypto?.subtle?.digest === "function";
}

export async function sha256Hex(text: string): Promise<string> {
  const hash = await crypto.subtle.digest(
    "SHA-256",
    new TextEncoder().encode(text),
  );
  return Array.from(new Uint8Array(hash), (b) =>
    b.toString(16).padStart(2, "0"),
  ).join("");
}

/** 최근 입력의 끝부분 가운데 하나라도 비밀번호와 같으면 true. */
export async function matchesGate(
  entry: string,
  digest: string = GATE_DIGEST,
): Promise<boolean> {
  const hashes = await Promise.all(
    Array.from(entry, (_, start) => sha256Hex(GATE_SALT + entry.slice(start))),
  );
  return hashes.includes(digest);
}
