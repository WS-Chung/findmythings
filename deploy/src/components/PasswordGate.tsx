import {
  useCallback,
  useEffect,
  useRef,
  useState,
  type ReactNode,
} from "react";
import {
  appendKey,
  canHash,
  DIAL_KEYS,
  matchesGate,
  type DialKey,
} from "../lib/gate";
import { Icon } from "./Icon";
import "./PasswordGate.css";

/**
 * 페이지 전체 진입 게이트: 원형 버튼의 다이얼패드.
 *
 * 정책:
 *   - 1인용 앱이므로 인증 시스템 없이 다이얼패드 비밀번호 하나로 가린다.
 *   - 마지막에 누른 키들이 비밀번호와 같으면 통과한다(확인 버튼 없음).
 *   - 자릿수를 짐작할 단서를 주지 않는다. 입력한 개수나 틀렸다는 표시가 없고,
 *     누른 버튼의 색만 잠깐 바뀐다. 계속 다이얼패드를 보여 주며 입력을 받는다.
 *   - 비밀번호는 코드에 해시로만 둔다(lib/gate.ts). 진짜 보안 장치가 아니라 진입 차단용이다.
 *   - 통과 전에는 자식(App 전체)을 마운트하지 않으므로 supabase 호출 / 마커 클릭 등
 *     어떤 페이지 조작도 수행되지 않는다.
 *   - 통과 후에는 sessionStorage에 표식을 남겨 같은 탭에서 새로고침해도 다시 묻지 않는다
 *     (탭을 닫으면 다시 입력).
 *   - 재시도 제한은 없다.
 * PC에서는 키보드의 숫자, *, # 으로도 누를 수 있다.
 */

const STORAGE_KEY = "fmt-auth";
/** 누른 버튼의 색을 유지하는 시간(ms). 손가락에 가려도 뗀 뒤에 보이게 한다. */
export const KEY_LIT_MS = 180;

/** 기호 키는 화면 읽기 프로그램이 읽을 이름을 따로 준다. */
const KEY_NAMES: Partial<Record<DialKey, string>> = {
  "*": "별표",
  "#": "우물 정",
};

export interface PasswordGateProps {
  children: ReactNode;
}

export function PasswordGate({ children }: PasswordGateProps) {
  const [authorized, setAuthorized] = useState<boolean>(() => {
    try {
      return sessionStorage.getItem(STORAGE_KEY) === "1";
    } catch {
      return false;
    }
  });
  /** 최근 입력. 화면에 보이지 않으므로 state가 아니라 ref에 둔다. */
  const entry = useRef("");
  const [lit, setLit] = useState<ReadonlySet<DialKey>>(() => new Set());
  const timers = useRef(new Map<DialKey, number>());

  useEffect(() => {
    const pending = timers.current;
    return () => pending.forEach((id) => window.clearTimeout(id));
  }, []);

  /** 버튼에 눌린 색을 잠깐 켠다. */
  const flash = useCallback((key: DialKey) => {
    window.clearTimeout(timers.current.get(key));
    setLit((prev) => new Set(prev).add(key));
    timers.current.set(
      key,
      window.setTimeout(() => {
        setLit((prev) => {
          const next = new Set(prev);
          next.delete(key);
          return next;
        });
      }, KEY_LIT_MS),
    );
  }, []);

  const press = useCallback(
    (key: DialKey) => {
      flash(key);
      entry.current = appendKey(entry.current, key);
      if (!canHash()) return;
      void matchesGate(entry.current).then((ok) => {
        if (!ok) return;
        try {
          sessionStorage.setItem(STORAGE_KEY, "1");
        } catch {
          // 시크릿 모드 등에서 storage 접근 실패해도 메모리 상으로는 통과시킨다.
        }
        setAuthorized(true);
      });
    },
    [flash],
  );

  // 키보드 입력. 통과한 뒤에는 리스너를 떼어 앱의 키 조작에 끼어들지 않는다.
  useEffect(() => {
    if (authorized) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.repeat || e.ctrlKey || e.metaKey || e.altKey) return;
      const key = DIAL_KEYS.find((k) => k === e.key);
      if (!key) return;
      e.preventDefault();
      press(key);
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [authorized, press]);

  if (authorized) return <>{children}</>;

  return (
    <div className="gate">
      <div className="gate__box">
        <span className="gate__mark" aria-hidden="true">
          <Icon name="pin" />
        </span>
        <h1 className="t">Find My Things</h1>
        <p className="desc">비밀번호를 누르면 열립니다.</p>

        {canHash() ? null : (
          <p className="err" role="alert">
            <Icon name="alert" />
            이 주소에서는 비밀번호를 확인할 수 없습니다. https 주소로 열어 주세요
          </p>
        )}

        <div className="dialpad" role="group" aria-label="비밀번호 다이얼패드">
          {DIAL_KEYS.map((key) => (
            <button
              key={key}
              type="button"
              className={
                lit.has(key)
                  ? "dialpad__key dialpad__key--lit"
                  : "dialpad__key"
              }
              aria-label={KEY_NAMES[key]}
              onPointerDown={() => flash(key)}
              onClick={() => press(key)}
            >
              {key}
            </button>
          ))}
        </div>
      </div>
    </div>
  );
}
