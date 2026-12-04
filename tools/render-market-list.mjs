// Regenerate the crawlable schedule after changing the homepage's market-dates asset:
// node tools/render-market-list.mjs
import { readFile, writeFile } from "node:fs/promises";
import { runInNewContext } from "node:vm";

const root = new URL("../", import.meta.url);
const homepage = await readFile(new URL("index.html", root), "utf8");
const source = homepage.match(/<script\b[^>]*\bsrc="(\/?assets\/market-dates(?:\.[\da-f]+)?\.js)"/i)?.[1];
if (!source) throw new Error("Could not locate the homepage market-dates script.");
const data = await readFile(new URL(source.replace(/^\//, ""), root), "utf8");
const markets = runInNewContext(data + "\nmarketDates", Object.create(null));
const pageUrl = new URL("find-us/index.html", root);
const original = await readFile(pageUrl, "utf8");
const today = new Intl.DateTimeFormat("sv-SE", {
  timeZone: "America/Chicago", year: "numeric", month: "2-digit", day: "2-digit"
}).format(new Date());

const byDate = new Map();
for (const market of markets) {
  for (const [date, start, end] of market.days) {
    if (date < today) continue;
    if (!byDate.has(date)) byDate.set(date, []);
    byDate.get(date).push({ market, start, end });
  }
}

function escape(value) {
  return String(value).replaceAll("&", "&amp;").replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;").replaceAll('"', "&quot;");
}

function bilingual(en, es) {
  return 'data-en="' + escape(en) + '" data-es="' + escape(es) + '">' + escape(en);
}

function localized(date, language, options) {
  return new Intl.DateTimeFormat(language, { ...options, timeZone: "UTC" }).format(date);
}

function hours(start, end, language) {
  const format = time => localized(new Date("2000-01-01T" + time + ":00Z"), language,
    { hour: "numeric", minute: "2-digit", hourCycle: language === "es-US" ? "h23" : "h12" });
  return format(start) + " – " + format(end);
}

function stopMarkup({ market, start, end }, date) {
  const map = "https://www.google.com/maps/dir/?api=1&amp;destination=" + encodeURIComponent(market.address);
  return [
    '            <article class="guide-card market-stop-card" data-market-end="' + escape(date + "T" + end) + '">',
    '              <p class="eyebrow">' + escape(market.city) + '</p>',
    '              <h4>' + escape(market.name) + '</h4>',
    '              <p><strong ' + bilingual(hours(start, end, "en-US"), hours(start, end, "es-US")) + '</strong></p>',
    '              <p>' + escape(market.venue) + '<br />' + escape(market.address) + '</p>',
    '              <a class="text-link" href="' + map + '" data-directions="' + escape(market.name) + '"' +
      ' aria-label="' + escape("Directions to " + market.name) + '" data-aria-label-en="' + escape("Directions to " + market.name) +
      '" data-aria-label-es="' + escape("Cómo llegar a " + market.name) + '" ' + bilingual("Get directions", "Cómo llegar") + '</a>',
    '            </article>'
  ].join("\n");
}

function dayMarkup([date, stops]) {
  const calendarDate = new Date(date + "T12:00:00Z");
  const dateOptions = { weekday: "long", month: "long", day: "numeric", year: "numeric" };
  const en = localized(calendarDate, "en-US", dateOptions);
  const es = localized(calendarDate, "es-US", dateOptions);
  return [
    '        <section class="market-list-day" data-market-day="' + date + '">',
    '          <h3><time datetime="' + date + '" ' + bilingual(en, es) + '</time></h3>',
    '          <div class="guide-grid">',
    ...stops.sort((a,b) => a.start.localeCompare(b.start)).map(stop => stopMarkup(stop, date)),
    '          </div>',
    '        </section>'
  ].join("\n");
}

const dates = Array.from(byDate).sort(([a], [b]) => a.localeCompare(b)).map(dayMarkup);
const schedule = [
  '<!-- MARKET_DATES_START -->',
  '      <div id="featured-market-day">',
  ...(dates.length ? [dates[0]] : []),
  '      </div>',
  '      <details id="more-market-days"' + (dates.length < 2 ? ' hidden' : '') + '>',
  '        <summary ' + bilingual("More market dates", "Más fechas de mercado") + '</summary>',
  '        <div id="other-market-days">',
  ...dates.slice(1),
  '        </div>',
  '      </details>',
  '      <p id="no-market-dates"' + (dates.length ? ' hidden' : '') + ' ' +
    bilingual("We’ll post our next market dates here when they’re confirmed.", "Publicaremos aquí las próximas fechas de mercado cuando estén confirmadas.") + '</p>',
  '      <!-- MARKET_DATES_END -->'
].join("\n");

const markers = /<!-- MARKET_DATES_START -->[\s\S]*?<!-- MARKET_DATES_END -->/;
if (!markers.test(original)) throw new Error("The local shopping page is missing its market schedule markers.");
const updated = original.replace(markers, () => schedule);
if (updated !== original) await writeFile(pageUrl, updated);
