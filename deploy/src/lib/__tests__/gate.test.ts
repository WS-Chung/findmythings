import { describe, expect, it } from "vitest";
import {
  appendKey,
  canHash,
  DIAL_KEYS,
  GATE_DIGEST,
  GATE_MAX_ENTRY,
  GATE_SALT,
  matchesGate,
  sha256Hex,
} from "../gate";

/** 테스트 전용 번호. 실제 비밀번호는 저장소 어디에도 적지 않는다. */
const TEST_CODE = "15*#";
const testDigest = () => sha256Hex(GATE_SALT + TEST_CODE);

describe("DIAL_KEYS", () => {
  it("3열로 놓으면 123 / 456 / 789 / *0# 이 된다", () => {
    const rows = [0, 3, 6, 9].map((i) => DIAL_KEYS.slice(i, i + 3).join(""));
    expect(rows).toEqual(["123", "456", "789", "*0#"]);
  });
});

describe("appendKey", () => {
  it("키를 뒤에 붙이고 정해진 길이만 남긴다", () => {
    expect(appendKey("", "1")).toBe("1");
    const long = "1".repeat(GATE_MAX_ENTRY);
    expect(appendKey(long, "2")).toBe("1".repeat(GATE_MAX_ENTRY - 1) + "2");
  });
});

describe("sha256Hex", () => {
  it("알려진 SHA-256 값을 낸다", async () => {
    expect(canHash()).toBe(true);
    expect(await sha256Hex("abc")).toBe(
      "ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad",
    );
  });

  it("저장된 비밀번호 값은 64자리 16진수다", () => {
    expect(GATE_DIGEST).toMatch(/^[0-9a-f]{64}$/);
  });
});

describe("matchesGate", () => {
  it("마지막에 누른 키들이 비밀번호와 같으면 통과한다", async () => {
    const digest = await testDigest();
    expect(await matchesGate(TEST_CODE, digest)).toBe(true);
    expect(await matchesGate("9988" + TEST_CODE, digest)).toBe(true);
  });

  it("덜 눌렀거나, 순서가 다르거나, 뒤에 다른 키가 있으면 통과하지 않는다", async () => {
    const digest = await testDigest();
    for (const entry of ["", "15*", "51*#", TEST_CODE + "1", "1 5 * #"]) {
      expect(await matchesGate(entry, digest)).toBe(false);
    }
  });
});
