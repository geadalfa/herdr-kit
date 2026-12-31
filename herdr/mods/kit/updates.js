import { div } from "gpui-kit";
import { Input, InputState, h_flex, v_flex } from "gpui-base";
import { checking, exec, notify, shared, setShared } from "herdr";
import { BIN } from "./engine.js";
import { T, Tn } from "./lang.js";
import { nativeWindows } from "./platform.js";
import { openUpdates, dismiss } from "./store.js";
import { BADGE_KEY, FIRST, INTERVAL, STATE_KEY, curlArgs, due, notice, parseCompare, readState, shortSha, shouldTell, stateOf } from "./upstream.js";

const short = id => (id || "").replace(/-([0-9a-f]{40})$/i, (_, sha) => " · " + sha.slice(0, 8));
function message(raw) {
  if (raw.includes("no published build")) return T("No build has been published for this channel yet.");
  if (raw.includes("agents busy")) return T("Agents are working. Choose When idle or try again later.");
  if (raw.includes('start "gh"')) return T("Install GitHub CLI and run gh auth login in the engine environment.");
  if (raw.includes("another update in progress")) return T("An update is already running. Try again shortly.");
  return raw;
}
const badge = "kit.update.available";
async function request(args) {
  const r = await exec(BIN, ["update", ...args], { timeout: 360000 });
  if (r.code !== 0) throw new Error(message(r.stderr.trim()) || T("Update failed"));
  const s = JSON.parse(r.stdout);
  const visible = Boolean(s.available && s.skip !== s.available.id && (s.later || 0) * 1000 <= Date.now());
  if (shared(badge) !== visible) setShared(badge, visible);
  return s;
}

// One short-lived CLI process per tick. The engine serializes checks across windows.
export function watchUpdates(cx, delay = 12000) {
  cx.timer.after(delay, cx => cx.spawn(async cx => {
    try {
      const s = await request(["poll"]);
      if (s.scheduled) notify(s.scheduled.ok ? { title: T("Kit updated"), level: "success" }
        : { title: T("Update failed"), body: s.scheduled.error, level: "error" });
      if (s.alert) notify({ title: T("Herdr Kit update available"), body: short(s.available.tag) + " · " + T("Open the arrow beside Settings"), level: "info", timeout: 12000 });
    } catch { /* Offline: a manual check shows the diagnostic. */ }
    watchUpdates(cx, 900000);
  }));
}

const told = new Set();
let runningUpstream = null;

// Compare API via curl. Nothing is downloaded or installed; the state only feeds the toast, badge and dialog.
export async function checkUpstream({ tell = true } = {}) {
  if (runningUpstream) return runningUpstream;
  runningUpstream = (async () => {
    const prev = readState(shared(STATE_KEY));
    const at = Date.now();
    let compare;
    try {
      const r = await exec(nativeWindows ? "curl.exe" : "curl", curlArgs(), { timeout: 30000 });
      if (r.code !== 0) {
        const parsed = r.stdout ? parseCompare(r.stdout) : null;
        compare = parsed && !parsed.ok && parsed.error !== "bad-json" ? parsed : { ok: false, error: "offline" };
      } else compare = parseCompare(r.stdout);
    } catch { compare = { ok: false, error: "offline" }; }
    const next = stateOf(prev, { compare, at });
    try {
      const same = prev.ahead === next.ahead && prev.behind === next.behind && prev.headSha === next.headSha && prev.error === next.error && JSON.stringify(prev.commits) === JSON.stringify(next.commits);
      if (!same) setShared(STATE_KEY, next);
      const hot = due(next);
      if (Boolean(shared(BADGE_KEY)) !== hot) setShared(BADGE_KEY, hot);
      if (tell && shouldTell(next, told)) {
        told.add(next.headSha);
        notify({ ...notice(next), level: "info", timeout: 12000 });
      }
    } catch { /* Shared state may be unavailable while the window closes. */ }
    return next;
  })().finally(() => { runningUpstream = null; });
  return runningUpstream;
}

export function watchUpstream(cx, delay = FIRST) {
  cx.timer.after(delay, cx => cx.spawn(async cx => {
    try { await checkUpstream(); } catch { /* The dialog shows the stored error. */ }
    watchUpstream(cx, INTERVAL);
  }));
}

export function updateButton(t) {
  const hot = Boolean(shared(badge) || shared(BADGE_KEY));
  return h_flex().id("kit-updates").h(24).px(6).rounded(6).items_center().cursor_pointer()
    .text_color(hot ? t.accent : t.dim).hover(s => s.bg(t.hover).text_color(t.foreground))
    .tooltip(shared(BADGE_KEY) ? T("Upstream updates available") : T("Kit updates")).on_click(openUpdates).child(hot ? "↑ ●" : "↑");
}

export class Updates {
  constructor(cx) {
    this.repo = InputState.new({ placeholder: "owner/repo" });
    this.branch = InputState.new({ placeholder: "main" });
    this.up = readState(shared(STATE_KEY));
    if (!checking()) {
      this.send(cx, "status");
      this.checkUp(cx);
    }
  }
  checkUp(cx) {
    if (this.upBusy) return;
    this.upBusy = true;
    cx.spawn(async cx => {
      try { this.up = await checkUpstream({ tell: false }); } catch { /* Keep the previous state. */ }
      this.upBusy = false;
      cx.notify();
    });
  }
  send(cx, ...args) {
    if (this.busy) return;
    this.busy = args[0];
    this.error = this.confirm = null;
    cx.spawn(async cx => {
      try {
        if (args[0] === "install") {
          await request(["download"]);
          this.busy = "installing";
          cx.notify();
        }
        this.s = await request(args);
        if (args[0] === "status") {
          this.repo.set_value(this.s.repo || "");
          this.branch.set_value(this.s.branch || "main");
          this.custom = this.s.channel === "custom";
        }
        if (["install", "rollback"].includes(args[0])) notify({ title: T("Kit updated"), level: "success" });
      } catch (e) { this.error = e.message; }
      this.busy = null;
      cx.notify();
    });
  }
  render(t) {
    const s = this.s ?? {}, a = s.available, u = this.up ?? readState(shared(STATE_KEY));
    const upText = u.error === "rate-limit" ? T("GitHub API rate limit reached. Try again later.")
      : u.error ? T("Could not check upstream")
      : u.ahead > 0 ? Tn(u.ahead, "{} new upstream commit", "{} new upstream commits")
      : u.at > 0 ? T("Upstream is up to date")
      : "—";
    const upColor = u.error ? t.blocked : u.ahead > 0 ? t.accent : t.muted;
    const button = (id, label, fn, on = false) => h_flex().id("upd-" + id).h(28).px(9).flex_none().items_center().rounded(7)
      .bg(on ? t.selected : t.surface).text_color(on ? t.accent : t.foreground)
      .when(id === "install", el => el.bg(t.accent).text_color(t.accent_foreground))
      .when(!this.busy, el => el.cursor_pointer().hover(x => id === "install" ? x.bg(t.accent).text_color(t.accent_foreground) : x.bg(t.hover).text_color(t.foreground)).on_click((_, cx) => { fn(cx); cx.notify(); })).child(label);
    const row = (...kids) => h_flex().w_full().flex_none().gap(5).items_center().children(kids.filter(Boolean));
    const set = (cx, k, v) => this.send(cx, "set", k, String(v));
    const channels = [["release", T("Releases")], ["preview", T("Pre-releases")], ["main", "main"], ["custom", T("Custom")], ["off", T("Manual")]];
    const stamp = time => {
      const d = new Date(time * 1000), pad = n => String(n).padStart(2, "0");
      return pad(d.getDate()) + "." + pad(d.getMonth() + 1) + "." + d.getFullYear() + "  " + pad(d.getHours()) + ":" + pad(d.getMinutes());
    };
    const action = (id, label) => button(id, this.confirm === id ? T("Confirm") : label, cx => {
      if (this.confirm !== id) { this.confirm = id; return; }
      this.send(cx, id, ...(id === "install" || id === "queue" ? [a.id] : []));
    }, true);
    return v_flex().size_full().p(18).gap(12).bg(t.popover).text_color(t.foreground).text_size(13).children([
      row(div().font_semibold().text_size(16).child(T("Kit updates")), div().flex_1().truncate().text_color(t.muted).child(short(s.installed)), div().id("upd-close").cursor_pointer().on_click(dismiss).child("×")),
      row(...channels.map(([k, label]) => button(k, label, cx => { this.custom = k === "custom"; if (!this.custom) set(cx,"channel",k); }, this.custom ? k === "custom" : s.channel === k))),
      this.custom && row(Input.new(this.repo).h(28).flex_1(), Input.new(this.branch).h(28).w(130), button("save", T("Trust source"), cx => this.send(cx,"set","channel","custom",this.repo.value().trim(),this.branch.value().trim()))),
      row(div().child(T("Check every")), ...[1,6,12,24].map(h => button("h"+h, String(h)+T(" h"), cx => set(cx,"hours",h), s.hours === h))),
      row(button("notify", (s.notify ? "✓ " : "○ ") + T("Show notifications"), cx => set(cx,"notify",!s.notify),s.notify),
          button("prefetch", (s.prefetch ? "✓ " : "○ ") + T("Download in background"), cx => set(cx,"prefetch",!s.prefetch),s.prefetch)),
      row(button("check",T("Check now"),cx => this.send(cx,"check"),true), div().text_color(t.muted).child(this.busy ? (this.busy === "install" ? T("Downloading package…") : this.busy === "installing" ? T("Verifying and installing…") : T("Working…")) : s.checked ? T("Last checked") + "  " + stamp(s.checked) : "")),
      row(div().child(T("Upstream")),
          div().text_color(upColor).child(upText),
          button("upstream", this.upBusy ? T("Working…") : T("Check upstream"), cx => this.checkUp(cx))),
      div().text_color(t.muted).child(T("Upstream changes are not installed automatically") + " · " + T("Ask Gemi to pull them into the fork")),
      v_flex().id("upd-notes").flex_1().min_h(0).gap(7).overflow_y_scroll().children([
        this.error && div().text_color(this.error === T("No build has been published for this channel yet.") ? t.muted : t.blocked).child(this.error),
        a ? div().font_semibold().text_color(t.accent).tooltip(a.id).child(short(a.id)) : s.checked && div().child(T("Kit is up to date")),
        a && div().w_full().child(a.notes),
        ...(u.commits || []).slice(-8).reverse().map(c => div().flex_none().truncate().text_color(t.muted).child(shortSha(c.sha) + " · " + c.title)),
        ...(s.history || []).map(h => div().text_color(t.muted).child(stamp(h.at) + " · " + short(h.id))),
      ].filter(Boolean)),
      s.pending ? row(button("cancel",T("Cancel scheduled update"),cx => this.send(cx,"cancel")),div().truncate().child(short(s.pending.tag))) :
      row(a && action("install",T("Install update")), a && action("queue",T("When idle")), a && button("later",T("In 24 hours"),cx => this.send(cx,"later")), a && button("skip",T("Skip build"),cx => this.send(cx,"skip"))),
      s.backup && row(action("rollback",T("Roll back"))),
    ].filter(Boolean));
  }
}
