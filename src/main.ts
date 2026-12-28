import "./style.css";
import booksData from "./data/books.json";
import { RumahWayang } from "./game/game";
import { ModeId } from "./game/adaptive";

interface Chapter { title: string; summary: string; takeaway: string }
interface Book { id: number; cover: string; title: string; author: string; category: string; summary: string; chapters: Chapter[] }
const BOOKS = booksData as Book[];
const BASE = import.meta.env.BASE_URL;

const app = document.getElementById("app")!;
app.innerHTML = `
  <canvas id="view"></canvas>
  <div class="badge" id="badge"><i></i>SEMUAIDE GITHUB</div>
  <section id="title">
    <p class="eyebrow">FOLKLOR JAWA · MALAM BERKABUT</p>
    <h1>Rumah <em>Wayang</em></h1>
    <p class="lead">Bawa petromaks menyusuri joglo. Wayang membeku di dalam cahaya, dan melangkah diam-diam saat punggungmu berbalik. Kumpulkan 5 Potongan Mantra.</p>
    <div class="panel">
      <div class="panel-head"><span>PILIH MALAM</span><span id="title-count">PUSTAKA 0/18</span></div>
      <div class="modes">
        <button class="mode active" data-mode="kliwon"><span class="ico">☾</span><span><strong>Malam Kliwon</strong><small>5 potongan mantra · ketegangan seimbang</small></span><span class="best">Terbaik<b data-best="kliwon">—</b></span></button>
        <button class="mode" data-mode="dalang"><span class="ico">◈</span><span><strong>Bayang Dalang</strong><small>Penguntit lebih cepat · aura lebih tajam</small></span><span class="best">Terbaik<b data-best="dalang">—</b></span></button>
        <button class="mode" data-mode="pusaka"><span class="ico">✧</span><span><strong>Jelajah Pusaka</strong><small>Lentera lebih lapang · jelajah atmosfer</small></span><span class="best">Terbaik<b data-best="pusaka">—</b></span></button>
      </div>
      <div class="row">
        <button class="primary" id="start">MASUK JOGLO</button>
        <button class="ghost" id="open-books">Pustaka</button>
      </div>
    </div>
    <p class="hint">Geser kiri untuk berjalan · seret kanan untuk memutar lentera · sorot wayang agar membeku</p>
  </section>

  <section id="hud" class="hidden">
    <div class="stats">
      <div class="chip"><span>MANTRA</span><b id="mantra">0 / 5</b><div class="dots" id="dots"></div></div>
      <div class="chip"><span>NYAWA</span><div class="hearts" id="hearts"></div></div>
    </div>
    <div class="top-actions">
      <button class="icon-btn" id="mute" aria-label="Suara"></button>
      <button class="icon-btn" id="pause-btn" aria-label="Jeda"></button>
    </div>
    <div class="aura" id="aura">Aura Malam</div>
    <div id="toast"></div>
    <div id="joystick"><div id="knob"></div></div>
    <div class="compass"><div class="arrow" id="arrow">▲</div><small id="dist">—</small></div>
  </section>

  <section id="pause" class="hidden"><div class="pause-card"><h2>Jeda</h2><button class="primary" id="resume">LANJUTKAN</button><button class="ghost" id="quit">KEMBALI</button></div></section>

  <section id="end" class="hidden">
    <div class="end-card">
      <p class="kicker" id="end-kicker">MANTRA LENGKAP</p>
      <h2 id="end-title">Joglo Kembali Hening</h2>
      <p id="end-copy"></p>
      <div class="reward">
        <img id="reward-cover" alt="Sampul buku hadiah" />
        <div><p class="kicker" id="reward-kind">HADIAH BUKU</p><strong id="reward-title"></strong><p id="reward-author"></p></div>
      </div>
      <div class="row">
        <button class="primary" id="again">MALAM LAGI</button>
        <button class="ghost" id="read-reward">Baca Buku</button>
      </div>
      <button class="ghost" id="end-books" style="width:100%;margin-top:8px">Lihat Pustaka</button>
    </div>
  </section>

  <section id="books" class="hidden">
    <div class="books-head">
      <button class="icon-btn" id="books-back" aria-label="Kembali">‹</button>
      <div><p class="kicker">KOLEKSI PUSTAKA WAYANG</p><h2>Pustaka Lontar</h2></div>
      <div class="count" id="books-count">0/18</div>
    </div>
    <div class="progress"><i id="books-bar"></i></div>
    <input id="search" placeholder="Cari judul atau penulis…" />
    <div class="filters" id="filters"></div>
    <div class="grid" id="grid"></div>
  </section>

  <section id="reader" class="hidden">
    <button class="icon-btn" id="reader-back" aria-label="Kembali">‹</button>
    <div id="reader-body"></div>
  </section>
`;

const canvas = document.getElementById("view") as HTMLCanvasElement;
const game = new RumahWayang(canvas);
let mode: ModeId = "kliwon";
let booksFrom: "title" | "end" = "title";
let filter = "Semua";
let toastTimer = 0;

const soundIcon = '<svg viewBox="0 0 24 24"><path d="M4 10v4h3l4 3V7L7 10H4z"/><path d="M16 9c1.2 1 1.2 5 0 6"/></svg>';
const muteIcon = '<svg viewBox="0 0 24 24"><path d="M4 10v4h3l4 3V7L7 10H4z"/><path d="M16 9l5 6M21 9l-5 6"/></svg>';
const pauseIcon = '<svg viewBox="0 0 24 24"><path d="M8 6v12M16 6v12"/></svg>';
document.getElementById("mute")!.innerHTML = soundIcon;
document.getElementById("pause-btn")!.innerHTML = pauseIcon;

function fmt(sec: number | null) {
  if (sec == null) return "—";
  const m = Math.floor(sec / 60);
  const s = Math.floor(sec % 60);
  return `${m}:${String(s).padStart(2, "0")}`;
}

function show(id: string, on: boolean) {
  document.getElementById(id)!.classList.toggle("hidden", !on);
}

function refreshTitle() {
  const save = game.save;
  document.getElementById("title-count")!.textContent = `PUSTAKA ${save.unlocked.length}/18`;
  (["kliwon", "dalang", "pusaka"] as ModeId[]).forEach((m) => {
    const el = document.querySelector(`[data-best="${m}"]`);
    if (el) el.textContent = fmt(save.best[m]);
  });
}

function toast(text: string) {
  const el = document.getElementById("toast")!;
  el.textContent = text;
  el.classList.add("show");
  window.clearTimeout(toastTimer);
  toastTimer = window.setTimeout(() => el.classList.remove("show"), 1800);
}

function syncHud() {
  const h = game.hud();
  const playing = h.state === "play" || h.state === "pause";
  show("title", h.state === "title");
  show("hud", playing);
  show("pause", h.state === "pause");
  show("end", h.state === "won" || h.state === "lost");
  document.getElementById("badge")!.style.display = h.state === "title" ? "flex" : "none";
  if (playing) {
    document.getElementById("mantra")!.textContent = `${h.collected} / 5`;
    document.getElementById("dots")!.innerHTML = Array.from({ length: 5 }, (_, i) => `<i class="${i < h.collected ? "on" : ""}"></i>`).join("");
    document.getElementById("hearts")!.innerHTML = Array.from({ length: h.maxHearts }, (_, i) => `<i class="${i < h.hearts ? "on" : ""}"></i>`).join("");
    document.getElementById("aura")!.textContent = h.auraLabel || "Aura Malam";
    const c = h.compass;
    if (c) {
      (document.getElementById("arrow") as HTMLElement).style.transform = `rotate(${(-c.rel * 180) / Math.PI}deg)`;
      document.getElementById("dist")!.textContent = `${Math.round(c.dist)} m`;
      (document.querySelector(".compass") as HTMLElement).style.boxShadow = `0 0 ${8 + c.compass * 10}px rgba(240,197,110,${0.15 + c.compass * 0.2})`;
    }
  }
  if (h.state === "title") refreshTitle();
}

game.onHud = syncHud;
game.onToast = toast;
game.onEnd = (won) => {
  const h = game.hud();
  const book = BOOKS.find((b) => b.id === h.rewardId)!;
  document.getElementById("end-kicker")!.textContent = won ? "LIMA POTONGAN MANTRA" : "BUKU PENGHIBUR";
  document.getElementById("end-title")!.textContent = won ? "Joglo Kembali Hening" : "Wayang Menutup Malam";
  document.getElementById("end-copy")!.textContent = `${h.shiftNote}. Mantra ${h.collected}/5 · sentuhan ${h.catches} · waktu ${fmt(h.elapsed)}.`;
  document.getElementById("reward-kind")!.textContent = won ? "HADIAH BUKU" : "BUKU PENGHIBUR";
  (document.getElementById("reward-cover") as HTMLImageElement).src = `${BASE}covers/${book.cover}`;
  document.getElementById("reward-title")!.textContent = book.title;
  document.getElementById("reward-author")!.textContent = book.author;
  syncHud();
};

document.querySelectorAll<HTMLButtonElement>(".mode").forEach((btn) => {
  btn.addEventListener("click", () => {
    mode = btn.dataset.mode as ModeId;
    document.querySelectorAll(".mode").forEach((b) => b.classList.toggle("active", b === btn));
    game.audio.unlock();
  });
});

document.getElementById("start")!.addEventListener("click", () => {
  game.audio.unlock();
  game.start(mode);
  syncHud();
});
document.getElementById("again")!.addEventListener("click", () => {
  game.audio.unlock();
  game.start(mode);
  syncHud();
});
document.getElementById("pause-btn")!.addEventListener("click", () => game.pause());
document.getElementById("resume")!.addEventListener("click", () => game.resume());
document.getElementById("quit")!.addEventListener("click", () => { game.toTitle(); syncHud(); });
document.getElementById("mute")!.addEventListener("click", () => {
  game.audio.unlock();
  game.audio.setMuted(!game.audio.muted);
  document.getElementById("mute")!.innerHTML = game.audio.muted ? muteIcon : soundIcon;
});

function renderBooks() {
  const unlocked = new Set(game.save.unlocked);
  document.getElementById("books-count")!.textContent = `${unlocked.size}/18`;
  (document.getElementById("books-bar") as HTMLElement).style.width = `${(unlocked.size / 18) * 100}%`;
  const q = (document.getElementById("search") as HTMLInputElement).value.trim().toLowerCase();
  const cats = ["Semua", "Terbuka", ...Array.from(new Set(BOOKS.map((b) => b.category)))];
  document.getElementById("filters")!.innerHTML = cats.map((c) => `<button class="${c === filter ? "on" : ""}" data-f="${c}">${c}</button>`).join("");
  const list = BOOKS.filter((b) => {
    if (filter === "Terbuka" && !unlocked.has(b.id)) return false;
    if (filter !== "Semua" && filter !== "Terbuka" && b.category !== filter) return false;
    if (q && !(`${b.title} ${b.author}`.toLowerCase().includes(q))) return false;
    return true;
  });
  document.getElementById("grid")!.innerHTML = list.map((b) => {
    const open = unlocked.has(b.id);
    return `<button class="book" data-id="${b.id}">${open ? `<img src="${BASE}covers/${b.cover}" alt="Sampul ${b.title}" />` : `<div class="lock">TERKUNCI</div>`}<strong>${open ? b.title : "Belum terbuka"}</strong><small>${open ? b.author : b.category}</small></button>`;
  }).join("");
}

function openBooks(from: "title" | "end") {
  booksFrom = from;
  show("books", true);
  renderBooks();
}
document.getElementById("open-books")!.addEventListener("click", () => openBooks("title"));
document.getElementById("end-books")!.addEventListener("click", () => openBooks("end"));
document.getElementById("books-back")!.addEventListener("click", () => show("books", false));
document.getElementById("filters")!.addEventListener("click", (e) => {
  const btn = (e.target as HTMLElement).closest("button");
  if (!btn) return;
  filter = btn.dataset.f || "Semua";
  renderBooks();
});
document.getElementById("search")!.addEventListener("input", renderBooks);

function openReader(id: number) {
  const book = BOOKS.find((b) => b.id === id);
  if (!book) return;
  if (!game.save.unlocked.includes(id)) {
    toast("Buku ini masih terkunci");
    return;
  }
  document.getElementById("reader-body")!.innerHTML = `
    <img src="${BASE}covers/${book.cover}" alt="Sampul ${book.title}" />
    <p class="kicker">${book.category}</p>
    <h2>${book.title}</h2>
    <p>${book.author}</p>
    <p>${book.summary}</p>
    ${book.chapters.map((ch, i) => `<article class="chapter"><h3>${i + 1}. ${ch.title}</h3><p>${ch.summary}</p><em>${ch.takeaway}</em></article>`).join("")}
  `;
  show("reader", true);
}
document.getElementById("grid")!.addEventListener("click", (e) => {
  const btn = (e.target as HTMLElement).closest("button");
  if (!btn) return;
  openReader(Number(btn.dataset.id));
});
document.getElementById("read-reward")!.addEventListener("click", () => openReader(game.hud().rewardId));
document.getElementById("reader-back")!.addEventListener("click", () => show("reader", false));

(window as unknown as { __rw: unknown }).__rw = {
  game,
  start: (m: ModeId) => { game.start(m); syncHud(); },
  books: () => { openBooks("title"); },
  unlockAll: () => { game.save.unlocked = BOOKS.map((b) => b.id); },
  hud: () => game.hud(),
  debug: () => game.debug(),
};

syncHud();
refreshTitle();
