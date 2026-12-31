# herdr-kit

English · [Русский](README.ru.md)

[![Test](https://github.com/KirillSachkov/herdr-kit/actions/workflows/test.yml/badge.svg)](https://github.com/KirillSachkov/herdr-kit/actions/workflows/test.yml) [![Release](https://img.shields.io/github/v/release/KirillSachkov/herdr-kit)](https://github.com/KirillSachkov/herdr-kit/releases/latest) [![MIT](https://img.shields.io/badge/license-MIT-blue)](LICENSE)

**A calmer [Herdr](https://herdr.dev) for people who work with several coding agents at once.** Open threads on the left, one chat for Claude Code, Codex, OpenCode, Kimi and others in the middle, files and changes on the right. It is a separate layout: Herdr's own window stays as it is, one command away.

> **Fork — Gemi CEO Workspace** · branch [`main`](https://github.com/geadalfa/herdr-kit/tree/main)
> This fork of [KirillSachkov/herdr-kit](https://github.com/KirillSachkov/herdr-kit) adds a CEO workspace flow: one thread led by a PM agent, with the rest of the team working **inside that thread as OpenCode subagents**.

## Gemi CEO Workspace (fork)

- **One thread, one lead.** The composer role picker only offers `Umum` (general chat, PM leads) and `PM` (lead thread). `techlead`, `swe`, `qa`, `reviewer` and `scout` are no longer separate projects — they are OpenCode subagents (`mode: subagent`) called by the PM through the `task` tool inside the same thread.
- **Progress chat for every model.** `extras/gemi-ceo/AGENTS.md` adds a rule so the agent batches several tool calls first, then writes one longer progress update: a summary of what just finished plus the next step, and so on. Copy it to project `AGENTS.md`/`CLAUDE.md` and the global agent instruction files.
- **Thread-only sidebar.** The sidebar stays a flat list of threads, without project/role folders.
- **Active + History, lazy History.** Open threads sit under `Active`; closed threads stay under a collapsed `History` category and are built lazily in pages of 20 only when unfolded, so they take no RAM or agent processes until opened. A thread that is still working or waiting on subagents/background jobs shows a blue DeepSeek-style animated loading ring in its sidebar row.
- **Cleaner model picker on Windows.** Provider prefixes such as `Bailian / DeepSeek …` are shortened, and Windows `\\?\` extended paths are normalised before they become project paths.
- **Upstream check.** Opening Herdr shows a toast and a badge when `KirillSachkov/herdr-kit` `main` has commits the fork lacks; the Kit updates dialog has an Upstream row, and nothing is installed automatically. See [docs/upstream.md](docs/upstream.md).
- **Ready overlay.** Copy `extras/gemi-ceo/opencode/agents/*.md` and `opencode.json`, install the mod under `herdr/mods/kit/`; details in [extras/gemi-ceo/README.md](extras/gemi-ceo/README.md).

<p align="center">
  <img src="docs/images/gemi-ceo-roles.png" width="48%" alt="Role picker: Umum and PM">
  <img src="docs/images/gemi-ceo-thread.png" width="48%" alt="A thread led by PM listing the subagents it can delegate to">
</p>

![A thread with a child under it, the chat and the changes](docs/images/changes-light.png)

The window speaks English and Russian. Runs on macOS, Linux and [Windows](docs/windows.md). You can also [use Herdr Kit on your phone](docs/mobile.md).

## What it does

- **A thread stays until you close it.** One list, newest on top, nothing moves by itself or gets archived behind your back. Only the mark changes: working, asks you, done, failed. Closed threads are found by search.
- **One chat for every agent.** Attachments, steps, questions, a queue, copies from any message, plan limits. The session is the same as in the terminal, and you can go on there.
- **Switch the agent or the model in the middle of a chat.** The next message goes to the one you picked, and it knows what was said before. One that comes back goes on with its own session. Out of Claude? One button continues with Codex.
- **Agents hand out work.** Ask in plain words: “let Codex check this”. A child thread appears under yours, and its answer comes back by itself.
- **Continuous chat history.** Scroll up through long sessions and expanded steps. While the agent writes, the conversation stays where you left it. Click **New messages** to catch up.
- **Commands in one line.** Expand the summary to see each step. Failed attempts stay inside, out of the way. Copy the command and its output separately.
- **Everything from the keyboard.** ⌘1 … ⌘9 and ⌘⌥↓ move between threads, ⌘W closes one and shows its neighbour, ⌘/ lists the rest. Linux and Windows have a set of their own that leaves the terminal alone.
- **A plain terminal.** ⌘T opens one where you are, the button at the top left in any project or folder. It stands in the list beside the threads. ⌘J opens one to the right of the conversation, in the folder of the thread; there can be several, and they go on when the panel is closed.
- **Handoff.** The agent writes a short brief and a fresh one goes on from it, even when the first has hit its limit.
- **Files and changes** with comments that go to the agent.
- **Any file an agent makes opens on the right**, wherever it lies: Markdown with pictures and diagrams, live HTML pages, PDF, images, CSV and Excel with sorting, Word, PowerPoint, notebooks, SQLite, archives, audio, video. A path in an answer or in the terminal is a link.
- **File actions** in chat and in the panel let you choose an app or browser, reveal the original, copy the file or picture and save a copy. [Open, zoom, copy and save](docs/guide.md#files-and-changes).
- **What an agent starts with `open`, `code` or `cursor` opens here too**, when it is a file. Sites and localhost open in your own browser.
- **Drawings in answers:** charts, sliders with formulas, diagrams, tables.

![An answer with sliders and a chart, dark theme](docs/images/chat-dark.png)

## On your phone

When an agent needs an answer, open the feed and reply in the same thread. One web app (PWA) brings together your computers, shows which ones are online and groups threads by project. You can start a thread, attach a file or stop a task from your phone.

<p align="center">
  <img src="docs/images/mobile-feed.png" width="31%" alt="Feed with an agent question and two computers">
  <img src="docs/images/mobile-projects.png" width="31%" alt="Open threads grouped by project on the laptop">
  <img src="docs/images/mobile-chat.png" width="31%" alt="Continuing the email sign-in thread from a phone">
</p>

[Set up your own VPS once](docs/mobile.md). Click the phone at the bottom of the sidebar, turn on **Mobile access** and scan the QR code. Check the six digits on both screens and approve on your computer. Each phone reconnects on its own. Use the same switch to disconnect everyone or revoke one phone in the list.

## Install

You need the [Herdr desktop app](https://herdr.dev), opened at least once, on macOS with Apple Silicon, Linux or Windows, and at least one [agent](#agents) with your login.

**With your agent.** Tell Claude Code, Codex or any other:

> Install herdr-kit for me: follow https://github.com/KirillSachkov/herdr-kit/blob/main/INSTALL.md

**By yourself.**

```sh
curl -fsSL https://raw.githubusercontent.com/KirillSachkov/herdr-kit/main/install.sh | sh
herdr-app do layout.switch --name kit    # back: --name main
```

**On Windows** run `.\install.ps1 -FromSource` in a checkout. [Native setup and optional WSL](docs/windows.md).

The script is [short](install.sh): it downloads the [release](https://github.com/KirillSachkov/herdr-kit/releases/latest), compares its checksum and puts it in place. The same line updates. In Kit, click ↑ by Settings for [update channels and rollback](INSTALL.md#kit-updates). Tested with Herdr 0.1.21. [From the source](CONTRIBUTING.md#building) it also builds on Intel Macs.

HTML files and media use your installed Chrome, Edge, Brave or Chromium in a separate profile. Saving a video frame and playing some formats require `ffmpeg`. On Linux the file and image clipboard uses `wl-clipboard` or `xclip`. Old Word files, RTF and Apple's own formats open on macOS only.

## Use

⌘N, a project, a task, Enter: that is a thread. The [guide](docs/guide.md) goes through the rest, from the first thread to child threads and settings.

| | macOS | Linux, Windows |
| --- | --- | --- |
| New thread, find one | ⌘N, ⌘K | Ctrl+Shift+N, Ctrl+Shift+K |
| Thread by its place; the neighbours | ⌘1 … ⌘9; ⌘⌥↓, ⌘⌥↑ | Ctrl+1 … Ctrl+9; Alt+↓, Alt+↑ |
| Next thread that needs you | ⌘⇧U | Ctrl+Shift+A |
| Close a thread, bring it back | ⌘W, ⌘⇧T | Ctrl+Shift+W, Alt+Shift+T |
| Files, changes, find a file | ⌘⇧E, ⌘⇧G, ⌘P | Ctrl+Shift+E, Ctrl+Shift+G, Ctrl+Shift+O |
| Terminal here, on the right | ⌘T, ⌘J | Ctrl+Shift+T, Ctrl+Shift+J |
| All keys | ⌘/ | Ctrl+? |

Hold ⌘ or Ctrl, and the digits show beside the threads. All of them can be [changed](docs/guide.md#keys).

## Agents

Every agent is a program of its own that you install and log in to; the chat shows those it finds. “+” beside them in the model menu installs another one in a terminal.

| Agent | Checked with its own program |
| --- | --- |
| Claude Code, Codex | in daily use |
| OpenCode 1.19 and 2.6, Kimi, DeepSeek Harness, Qwen Code, Gemini, Copilot, Grok, Goose, Kilo, Oh My Pi | whole conversations on a stand-in model |
| Cline, Auggie, Droid | only that they start and answer |
| Cursor | not yet |

They all get the same chat: models and effort, access rights, permission cards with the diff, tasks, images, stop, the queue, history, search and handoff. Where an agent can't do something, the chat says so:

- DeepSeek never asks: instead of questions it has a sandbox. Oh My Pi has no mode that asks about everything.
- Only Claude, Codex, OpenCode 2, Kimi, Copilot and Oh My Pi hear a message in the middle of a turn; for the rest it waits for the end.
- Editing an earlier message starts a new session that is told what was said before. Only Claude Code and Codex go back in their own.
- Gemini doesn't open a session by its number in a terminal.
- Gemini runs with the project folder trusted, so it also reads the project's own Gemini settings.
- Click **Left** to see what is left of the Claude Code and Codex limits and when they reset; hover over the time for the date. Codex also shows how many resets you have: press the button and confirm to use one. If the answer is lost, trying again won't use up a second one. Claude's resets are seen and used only on [claude.ai](https://support.claude.com/en/articles/17007452-limit-resets), the button opens that page. Each bar shows one of the last seven days, including today. Hover for the token count from local session logs, including cached input. You can turn on automatic refresh at 0%. While the sidebar is open, Herdr checks the balance after the scheduled reset.

## What it touches

- Puts the engine at `~/.local/bin/herdr-kitd`, the mod `kit`, the layout `kit` and its keys in `~/.config/herdr-app`. Keys you have set yourself stay.
- Keeps its state in `~/.local/state/herdr-kit`. Reads the session files of Claude Code and Codex and never changes them. For the other agents it keeps its own copy of what was said in its chats.
- The desktop app needs no Kit account or remote server and sends no telemetry. Agents use your own programs and settings. The engine listens on `127.0.0.1` only and asks for a token. With QR pairing the desktop and phone encrypt chat data. Use a VPS you trust because it supplies the web app.
- A new chat takes its rights from the settings of the agent. Look at the rights under the field before you send: with full access an agent runs commands without asking.

To remove it: `~/.local/bin/herdr-kitd remove`. The list of threads stays for another time, `remove --all` forgets it too. Your sessions stay with the agents.

## Good to know

- Agents see and read all chats through the `kit` command. They manage only the ones they made; for others they are told to ask you. This is a rule and a refusal, not a lock.
- `kit` sees chats, not agents in terminals.
- With restricted access Codex asks before it uses `kit`: its sandbox closes the network.

## Working on it

[CONTRIBUTING.md](CONTRIBUTING.md) says how to build and check it, [AGENTS.md](AGENTS.md) is the map of the code, for people too. What changed is in the [changelog](CHANGELOG.md). A vulnerability goes [here](SECURITY.md), privately.

[MIT](LICENSE). Fonts and icons: [THIRD_PARTY.md](THIRD_PARTY.md). An independent project, not affiliated with Herdr, Anthropic or OpenAI.
