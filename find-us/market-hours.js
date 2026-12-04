(() => {
  const list = document.querySelector(".market-list");
  if (!list) return;

  const days = Array.from(list.querySelectorAll("[data-market-day]"));
  const featured = document.getElementById("featured-market-day");
  const more = document.getElementById("more-market-days");
  const later = document.getElementById("other-market-days");
  const empty = document.getElementById("no-market-dates");
  const clock = new Intl.DateTimeFormat("en-US", {
    timeZone: "America/Chicago", year: "numeric", month: "2-digit",
    day: "2-digit", hour: "2-digit", minute: "2-digit", hourCycle: "h23"
  });

  function refresh() {
    const parts = Object.fromEntries(clock.formatToParts(new Date()).map(part => [part.type, part.value]));
    const current = parts.year + "-" + parts.month + "-" + parts.day + "T" + parts.hour + ":" + parts.minute;
    const upcoming = [];
    for (const day of days) {
      const stops = day.querySelectorAll("[data-market-end]");
      for (const stop of stops) stop.hidden = stop.dataset.marketEnd <= current;
      day.hidden = Array.from(stops).every(stop => stop.hidden);
      if (!day.hidden) upcoming.push(day);
    }

    const first = upcoming[0];
    if (first && first.parentElement !== featured) {
      if (featured.firstElementChild) later.prepend(featured.firstElementChild);
      featured.append(first);
    }
    more.hidden = upcoming.length < 2;
    empty.hidden = Boolean(first);
  }

  refresh();
  window.addEventListener("pageshow", refresh);
  document.addEventListener("visibilitychange", () => { if (!document.hidden) refresh(); });
  window.setInterval(() => { if (!document.hidden) refresh(); }, 60_000);
})();
