(() => {
  "use strict";

  const calendar = document.getElementById("market-calendar");
  if (!calendar || typeof marketDates === "undefined") return;

  const disclosure = document.getElementById("market-disclosure");
  const monthTitle = document.getElementById("market-month");
  const table = document.getElementById("market-grid");
  const dayPanel = document.getElementById("market-day");
  const agenda = document.getElementById("market-agenda");
  const picker = document.getElementById("market-picker");
  const nextLabel = document.getElementById("market-next");
  const desktop = window.matchMedia("(min-width: 64rem)");
  const byDate = new Map();
  for (const market of marketDates) {
    for (const [date, start, end] of market.days) {
      if (!byDate.has(date)) byDate.set(date, []);
      byDate.get(date).push({ market, start, end });
    }
  }
  const bookedDates = [...byDate.keys()].sort();
  for (const stops of byDate.values()) stops.sort((a, b) => a.start.localeCompare(b.start));

  const localClock = new Intl.DateTimeFormat("en-US", {
    timeZone: "America/Chicago", year: "numeric", month: "2-digit", day: "2-digit",
    hour: "2-digit", minute: "2-digit", hourCycle: "h23",
  });
  function chicagoNow() {
    const parts = Object.fromEntries(localClock.formatToParts(new Date()).map(p => [p.type, p.value]));
    return { date: `${parts.year}-${parts.month}-${parts.day}`, time: `${parts.hour}:${parts.minute}` };
  }
  // Use UTC for arithmetic on printed calendar dates, independently of the visitor's time zone.
  const asDate = key => new Date(key + "T12:00:00Z");
  const keyOf = date => date.toISOString().slice(0, 10);
  function dayOffset(key, offset) {
    const date = asDate(key);
    date.setUTCDate(date.getUTCDate() + offset);
    return keyOf(date);
  }
  function monthOffset(key, offset) {
    const date = asDate(key.slice(0, 7) + "-01");
    date.setUTCMonth(date.getUTCMonth() + offset);
    return keyOf(date);
  }
  function element(tag, className, text) {
    const node = document.createElement(tag);
    if (className) node.className = className;
    if (text) node.textContent = text;
    return node;
  }

  let now = chicagoNow();
  let selected;
  let browsed = false;
  let format;
  let words;
  function setLanguage() {
    const spanish = document.documentElement.lang === "es";
    const locale = spanish ? "es-US" : "en-US";
    const formatter = options => new Intl.DateTimeFormat(locale, { ...options, timeZone: "UTC" });
    format = {
      month: formatter({ month: "long", year: "numeric" }),
      day: formatter({ weekday: "long", month: "long", day: "numeric" }),
      shortDay: formatter({ weekday: "short", month: "short", day: "numeric" }),
      weekday: formatter({ weekday: "short" }), fullWeekday: formatter({ weekday: "long" }),
      time: formatter({ hour: "numeric", minute: "2-digit" }),
      cities: new Intl.ListFormat(locale, { style: "short", type: "conjunction" }),
    };
    words = spanish ? {
      today: "Hoy", directions: "Cómo llegar", zone: "Horarios de Illinois (hora central).",
      emptyDay: "Sin mercados confirmados para este día.", emptyMonth: "Sin mercados confirmados para este mes.",
      noNext: "Próximas fechas por confirmar", next: "Próxima fecha",
    } : {
      today: "Today", directions: "Get directions", zone: "All times are Central.",
      emptyDay: "No confirmed market on this day.", emptyMonth: "No confirmed markets this month.",
      noNext: "New dates to be announced", next: "Next date",
    };
  }
  function remainingStops(date) {
    return byDate.get(date).filter(stop => date > now.date || (date === now.date && stop.end > now.time));
  }
  function nextDate() {
    return bookedDates.find(date => date >= now.date && remainingStops(date).length);
  }
  function datesInMonth(key) {
    return bookedDates.filter(date => date.slice(0, 7) === key.slice(0, 7));
  }
  function cities(stops) {
    return [...new Set(stops.map(stop => stop.market.city))];
  }
  function renderSummary() {
    const next = nextDate();
    nextLabel.textContent = next
      ? `${words.next} · ${format.shortDay.format(asDate(next))} · ${format.cities.format(cities(remainingStops(next)))}`
      : words.noNext;
  }
  function renderStop({ market, start, end }) {
    const stop = element("div", "market-stop");
    const clock = time => format.time.format(new Date("2000-01-01T" + time + ":00Z"));
    const hours = element("p", "market-time", `${clock(start)} – ${clock(end)}`);
    const address = element("p", "market-address");
    if (market.venue && market.venue !== market.name) address.append(market.venue, element("br"));
    address.append(market.address);
    const map = element("a", "text-link", words.directions);
    map.href = "https://www.google.com/maps/dir/?api=1&destination=" + encodeURIComponent(market.address);
    map.setAttribute("aria-label", `${words.directions} · ${market.name}, ${market.city}`);
    stop.append(element("h5", "", market.name), hours, address, map);
    return stop;
  }
  function dateContent(key) {
    const group = document.createDocumentFragment();
    const date = element("time", "", format.day.format(asDate(key)));
    date.dateTime = key;
    const heading = element("h4");
    heading.append(date);
    group.append(heading);
    for (const stop of byDate.get(key) || []) group.append(renderStop(stop));
    return group;
  }
  function renderDay() {
    dayPanel.replaceChildren(dateContent(selected));
    if (byDate.has(selected)) {
      dayPanel.append(element("p", "market-zone", words.zone));
    } else {
      dayPanel.append(element("p", "market-empty", datesInMonth(selected).length ? words.emptyDay : words.emptyMonth));
    }
  }
  function renderAgenda() {
    const dates = datesInMonth(selected);
    agenda.hidden = dates.length === 0;
    if (!dates.includes(selected)) dates.push(selected);
    dates.sort();
    picker.replaceChildren();
    for (const key of dates) {
      const names = format.cities.format(cities(byDate.get(key) || []));
      const label = [format.shortDay.format(asDate(key)), names].filter(Boolean).join(" · ");
      picker.add(new Option(label, key, false, key === selected));
    }
  }
  function dateButton(key, date) {
    const button = element("button", "market-date");
    button.type = "button";
    button.dataset.date = key;
    button.tabIndex = key === selected ? 0 : -1;
    button.setAttribute("aria-pressed", String(key === selected));
    const head = element("span", "market-date-head");
    head.append(element("span", "market-number", String(date.getUTCDate())));
    if (key === now.date) {
      button.setAttribute("aria-current", "date");
      head.append(element("span", "market-today", words.today));
    }
    button.append(head);
    const names = cities(byDate.get(key) || []);
    for (const city of names) button.append(element("span", "market-city", city));
    button.setAttribute("aria-label", [format.day.format(date), ...names].join(", "));
    return button;
  }
  function renderMonth() {
    const first = selected.slice(0, 7) + "-01";
    monthTitle.textContent = format.month.format(asDate(selected));
    const weekdays = element("tr");
    for (let offset = 0; offset < 7; offset++) {
      const day = asDate(dayOffset("2026-11-01", offset)); // A Sunday through Saturday.
      const th = element("th", "", format.weekday.format(day));
      th.scope = "col";
      th.abbr = format.fullWeekday.format(day);
      weekdays.append(th);
    }
    table.tHead.replaceChildren(weekdays);
    const body = document.createDocumentFragment();
    const firstColumn = asDate(first).getUTCDay();
    const lastDay = asDate(dayOffset(monthOffset(first, 1), -1)).getUTCDate();
    const cells = Math.ceil((firstColumn + lastDay) / 7) * 7;
    let row;
    for (let index = 0; index < cells; index++) {
      if (index % 7 === 0) {
        row = element("tr");
        body.append(row);
      }
      const cell = element("td");
      const day = index - firstColumn;
      if (day >= 0 && day < lastDay) {
        const key = dayOffset(first, day);
        cell.append(dateButton(key, asDate(key)));
      }
      row.append(cell);
    }
    table.tBodies[0].replaceChildren(body);
    renderDay();
    renderAgenda();
  }
  function selectDay(key, focusDate = false) {
    const sameMonth = key.slice(0, 7) === selected.slice(0, 7);
    selected = key;
    browsed = true;
    if (sameMonth) {
      for (const button of table.querySelectorAll("[data-date]")) {
        const active = button.dataset.date === key;
        button.tabIndex = active ? 0 : -1;
        button.setAttribute("aria-pressed", String(active));
      }
      renderDay();
      renderAgenda();
    } else {
      renderMonth();
    }
    if (focusDate) table.querySelector('[tabindex="0"]').focus();
  }
  table.addEventListener("click", event => {
    const button = event.target.closest("[data-date]");
    if (button) selectDay(button.dataset.date);
  });
  picker.addEventListener("change", () => selectDay(picker.value));
  table.addEventListener("keydown", event => {
    const key = event.target.dataset.date;
    if (!key || event.altKey || event.ctrlKey || event.metaKey) return;
    const column = asDate(key).getUTCDay();
    const offsets = { ArrowLeft: -1, ArrowRight: 1, ArrowUp: -7, ArrowDown: 7, Home: -column, End: 6 - column };
    if (!Object.hasOwn(offsets, event.key)) return;
    event.preventDefault();
    selectDay(dayOffset(key, offsets[event.key]), true);
  });
  calendar.querySelectorAll("[data-month]").forEach(button => {
    button.addEventListener("click", () => {
      now = chicagoNow();
      const action = button.dataset.month;
      if (action === "today") {
        selectDay(now.date);
        return;
      }
      const first = monthOffset(selected, action === "next" ? 1 : -1);
      const dates = datesInMonth(first);
      selectDay(dates[0] || first);
    });
  });
  function refresh() {
    const before = now.date;
    const previousNext = nextDate();
    now = chicagoNow();
    const next = nextDate();
    renderSummary();
    if (before !== now.date || (!browsed && next !== previousNext)) {
      if (!browsed) selected = next || now.date;
      renderMonth();
    }
  }
  function setLayout() {
    disclosure.open = desktop.matches;
  }
  selected = nextDate() || now.date;
  setLanguage();
  renderMonth();
  renderSummary();
  setLayout();
  calendar.hidden = false;
  desktop.addEventListener("change", setLayout);
  document.addEventListener("mr:languagechange", () => {
    setLanguage();
    renderMonth();
    renderSummary();
  });
  window.addEventListener("pageshow", refresh);
  document.addEventListener("visibilitychange", () => { if (!document.hidden) refresh(); });
  window.setInterval(() => { if (!document.hidden) refresh(); }, 60000);
})();
