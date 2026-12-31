// AI roles for the composer: the team lives INSIDE the thread as OpenCode
// subagents (techlead, swe, qa, reviewer, scout), led by the PM.
// Only the two chat entries stay as projects; the role subagents are defined in
// ~/.config/opencode/agents/*.md and called by the lead with the task tool.
const ROOT = "F:\\LocalAI\\Herdr\\harness\\kit-roles\\";
const clean = p => (p ?? "").replace(/^\\\\\?\\/, "").replace(/[\\/]+$/, "").replace(/\//g, "\\").toLowerCase();

export const ROLES = [
  { id: "general", name: "Umum", note: "Chat umum — PM memimpin tim", path: "F:\\LocalAI\\Herdr\\harness\\workspace\\chat" },
  { id: "pm", name: "PM", note: "Project Manager — delegasi ke subagent", path: ROOT + "PM" },
];

export const AGENT_ROLES = ROLES.filter(r => r.id !== "general");

export function roleOfPath(path) {
  const key = clean(path);
  return AGENT_ROLES.find(r => clean(r.path) === key) ?? null;
}

export function roleOfAnyPath(path) {
  const key = clean(path);
  return ROLES.find(r => clean(r.path) === key) ?? null;
}
