// Rules for checking upstream herdr-kit: no herdr or drawing imports, so the tests can run it alone.
import { T, Tn } from "./lang.js";

export const COMPARE_URL = "https://api.github.com/repos/geadalfa/herdr-kit/compare/main...KirillSachkov:main";
export const STATE_KEY = "kit.upstream";
export const BADGE_KEY = "kit.upstream.available";
export const FIRST = 12000;
export const INTERVAL = 900000;
export const MAX_COMMITS = 20;
export const TITLE_MAX = 72;

/** Curl arguments for the compare call. No -f so an API error body still reaches the parser. */
export function curlArgs(url = COMPARE_URL) {
  return ["-sS", "--max-time", "20", "--connect-timeout", "10", "-H", "Accept: application/vnd.github+json", "-A", "herdr-kit-upstream", url];
}

/** First line of a commit message, whitespace collapsed, cut to TITLE_MAX with an ellipsis. */
export function firstLine(message) {
  const line = String(message ?? "").split(/\r?\n/)[0].replace(/\s+/g, " ").trim();
  if (line.length <= TITLE_MAX) return line;
  return line.slice(0, TITLE_MAX - 1).trimEnd() + "…";
}

/** Compare API body to a plain result. Never throws. */
export function parseCompare(raw) {
  let json = raw;
  if (typeof raw === "string") {
    try { json = JSON.parse(raw); } catch { return { ok: false, error: "bad-json" }; }
  }
  if (!json || typeof json !== "object" || Array.isArray(json)) return { ok: false, error: "bad-json" };
  if (typeof json.ahead_by !== "number") {
    const message = typeof json.message === "string" ? json.message : "";
    if (/rate limit/i.test(message)) return { ok: false, error: "rate-limit" };
    if (message) return { ok: false, error: "api" };
    return { ok: false, error: "bad-json" };
  }
  const list = Array.isArray(json.commits) ? json.commits : [];
  const last = [...list].reverse().find(c => c && String(c.sha || ""));
  const headSha = last ? String(last.sha) : String(json.merge_base_commit?.sha || json.base_commit?.sha || "");
  const commits = list.slice(-MAX_COMMITS)
    .map(c => ({ sha: String(c?.sha || ""), title: firstLine(c?.commit?.message) }))
    .filter(c => c.sha);
  return {
    ok: true,
    ahead: json.ahead_by,
    behind: typeof json.behind_by === "number" ? json.behind_by : 0,
    headSha,
    commits,
  };
}

export function fresh() {
  return { v: 1, at: 0, ahead: 0, behind: 0, headSha: "", commits: [], error: null };
}

/** Saved or shared state back to the current shape; anything else is fresh. */
export function readState(value) {
  let s = value;
  if (typeof s === "string") {
    try { s = JSON.parse(s); } catch { return fresh(); }
  }
  if (!s || typeof s !== "object" || Array.isArray(s)) return fresh();
  if (s.v !== 1 || typeof s.ahead !== "number" || !Array.isArray(s.commits)) return fresh();
  return {
    v: 1,
    at: typeof s.at === "number" ? s.at : 0,
    ahead: s.ahead,
    behind: typeof s.behind === "number" ? s.behind : 0,
    headSha: typeof s.headSha === "string" ? s.headSha : "",
    commits: s.commits.filter(c => c && typeof c === "object" && c.sha).map(c => ({ sha: String(c.sha), title: String(c.title ?? "") })),
    error: typeof s.error === "string" ? s.error : null,
  };
}

/** Next state from a compare result or a failure code; a failure keeps the last known commits. */
export function stateOf(prev, { compare, error, at } = {}) {
  const base = readState(prev);
  const when = typeof at === "number" ? at : Date.now();
  if (compare && compare.ok) {
    return {
      v: 1, at: when, ahead: compare.ahead, behind: compare.behind,
      headSha: compare.headSha || "", commits: compare.commits || [], error: null,
    };
  }
  const code = error || (compare && !compare.ok ? compare.error : null) || "api";
  return { v: 1, at: when, ahead: base.ahead, behind: base.behind, headSha: base.headSha, commits: base.commits, error: String(code) };
}

export function due(state) {
  return Boolean(state && state.ahead > 0);
}

/** Whether this head commit should raise a toast in this session. */
export function shouldTell(state, told) {
  return Boolean(state && !state.error && state.ahead > 0 && state.headSha && told && !told.has(state.headSha));
}

export function notice(state) {
  return {
    title: T("Upstream updates available"),
    body: Tn(state.ahead, "{} new upstream commit", "{} new upstream commits") + " · " + T("Ask Gemi to pull them into the fork"),
  };
}

export function shortSha(sha) {
  return String(sha || "").slice(0, 8);
}
