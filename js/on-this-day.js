(() => {
  const section = document.querySelector("[data-on-this-day]");
  if (!section) return;
  const list = section.querySelector("[data-on-this-day-list]");
  const status = section.querySelector("[data-on-this-day-status]");
  if (status) status.hidden = false;
  const localClock = new Intl.DateTimeFormat("en-CA", {
    timeZone: "America/Moncton", year: "numeric", month: "2-digit", day: "2-digit"
  });
  const calendarLocale = document.documentElement.lang || "zh-CN";
  const calendarLabel = new Intl.DateTimeFormat(calendarLocale, {
    month: "long", day: "numeric", timeZone: "UTC"
  });
  const dayKey = (month, day) => String(month).padStart(2, "0") + "-" + String(day).padStart(2, "0");
  const monthLength = month => new Date(Date.UTC(2000, month, 0)).getUTCDate();
  const referenceDate = (month, day) => new Date(Date.UTC(2000, month - 1, day));
  const parseDay = value => {
    const match = /^(0[1-9]|1[0-2])-(0[1-9]|[12][0-9]|3[01])$/.exec(value || "");
    if (!match) return null;
    const month = Number(match[1]), day = Number(match[2]);
    return day <= monthLength(month) ? {month, day} : null;
  };
  const localToday = () => {
    const parts = Object.fromEntries(localClock.formatToParts(new Date()).map(({type, value}) => [type, value]));
    return {month: Number(parts.month), day: Number(parts.day), year: Number(parts.year)};
  };
  const publishedLinks = (index, month, day, currentYear) =>
    (index[dayKey(month, day)] || []).filter(entry => Number(entry.date.slice(0, 4)) < currentYear);

  function articleURL(value) {
    try {
      const url = new URL(value, location.href);
      return url.origin === location.origin ? url : null;
    } catch { return null; }
  }

  function coverURL(value) {
    if (!value) return null;
    try {
      const url = new URL(value, location.href);
      return url.protocol === "https:" || url.origin === location.origin ? url : null;
    } catch { return null; }
  }

  function renderEntries(entries) {
    const fragment = document.createDocumentFragment();
    for (const entry of entries) {
      const href = articleURL(entry.url);
      if (!href) continue;
      const item = document.createElement("li");
      const link = document.createElement("a");
      link.className = "on-this-day-card";
      link.href = href;
      const cover = coverURL(entry.cover);
      if (cover) {
        const image = document.createElement("img");
        image.src = cover;
        image.alt = "";
        image.loading = "lazy";
        image.decoding = "async";
        image.referrerPolicy = "no-referrer";
        image.addEventListener("error", () => image.remove(), {once:true});
        link.append(image);
      }
      const text = document.createElement("div");
      const eyebrow = document.createElement("span");
      eyebrow.className = "on-this-day-meta";
      const time = document.createElement("time");
      time.dateTime = entry.date;
      time.textContent = entry.date.slice(0, 4);
      eyebrow.append(time, " · ", entry.kind === "moment" ? "Moment" : section.dataset.postLabel);
      const title = document.createElement("strong");
      title.textContent = entry.title;
      text.append(eyebrow, title);
      if (entry.summary) {
        const summary = document.createElement("p");
        summary.textContent = entry.summary;
        text.append(summary);
      }
      link.append(text);
      item.append(link);
      fragment.append(item);
    }
    list.replaceChildren(fragment);
  }

  function showHome(index) {
    const archive = section.querySelector("[data-on-this-day-archive]");
    const limit = Math.max(1, Math.min(10, Number(section.dataset.limit) || 3));
    let renderedDay;
    const refresh = () => {
      const {year, month, day} = localToday();
      const key = dayKey(month, day);
      if (renderedDay === year + "-" + key) return;
      renderedDay = year + "-" + key;
      renderEntries(publishedLinks(index, month, day, year).slice(0, limit));
      section.hidden = list.childElementCount === 0;
      const url = new URL(archive.href);
      url.searchParams.set("date", key);
      archive.href = url;
    };
    refresh();
    document.addEventListener("visibilitychange", () => { if (!document.hidden) refresh(); });
    window.setInterval(refresh, 60000);
  }

  function showArchive(index) {
    const form = section.querySelector("[data-on-this-day-controls]");
    const monthSelect = section.querySelector("[data-on-this-day-month]");
    const daySelect = section.querySelector("[data-on-this-day-day]");
    const heading = section.querySelector("[data-on-this-day-selected]");
    let selected;
    const refresh = ({month, day}, remember = false) => {
      selected = {month, day};
      monthSelect.value = month;
      for (const option of daySelect.options) option.disabled = Number(option.value) > monthLength(month);
      daySelect.value = day;
      heading.textContent = calendarLabel.format(referenceDate(month, day));
      heading.hidden = false;
      renderEntries(publishedLinks(index, month, day, localToday().year));
      status.textContent = list.childElementCount ? "" : "这一天没有往年的文章或 Moments。";
      if (remember) {
        const url = new URL(location.href);
        url.searchParams.set("date", dayKey(month, day));
        if (url.href !== location.href) history.pushState(null, "", url);
      }
    };
    const fromLocation = () => refresh(parseDay(new URL(location.href).searchParams.get("date")) || localToday());
    const fromForm = () => {
      const month = Number(monthSelect.value);
      const day = Math.min(monthLength(month), Number(daySelect.value));
      refresh({month, day}, true);
    };
    form.addEventListener("submit", event => { event.preventDefault(); fromForm(); });
    monthSelect.addEventListener("change", fromForm);
    daySelect.addEventListener("change", fromForm);
    form.querySelector("[data-on-this-day-today]").addEventListener("click", () => refresh(localToday(), true));
    for (const button of form.querySelectorAll("[data-on-this-day-shift]")) {
      button.addEventListener("click", () => {
        const shifted = referenceDate(selected.month, selected.day + Number(button.dataset.onThisDayShift));
        refresh({month: shifted.getUTCMonth() + 1, day: shifted.getUTCDate()}, true);
      });
    }
    window.addEventListener("popstate", fromLocation);
    fromLocation();
    form.hidden = false;
  }

  fetch(section.dataset.index, {credentials:"same-origin"})
    .then(response => {
      if (!response.ok) throw new Error("Calendar unavailable");
      return response.json();
    })
    .then(index => section.dataset.onThisDay === "home" ? showHome(index) : showArchive(index))
    .catch(() => {
      if (status) status.textContent = "暂时无法加载历史记录。";
    });
})();
