// Raincast on the Home Screen: Météo-France's rain in the next hour (5-min steps), then the outlook by period.
// Data: Météo-France nowcast (unofficial webservice, as the PWA); outlook from Open-Meteo (CC BY 4.0), Météo-France models.
const FULL = { maxWidth: "infinity", maxHeight: "infinity" };
const draw = (d, w, h, paint) => Path({ d, width: w, height: h, ...paint });
const line = (color, lineWidth = 2) => ({ stroke: color, lineWidth, lineCap: "round" });
const system = ({ ground = { light: "#FFFFFF", dark: "#1F1F1F" }, well = { light: "#F4F4F4", dark: "#2C2C2C" }, ink = { light: "#1A1A1A", dark: "#EFEFEF" }, gray = { light: "#1A1A1AB3", dark: "#EFEFEFB3" }, accent = ink, muted = { light: "#1A1A1A9E", dark: "#EFEFEF8C" } } = {}) => {
  const t = (s, font, weight, o = {}) => Text(String(s), { font, weight, color: ink, lineLimit: 1, ...o });
  return { ground, well, ink, gray, accent, muted, t, second: (s, font = 15, o = {}) => t(s, font, "regular", { color: gray, ...o }),
    round: (icon, label, action, args, o) => Button({ action, args, hidden: o?.hidden }, Icon(icon, { label, font: 17, color: gray, width: 32, height: 32, ...o, hidden: undefined })),
    root: { containerBackground: { linear: [ground, ground] }, tint: accent, color: ink, lineGap: 3, padding: 4, ...FULL } }; };
const onGrid = s => s.match(/[A-Z][^A-Z]*/g).map(c => [c[0], ...(c.slice(1).match(/[\d.]+/g) || []).map((v, i) => (c[0] === "A" && i > 2 ? +v : v / 20))]);
const SKY_GLYPHS = { low: "M5 17.4C3.3 17.4 2 16.1 2 14.4C2 12.9 3.1 11.6 4.6 11.4C5.3 9.6 7 8.4 9 8.4C11.4 8.4 13.3 10.1 13.7 12.4C14.9 12.7 15.8 13.7 15.8 14.9C15.8 16.3 14.7 17.4 13.3 17.4Z", mid: "M5.6 15.6C3.7 15.6 2.2 14.1 2.2 12.2C2.2 10.5 3.5 9 5.2 8.8C6 6.4 7.9 4.6 10.2 4.6C12.9 4.6 15.1 6.8 15.5 9.6C16.9 9.9 17.8 11.2 17.8 12.6C17.8 14.3 16.6 15.6 15 15.6Z", high: "M5.6 12.4C3.7 12.4 2.2 10.9 2.2 9C2.2 7.3 3.5 5.8 5.2 5.6C6 3.6 7.9 2.2 10.2 2.2C12.9 2.2 15.1 4.2 15.5 6.8C16.9 7.1 17.8 8.2 17.8 9.6C17.8 11.2 16.6 12.4 15 12.4Z",
  sun: "M9.4 6.8C9.9 5.2 11.4 4.2 13 4.2C15.1 4.2 16.8 5.9 16.8 8C16.8 9.1 16.3 10.1 15.6 10.8C15.3 10.7 15.1 10.6 14.9 10.6C14 8.4 11.9 6.9 9.4 6.8Z", rays: "M13 1L13 2.2M17.9 3.1L17.1 3.9M20 8L18.8 8M8.1 3.1L8.9 3.9", moon: "M10.4 6.9C10.5 4.6 11.9 2.7 13.9 2C13.5 4.9 15.6 7.6 18.6 7.7C18.1 9.3 16.9 10.5 15.4 11C15.2 10.9 15.1 10.8 14.9 10.7C14.1 8.7 12.4 7.3 10.4 6.9Z",
  rain: "M6.4 14.6L5.4 17.8M10.4 14.6L9.4 17.8M14.4 14.6L13.4 17.8", drizzle: "M6 14.8L5.7 15.8M10 16.6L9.7 17.6M14 14.8L13.7 15.8", snow: "M6 15.2L6 15.3M10 15.2L10 15.3M14 15.2L14 15.3M8 17.8L8 17.9M12 17.8L12 17.9", fog: "M4 14.9L14 14.9M6 17.6L16 17.6", storm: "M10.8 13.2L7.6 16.6L9.8 16.6L9 19.4L12.6 15.6L10.2 15.6Z" };
const skyGlyph = (kind, font, cloud, sun, wet = cloud, night = false) => { const s = font * 1.2, fill = (k, c) => draw(onGrid(SKY_GLYPHS[k]), s, s, { fill: c }), rule = (k, c, w = 13) => draw(onGrid(SKY_GLYPHS[k]), s, s, line(c, s / w));
  return kind === "clear" ? Icon(night ? "moon" : "sun", { style: "fill", font, color: sun, label: kind }) : ZStack({ width: s, height: s, label: kind }, kind === "partly" ? [fill("low", cloud), fill(night ? "moon" : "sun", sun), night ? null : rule("rays", sun, 16)] : kind === "cloud" ? fill("mid", cloud) : [fill("high", cloud), kind === "storm" ? fill(kind, sun) : rule(kind, kind === "rain" || kind === "drizzle" ? wet : cloud, kind === "snow" ? 11 : 13)]); };
const DAY = 86400000;
const FORMATS = new Map(), formatOf = (locale, options) => { const key = locale + JSON.stringify(options); if (!FORMATS.has(key)) FORMATS.set(key, new Intl.DateTimeFormat(locale, options)); return FORMATS.get(key); };
const sayDay = (day, locale, options = { weekday: "short", month: "short", day: "numeric" }) => formatOf(locale, { ...options, timeZone: "UTC" }).format(new Date(day * DAY));

const P = (light, dark) => ({ light, dark });
const GROUND = P("#DDE7F0", "#101B26"), INK = P("#12263A", "#E6EEF6"), GRAY = P("#12263AB3", "#E6EEF6B3"), MUTED = P("#12263A9E", "#E6EEF68C");
const RAIN = P("#1F5592", "#7DB8F0"), TRACK = P("#12263A2E", "#E6EEF62E"), CLOUD = P("#5E728A", "#9DB0C4"), SUN = P("#9A5F00", "#F2C14E");
const N = 9, HOUR = 3600000;   // Météo-France "pluie dans l'heure": 6 slots of 5 min, then 3 of 10 min
const STRENGTH = ["", "light rain", "moderate rain", "heavy rain"];
// The same unofficial webservice and public client token as the PWA's api.js (and the open-source meteofrance-api client). France only: elsewhere it answers 400.
const MF = "https://webservice.meteofrance.com/rain?lang=en&token=__Wj7dVSTjV9YGu1guveLyDq0g7S7TfTjaHBTPTpO0kj8__";
const PLACE = { name: "Paris", lat: 48.8566, lon: 2.3522 };   // a fixed place, Paris center (as the PWA's default): no location needed
const white = c => (c >= 71 && c <= 77) || c === 85 || c === 86;
const skyOf = (c, day, size = 17) => skyGlyph(c === 0 ? "clear" : c <= 2 ? "partly" : c === 3 ? "cloud" : c <= 48 ? "fog" : c <= 57 ? "drizzle" : white(c) ? "snow" : c >= 95 ? "storm" : "rain", size, CLOUD, SUN, RAIN, !day);

const clock = (ms, ctx, zone) => formatOf(ctx.units.hours === 12 ? ctx.locale : "en-GB", ctx.units.hours === 12 ? { hour: "numeric", minute: "2-digit", hour12: true, timeZone: zone } : { hour: "2-digit", minute: "2-digit", hourCycle: "h23", timeZone: zone }).format(new Date(ms));
const amount = (mm, ctx) => (ctx.units.system === "us" ? Math.max(0.01, mm / 25.4).toFixed(2) + " in" : (mm < 10 ? mm.toFixed(1) : Math.round(mm)) + " mm");
const unit = ctx => (ctx.units.temperature === "fahrenheit" ? "°F" : "°C");
const slotsOf = w => w?.rain?.slots ?? [];   // the whole hour of the last nowcast; slots already past are drawn hidden

// What the rest of the hour says, in words.
const story = (ctx, all, zone) => {
  const none = { short: "–", level: 0, now: false, soon: false };
  if (!ctx.state.w) return { head: ctx.loadError ? "No forecast yet" : "Loading forecast", ...none };
  if (!ctx.state.w.rain) return { head: "No rain radar here", ...none };
  const slots = all.filter(s => s.end > ctx.now);
  if (!slots.length) return { head: "Rain forecast is old", ...none };
  const wet = slots.map(s => s.lv > 0), end = slots[slots.length - 1].end, level = Math.max(...slots.map(s => s.lv));
  const first = wet.indexOf(true), soon = slots.some(s => s.lv > 0 && s.at < ctx.now + HOUR / 2);
  if (first < 0) return { head: slots.length === all.length ? "No rain this hour" : "No rain until " + clock(end, ctx, zone), short: "Dry", level, now: false, soon };
  if (first > 0) return { head: "Rain from " + clock(slots[first].at, ctx, zone), short: clock(slots[first].at, ctx, zone), level, now: false, soon };
  const stop = wet.indexOf(false);
  return stop < 0 ? { head: "Rain past " + clock(end, ctx, zone), short: "Rain", level, now: true, soon }
    : { head: "Rain until " + clock(slots[stop].at, ctx, zone), short: clock(slots[stop].at, ctx, zone), level, now: true, soon };
};

// The motif: 1 drop per nowcast slot (5 min, then 10 min). The level of water in the drop is the strength, so it reads without color:
// dry = empty outline, light = bottom quarter, moderate = half, heavy = full. Past slots keep their room.
const DROP = [["M", 0.5, 0], ["C", 0.79, 0.27, 1, 0.48, 1, 0.65], ["A", 0.5, 0.647, 0.5, 0, 180], ["C", 0, 0.48, 0.21, 0.27, 0.5, 0], ["Z"]];
const WATER = [null,
  [["M", 0.936, 0.82], ["A", 0.5, 0.647, 0.5, 29, 151], ["Z"]],
  [["M", 0.01, 0.6], ["L", 0.99, 0.6], ["L", 1, 0.647], ["A", 0.5, 0.647, 0.5, 0, 180], ["Z"]],
  DROP];
const drops = (slots, now, h, width, color = RAIN, dry = MUTED) => { const n = slots.length || N, cell = width / n, dw = Math.min(Math.round(h * 12 / 17), Math.floor(cell - 2)), dh = Math.round(dw * 17 / 12);
  return HStack({ spacing: 0, width, height: h, label: "Rain in the next hour" }, Array.from({ length: n }, (_, i) => { const s = slots[i], lv = s ? s.lv : 0;
    return ZStack({ width: cell, height: h, align: "bottom" }, ZStack({ width: dw, height: dh, hidden: !!s && s.end <= now },
      lv ? draw(WATER[lv], dw, dh, { fill: color }) : null, draw(DROP, dw, dh, line(lv ? color : dry, dw > 14 ? 2 : 1.5)))); })); };

// Morning, afternoon, evening (as the PWA), from the hourly forecast, worked out at each render.
const PERIODS = [["morning", 6, 12], ["afternoon", 12, 18], ["evening", 18, 24]];
const periodsOf = (ctx, w, max = 6) => {
  if (!w) return [];
  const off = w.off * 1000, dayOf = ms => Math.floor((ms + off) / DAY), hourOf = ms => new Date(ms + off).getUTCHours(), today = dayOf(ctx.now), hourNow = hourOf(ctx.now), out = [];
  for (let d = today; d <= today + 2; d++) for (const [id, from, to] of PERIODS) {
    if (out.length >= max || (d === today && to <= hourNow)) continue;
    const lo = d === today ? Math.max(from, hourNow) : from, hs = w.h.filter(h => dayOf(h.at) === d && hourOf(h.at) >= lo && hourOf(h.at) < to);
    if (!hs.length) continue;
    const wetCodes = hs.map(h => h.code).filter(c => c >= 51), n = {};
    for (const h of hs) n[h.code] = (n[h.code] || 0) + 1;
    const code = wetCodes.length ? Math.max(...wetCodes) : +Object.entries(n).sort((a, b) => b[1] - a[1] || b[0] - a[0])[0][0];
    const name = d === today ? (id === "evening" ? "Tonight" : id[0].toUpperCase() + id.slice(1)) : sayDay(d, ctx.locale, { weekday: "short" }) + " " + id;
    out.push({ key: d * 100 + from, name, code, day: hs.filter(h => h.day).length * 2 >= hs.length, hi: Math.round(Math.max(...hs.map(h => h.temp))), lo: Math.round(Math.min(...hs.map(h => h.temp))), mm: Math.round(hs.reduce((s, h) => s + h.mm, 0) * 10) / 10 });
  }
  return out;
};

widget = {
  layout: 2,
  initialState: { w: null, place: "" },
  refreshMinutes: 15,
  async load(ctx) {
    const { lat, lon } = PLACE;
    const [r, m] = await Promise.all([
      fetch("https://api.open-meteo.com/v1/forecast?latitude=" + lat + "&longitude=" + lon + "&hourly=temperature_2m,weather_code,precipitation,is_day&models=meteofrance_seamless&forecast_days=3&timezone=auto&timeformat=unixtime"),
      fetch(MF + "&lat=" + lat + "&lon=" + lon)]);
    if (!r.ok) throw new Error("HTTP " + r.status + " for outlook: " + (await r.text()).slice(0, 200));
    if (!m.ok && m.status !== 400) throw new Error("HTTP " + m.status + " for rain: " + (await m.text()).slice(0, 200));
    const d = await r.json(), mf = m.ok ? await m.json() : null, h = d.hourly, F = ctx.units.temperature === "fahrenheit", fc = (mf?.forecast ?? []).slice(0, N);
    if (!h?.time) throw new Error("Outlook has no data");
    const step = fc.length > 1 ? fc[fc.length - 1].dt - fc[fc.length - 2].dt : 600;
    ctx.state.w = { zone: d.timezone, off: d.utc_offset_seconds ?? 0,
      rain: mf?.position?.rain_product_available && fc.length ? { at: (mf.updated_on ?? fc[0].dt) * 1000, slots: fc.map((f, i) => ({ at: f.dt * 1000, end: (fc[i + 1]?.dt ?? f.dt + step) * 1000, lv: Math.max(0, Math.min(3, (f.rain ?? 1) - 1)) })) } : null,
      h: h.time.map((t, i) => ({ at: t * 1000, temp: h.temperature_2m[i] == null ? null : F ? h.temperature_2m[i] * 9 / 5 + 32 : h.temperature_2m[i], code: h.weather_code[i], mm: h.precipitation[i] ?? 0, day: h.is_day[i] === 1 })).filter(x => x.temp != null && x.code != null) };
    ctx.state.place = PLACE.name;
  },
  actions: { async refresh(ctx) { await widget.load(ctx); } },
  leftOut: { small: ["refresh"] },
  timeline(ctx) { return slotsOf(ctx.state.w).map(s => s.end).filter(at => at > ctx.now).slice(0, N).map(at => ({ at, state: {} })); },   // each slot that ends drops out, and the words move on
  relevantNow(ctx) { return story(ctx, slotsOf(ctx.state.w), ctx.state.w?.zone ?? ctx.timeZone).soon; },
  render(ctx) {
    const f = ctx.family, W = ctx.width, H = ctx.height, w = ctx.state.w, zone = w?.zone ?? ctx.timeZone, LEFT = { maxWidth: "infinity", frameAlign: "leading" };
    const { t, second, round, root } = system({ ground: GROUND, well: TRACK, ink: INK, gray: GRAY, accent: RAIN, muted: MUTED });
    const slots = slotsOf(w), st = story(ctx, slots, zone), place = ctx.state.place || PLACE.name, small = f === "small";
    // The time of the nowcast, always shown: iOS can reload the widget late.
    const asOf = w?.rain ? clock(w.rain.at, ctx, zone) : null;
    const label = second(small ? (asOf ? "As of " + asOf : place) : place + (asOf ? " · as of " + asOf : ""), 15, { ...LEFT, height: 18, minScale: small ? 0.7 : 0.8 });
    const head = t(st.head, small ? 17 : 28, "bold", { lineLimit: small ? 2 : 1, minScale: small ? undefined : 0.7, height: small ? undefined : 34, accentable: true, contentTransition: "numericText", ...LEFT });
    const again = round("arrow-clockwise", "Refresh", "refresh", {}, { frameAlign: "topTrailing" });
    const start = slots[0]?.at, end = slots[slots.length - 1]?.end, faint = { color: MUTED, monospacedDigit: true, fixedSize: true, hidden: !slots.length };
    const times = (marks, width, mid) => HStack({ spacing: 0, width, height: 16 }, t(marks[0] == null ? "–" : clock(marks[0], ctx, zone), 13, "regular", faint), Spacer({ minLength: mid ? 8 : 0 }),
      mid ? t(mid, 13, "semibold", { color: RAIN, fixedSize: true }) : null, mid ? Spacer({ minLength: 8 }) : null, t(marks[1] == null ? "–" : clock(marks[1], ctx, zone), 13, "regular", faint));
    const words = VStack({ align: "leading", spacing: 2, ...LEFT }, label, head);
    const top = withRefresh => HStack({ align: "top", spacing: 8, height: 54, ...LEFT }, words, withRefresh ? again : null);
    const nowBlock = (width, h) => VStack({ spacing: 4, width }, drops(slots, ctx.now, h, width), times([start, end], width, small || !st.level ? null : STRENGTH[st.level]));
    if (small) return VStack({ ...root, align: "leading", spacing: 0 }, words, Spacer({ minLength: 4 }), nowBlock(W - 40, 24));
    const periods = periodsOf(ctx, w), C = unit(ctx);
    // Medium adds the next period of the outlook beside the hour.
    if (f === "medium") { const p = periods[0];
      return VStack({ ...root, align: "leading", spacing: 0 }, top(true),
        second(p ? p.name + ": " + p.hi + "°/" + p.lo + C + ", " + (p.mm >= 0.1 ? amount(p.mm, ctx) : "dry") : "Outlook after the first forecast", 15, { ...LEFT, height: 18, minScale: 0.8 }),
        Spacer({ minLength: 0 }), nowBlock(W - 40, 30)); }

    // Large and up: the outlook by period, 1 line each, in a List that pages.
    let rowH = 36;
    const prow = p => HStack({ spacing: 8, height: rowH, maxWidth: "infinity" }, ZStack({ width: 28, frameAlign: "leading" }, skyOf(p.code, p.day)),
      t(p.name, 15, "semibold", LEFT),
      t(p.mm >= 0.1 ? amount(p.mm, ctx) : "Dry", 15, "regular", { color: p.mm >= 0.1 ? RAIN : MUTED, width: 64, frameAlign: "trailing" }),
      t(p.hi + "°/" + p.lo + "°", 15, "semibold", { monospacedDigit: true, width: 60, frameAlign: "trailing" }));
    const outlook = withRefresh => { const list = periods.length ? List({ id: "periods", spacing: 0 }, Header({ height: 32, padding: { trailing: withRefresh ? 32 : 0 } }, t("Outlook, " + C, 17, "semibold", { ...LEFT, minScale: 0.8 })), periods.map(prow))
        : VStack({ maxHeight: "infinity", ...LEFT }, t("Outlook", 17, "semibold", { ...LEFT, height: 32 }), Spacer(), second("Shows after the first forecast", 15, LEFT), Spacer());
      return withRefresh ? ZStack({ align: "topTrailing", maxHeight: "infinity" }, list, again) : list; };
    // The next 12 hours' rain: 1 column per hour, a dot when dry.
    const next12 = width => { const hs = w ? w.h.filter(h => h.at + HOUR > ctx.now).slice(0, 12) : [], col = width / 12, peak = Math.max(2, ...hs.map(h => h.mm)), bh = 44;
      const sum = Math.round(hs.reduce((s, h) => s + h.mm, 0) * 10) / 10, temps = hs.map(h => h.temp);
      return VStack({ spacing: 4, width }, HStack({ spacing: 8, width }, t("Next 12 hours", 15, "semibold", LEFT),
          second(hs.length ? (sum >= 0.1 ? amount(sum, ctx) : "Dry") + " · " + Math.round(Math.min(...temps)) + "° to " + Math.round(Math.max(...temps)) + C : "–", 15, { fixedSize: true })),
        HStack({ spacing: 0, width, height: bh, label: "Rain by hour" }, Array.from({ length: 12 }, (_, i) => { const mm = hs[i]?.mm ?? 0;
          return ZStack({ align: "bottom", width: col, height: bh }, Capsule({ fill: mm >= 0.1 ? RAIN : TRACK, width: 8, height: Math.max(8, Math.min(1, mm / peak) * bh) })); })),
        HStack({ spacing: 0, width, height: 16 }, [0, 4, 8].map(i => t(hs[i] ? clock(hs[i].at, ctx, zone) : "–", 13, "regular", { color: MUTED, width: col * 4, frameAlign: "leading", padding: { leading: col / 2 - 8 }, monospacedDigit: true }))));
    };
    const DH = 36, topH = 54 + 12 + DH + 4 + 16 + 16, blockH = 86 + 16;
    const fit = area => { const n = Math.max(3, Math.min(periods.length || 3, Math.round(area / 36))); return Math.min(56, Math.floor(area / n)); };
    if (f === "extraWide") {
      const colW = (W - 40 - 32) / 2;
      rowH = fit(H - 40 - 32);
      return HStack({ ...root, align: "top", spacing: 32 }, VStack({ align: "leading", spacing: 0, width: colW, maxHeight: "infinity" }, top(false), Spacer({ height: 12 }), nowBlock(colW, DH), Spacer({ minLength: 16 }), next12(colW)),
        VStack({ width: colW, maxHeight: "infinity" }, outlook(true)));
    }
    const xl = f === "extraLarge";
    rowH = fit(H - 40 - topH - (xl ? blockH : 0) - 32);
    return VStack({ ...root, align: "leading", spacing: 0 }, top(true), Spacer({ height: 12 }), nowBlock(W - 40, DH), Spacer({ height: 16 }), xl ? VStack({ spacing: 0 }, next12(W - 40), Spacer({ height: 16 })) : null, outlook(false));
  },
  extraWide: ctx => widget.render(ctx),
  lockScreen: {
    circular: ctx => { const st = story(ctx, slotsOf(ctx.state.w), ctx.state.w?.zone ?? ctx.timeZone);
      return VStack({ spacing: 0 }, Icon(st.now ? "umbrella" : "drop", { font: 17, style: st.level ? "fill" : undefined, label: st.level ? "Rain" : "No rain" }), Text(st.short, { font: 15, weight: "semibold", lineLimit: 1, minScale: 0.6 })); },
    rectangular: ctx => { const slots = slotsOf(ctx.state.w), st = story(ctx, slots, ctx.state.w?.zone ?? ctx.timeZone);
      return VStack({ align: "leading", spacing: 0, maxWidth: "infinity", frameAlign: "leading" }, Text(ctx.state.w?.rain ? "Rain as of " + clock(ctx.state.w.rain.at, ctx, ctx.state.w.zone ?? ctx.timeZone) : "Rain · " + PLACE.name, { font: 15, weight: "semibold", lineLimit: 1, minScale: 0.6 }),
        Text(st.head, { font: 15, lineLimit: 1, minScale: 0.6 }), drops(slots, ctx.now, 18, 148, "primary", "secondary")); },
    inline: ctx => Text(story(ctx, slotsOf(ctx.state.w), ctx.state.w?.zone ?? ctx.timeZone).head),
  },
};
