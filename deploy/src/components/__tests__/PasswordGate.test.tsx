import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

/**
 * 비밀번호 확인은 가짜로 바꾼다(테스트 번호 "1590"). 실제 비밀번호는 저장소에 적지 않는다.
 * 실제 해시 비교는 lib/__tests__/gate.test.ts에서 확인한다.
 */
const mocks = vi.hoisted(() => ({ canHash: vi.fn(() => true) }));

vi.mock("../../lib/gate", async (importOriginal) => {
  const actual = await importOriginal<typeof import("../../lib/gate")>();
  return {
    ...actual,
    canHash: mocks.canHash,
    matchesGate: (entry: string) => Promise.resolve(entry.endsWith("1590")),
  };
});

import { KEY_LIT_MS, PasswordGate } from "../PasswordGate";

function setup() {
  return render(
    <PasswordGate>
      <p>앱 화면</p>
    </PasswordGate>,
  );
}

const key = (name: string) => screen.getByRole("button", { name });

/** 버튼을 차례로 누르고, 비동기 확인이 끝나기를 기다린다. */
async function tap(names: string[]) {
  await act(async () => {
    for (const n of names) fireEvent.click(key(n));
  });
}

beforeEach(() => {
  sessionStorage.clear();
  mocks.canHash.mockReturnValue(true);
});

afterEach(() => {
  cleanup();
  vi.useRealTimers();
});

describe("PasswordGate", () => {
  it("다이얼패드만 보이고, 입력칸·확인 버튼·자릿수 단서가 없다", () => {
    const { container } = setup();
    const buttons = screen.getAllByRole("button");
    expect(buttons.map((b) => b.textContent).join("")).toBe("123456789*0#");
    expect(container.querySelector("input")).toBeNull();
    expect(container.textContent).not.toContain("자리");
    expect(screen.queryByText("앱 화면")).toBeNull();
  });

  it("순서대로 누르면 통과하고 같은 탭에 표식을 남긴다", async () => {
    setup();
    await tap(["1", "5", "9", "0"]);
    expect(screen.getByText("앱 화면")).toBeInTheDocument();
    expect(sessionStorage.getItem("fmt-auth")).toBe("1");
  });

  it("틀리게 눌러도 아무 표시 없이 다이얼패드가 남고, 이어서 맞게 누르면 통과한다", async () => {
    const { container } = setup();
    const before = container.textContent;
    await tap(["9", "5", "1", "0", "별표", "우물 정", "1", "5"]);
    expect(screen.queryByText("앱 화면")).toBeNull();
    expect(screen.queryByRole("alert")).toBeNull();
    expect(container.textContent).toBe(before);

    await tap(["1", "5", "9", "0"]);
    expect(screen.getByText("앱 화면")).toBeInTheDocument();
  });

  it("키보드로도 누를 수 있다. 반복 입력과 단축키는 무시한다", async () => {
    setup();
    await act(async () => {
      fireEvent.keyDown(window, { key: "1" });
      fireEvent.keyDown(window, { key: "5" });
      fireEvent.keyDown(window, { key: "5", repeat: true });
      fireEvent.keyDown(window, { key: "9", ctrlKey: true });
      fireEvent.keyDown(window, { key: "a" });
      fireEvent.keyDown(window, { key: "9" });
    });
    expect(screen.queryByText("앱 화면")).toBeNull();
    await act(async () => {
      fireEvent.keyDown(window, { key: "0" });
    });
    expect(screen.getByText("앱 화면")).toBeInTheDocument();
  });

  it("누른 버튼의 색이 잠깐 켜졌다가 꺼진다", () => {
    vi.useFakeTimers();
    setup();
    fireEvent.pointerDown(key("7"));
    expect(key("7")).toHaveClass("dialpad__key--lit");
    expect(key("8")).not.toHaveClass("dialpad__key--lit");
    act(() => {
      vi.advanceTimersByTime(KEY_LIT_MS + 10);
    });
    expect(key("7")).not.toHaveClass("dialpad__key--lit");
  });

  it("이미 통과한 탭에서는 바로 앱을 보여 준다", () => {
    sessionStorage.setItem("fmt-auth", "1");
    setup();
    expect(screen.getByText("앱 화면")).toBeInTheDocument();
  });

  it("해시 기능이 없는 주소에서는 이유를 문장으로 알린다", () => {
    mocks.canHash.mockReturnValue(false);
    setup();
    expect(screen.getByRole("alert")).toHaveTextContent("https");
  });
});
