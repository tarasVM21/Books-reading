import React, { useEffect, useState } from "react";
import { BookOpen, Trash2, ThumbsUp, SquareCheck, Square } from "lucide-react";
import {
  dayKey,
  goal,
  completion,
  chartData,
  addResult,
  totalPages,
} from "./logic";
const blank = { start: "", end: "", ids: [], entries: [], started: false };
const fmt = (d) => d.split("-").reverse().join(".");
function Timer({ title, end, now }) {
  let n = Math.max(Math.floor((end - now) / 1000), 0);
  return (
    <div className="timer">
      <p>{title}</p>
      <div>
        {[
          Math.floor(n / 86400),
          Math.floor(n / 3600) % 24,
          Math.floor(n / 60) % 60,
          n % 60,
        ].map((v, i) => (
          <span key={i}>
            {String(v).padStart(2, "0")}
            <small>{["ДН", "ГОД", "ХВ", "СЕК"][i]}</small>
          </span>
        ))}
      </div>
    </div>
  );
}
function Timers({ end }) {
  const [now, tick] = useState(Date.now);
  useEffect(() => {
    const t = setInterval(() => tick(Date.now()), 1000);
    return () => clearInterval(t);
  }, []);
  return (
    <div className="timers">
      <Timer
        title="До закінчення року залишилось"
        end={new Date(new Date(now).getFullYear() + 1, 0, 1)}
        now={now}
      />
      <Timer
        title="До досягнення мети залишилось"
        end={new Date(end + "T23:59:59").getTime() + 1000}
        now={now}
      />
    </div>
  );
}
function Chart({ data, pace }) {
  const [hover, choose] = useState(null);
  const max = Math.max(1, ...data.flatMap((d) => [d.target, d.actual || 0]));
  const x = (i) => 15 + (i * 670) / Math.max(data.length - 1, 1);
  const y = (v) => 183 - (v * 150) / max;
  function series(field, color) {
    const pts = data.filter((d) => d[field] !== null);
    return (
      <g key={field} stroke={color} fill={color}>
        <polyline
          strokeWidth="2"
          fill="none"
          points={pts.map((d, i) => x(i) + "," + y(d[field])).join(" ")}
        />
        {pts.map((d, i) => (
          <circle
            key={d.date}
            cx={x(i)}
            cy={y(d[field])}
            r={data.length > 60 ? 1.5 : 4}
          >
            <title>
              {fmt(d.date)} · {field === "target" ? "План" : "Факт"} {d[field]}
            </title>
          </circle>
        ))}
      </g>
    );
  }
  const selected = data[hover];
  return (
    <section className="plot">
      <div className="plot-top">
        <span>
          Кількість сторінок / день　<b>{pace}</b>
        </span>
        <span className="legend">
          ● План　<b>● Факт</b>
        </span>
      </div>
      <svg
        viewBox="0 0 700 215"
        role="img"
        aria-label="Графік запланованих і прочитаних сторінок за днями"
        onPointerLeave={() => choose(null)}
        onPointerMove={(e) => {
          const box = e.currentTarget.getBoundingClientRect();
          choose(
            Math.max(
              0,
              Math.min(
                data.length - 1,
                Math.round(
                  ((((e.clientX - box.left) * 700) / box.width - 15) / 670) *
                    (data.length - 1),
                ),
              ),
            ),
          );
        }}
      >
        {[0, 1, 2, 3, 4, 5, 6].map((i) => (
          <path
            key={i}
            stroke="#d7dce2"
            d={"M" + (15 + (i * 670) / 6) + " 10V188"}
          />
        ))}
        <path stroke="#b6c0cd" d="M15 188H685" />
        {series("target", "#232f46")}
        {series("actual", "#ff6b22")}
        {selected && (
          <path
            stroke="#8e99a5"
            strokeDasharray="4 4"
            d={"M" + x(hover) + " 10V188"}
          />
        )}
        <g fontSize="12" fill="#596577">
          {data.length > 0 && (
            <text x="15" y="207">
              {fmt(data[0].date)}
            </text>
          )}
          <text x="685" y="207" textAnchor="end">
            {data.length > 1 ? fmt(data.at(-1).date) : "ЧАС"}
          </text>
        </g>
      </svg>
      {selected && (
        <output>
          {fmt(selected.date)}　План {selected.target}　Факт{" "}
          {selected.actual ?? "—"}
        </output>
      )}
    </section>
  );
}
export default function Training({ data, commit, Box }) {
  const plan = data.plan || blank;
  const { start, end, started, ids, entries } = plan;
  const [choice, select] = useState(""),
    [error, warn] = useState(""),
    [feedback, show] = useState(""),
    [reset, ask] = useState(false);
  const [today, setToday] = useState(dayKey);
  useEffect(() => {
    const id = setInterval(() => setToday(dayKey()), 1000);
    return () => clearInterval(id);
  }, []);
  const books = completion(plan, data.books);
  const { days, pages, pace } = goal(books, start, end);
  const remain = books.filter((b) => !b.done).length;
  const available = data.books.filter((b) => !b.done && !ids.includes(b.id));
  const left = pages - totalPages(entries);
  const expired = started && end < today;
  function change(fields) {
    warn("");
    commit({ ...data, plan: { ...plan, ...fields } });
  }
  function launch() {
    if (!days || !start || !end || days > 366 || !ids.length || end < today)
      return warn(
        "Обери книги та період від 1 до 366 днів із завершенням не раніше сьогодні.",
      );
    change({ started: true });
  }
  function undo() {
    if (!confirm("Скасувати останній запис?")) return;
    const next = { ...plan, entries: entries.slice(0, -1) };
    const current = completion(next, data.books);
    commit({
      ...data,
      plan: next,
      books: data.books.map((b) => ({
        ...b,
        done: current.find((x) => x.id === b.id)?.done ?? b.done,
      })),
    });
    warn("");
  }
  function record(e) {
    e.preventDefault();
    const form = e.target;
    const values = new FormData(form);
    try {
      const next = addResult(
        plan,
        data.books,
        {
          pages: Number(values.get("pages")),
          date: values.get("date"),
          time: new Date().toLocaleTimeString("uk-UA", { hour12: false }),
        },
        today,
      );
      const finished = new Set(
        completion(next, data.books)
          .filter((b) => b.done)
          .map((b) => b.id),
      );
      commit({
        ...data,
        plan: next,
        books: data.books.map((b) =>
          finished.has(b.id) ? { ...b, done: true } : b,
        ),
      });
      form.reset();
      warn("");
      const rest = pages - totalPages(next.entries);
      if (!rest) show("Вітаємо! Усі книги тренування прочитано.");
      else if (expired)
        show(
          "Ти молодчина, але потрібно швидше! Наступного разу тобі все вдасться.",
        );
    } catch (err) {
      warn(err.message);
    }
  }
  return (
    <main className="br-main training">
      <section className="training-main">
        {started ? (
          <Timers end={end} />
        ) : (
          <>
            <h2 className="banner">Моє тренування</h2>
            <div className="dates">
              {[
                ["start", "Початок"],
                ["end", "Завершення"],
              ].map(([key, title]) => (
                <label key={key}>
                  <span>{title}</span>
                  <input
                    aria-label={title}
                    type="date"
                    value={plan[key]}
                    min={key === "end" ? start : undefined}
                    onChange={(e) => change({ [key]: e.target.value })}
                  />
                </label>
              ))}
            </div>
            <div className="select-br">
              <select
                aria-label="Обрати книги з бібліотеки"
                value={choice}
                onChange={(e) => select(e.target.value)}
              >
                <option value="">Обрати книги з бібліотеки</option>
                {available.map((b) => (
                  <option key={b.id} value={b.id}>
                    {b.title}
                  </option>
                ))}
              </select>
              <button
                className="outline"
                disabled={!available.some((b) => b.id === choice)}
                onClick={() => {
                  change({ ids: [...ids, choice] });
                  select("");
                }}
              >
                Додати
              </button>
            </div>
            {!available.length && !books.length && (
              <a href="#library" className="back-library">
                Додати книгу в бібліотеку
              </a>
            )}
          </>
        )}
        <div className="training-list">
          <div className="br-row headings">
            <span>Назва книги</span>
            <span>Автор</span>
            <span>Рік</span>
            <span>Стор.</span>
          </div>
          <div className="scrollbooks">
            {!books.length && (
              <div className="row-title">
                <BookOpen size={20} />…
              </div>
            )}
            {books.map((b) => (
              <div key={b.id} className="br-row">
                <span className="row-title">
                  {!started ? (
                    <BookOpen size={19} />
                  ) : b.done ? (
                    <SquareCheck
                      aria-label="Прочитано"
                      className="checked"
                      size={18}
                    />
                  ) : (
                    <Square size={18} />
                  )}
                  <span title={b.title}>{b.title}</span>
                </span>
                <span data-label="Автор">{b.author}</span>
                <span data-label="Рік">{b.year}</span>
                <span data-label="Стор.">{b.pages}</span>
                {!started && (
                  <button
                    aria-label={"Вилучити " + b.title}
                    onClick={() =>
                      change({ ids: ids.filter((i) => i !== b.id) })
                    }
                  >
                    <Trash2 size={17} />
                  </button>
                )}
              </div>
            ))}
          </div>
        </div>
        {!started && books.length > 0 && (
          <div className="next">
            <button className="orange" onClick={launch}>
              Почати тренування
            </button>
          </div>
        )}
        {!started && error && <p role="alert">{error}</p>}
        {started && (
          <div className="training-controls">
            <span>
              {totalPages(entries)} з {pages} стор.
            </span>
            <button onClick={() => ask(true)}>
              {remain ? "Завершити тренування" : "Нове тренування"}
            </button>
          </div>
        )}
      </section>
      <aside className="target">
        <h2 className="banner">Моя мета прочитати</h2>
        <div className="metrics">
          <div>
            <strong>{books.length}</strong>Кількість
            <br /> книжок
          </div>
          <div>
            <strong>{days}</strong>Кількість
            <br /> днів
          </div>
          {started && (
            <div>
              <strong className="checked">{remain}</strong>Залишилось
              <br /> книжок
            </div>
          )}
        </div>
      </aside>
      <Chart
        data={days <= 366 ? chartData(plan, books, today) : []}
        pace={pace}
      />
      {started && (
        <section className="results">
          <h3>Результати</h3>
          {left === 0 ? (
            <a className="back-library" href="#library">
              До прочитаних книг
            </a>
          ) : start > today ? (
            <p>Початок {fmt(start)}</p>
          ) : (
            <>
              <form onSubmit={record}>
                <label>
                  Дата
                  <input
                    type="date"
                    name="date"
                    required
                    min={start}
                    max={today < end ? today : end}
                    defaultValue={today < end ? today : end}
                  />
                </label>
                <label>
                  Кількість сторінок
                  <input
                    name="pages"
                    type="number"
                    min="1"
                    max={left}
                    required
                  />
                </label>
                <button className="orange">Додати результат</button>
              </form>
              {expired && (
                <p>Період завершився. Можна внести пропущені записи.</p>
              )}
            </>
          )}
          {error && <p role="alert">{error}</p>}
          <h3>Статистика</h3>
          {entries.length > 0 && (
            <button className="undo" onClick={undo}>
              Скасувати останній запис
            </button>
          )}
          <div className="entries">
            {entries.length === 0
              ? "Ще немає записів"
              : entries
                  .slice()
                  .reverse()
                  .map((entry, i) => (
                    <div key={i}>
                      <span>{fmt(entry.date)}</span>
                      <span>{entry.time}</span>
                      <b>{entry.pages} стор.</b>
                    </div>
                  ))}
          </div>
        </section>
      )}
      {feedback && (
        <Box name="Підсумок" close={() => show("")}>
          <ThumbsUp size={46} />
          <p>{feedback}</p>
          <div className="choices">
            <button className="orange" onClick={() => show("")}>
              Ок
            </button>
          </div>
        </Box>
      )}
      {reset && (
        <Box name="Завершити тренування" close={() => ask(false)}>
          <p>
            {remain
              ? "Завершити тренування? Непрочитані книги повернуться до списку запланованих. "
              : "Почати нове тренування? "}
            Підсумок залишиться в архіві.
          </p>
          <div className="choices">
            <button className="outline" onClick={() => ask(false)}>
              Назад
            </button>
            <button
              className="orange"
              onClick={() => {
                ask(false);
                warn("");
                commit({
                  ...data,
                  plan: null,
                  archive: [
                    {
                      start,
                      end,
                      read: totalPages(entries),
                      pages,
                      titles: books.map((b) => b.title).join(" · "),
                    },
                    ...(data.archive || []),
                  ],
                });
                if (remain)
                  show(
                    "Ти молодчина, але потрібно швидше! Наступного разу тобі все вдасться.",
                  );
              }}
            >
              Продовжити
            </button>
          </div>
        </Box>
      )}
    </main>
  );
}
