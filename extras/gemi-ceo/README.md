# Gemi CEO Workspace — tim sebagai subagent di dalam thread

Fitur di branch ini dibuat untuk alur "CEO + anak buah": Alfa (human) menulis satu tugas
di sebuah thread, lalu **PM** memimpin dan memanggil subagent `techlead`, `swe`, `qa`,
`reviewer`, `scout` **di dalam thread yang sama** lewat tool `task` OpenCode.

## Perubahan mod kit (`herdr/mods/kit/`)

- **`roles.js`** (baru): daftar role untuk composer dipangkas jadi dua entri —
  `Umum` (workspace chat) dan `PM` (lead thread). Subagent tidak lagi menjadi
  project/role terpisah.
- **`fresh.js`, `chat.js`, `mod.json`**: pemilih role di composer & menu role
  memakai `roles.js` di atas.
- **`store.js`**: `look()` memaksa `list: "threads"` sehingga sidebar hanya
  berisi daftar thread (recent tasks), bukan daftar project/role.
- **`lists.js` + `model.js`**: sidebar dibagi menjadi dua kategori: **Active**
  (thread terbuka) dan **History** (thread yang sudah di-close). History
  collapsed secara default dan di-*lazy load*: barisnya baru dibangun dari
  metadata chat saat kategori dibuka, 20 per halaman; transcript tetap di disk
  dan tidak ada proses agent yang dijalankan sampai baris diklik.
- **`ui.js` + `deepseek-load.svg`**: thread yang masih berjalan (`working`) atau
  masih menunggu subagent/background job (`waiting`) menampilkan icon loading
  animasi biru ala DeepSeek (ring berputar + pulse) di kolom icon sidebar,
  menggantikan icon folder/agent.
- **`model.js`**: path `\\?\F:\...` dirapikan sebelum dipakai sebagai project.
- **`choice.js`**: nama provider panjang (`Bailian / DeepSeek ...`) dipendekkan
  di model picker.

## Overlay OpenCode (`extras/gemi-ceo/`)

- `opencode/agents/{pm,techlead,swe,qa,reviewer,scout}.md` — 6 agent:
  - `pm`: `mode: primary`, lead thread; delegasi lewat tool `task`
    (`subagent_type` techlead/swe/qa/reviewer/scout); menulis update progress
    sebelum memanggil tool.
  - `techlead`, `swe`, `qa`, `reviewer`, `scout`: `mode: subagent`.
  - Semua memakai model `bailian/deepseek-v4.1-flash-1214`.
- `opencode.json` — `default_agent: "pm"` untuk project chat umum.

## Progress chat (berlaku untuk semua model)

`extras/gemi-ceo/AGENTS.md` berisi blok aturan: agent TIDAK menulis update di
antara tiap tool call. Jalankan dulu beberapa tool/command sebagai satu batch,
lalu tulis SATU update yang agak panjang - kesimpulan hasil beberapa proses yang
baru selesai + rencana langkah berikutnya - begitu seterusnya sampai jawaban
final. Salin blok itu ke `AGENTS.md` dan `CLAUDE.md` di folder project (chat, PM,
dll.), ke `~/.config/opencode/AGENTS.md`, `~/.claude/CLAUDE.md`, dan
`~/.codex/AGENTS.md` supaya model apa pun (DeepSeek, Qwen, GLM, Claude, Codex…)
memakai format yang sama.

## Cara pasang

1. Salin `extras/gemi-ceo/opencode/agents/*.md` ke `~/.config/opencode/agents/`.
2. Salin `extras/gemi-ceo/opencode.json` ke folder project chat (mis.
   `F:\LocalAI\Herdr\harness\workspace\chat\opencode.json`), atau gabungkan
   `default_agent: "pm"` ke `opencode.json` yang ada.
3. Pastikan model `deepseek-v4.1-flash-1214` tersedia di provider `bailian`
   (context 1.000.000, output 32768, variant reasoning: low/medium/high/max).
4. Salin file `herdr/mods/kit/` ke `~/.config/herdr-app/mods/kit/` (atau pasang
   herdr-kit versi ini), lalu jalankan ulang Herdr.
5. Sidebar akan menunjukkan hanya daftar task (thread); thread di project PM / chat
   akan menggambar subagent sebagai kartu di dalam thread.

## Catatan

- `herdr/mods/kit/platform.js` sengaja tidak diubah di branch ini; nilainya di-set
  oleh installer herdr-kit di masing-masing mesin.
- Tidak ada API key atau kredensial di repo ini.
