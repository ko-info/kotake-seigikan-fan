
/* =====================================
   KOTAKE SEIGIKAN FAN INFORMATION
   SCHEDULE CALENDAR
===================================== */

let calendarState = {
  view: "month",
  cursor: new Date(),
  selected: formatDate(new Date())
};

// 日付を安全に YYYY-MM-DD に統一
function calendarDateKey(value) {
  if (!value) return "";

  if (value instanceof Date) {
    if (Number.isNaN(value.getTime())) return "";
    return formatDate(value);
  }

  const text = String(value).trim();

  const match = text.match(/^(\d{4})[-/](\d{1,2})[-/](\d{1,2})/);

  if (match) {
    return [
      match[1],
      String(match[2]).padStart(2, "0"),
      String(match[3]).padStart(2, "0")
    ].join("-");
  }

  const date = new Date(text);

  if (Number.isNaN(date.getTime())) return "";

  return formatDate(date);
}

// YYYY-MM-DD から Date を作る
function calendarParseDate(value) {
  const parts = value.split("-").map(Number);
  return new Date(parts[0], parts[1] - 1, parts[2]);
}

// 日付を加算
function calendarAddDays(date, amount) {
  const result = new Date(date);
  result.setDate(result.getDate() + amount);
  return result;
}

// 日付表示
function calendarDisplayDate(value) {
  const date = calendarParseDate(value);
  const weekdays = ["日", "月", "火", "水", "木", "金", "土"];

  return `${date.getFullYear()}年${date.getMonth() + 1}月${date.getDate()}日（${weekdays[date.getDay()]}）`;
}

// 選択中カテゴリーを取得
function calendarGetCategory() {
  const select = document.getElementById("schedule-category");
  return select ? select.value : "all";
}

// 表示対象の出演情報を取得
function calendarGetEvents() {
  const category = calendarGetCategory();

  return (siteData.schedule || [])
    .filter(item => {
      const date = calendarDateKey(item.date);
      const categoryMatch =
        category === "all" || item.category === category;

      return date && categoryMatch;
    })
    .sort((a, b) => {
      const dateCompare = calendarDateKey(a.date)
        .localeCompare(calendarDateKey(b.date));

      if (dateCompare !== 0) return dateCompare;

      return String(a.time || "").localeCompare(String(b.time || ""));
    });
}

// 指定日の出演情報
function calendarEventsOn(date) {
  return calendarGetEvents().filter(item =>
    calendarDateKey(item.date) === date
  );
}

// 月の見出し
function calendarRenderHeading() {
  const heading = document.getElementById("calendar-heading");
  if (!heading) return;

  const date = calendarState.cursor;

  heading.textContent =
    `${date.getFullYear()}年${date.getMonth() + 1}月`;
}

// カレンダー描画
function renderCalendar() {
  const grid = document.getElementById("calendar-grid");
  if (!grid) return;

  calendarRenderHeading();

  const cursor = calendarState.cursor;
  const events = calendarGetEvents();

  let startDate;

  if (calendarState.view === "month") {
    const firstDay = new Date(
      cursor.getFullYear(),
      cursor.getMonth(),
      1
    );

    startDate = calendarAddDays(firstDay, -firstDay.getDay());
  } else {
    const selectedDate = calendarParseDate(calendarState.selected);
    startDate = calendarAddDays(
      selectedDate,
      -selectedDate.getDay()
    );
  }

  const dayCount = calendarState.view === "month" ? 42 : 7;
  const today = formatDate(new Date());

  let html = "";

  for (let i = 0; i < dayCount; i++) {
    const date = calendarAddDays(startDate, i);
    const key = formatDate(date);

    const dayEvents = events.filter(item =>
      calendarDateKey(item.date) === key
    );

    const isToday = key === today;
    const isSelected = key === calendarState.selected;
    const isOtherMonth =
      calendarState.view === "month" &&
      date.getMonth() !== cursor.getMonth();

    const classes = [
      "calendar-day",
      isToday ? "is-today" : "",
      isSelected ? "is-selected" : "",
      isOtherMonth ? "is-other-month" : "",
      dayEvents.length ? "has-events" : ""
    ].filter(Boolean).join(" ");

    const eventLabels = dayEvents.slice(0, 2).map(item => `
      <span class="calendar-event-label">
        ${escapeHTML(item.title || "出演情報")}
      </span>
    `).join("");

    const moreLabel = dayEvents.length > 2
      ? `<span class="calendar-more">+${dayEvents.length - 2}件</span>`
      : "";

    html += `
      <button
        type="button"
        class="${classes}"
        data-calendar-date="${key}"
        aria-label="${calendarDisplayDate(key)}、出演予定${dayEvents.length}件"
        aria-pressed="${isSelected}"
      >
        <span class="calendar-day-number">${date.getDate()}</span>

        ${dayEvents.length
          ? `<span class="calendar-event-dot"></span>`
          : ""}

        <span class="calendar-event-labels">
          ${eventLabels}
          ${moreLabel}
        </span>
      </button>
    `;
  }

  grid.innerHTML = html;

  grid.querySelectorAll("[data-calendar-date]").forEach(button => {
    button.addEventListener("click", () => {
      calendarSelectDate(button.dataset.calendarDate, true);
    });
  });

  calendarUpdateViewButtons();
}

// 月・週の切り替え
function calendarUpdateViewButtons() {
  document.querySelectorAll("[data-calendar-view]").forEach(button => {
    button.classList.toggle(
      "is-active",
      button.dataset.calendarView === calendarState.view
    );
  });
}

// 選択した日の予定を下に表示
function calendarRenderSelectedDate() {
  const title = document.getElementById("selected-date-title");
  const list = document.getElementById("selected-date-events");

  if (!title || !list) return;

  title.textContent = calendarDisplayDate(calendarState.selected);

  const events = calendarEventsOn(calendarState.selected);

  list.innerHTML = events.length
    ? events.map(eventCard).join("")
    : emptyMessage("この日の出演予定はありません。");
}

// ポップアップを開く
function calendarOpenModal() {
  const modal = document.getElementById("calendar-modal");
  const title = document.getElementById("calendar-modal-title");
  const list = document.getElementById("calendar-modal-events");

  if (!modal || !title || !list) return;

  const events = calendarEventsOn(calendarState.selected);

  title.textContent = calendarDisplayDate(calendarState.selected);

  list.innerHTML = events.length
    ? events.map(eventCard).join("")
    : emptyMessage("この日の出演予定はありません。");

  modal.classList.add("is-open");
  modal.setAttribute("aria-hidden", "false");

  document.body.classList.add("calendar-modal-open");
}

// ポップアップを閉じる
function calendarCloseModal() {
  const modal = document.getElementById("calendar-modal");
  if (!modal) return;

  modal.classList.remove("is-open");
  modal.setAttribute("aria-hidden", "true");

  document.body.classList.remove("calendar-modal-open");
}

// 日付選択
function calendarSelectDate(date, openPopup = false) {
  calendarState.selected = date;
  calendarState.cursor = calendarParseDate(date);

  renderCalendar();
  calendarRenderSelectedDate();

  if (openPopup) {
    calendarOpenModal();
  }
}

// 前・次へ移動
function calendarMove(amount) {
  if (calendarState.view === "month") {
    const current = calendarState.cursor;

    calendarState.cursor = new Date(
      current.getFullYear(),
      current.getMonth() + amount,
      1
    );
  } else {
    const selected = calendarParseDate(calendarState.selected);
    const moved = calendarAddDays(selected, amount * 7);

    calendarState.selected = formatDate(moved);
    calendarState.cursor = moved;
  }

  renderCalendar();
  calendarRenderSelectedDate();
}

// 今日に戻る
function calendarGoToday() {
  const today = new Date();

  calendarState.cursor = today;
  calendarState.selected = formatDate(today);

  renderCalendar();
  calendarRenderSelectedDate();
}

// イベント設定
function calendarSetup() {
  const prev = document.getElementById("calendar-prev");
  const next = document.getElementById("calendar-next");
  const today = document.getElementById("calendar-today");
  const close = document.getElementById("calendar-modal-close");
  const modal = document.getElementById("calendar-modal");
  const category = document.getElementById("schedule-category");

  if (prev) {
    prev.addEventListener("click", () => calendarMove(-1));
  }

  if (next) {
    next.addEventListener("click", () => calendarMove(1));
  }

  if (today) {
    today.addEventListener("click", calendarGoToday);
  }

  document.querySelectorAll("[data-calendar-view]").forEach(button => {
    button.addEventListener("click", () => {
      calendarState.view = button.dataset.calendarView;
      renderCalendar();
    });
  });

  if (close) {
    close.addEventListener("click", calendarCloseModal);
  }

  if (modal) {
    modal.querySelectorAll("[data-calendar-close]").forEach(element => {
      element.addEventListener("click", calendarCloseModal);
    });
  }

  if (category) {
    category.addEventListener("change", () => {
      renderCalendar();
      calendarRenderSelectedDate();
    });
  }

  document.addEventListener("keydown", event => {
    if (event.key === "Escape") {
      calendarCloseModal();
    }
  });

  renderCalendar();
  calendarRenderSelectedDate();

  // 既存の出演情報一覧が更新されたらカレンダーも更新
  const scheduleList = document.getElementById("schedule-list");

  if (scheduleList) {
    const observer = new MutationObserver(() => {
      renderCalendar();
      calendarRenderSelectedDate();
    });

    observer.observe(scheduleList, {
      childList: true,
      subtree: true
    });
  }
}

// 起動
document.addEventListener("DOMContentLoaded", calendarSetup);
