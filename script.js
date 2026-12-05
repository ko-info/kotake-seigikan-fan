
/* =====================================
   KOTAKE SEIGIKAN FAN INFORMATION
   Google Sheets CSV連携
===================================== */

// Googleスプレッドシートの各タブ
const CSV_URLS = {
  schedule: "https://docs.google.com/spreadsheets/d/e/2PACX-1vTSf3y8jxxemEA1sE0IF4lufXxrzfCHSiF56K1vFHCS0rLcZKx4Uj802sh-CL-ReCiIOoUIhDUTJs_T/pub?gid=0&single=true&output=csv",

  youtube: "https://docs.google.com/spreadsheets/d/e/2PACX-1vTSf3y8jxxemEA1sE0IF4lufXxrzfCHSiF56K1vFHCS0rLcZKx4Uj802sh-CL-ReCiIOoUIhDUTJs_T/pub?gid=1481615650&single=true&output=csv",

  radioEpisodes: "https://docs.google.com/spreadsheets/d/e/2PACX-1vTSf3y8jxxemEA1sE0IF4lufXxrzfCHSiF56K1vFHCS0rLcZKx4Uj802sh-CL-ReCiIOoUIhDUTJs_T/pub?gid=1702046273&single=true&output=csv",

  radioLinks: "https://docs.google.com/spreadsheets/d/e/2PACX-1vTSf3y8jxxemEA1sE0IF4lufXxrzfCHSiF56K1vFHCS0rLcZKx4Uj802sh-CL-ReCiIOoUIhDUTJs_T/pub?gid=755897056&single=true&output=csv",

  information: "https://docs.google.com/spreadsheets/d/e/2PACX-1vTSf3y8jxxemEA1sE0IF4lufXxrzfCHSiF56K1vFHCS0rLcZKx4Uj802sh-CL-ReCiIOoUIhDUTJs_T/pub?gid=1933317422&single=true&output=csv"
};


// データ保存場所
let siteData = {
  schedule: [],
  youtube: [],
  radioEpisodes: [],
  radioLinks: [],
  information: []
};


// 日付を YYYY-MM-DD に統一
function formatDate(date) {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, "0");
  const d = String(date.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}


// 日付データを整える
function normalizeDate(value) {
  if (!value) return "";

  const text = String(value).trim();

  // YYYY-MM-DD または YYYY/MM/DD
  const ymd = text.match(/^(\d{4})[-/](\d{1,2})[-/](\d{1,2})$/);

  if (ymd) {
    return `${ymd[1]}-${String(ymd[2]).padStart(2, "0")}-${String(ymd[3]).padStart(2, "0")}`;
  }

  // M/D/YYYY または MM/DD/YYYY
  const mdy = text.match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})$/);

  if (mdy) {
    return `${mdy[3]}-${String(mdy[1]).padStart(2, "0")}-${String(mdy[2]).padStart(2, "0")}`;
  }

  return text;
}


// 日付表示
function displayDate(dateString) {
  if (!dateString) return "";

  const normalized = normalizeDate(dateString);
  const date = new Date(normalized + "T00:00:00");

  if (Number.isNaN(date.getTime())) return dateString;

  const weekdays = ["日", "月", "火", "水", "木", "金", "土"];

  return `${date.getFullYear()}年${date.getMonth() + 1}月${date.getDate()}日（${weekdays[date.getDay()]}）`;
}


// HTMLエスケープ
function escapeHTML(value) {
  return String(value ?? "").replace(/[&<>"']/g, char => ({
    "&": "&amp;",
    "<": "&lt;",
    ">": "&gt;",
    '"': "&quot;",
    "'": "&#039;"
  })[char]);
}


// URLの安全確認
function safeURL(value) {
  try {
    const url = new URL(value);

    if (url.protocol === "https:" || url.protocol === "http:") {
      return url.href;
    }
  } catch (error) {}

  return "";
}


// 空表示
function emptyMessage(message) {
  return `<p class="empty-message">${escapeHTML(message)}</p>`;
}


// 共通リンク
function linkHTML(url, label = "詳細を見る") {
  const safe = safeURL(url);

  if (!safe) return "";

  return `<p><a href="${escapeHTML(safe)}" target="_blank" rel="noopener">${escapeHTML(label)} →</a></p>`;
}


// 出演情報カード
function eventCard(event) {
  return `
    <article class="event-card">
      <div class="event-date">
        ${escapeHTML(displayDate(event.date))}
        ${event.time ? `<br>${escapeHTML(event.time)}` : ""}
      </div>

      <div class="event-info">
        <span class="category-label">${escapeHTML(event.category || "その他")}</span>

        <h3>${escapeHTML(event.title || event.program || "出演情報")}</h3>

        ${event.place ? `<p>${escapeHTML(event.place)}</p>` : ""}

        ${event.detail ? `<p>${escapeHTML(event.detail)}</p>` : ""}

        ${linkHTML(event.url)}
      </div>
    </article>
  `;
}


// コンテンツカード
function contentCard(item, dateLabel = "") {
  return `
    <article class="content-card">
      ${dateLabel ? `<p>${escapeHTML(displayDate(dateLabel))}</p>` : ""}

      <h3>${escapeHTML(item.title || "タイトル未設定")}</h3>

      ${item.description ? `<p>${escapeHTML(item.description)}</p>` : ""}

      ${linkHTML(item.url, item.linkLabel || "視聴・詳細はこちら")}
    </article>
  `;
}


// 配信リンクカード
function platformCard(item) {
  const url = safeURL(item.url);

  return `
    <article class="platform-card">
      <h3>${escapeHTML(item.name || "リンク")}</h3>

      ${item.description ? `<p>${escapeHTML(item.description)}</p>` : ""}

      ${url ? `<a href="${escapeHTML(url)}" target="_blank" rel="noopener">公式ページを開く →</a>` : ""}
    </article>
  `;
}


// =====================================
// CSV読み込み
// =====================================

// CSVを正しく読み取る
// カンマや改行を含む文章にも対応
function parseCSV(text) {
  const rows = [];
  let row = [];
  let value = "";
  let inQuotes = false;

  for (let i = 0; i < text.length; i++) {
    const char = text[i];
    const next = text[i + 1];

    if (char === '"') {
      if (inQuotes && next === '"') {
        value += '"';
        i++;
      } else {
        inQuotes = !inQuotes;
      }
    } else if (char === "," && !inQuotes) {
      row.push(value);
      value = "";
    } else if ((char === "\n" || char === "\r") && !inQuotes) {
      if (char === "\r" && next === "\n") {
        i++;
      }

      row.push(value);

      if (row.some(cell => cell.trim() !== "")) {
        rows.push(row);
      }

      row = [];
      value = "";
    } else {
      value += char;
    }
  }

  row.push(value);

  if (row.some(cell => cell.trim() !== "")) {
    rows.push(row);
  }

  if (!rows.length) return [];

  // 見出し行
  const headers = rows[0].map(header =>
    header.replace(/^\uFEFF/, "").trim()
  );

  // データ行をオブジェクトに変換
  return rows.slice(1).map(cells => {
    const item = {};

    headers.forEach((header, index) => {
      item[header] = (cells[index] ?? "").trim();
    });

    if (item.date) {
      item.date = normalizeDate(item.date);
    }

    return item;
  });
}


// CSVを取得
async function fetchCSV(url) {
  const response = await fetch(url, {
    cache: "no-store"
  });

  if (!response.ok) {
    throw new Error("CSVの取得に失敗しました: " + response.status);
  }

  const text = await response.text();

  return parseCSV(text);
}


// 5つのCSVをまとめて取得
async function loadData() {
  try {
    const [
      schedule,
      youtube,
      radioEpisodes,
      radioLinks,
      information
    ] = await Promise.all([
      fetchCSV(CSV_URLS.schedule),
      fetchCSV(CSV_URLS.youtube),
      fetchCSV(CSV_URLS.radioEpisodes),
      fetchCSV(CSV_URLS.radioLinks),
      fetchCSV(CSV_URLS.information)
    ]);

    siteData = {
      schedule,
      youtube,
      radioEpisodes,
      radioLinks,
      information
    };

    console.log("Google Sheets 読み込み完了", siteData);

    renderAll();

  } catch (error) {
    console.error("Google Sheets 読み込みエラー:", error);

    showErrorMessage();
  }
}


// =====================================
// 今日・明日
// =====================================

function setupDateLabels() {
  const today = new Date();

  const tomorrow = new Date();
  tomorrow.setDate(today.getDate() + 1);

  const todayLabel = document.getElementById("today-date");
  const tomorrowLabel = document.getElementById("tomorrow-date");

  if (todayLabel) {
    todayLabel.textContent = displayDate(formatDate(today));
  }

  if (tomorrowLabel) {
    tomorrowLabel.textContent = displayDate(formatDate(tomorrow));
  }
}


function renderTodayTomorrow() {
  const today = formatDate(new Date());

  const tomorrowDate = new Date();
  tomorrowDate.setDate(tomorrowDate.getDate() + 1);

  const tomorrow = formatDate(tomorrowDate);

  const todayEvents = siteData.schedule.filter(item =>
    item.date === today
  );

  const tomorrowEvents = siteData.schedule.filter(item =>
    item.date === tomorrow
  );

  const todayElement = document.getElementById("today-list");
  const tomorrowElement = document.getElementById("tomorrow-list");

  if (todayElement) {
    todayElement.innerHTML = todayEvents.length
      ? todayEvents.map(eventCard).join("")
      : emptyMessage("今日の出演予定はありません。");
  }

  if (tomorrowElement) {
    tomorrowElement.innerHTML = tomorrowEvents.length
      ? tomorrowEvents.map(eventCard).join("")
      : emptyMessage("明日の出演予定はありません。");
  }
}


// =====================================
// YouTube
// =====================================

function renderYouTube() {
  const latest = document.getElementById("youtube-latest");
  const guest = document.getElementById("youtube-guest");

  const latestItems = siteData.youtube.filter(item =>
    String(item.type).toLowerCase() === "latest" ||
    item.type === "最新動画"
  );

  const guestItems = siteData.youtube.filter(item =>
    String(item.type).toLowerCase() === "guest" ||
    item.type === "ゲスト出演"
  );

  if (latest) {
    latest.innerHTML = latestItems.length
      ? latestItems.slice(0, 3).map(item =>
          contentCard(item, item.date)
        ).join("")
      : emptyMessage("最新動画はまだ登録されていません。");
  }

  if (guest) {
    guest.innerHTML = guestItems.length
      ? guestItems.slice(0, 3).map(item =>
          contentCard(item, item.date)
        ).join("")
      : emptyMessage("ゲスト出演動画はまだ登録されていません。");
  }
}


// =====================================
// スケジュール
// =====================================

function renderSchedule() {
  const list = document.getElementById("schedule-list");
  const preview = document.getElementById("schedule-preview");
  const category = document.getElementById("schedule-category");

  const today = formatDate(new Date());

  const events = [...siteData.schedule].sort((a, b) =>
    String(a.date).localeCompare(String(b.date))
  );

  if (list) {
    const selected = category ? category.value : "all";

    const filtered = events.filter(item =>
      item.date >= today &&
      (selected === "all" || item.category === selected)
    );

    list.innerHTML = filtered.length
      ? filtered.map(eventCard).join("")
      : emptyMessage("該当する出演情報はありません。");
  }

  if (preview) {
    const upcoming = events
      .filter(item => item.date >= today)
      .slice(0, 3);

    preview.innerHTML = upcoming.length
      ? upcoming.map(eventCard).join("")
      : emptyMessage("現在、掲載中の出演予定はありません。");
  }
}


// =====================================
// ラジオ
// =====================================

function renderRadio() {
  const episodes = document.getElementById("radio-episodes");
  const platforms = document.getElementById("radio-platforms");
  const official = document.getElementById("radio-official-links");
  const preview = document.getElementById("radio-preview");

  const sorted = [...siteData.radioEpisodes].sort((a, b) =>
    String(b.date).localeCompare(String(a.date))
  );

  if (episodes) {
    episodes.innerHTML = sorted.length
      ? sorted.map(item =>
          contentCard(item, item.date)
        ).join("")
      : emptyMessage("エピソード情報はまだ登録されていません。");
  }

  if (preview) {
    preview.innerHTML = sorted.length
      ? contentCard(sorted[0], sorted[0].date)
      : emptyMessage("ラジオ情報はまだ登録されていません。");
  }

  const platformItems = siteData.radioLinks.filter(item =>
    String(item.type).toLowerCase() === "platform" ||
    item.type === "配信サービス"
  );

  const officialItems = siteData.radioLinks.filter(item =>
    String(item.type).toLowerCase() === "official" ||
    item.type === "公式リンク"
  );

  if (platforms) {
    platforms.innerHTML = platformItems.length
      ? platformItems.map(platformCard).join("")
      : emptyMessage("配信サービスはまだ登録されていません。");
  }

  if (official) {
    official.innerHTML = officialItems.length
      ? officialItems.map(platformCard).join("")
      : emptyMessage("公式リンクはまだ登録されていません。");
  }
}


// =====================================
// お知らせ
// =====================================

function renderInformation() {
  const list = document.getElementById("information-list");
  const preview = document.getElementById("information-preview");

  const items = [...siteData.information].sort((a, b) =>
    String(b.date).localeCompare(String(a.date))
  );

  if (list) {
    list.innerHTML = items.length
      ? items.map(item => `
          <article class="content-card">
            <p>${escapeHTML(displayDate(item.date || ""))}</p>
            <h3>${escapeHTML(item.title || "")}</h3>
            <p>${escapeHTML(item.body || item.description || "")}</p>
            ${linkHTML(item.url)}
          </article>
        `).join("")
      : emptyMessage("現在、お知らせはありません。");
  }

  if (preview) {
    preview.innerHTML = items.length
      ? items.slice(0, 2).map(item => `
          <article class="content-card">
            <p>${escapeHTML(displayDate(item.date || ""))}</p>
            <h3>${escapeHTML(item.title || "")}</h3>
            <p>${escapeHTML(item.body || item.description || "")}</p>
          </article>
        `).join("")
      : emptyMessage("現在、お知らせはありません。");
  }
}


// =====================================
// 全データ描画
// =====================================

function renderAll() {
  setupDateLabels();
  renderTodayTomorrow();
  renderYouTube();
  renderSchedule();
  renderRadio();
  renderInformation();
}


// 通信エラー時
function showErrorMessage() {
  document.querySelectorAll(".loading-message").forEach(element => {
    element.textContent =
      "情報を取得できませんでした。時間をおいて再度ご確認ください。";
  });
}


// =====================================
// カテゴリー切り替え
// =====================================

function setupFilters() {
  const category = document.getElementById("schedule-category");

  if (category) {
    category.addEventListener("change", renderSchedule);
  }
}


// =====================================
// スマホメニュー
// =====================================

function setupMenu() {
  const button = document.getElementById("menu-toggle");
  const nav = document.getElementById("global-nav");

  if (!button || !nav) return;

  button.addEventListener("click", () => {
    const opened = nav.classList.toggle("is-open");

    button.setAttribute("aria-expanded", String(opened));
  });

  nav.querySelectorAll("a").forEach(link => {
    link.addEventListener("click", () => {
      nav.classList.remove("is-open");
      button.setAttribute("aria-expanded", "false");
    });
  });

  document.addEventListener("click", event => {
    if (!nav.contains(event.target) && !button.contains(event.target)) {
      nav.classList.remove("is-open");
      button.setAttribute("aria-expanded", "false");
    }
  });
}


// =====================================
// 起動
// =====================================

document.addEventListener("DOMContentLoaded", () => {
  setupMenu();
  setupFilters();
  setupDateLabels();
  loadData();
});
