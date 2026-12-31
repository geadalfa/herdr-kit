import { expect, test } from "bun:test";
import { readFileSync, existsSync } from "fs";
import {
  BADGE_KEY, COMPARE_URL, FIRST, INTERVAL, MAX_COMMITS, STATE_KEY, TITLE_MAX,
  curlArgs, due, firstLine, fresh, notice, parseCompare, readState, shortSha, shouldTell, stateOf,
} from "../herdr/mods/kit/upstream.js";

const sha = n => String(n).padStart(40, "a").replace(/a$/, "b");
const commit = (n, message = `fix: change ${n}\n\nsome body`) => ({ sha: sha(n), commit: { message } });

test("constants match the fork compare endpoint", () => {
  expect(COMPARE_URL).toBe("https://api.github.com/repos/geadalfa/herdr-kit/compare/main...KirillSachkov:main");
  expect(STATE_KEY).toBe("kit.upstream");
  expect(BADGE_KEY).toBe("kit.upstream.available");
  expect(FIRST).toBe(12000);
  expect(INTERVAL).toBe(900000);
  expect(MAX_COMMITS).toBe(20);
  expect(TITLE_MAX).toBe(72);
});

test("curlArgs carries the flags and url", () => {
  const a = curlArgs();
  expect(a).toContain("-sS");
  expect(a).not.toContain("-f");
  expect(a).toContain("--max-time");
  expect(a).toContain("--connect-timeout");
  expect(a).toContain("Accept: application/vnd.github+json");
  expect(a).toContain("herdr-kit-upstream");
  expect(a.at(-1)).toBe(COMPARE_URL);
  expect(a.every(x => typeof x === "string")).toBe(true);
  expect(curlArgs("https://example.test/x").at(-1)).toBe("https://example.test/x");
});

test("firstLine collapses whitespace and cuts to TITLE_MAX", () => {
  expect(firstLine("fix: one\n\nbody line")).toBe("fix: one");
  expect(firstLine("  a   b\tc \r\nnext")).toBe("a b c");
  expect(firstLine("")).toBe("");
  expect(firstLine(undefined)).toBe("");
  const exact = "x".repeat(TITLE_MAX);
  expect(firstLine(exact)).toBe(exact);
  const long = "y".repeat(TITLE_MAX + 30);
  const cut = firstLine(long);
  expect(cut.length).toBe(TITLE_MAX);
  expect(cut.endsWith("…")).toBe(true);
});

test("parseCompare reads a real compare body", () => {
  const body = {
    status: "diverged", ahead_by: 3, behind_by: 7, total_commits: 3,
    commits: [commit(1, "feat: first\n\ndetails"), commit(2, "fix: second"), commit(3, "docs: third\nbody")],
    base_commit: { sha: "base000" }, merge_base_commit: { sha: "merge000" },
  };
  for (const input of [body, JSON.stringify(body)]) {
    const r = parseCompare(input);
    expect(r).toEqual({
      ok: true, ahead: 3, behind: 7, headSha: sha(3),
      commits: [
        { sha: sha(1), title: "feat: first" },
        { sha: sha(2), title: "fix: second" },
        { sha: sha(3), title: "docs: third" },
      ],
    });
  }
});

test("parseCompare handles no new commits", () => {
  const r = parseCompare({ ahead_by: 0, behind_by: 0, commits: [] });
  expect(r.ok).toBe(true);
  expect(r.ahead).toBe(0);
  expect(r.behind).toBe(0);
  expect(r.commits).toEqual([]);
  expect(r.headSha).toBe("");
});

test("parseCompare keeps headSha empty when commits are missing", () => {
  const r = parseCompare({ ahead_by: 2, behind_by: 1, base_commit: { sha: "base123" }, merge_base_commit: { sha: "merge123" } });
  expect(r.ok).toBe(true);
  expect(r.ahead).toBe(2);
  expect(r.headSha).toBe("");
  expect(r.commits).toEqual([]);
  expect(shouldTell({ v: 1, at: 1, ahead: 2, behind: 1, headSha: r.headSha, commits: r.commits, error: null }, new Set())).toBe(false);
});

test("parseCompare keeps the last MAX_COMMITS and the real head", () => {
  const list = Array.from({ length: MAX_COMMITS + 10 }, (_, i) => commit(i + 1));
  const r = parseCompare({ ahead_by: 30, behind_by: 0, commits: list });
  expect(r.ahead).toBe(30);
  expect(r.commits.length).toBe(MAX_COMMITS);
  expect(r.commits[0].sha).toBe(sha(11));
  expect(r.commits.at(-1).sha).toBe(sha(30));
  expect(r.headSha).toBe(sha(30));
});

test("parseCompare drops commits without a sha", () => {
  const r = parseCompare({ ahead_by: 2, commits: [{ commit: { message: "no sha" } }, commit(5, "ok"), { sha: "" }] });
  expect(r.commits).toEqual([{ sha: sha(5), title: "ok" }]);
  expect(r.headSha).toBe(sha(5));
});

test("parseCompare classifies API errors and broken bodies", () => {
  expect(parseCompare({ message: "API rate limit exceeded for 1.2.3.4." })).toEqual({ ok: false, error: "rate-limit" });
  expect(parseCompare('{"message":"API rate limit exceeded"}')).toEqual({ ok: false, error: "rate-limit" });
  expect(parseCompare({ message: "Not Found" })).toEqual({ ok: false, error: "api" });
  expect(parseCompare("not json")).toEqual({ ok: false, error: "bad-json" });
  expect(parseCompare("<html>502</html>")).toEqual({ ok: false, error: "bad-json" });
  expect(parseCompare("")).toEqual({ ok: false, error: "bad-json" });
  expect(parseCompare(null)).toEqual({ ok: false, error: "bad-json" });
  expect(parseCompare({})).toEqual({ ok: false, error: "bad-json" });
});

test("readState tolerates missing, old and broken state", () => {
  expect(readState(null)).toEqual(fresh());
  expect(readState(undefined)).toEqual(fresh());
  expect(readState("{oops")).toEqual(fresh());
  expect(readState({ v: 2, ahead: 3, commits: [] })).toEqual(fresh());
  expect(readState({ v: 1, ahead: "3", commits: [] })).toEqual(fresh());
  expect(readState({ v: 1, ahead: 1, commits: "no" })).toEqual(fresh());
  const good = { v: 1, at: 123, ahead: 2, behind: 4, headSha: sha(2), commits: [{ sha: sha(2), title: "t" }], error: null };
  expect(readState(good)).toEqual(good);
  expect(readState(JSON.stringify(good))).toEqual(good);
});

test("stateOf overwrites on success and keeps the last known data on failure", () => {
  const prev = { v: 1, at: 100, ahead: 3, behind: 2, headSha: sha(3), commits: [{ sha: sha(3), title: "old" }], error: null };
  const ok = stateOf(prev, { compare: parseCompare({ ahead_by: 0, behind_by: 1, commits: [] }), at: 200 });
  expect(ok).toEqual({ v: 1, at: 200, ahead: 0, behind: 1, headSha: "", commits: [], error: null });
  const fail = stateOf(prev, { compare: { ok: false, error: "rate-limit" }, at: 300 });
  expect(fail).toEqual({ ...prev, at: 300, error: "rate-limit" });
  const offline = stateOf(prev, { error: "offline", at: 400 });
  expect(offline.ahead).toBe(3);
  expect(offline.behind).toBe(2);
  expect(offline.headSha).toBe(sha(3));
  expect(offline.commits).toEqual(prev.commits);
  expect(offline.error).toBe("offline");
  expect(offline.at).toBe(400);
});

test("due means upstream has commits the fork lacks", () => {
  expect(due({ ahead: 0 })).toBe(false);
  expect(due({ ahead: 2 })).toBe(true);
  expect(due(null)).toBe(false);
});

test("shouldTell raises once per head sha and stays quiet on error", () => {
  const state = { v: 1, at: 1, ahead: 2, behind: 0, headSha: sha(2), commits: [], error: null };
  const told = new Set();
  expect(shouldTell(state, told)).toBe(true);
  told.add(state.headSha);
  expect(shouldTell(state, told)).toBe(false);
  expect(shouldTell({ ...state, headSha: sha(3) }, told)).toBe(true);
  expect(shouldTell({ ...state, error: "offline" }, new Set())).toBe(false);
  expect(shouldTell({ ...state, ahead: 0 }, new Set())).toBe(false);
  expect(shouldTell({ ...state, headSha: "" }, new Set())).toBe(false);
});

test("notice speaks English", () => {
  expect(notice({ ahead: 1 })).toEqual({
    title: "Upstream updates available",
    body: "1 new upstream commit · Ask Gemi to pull them into the fork",
  });
  expect(notice({ ahead: 3 })).toEqual({
    title: "Upstream updates available",
    body: "3 new upstream commits · Ask Gemi to pull them into the fork",
  });
});

test("shortSha keeps eight characters", () => {
  expect(shortSha(sha(9))).toBe(sha(9).slice(0, 8));
  expect(shortSha("")).toBe("");
  expect(shortSha(null)).toBe("");
});

test("pull script exists and never touches the Herdr installation", () => {
  const path = new URL("../scripts/upstream-pull.ps1", import.meta.url);
  expect(existsSync(path)).toBe(true);
  const text = readFileSync(path, "utf8");
  expect(text).toContain("git");
  expect(text).toContain("fetch upstream --prune");
  expect(text).toContain("merge --no-ff --no-edit upstream/main");
  expect(text).toContain("merge --abort");
  expect(text).not.toContain("herdr-kitd");
  expect(text).not.toContain("herdr-app");
  expect(text).not.toContain("Start-Process");
});
