export const stages = [
  "Materials",
  "To do",
  "In progress",
  "Code review",
  "Done",
];
export function progress(cards) {
  const tasks = cards.filter((x) => x.stage !== "Materials");
  const done = tasks.filter((x) => x.stage === "Done").length;
  return {
    done,
    count: tasks.length,
    percent: tasks.length ? Math.round((done / tasks.length) * 100) : 0,
  };
}
const normalize = (name) => name.trim().replace(/\s+/g, " ").toLowerCase();
export function validate(card, cards) {
  if (!card.title.trim()) return "Додай назву.";
  if (card.link && !/^https:\/\/[^\s]+$/i.test(card.link))
    return "Вкажи посилання, що починається з https://";
  if (card.stage !== "In progress") return "";
  if (!card.person.trim()) return "Вкажи ім’я виконавця.";
  const active = cards.filter(
    (c) =>
      c.id !== card.id &&
      c.stage === "In progress" &&
      normalize(c.person) === normalize(card.person),
  );
  if (
    active.length >= 2 ||
    (active.length === 1 && active[0].revision === card.revision)
  )
    return "Виконавець уже має активну картку. Допускається одна основна картка й одна з правками викладача.";
  return "";
}
export function readCards(raw) {
  const cards = JSON.parse(raw);
  if (
    !Array.isArray(cards) ||
    cards.length > 500 ||
    new Set(cards.map((c) => c.id)).size !== cards.length
  )
    throw Error();
  for (const c of cards)
    if (
      !["id", "title", "label", "person", "text", "stage", "link"].every(
        (k) => typeof c[k] === "string",
      ) ||
      !c.id ||
      !stages.includes(c.stage) ||
      typeof c.revision !== "boolean" ||
      !Number.isInteger(c.week) ||
      c.week < 0 ||
      c.week > 6 ||
      validate(c, cards)
    )
      throw Error();
  return cards;
}
export function saveFile(data, filename) {
  const a = document.createElement("a");
  a.href = URL.createObjectURL(
    new Blob([JSON.stringify(data, null, 2)], { type: "application/json" }),
  );
  a.download = filename;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 2000);
}
export function initial(key, fallback, parse = JSON.parse) {
  try {
    const value = localStorage.getItem(key);
    if (value) return parse(value);
  } catch {}
  return fallback;
}
export const dayMs = 86400000;
export function dayKey(date = new Date()) {
  return [
    date.getFullYear(),
    String(date.getMonth() + 1).padStart(2, "0"),
    String(date.getDate()).padStart(2, "0"),
  ].join("-");
}
export function daysTo(deadline, from = dayKey()) {
  return Math.max(
    0,
    Math.round((Date.parse(deadline) - Date.parse(from)) / dayMs) + 1,
  );
}
export function shifted(date, n) {
  const d = new Date(date + "T12:00:00");
  d.setDate(d.getDate() + n);
  return dayKey(d);
}
export const totalPages = (books) => books.reduce((n, b) => n + b.pages, 0);
export function goal(books, start, end) {
  const days = start && end ? daysTo(end, start) : 0;
  const pages = totalPages(books);
  return { days, pages, pace: days ? Math.ceil(pages / days) : 0 };
}
export function completion(plan, books) {
  let n = plan.entries.reduce((s, e) => s + e.pages, 0);
  return plan.ids.map((id) => {
    const b = books.find((book) => book.id === id);
    n -= b.pages;
    return {
      ...b,
      read: Math.min(b.pages, Math.max(0, b.pages + n)),
      done: n >= 0,
    };
  });
}
export function addResult(plan, books, entry, today = dayKey()) {
  if (
    !entry.date ||
    entry.date < plan.start ||
    entry.date > plan.end ||
    entry.date > today
  )
    throw Error("Вибери дату в межах тренування до сьогодні включно.");
  const rest = totalPages(completion(plan, books)) - totalPages(plan.entries);
  if (
    !Number.isSafeInteger(entry.pages) ||
    entry.pages < 1 ||
    entry.pages > rest
  )
    throw Error("Можна додати від 1 до " + rest + " стор.");
  return { ...plan, entries: [...plan.entries, entry] };
}
export function chartData(plan, books, today) {
  const { days, pages } = goal(books, plan.start, plan.end);
  if (!days || !pages) return [];
  const data = new Map();
  for (const e of plan.entries)
    data.set(e.date, (data.get(e.date) || 0) + e.pages);
  let left = pages;
  return Array.from({ length: days }, (_, i) => {
    const date = shifted(plan.start, i);
    const target = Math.ceil(left / (days - i)),
      actual = data.get(date) || 0;
    if (date <= today && plan.started) left -= actual;
    else left -= target;
    return {
      date,
      target,
      actual: date <= today && plan.started ? actual : null,
    };
  });
}
export function restore(raw) {
  const d = JSON.parse(raw);
  const okDate = (s) =>
    typeof s === "string" &&
    /^\d{4}-\d\d-\d\d$/.test(s) &&
    Number.isFinite(Date.parse(s)) &&
    shifted(s, 0) === s;
  const valid = (v, len) => typeof v === "string" && v.length <= len;
  const invalid = () => {
    throw Error("Неправильний формат копії");
  };
  if (!d || !Array.isArray(d.books) || d.books.length > 5000) invalid();
  const ids = new Set();
  for (const b of d.books) {
    if (
      !valid(b.id, 90) ||
      !b.id ||
      ids.has(b.id) ||
      !valid(b.title, 160) ||
      !valid(b.author, 90) ||
      !Number.isInteger(b.year) ||
      b.year < 1 ||
      b.year > 9999 ||
      !Number.isInteger(b.pages) ||
      b.pages <= 0 ||
      b.pages > 99999 ||
      !valid(b.note ?? "", 4000) ||
      ![0, 1, 2, 3, 4, 5].includes(b.rating ?? 0) ||
      typeof (b.done ?? false) !== "boolean"
    )
      invalid();
    ids.add(b.id);
  }
  const p = d.plan;
  if (p) {
    if (
      !Array.isArray(p.ids) ||
      p.ids.some((id) => !ids.has(id)) ||
      new Set(p.ids).size !== p.ids.length ||
      !Array.isArray(p.entries) ||
      typeof p.started !== "boolean" ||
      (p.start !== "" && !okDate(p.start)) ||
      (p.end !== "" && !okDate(p.end))
    )
      invalid();
    if (
      p.started &&
      (!p.ids.length ||
        !okDate(p.start) ||
        !okDate(p.end) ||
        daysTo(p.end, p.start) < 1 ||
        daysTo(p.end, p.start) > 366)
    )
      invalid();
    if (!p.started && p.entries.length) invalid();
    for (const e of p.entries)
      if (
        !okDate(e.date) ||
        e.date < p.start ||
        e.date > p.end ||
        !valid(e.time, 20) ||
        !Number.isInteger(e.pages) ||
        e.pages < 1
      )
        invalid();
    const current = completion(p, d.books);
    if (
      totalPages(p.entries) > totalPages(current) ||
      current.some(
        (b) => Boolean(d.books.find((x) => x.id === b.id).done) !== b.done,
      )
    )
      invalid();
  }
  if (!Array.isArray(d.archive ?? [])) invalid();
  for (const a of d.archive ?? [])
    if (
      !okDate(a.start) ||
      !okDate(a.end) ||
      !Number.isInteger(a.read) ||
      !Number.isInteger(a.pages) ||
      !valid(a.titles, 2000000)
    )
      invalid();
  return d;
}
