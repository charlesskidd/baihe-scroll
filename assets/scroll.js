(() => {
  const LS_THEME = "baihe_scroll_theme";
  const LS_SAVED = "baihe_scroll_saved_v1";
  const INITIAL = 12;
  const BATCH = 10;
  const KEEP_BEHIND = 8;
  const KEEP_AHEAD = 28;

  const $ = (id) => document.getElementById(id);
  const feed = $("feed");
  const loading = $("loading");
  const empty = $("empty");

  let META = null;
  let BOOKS = [];
  let order = [];
  let renderedFrom = 0;
  let renderedTo = 0;
  let topSpacer = null;
  let bottomSpacer = null;
  let feedKind = "all";
  const filters = { src: "all", genre: "", thick: "all", status: "all", tags: [] };
  let draft = null;
  let saved = loadSaved();
  const synCache = new Map();
  const synInflight = new Map();
  let slideH = 0;
  let appending = false;
  let toastTimer = 0;
  let currentIndex = 0;

  const LIBS = [
    ["Baihe Book", "https://charlesskidd.github.io/baihe-book/"],
    ["Baihe New Book", "https://charlesskidd.github.io/baihe-new-book/"],
    ["Baihe Arsip", "https://charlesskidd.github.io/baihe-arsip/"],
    ["52shuku Arsip", "https://charlesskidd.github.io/52shuku-arsip/"],
    ["Baihe Scroll", "https://charlesskidd.github.io/baihe-scroll/"],
    ["Arsip Grok Bot", "https://charlesskidd.github.io/arsipgrokbot/"],
    ["Baihe JJWXC", "https://charlesskidd.github.io/baihe-jjwxc/"],
    ["Baihe Gacha", "https://charlesskidd.github.io/baihe-gacha/"],
  ];

  function loadSaved() {
    try {
      const v = JSON.parse(localStorage.getItem(LS_SAVED) || "[]");
      return Array.isArray(v) ? v.filter((x) => typeof x === "string") : [];
    } catch { return []; }
  }
  function persistSaved() {
    try { localStorage.setItem(LS_SAVED, JSON.stringify(saved)); } catch {}
    $("saved-count").textContent = String(saved.length);
  }
  function esc(s) {
    return String(s == null ? "" : s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  }
  function fmt(n) { return Number(n || 0).toLocaleString("id-ID"); }
  function genreName(b) { return META && META.genres[b[7]] ? META.genres[b[7]][0] : "Lainnya"; }
  function statusName(b) { return META && META.statuses[b[6]] ? META.statuses[b[6]] : "Tamat"; }
  function tagNames(b) { return (b[8] || []).map((i) => (META.tags[i] ? META.tags[i][0] : "")).filter(Boolean); }
  function chipsHtml(b, limit) {
    const seen = new Set();
    const out = [];
    for (const raw of [genreName(b)].concat(tagNames(b))) {
      const label = String(raw || "").trim();
      const key = label.toLocaleLowerCase("id").replace(/\s*(?:[&/·,|]|\bdan\b)\s*/g, " & ").replace(/\s+/g, " ").trim();
      if (!key || seen.has(key)) continue;
      seen.add(key);
      out.push(label);
      if (limit && out.length >= limit) break;
    }
    return '<div class="chips">' + out.map((t) => '<span class="chip">' + esc(t) + "</span>").join("") + "</div>";
  }
  function bookFallback(b, extra) {
    let h = 0;
    const seed = String(b[0] || "") + "|" + genreName(b);
    for (let i = 0; i < seed.length; i++) h = (h * 31 + seed.charCodeAt(i)) >>> 0;
    const palette = [345, 178, 222, 265, 28, 150, 198, 315, 12, 245];
    const genre = genreName(b);
    let base = 0;
    for (let i = 0; i < genre.length; i++) base = (base * 17 + genre.charCodeAt(i)) >>> 0;
    const hue = palette[(base + (h % 3)) % palette.length];
    const col = (s, l) => "hsl(" + hue + " " + s + "% " + l + "%)";
    return '<div class="cover-fallback' + (extra ? " " + extra : "") + '" role="img" aria-label="Ilustrasi buku">' +
      '<svg viewBox="0 0 180 240" aria-hidden="true" focusable="false" xmlns="http://www.w3.org/2000/svg">' +
        '<path d="M10 3h160a7 7 0 0 1 7 7v220a7 7 0 0 1-7 7H10a5 5 0 0 1-5-5V8a5 5 0 0 1 5-5z" fill="' + col(32, 22) + '"/>' +
        '<path d="M18 7h152v223H18z" fill="#f4e9d3"/>' +
        '<path d="M168 10v219M171 11v218M20 229h150M20 232h147" fill="none" stroke="#cdbb9e" stroke-width=".8"/>' +
        '<path d="M8 1h157a6 6 0 0 1 6 6v213a6 6 0 0 1-6 6H8a6 6 0 0 1-6-6V7a6 6 0 0 1 6-6z" fill="' + col(36, 34) + '"/>' +
        '<path d="M22 1h143a6 6 0 0 1 6 6v130L22 1z" fill="#fff" opacity=".07"/>' +
        '<path d="M8 1h14v225H8a6 6 0 0 1-6-6V7a6 6 0 0 1 6-6z" fill="' + col(38, 24) + '"/>' +
        '<path d="M8 2v223" stroke="#fff" stroke-opacity=".18" stroke-width="1.5"/>' +
        '<path d="M22 2v223" stroke="#000" stroke-opacity=".3" stroke-width="2"/>' +
        '<path d="M24 2v223" stroke="#fff" stroke-opacity=".13"/>' +
        '<path d="M3 24h18M3 202h18" stroke="#f3e3c3" stroke-opacity=".45" stroke-width="1.2"/>' +
        '<rect x="33" y="15" width="126" height="197" rx="5" fill="none" stroke="#000" stroke-opacity=".25" transform="translate(0 1)"/>' +
        '<rect x="33" y="14" width="126" height="197" rx="5" fill="none" stroke="#f6e8cc" stroke-opacity=".65" stroke-width="1.2"/>' +
        '<rect x="38" y="19" width="116" height="187" rx="3" fill="none" stroke="#f6e8cc" stroke-opacity=".28"/>' +
        '<path d="M96 43l4 5-4 5-4-5zM96 174l3 4-3 4-3-4z" fill="#f6e8cc" opacity=".75"/>' +
        '<path d="M68 48h20m16 0h20M76 178h13m14 0h13" stroke="#f6e8cc" stroke-opacity=".55" stroke-linecap="round"/>' +
        '<circle cx="96" cy="113" r="35" fill="' + col(36, 29) + '" stroke="#f6e8cc" stroke-opacity=".4"/>' +
        '<g fill="none" stroke="#000" stroke-opacity=".25" stroke-width="2.2" stroke-linejoin="round" transform="translate(0 1.5)"><path d="M96 101c-7-6-16-8-25-7v37c10-1 18 1 25 7 7-6 15-8 25-7V94c-9-1-18 1-25 7z"/></g>' +
        '<path d="M96 101c-7-6-16-8-25-7v37c10-1 18 1 25 7 7-6 15-8 25-7V94c-9-1-18 1-25 7z" fill="#f6e8cc" fill-opacity=".08" stroke="#f6e8cc" stroke-width="2.2" stroke-linejoin="round"/>' +
        '<path d="M96 101v37M77 103c5 0 9 1 13 4m-13 4c5 0 9 1 13 4m-13 4c5 0 9 1 13 4" fill="none" stroke="#f6e8cc" stroke-opacity=".85" stroke-width="1.5" stroke-linecap="round"/>' +
        '<path d="M105 94h10v25l-5-4-5 4z" fill="#f6e8cc" opacity=".9"/>' +
        '<path d="M132 226h11v14l-5.5-4-5.5 4z" fill="#f6e8cc"/>' +
        '<path d="M43 29q7 0 7-5M149 29q-7 0-7-5M43 196q7 0 7 5M149 196q-7 0-7 5" fill="none" stroke="#f6e8cc" stroke-opacity=".6"/>' +
      '</svg></div>';
  }
  function bookNode(b, extra) {
    const tmp = document.createElement("template");
    tmp.innerHTML = bookFallback(b, extra);
    return tmp.content.firstElementChild;
  }
  function bindSheetCovers(box) {
    box.querySelectorAll("img[data-cover-id]").forEach((img) => {
      img.addEventListener("error", () => {
        const b = BOOKS.find((x) => x[0] === img.dataset.coverId);
        if (b) img.replaceWith(bookNode(b));
      });
    });
  }
  function novelUrl(b) {
    if (b[1] === 1) {
      const id = String(b[0]).replace(/^jj:/, "");
      return "https://m.jjwxc.net/book2/" + id + "/1";
    }
    return b[9] || "";
  }
  function toast(msg) {
    const el = $("toast");
    el.textContent = msg;
    el.hidden = false;
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => { el.hidden = true; }, 1600);
  }
  async function copyText(text) {
    try {
      await navigator.clipboard.writeText(text);
    } catch {
      const ta = document.createElement("textarea");
      ta.value = text;
      document.body.appendChild(ta);
      ta.select();
      document.execCommand("copy");
      ta.remove();
    }
    toast("Tautan disalin");
  }

  function theme() { return document.documentElement.getAttribute("data-theme") === "light" ? "light" : "dark"; }
  function setTheme(t) {
    document.documentElement.setAttribute("data-theme", t);
    try { localStorage.setItem(LS_THEME, t); } catch {}
    const meta = document.querySelector('meta[name="theme-color"]');
    if (meta) meta.setAttribute("content", t === "light" ? "#FFFFFF" : "#000000");
  }

  function shuffle(arr) {
    for (let i = arr.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [arr[i], arr[j]] = [arr[j], arr[i]];
    }
    return arr;
  }

  function matches(b) {
    const src = filters.src;
    if (src === "52" && b[1] !== 0) return false;
    if (src === "jj" && b[1] !== 1) return false;
    if (filters.genre !== "" && String(b[7]) !== String(filters.genre)) return false;
    const p = b[5] || 0;
    if (filters.thick === "lt100" && !(p < 100)) return false;
    if (filters.thick === "100" && !(p >= 100 && p <= 199)) return false;
    if (filters.thick === "200" && !(p >= 200 && p <= 299)) return false;
    if (filters.thick === "gte300" && !(p >= 300)) return false;
    if (filters.status === "tamat" && b[6] !== 0) return false;
    if (filters.tags.length) {
      const set = new Set(b[8] || []);
      if (!filters.tags.every((t) => set.has(t))) return false;
    }
    return true;
  }

  function filterActive() {
    return filters.genre !== "" || filters.thick !== "all" || filters.status !== "all" || filters.tags.length > 0 || (filters.src !== feedKind && !(feedKind === "all" && filters.src === "all"));
  }
  function syncDot() {
    const active = filters.genre !== "" || filters.thick !== "all" || filters.status !== "all" || filters.tags.length > 0;
    $("filter-dot").hidden = !active;
  }
  function syncTabs() {
    document.querySelectorAll(".feed-tab").forEach((btn) => {
      btn.classList.toggle("is-on", btn.getAttribute("data-feed") === feedKind);
    });
  }

  function rebuildOrder(keepShuffle) {
    const ids = [];
    for (let i = 0; i < BOOKS.length; i++) if (matches(BOOKS[i])) ids.push(i);
    order = shuffle(ids);
    renderFresh();
  }

  function measure() {
    slideH = feed.clientHeight || window.innerHeight;
  }

  function spacer(h) {
    const d = document.createElement("div");
    d.className = "spacer";
    d.style.height = Math.max(0, h) + "px";
    return d;
  }

  function renderFresh() {
    measure();
    feed.innerHTML = "";
    renderedFrom = 0;
    renderedTo = 0;
    currentIndex = 0;
    topSpacer = spacer(0);
    bottomSpacer = spacer(0);
    feed.appendChild(topSpacer);
    feed.appendChild(bottomSpacer);
    if (!order.length) {
      empty.hidden = false;
      loading.hidden = true;
      return;
    }
    empty.hidden = true;
    appendUntil(Math.min(INITIAL, order.length));
    feed.scrollTop = 0;
    observeVisible();
    preloadAround(0);
  }

  function slideNode(index) {
    const b = BOOKS[order[index]];
    const el = document.createElement("article");
    el.className = "slide";
    el.dataset.index = String(index);
    el.dataset.id = b[0];
    const src = b[1] === 1 ? "JJWXC" : "52shuku";
    const cover = b[10] || "";
    const pages = b[5] ? fmt(b[5]) + " hal." : "";
    const savedOn = saved.includes(b[0]);
    el.innerHTML =
      (cover
        ? '<img class="ambient" src="' + esc(cover) + '" alt="" referrerpolicy="no-referrer">'
        : '<div class="ambient fallback-bg"></div>') +
      '<div class="scrim"></div>' +
      '<div class="slide-inner">' +
        '<div class="cover-wrap">' +
          (cover
            ? '<img class="cover" src="' + esc(cover) + '" alt="" loading="lazy" referrerpolicy="no-referrer">'
            : bookFallback(b)) +
        "</div>" +
        '<div class="info">' +
          '<div class="pills">' +
            '<span class="pill ' + (b[1] === 1 ? "src-jj" : "src-52") + '">' + src + "</span>" +
            (pages ? '<span class="pill">' + pages + "</span>" : "") +
            '<span class="pill">' + esc(statusName(b)) + "</span>" +
          "</div>" +
          '<h2 class="title">' + esc(b[2]) + "</h2>" +
          '<p class="author">' + esc(b[4] || "Penulis tidak diketahui") + "</p>" +
          chipsHtml(b, 4) +
          '<p class="syn" data-syn>' + esc(b[11] || "Memuat sinopsis…") + "</p>" +
          '<button type="button" class="more" data-more>Baca selengkapnya</button>' +
        "</div>" +
      "</div>" +
      '<div class="rail">' +
        '<button type="button" data-act="save" class="' + (savedOn ? "is-saved" : "") + '" aria-label="Simpan"><span class="ico"><svg viewBox="0 0 24 24"><path d="M12 20s-7-4.4-7-9.2A3.8 3.8 0 0 1 12 8a3.8 3.8 0 0 1 7 2.8C19 15.6 12 20 12 20z"/></svg></span><span class="lbl">Simpan</span></button>' +
        '<button type="button" data-act="syn" aria-label="Sinopsis"><span class="ico"><svg viewBox="0 0 24 24"><path d="M7 3h7l5 5v13H7z"/><path d="M14 3v5h5"/><path d="M9 13h6M9 17h6"/></svg></span><span class="lbl">Sinopsis</span></button>' +
        '<button type="button" data-act="copy" aria-label="Salin"><span class="ico"><svg viewBox="0 0 24 24"><path d="M10 13a5 5 0 0 0 7 0l2-2a5 5 0 0 0-7-7l-1 1"/><path d="M14 11a5 5 0 0 0-7 0l-2 2a5 5 0 0 0 7 7l1-1"/></svg></span><span class="lbl">Salin</span></button>' +
        '<button type="button" data-act="read" aria-label="Baca"><span class="ico"><svg viewBox="0 0 24 24"><path d="M7 17L17 7"/><path d="M8 7h9v9"/></svg></span><span class="lbl">Baca</span></button>' +
        '<button type="button" data-act="rand" aria-label="Acak"><span class="ico"><svg viewBox="0 0 24 24"><rect x="4" y="4" width="16" height="16" rx="3"/><path d="M8 8h.01M16 8h.01M12 12h.01M8 16h.01M16 16h.01"/></svg></span><span class="lbl">Acak</span></button>' +
      "</div>";
    const img = el.querySelector("img.cover");
    if (img) {
      img.addEventListener("error", () => {
        img.replaceWith(bookNode(b));
        const amb = el.querySelector(".ambient");
        if (amb && amb.tagName === "IMG") {
          const fb = document.createElement("div");
          fb.className = "ambient fallback-bg";
          amb.replaceWith(fb);
        }
      });
    }
    return el;
  }

  function appendUntil(target) {
    target = Math.min(target, order.length);
    while (renderedTo < target) {
      feed.insertBefore(slideNode(renderedTo), bottomSpacer);
      renderedTo++;
    }
    updateSpacers();
  }

  function updateSpacers() {
    if (!topSpacer) return;
    topSpacer.style.height = (renderedFrom * slideH) + "px";
    bottomSpacer.style.height = ((order.length - renderedTo) * slideH) + "px";
  }

  function currentFromScroll() {
    if (!slideH) measure();
    const idx = Math.round(feed.scrollTop / slideH);
    return Math.max(0, Math.min(order.length - 1, idx));
  }

  function recycle() {
    if (!order.length) return;
    const cur = currentFromScroll();
    currentIndex = cur;
    const wantFrom = Math.max(0, cur - KEEP_BEHIND);
    const wantTo = Math.min(order.length, Math.max(renderedTo, cur + KEEP_AHEAD, INITIAL));
    if (wantFrom > renderedFrom) {
      const slides = [...feed.querySelectorAll(".slide")];
      for (const s of slides) {
        const i = Number(s.dataset.index);
        if (i < wantFrom) s.remove();
      }
      renderedFrom = wantFrom;
    }
    if (renderedTo < Math.min(order.length, cur + BATCH + 2) || renderedTo < wantTo) {
      appendUntil(Math.min(order.length, Math.max(renderedTo + BATCH, cur + KEEP_AHEAD)));
    }
    updateSpacers();
    preloadAround(cur);
  }

  function loadSynShard(sh) {
    if (synCache.has(sh)) return Promise.resolve(synCache.get(sh));
    if (synInflight.has(sh)) return synInflight.get(sh);
    const v = META && META.v ? "?v=" + encodeURIComponent(META.v) : "";
    const p = fetch("data/syn-" + String(sh).padStart(2, "0") + ".json" + v)
      .then((r) => { if (!r.ok) throw new Error("syn"); return r.json(); })
      .then((j) => { synCache.set(sh, j); synInflight.delete(sh); return j; })
      .catch((e) => { synInflight.delete(sh); throw e; });
    synInflight.set(sh, p);
    return p;
  }

  function synopsisOf(b) {
    return loadSynShard(b[12]).then((j) => j[b[0]] || b[11] || "Sinopsis tidak tersedia.").catch(() => b[11] || "Sinopsis tidak tersedia.");
  }

  function fillSlideSyn(slide) {
    if (!slide || slide.dataset.synLoaded === "1") return;
    const index = Number(slide.dataset.index);
    const b = BOOKS[order[index]];
    if (!b) return;
    slide.dataset.synLoaded = "1";
    synopsisOf(b).then((text) => {
      const p = slide.querySelector("[data-syn]");
      if (p) p.textContent = text;
    });
  }

  function preloadAround(cur) {
    for (let i = cur; i <= cur + 2; i++) {
      const slide = feed.querySelector('.slide[data-index="' + i + '"]');
      if (slide) fillSlideSyn(slide);
      else if (order[i] != null) synopsisOf(BOOKS[order[i]]);
    }
  }

  let io = null;
  function observeVisible() {
    if (io) io.disconnect();
    io = new IntersectionObserver((entries) => {
      entries.forEach((en) => {
        if (!en.isIntersecting) return;
        const slide = en.target;
        const idx = Number(slide.dataset.index);
        fillSlideSyn(slide);
        preloadAround(idx);
      });
    }, { root: feed, threshold: 0.55 });
    feed.querySelectorAll(".slide").forEach((s) => io.observe(s));
  }

  const mo = new MutationObserver(() => {
    if (!io) return;
    feed.querySelectorAll(".slide").forEach((s) => io.observe(s));
  });
  mo.observe(feed, { childList: true });

  function go(delta) {
    if (!order.length) return;
    const cur = currentFromScroll();
    const next = Math.max(0, Math.min(order.length - 1, cur + delta));
    if (next >= renderedTo - 1) appendUntil(Math.min(order.length, next + BATCH));
    feed.scrollTo({ top: next * slideH, behavior: "smooth" });
  }

  function toggleSave(id) {
    const i = saved.indexOf(id);
    if (i === -1) saved.unshift(id);
    else saved.splice(i, 1);
    persistSaved();
    feed.querySelectorAll('.slide[data-id="' + CSS.escape(id) + '"] [data-act="save"]').forEach((btn) => {
      btn.classList.toggle("is-saved", saved.includes(id));
    });
  }

  function bookById(id) { return BOOKS.find((b) => b[0] === id); }

  function openSheet(id) {
    closeSheets();
    $("sheet-backdrop").hidden = false;
    $(id).hidden = false;
  }
  function closeSheets() {
    $("sheet-backdrop").hidden = true;
    ["sheet-filter", "sheet-saved", "sheet-syn", "sheet-lib"].forEach((id) => { $(id).hidden = true; });
  }

  function openSyn(b) {
    const body = $("syn-body");
    const src = b[1] === 1 ? "JJWXC" : "52shuku";
    const cover = b[10]
      ? '<img src="' + esc(b[10]) + '" alt="" referrerpolicy="no-referrer" data-cover-id="' + esc(b[0]) + '">'
      : bookFallback(b);
    body.innerHTML =
      '<div class="syn-hero">' + cover +
        "<div><h3>" + esc(b[2]) + "</h3><p class=\"author\">" + esc(b[4] || "") + "</p>" +
        '<div class="pills"><span class="pill">' + src + "</span>" + (b[5] ? '<span class="pill">' + fmt(b[5]) + " hal.</span>" : "") + '<span class="pill">' + esc(statusName(b)) + "</span></div></div></div>" +
      chipsHtml(b) +
      '<p class="syn-full" id="syn-full">Memuat sinopsis…</p>';
    bindSheetCovers(body);
    $("syn-read").href = novelUrl(b);
    $("syn-copy").onclick = () => copyText(novelUrl(b));
    openSheet("sheet-syn");
    synopsisOf(b).then((text) => {
      const el = $("syn-full");
      if (el) el.textContent = text;
    });
  }

  function renderSaved() {
    const box = $("saved-list");
    if (!saved.length) {
      box.innerHTML = '<p class="author">Belum ada novel yang disimpan.</p>';
      return;
    }
    box.innerHTML = saved.map((id) => {
      const b = bookById(id);
      if (!b) return "";
      const img = b[10] ? '<img src="' + esc(b[10]) + '" alt="" referrerpolicy="no-referrer" data-cover-id="' + esc(b[0]) + '">' : bookFallback(b);
      return '<div class="saved-item" data-id="' + esc(id) + '">' + img +
        "<div><h3>" + esc(b[2]) + "</h3><p>" + esc(b[4] || "") + " · " + (b[1] === 1 ? "JJWXC" : "52shuku") + "</p></div>" +
        '<div class="saved-actions"><a href="' + esc(novelUrl(b)) + '" target="_blank" rel="noopener noreferrer">Buka</a><button type="button" data-unsave="' + esc(id) + '">Hapus</button></div></div>';
    }).join("");
    bindSheetCovers(box);
  }

  function paintTagPicker(q) {
    const query = (q || "").trim().toLowerCase();
    const tags = META.tags || [];
    const chosen = new Set(draft.tags);
    const items = [];
    for (let i = 0; i < tags.length; i++) {
      const name = tags[i][0];
      if (query && !name.toLowerCase().includes(query)) continue;
      items.push(i);
      if (items.length >= 40) break;
    }
    $("f-tags").innerHTML = items.map((i) => '<button type="button" data-tag="' + i + '" class="' + (chosen.has(i) ? "is-on" : "") + '">' + esc(tags[i][0]) + "</button>").join("");
    $("f-chosen").innerHTML = draft.tags.map((i) => '<button type="button" data-untag="' + i + '">' + esc(tags[i] ? tags[i][0] : "") + " ✕</button>").join("");
  }

  function syncDraftUI() {
    document.querySelectorAll("#f-src button").forEach((b) => b.classList.toggle("is-on", b.dataset.src === draft.src));
    document.querySelectorAll("#f-thick button").forEach((b) => b.classList.toggle("is-on", b.dataset.thick === draft.thick));
    document.querySelectorAll("#f-status button").forEach((b) => b.classList.toggle("is-on", b.dataset.status === draft.status));
    $("f-genre").value = draft.genre;
    paintTagPicker($("f-tag-q").value);
  }

  function openFilter() {
    draft = { src: filters.src, genre: filters.genre, thick: filters.thick, status: filters.status, tags: filters.tags.slice() };
    $("f-tag-q").value = "";
    syncDraftUI();
    openSheet("sheet-filter");
  }

  function applyDraft() {
    filters.src = draft.src;
    filters.genre = draft.genre;
    filters.thick = draft.thick;
    filters.status = draft.status;
    filters.tags = draft.tags.slice();
    feedKind = filters.src;
    syncTabs();
    syncDot();
    closeSheets();
    rebuildOrder();
  }

  function resetFilters() {
    filters.src = "all";
    filters.genre = "";
    filters.thick = "all";
    filters.status = "all";
    filters.tags = [];
    feedKind = "all";
    syncTabs();
    syncDot();
    rebuildOrder();
  }

  function bind() {
    document.querySelectorAll(".feed-tab").forEach((btn) => {
      btn.addEventListener("click", () => {
        feedKind = btn.getAttribute("data-feed");
        filters.src = feedKind;
        syncTabs();
        rebuildOrder();
      });
    });
    $("btn-filter").addEventListener("click", openFilter);
    $("btn-saved").addEventListener("click", () => { renderSaved(); $("import-box").hidden = true; openSheet("sheet-saved"); });
    $("btn-lib").addEventListener("click", () => openSheet("sheet-lib"));
    $("btn-theme").addEventListener("click", () => setTheme(theme() === "light" ? "dark" : "light"));
    $("sheet-backdrop").addEventListener("click", closeSheets);
    document.querySelectorAll("[data-close]").forEach((b) => b.addEventListener("click", closeSheets));
    $("btn-up").addEventListener("click", () => go(-1));
    $("btn-down").addEventListener("click", () => go(1));
    $("empty-reset").addEventListener("click", resetFilters);
    $("f-reset").addEventListener("click", () => {
      draft = { src: "all", genre: "", thick: "all", status: "all", tags: [] };
      syncDraftUI();
    });
    $("f-apply").addEventListener("click", applyDraft);
    $("f-src").addEventListener("click", (e) => {
      const b = e.target.closest("[data-src]");
      if (!b) return;
      draft.src = b.dataset.src;
      syncDraftUI();
    });
    $("f-thick").addEventListener("click", (e) => {
      const b = e.target.closest("[data-thick]");
      if (!b) return;
      draft.thick = b.dataset.thick;
      syncDraftUI();
    });
    $("f-status").addEventListener("click", (e) => {
      const b = e.target.closest("[data-status]");
      if (!b) return;
      draft.status = b.dataset.status;
      syncDraftUI();
    });
    $("f-genre").addEventListener("change", () => { draft.genre = $("f-genre").value; });
    $("f-tag-q").addEventListener("input", () => paintTagPicker($("f-tag-q").value));
    $("f-tags").addEventListener("click", (e) => {
      const b = e.target.closest("[data-tag]");
      if (!b) return;
      const i = Number(b.dataset.tag);
      const at = draft.tags.indexOf(i);
      if (at === -1) draft.tags.push(i);
      else draft.tags.splice(at, 1);
      paintTagPicker($("f-tag-q").value);
    });
    $("f-chosen").addEventListener("click", (e) => {
      const b = e.target.closest("[data-untag]");
      if (!b) return;
      draft.tags = draft.tags.filter((x) => x !== Number(b.dataset.untag));
      paintTagPicker($("f-tag-q").value);
    });
    $("saved-list").addEventListener("click", (e) => {
      const b = e.target.closest("[data-unsave]");
      if (!b) return;
      toggleSave(b.getAttribute("data-unsave"));
      renderSaved();
    });
    $("btn-export").addEventListener("click", async () => {
      const text = JSON.stringify(saved);
      try { await navigator.clipboard.writeText(text); toast("Backup disalin"); }
      catch { toast("Backup disalin"); }
    });
    $("btn-import").addEventListener("click", () => { $("import-box").hidden = !$("import-box").hidden; });
    $("import-go").addEventListener("click", () => {
      try {
        const v = JSON.parse($("import-text").value);
        if (!Array.isArray(v)) throw new Error("bad");
        const ids = new Set(BOOKS.map((b) => b[0]));
        v.forEach((id) => { if (typeof id === "string" && ids.has(id) && !saved.includes(id)) saved.push(id); });
        persistSaved();
        renderSaved();
        toast("Backup diimpor");
      } catch { toast("Backup tidak valid"); }
    });

    feed.addEventListener("click", (e) => {
      const slide = e.target.closest(".slide");
      if (!slide) return;
      const b = BOOKS[order[Number(slide.dataset.index)]];
      if (!b) return;
      if (e.target.closest("[data-more]") || e.target.closest('[data-act="syn"]')) { openSyn(b); return; }
      const act = e.target.closest("[data-act]");
      if (!act) return;
      const kind = act.getAttribute("data-act");
      if (kind === "save") toggleSave(b[0]);
      if (kind === "copy") copyText(novelUrl(b));
      if (kind === "read") window.open(novelUrl(b), "_blank", "noopener");
      if (kind === "rand") rebuildOrder();
    });

    let scrollTick = false;
    feed.addEventListener("scroll", () => {
      if (scrollTick) return;
      scrollTick = true;
      requestAnimationFrame(() => {
        scrollTick = false;
        recycle();
      });
    }, { passive: true });

    window.addEventListener("keydown", (e) => {
      const tag = (e.target && e.target.tagName) || "";
      if (tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT") return;
      if (e.key === "ArrowDown" || e.key === " ") { e.preventDefault(); go(1); }
      if (e.key === "ArrowUp") { e.preventDefault(); go(-1); }
      if (e.key === "Escape") closeSheets();
    });

    window.addEventListener("resize", () => {
      const cur = currentFromScroll();
      measure();
      updateSpacers();
      feed.querySelectorAll(".slide").forEach((s) => { s.style.height = slideH + "px"; });
      feed.scrollTop = cur * slideH;
    });
  }

  function fillGenres() {
    const sel = $("f-genre");
    (META.genres || []).forEach((g, i) => {
      const o = document.createElement("option");
      o.value = String(i);
      o.textContent = g[0];
      sel.appendChild(o);
    });
  }

  function fillLib() {
    $("lib-list").innerHTML = LIBS.map(([name, url]) => {
      const cur = name === "Baihe Scroll" ? ' aria-current="page"' : "";
      return '<a href="' + url + '"' + cur + "><span>" + name + "</span><span>↗</span></a>";
    }).join("");
  }

  async function boot() {
    setTheme(theme());
    persistSaved();
    fillLib();
    bind();
    META = await fetch("data/meta.json").then((r) => r.json());
    const chunks = await Promise.all((META.chunks || []).map((c) => fetch(c + (META.v ? "?v=" + encodeURIComponent(META.v) : "")).then((r) => r.json())));
    BOOKS = chunks.flat();
    fillGenres();
    loading.hidden = true;
    rebuildOrder();
  }

  boot().catch((err) => {
    loading.textContent = "Gagal memuat data novel.";
    console.error(err);
  });
})();
