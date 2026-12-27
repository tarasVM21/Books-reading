import React, { useEffect, useRef, useState } from "react";
import {
  BookOpen,
  House,
  Flag,
  Star,
  CornerDownRight,
  Sun,
  Moon,
  Settings2,
} from "lucide-react";
import "@fontsource-variable/montserrat";
import "@fontsource/abril-fatface/latin-400.css";
import "./reader.css";
import { Settings, EditBook } from "./Tools";
import { watchAuth, logoutGoogle, enabled } from "./firebase";
import { CloudLibrary } from "./Cloud";
import Auth from "./Auth";
import Training from "./Training";
import { dayKey, initial, shifted } from "./logic";

const sessionKey = "br.session.2";
const demo = { id: "demo", name: "Martha Stewart" };
const empty = () => ({ books: [], plan: null });
function examples() {
  const today = dayKey();
  const books = [
    ["Психлікарня в руках пацієнтів", "Алан Купер", 2009, 183],
    [
      "Розробка ціннісних пропозицій",
      "Алекс Остервальдер, Ів Піньє",
      2013,
      368,
    ],
    ["Управління продуктом у Scrum", "Роман Піхлер", 2010, 92],
    [
      "Scrum. Революційний метод управління проєктами",
      "Джефф Сазерленд",
      2014,
      25,
    ],
    ["Deadline. Роман про управління проєктами", "Том ДеМарко", 2006, 188],
    ["П’ять вад у роботі команди", "Патрік Ленсіоні", 2011, 125],
  ].map(([title, author, year, pages], i) => ({
    id: String(i),
    title,
    author,
    year,
    pages,
    done: i === 0,
    rating: i === 0 ? 4 : 0,
    note:
      i === 0
        ? "Хороший інтерфейс починається з розуміння цілей користувача."
        : "",
  }));
  const entries = [24, 46, 15, 37, 29, 44, 21].map((pages, i) => ({
    pages,
    date: shifted(today, i - 6),
    time: "18:30:00",
  }));
  return {
    books,
    plan: {
      ids: ["1", "2"],
      start: shifted(today, -6),
      end: shifted(today, 7),
      entries,
      started: true,
    },
  };
}
export function Box({ children, name, close, kind = "" }) {
  const ref = useRef(null);
  useEffect(() => {
    const el = ref.current;
    el.showModal();
    return () => el.close();
  }, []);
  return (
    <dialog
      className={"br-box " + kind}
      aria-label={name}
      ref={ref}
      onCancel={close}
      onClick={(e) => {
        if (e.target === ref.current) close();
      }}
    >
      <div>{children}</div>
    </dialog>
  );
}
function Stars({ rating = 0, choose }) {
  return (
    <span className="rating" aria-label={"Рейтинг " + rating + " із 5"}>
      {[1, 2, 3, 4, 5].map((i) => {
        const icon = (
          <Star
            size={16}
            fill={i <= rating ? "currentColor" : "none"}
            strokeWidth={1.6}
            className={i <= rating ? "filled" : ""}
            key={i}
          />
        );
        return choose ? (
          <button
            key={i}
            type="button"
            aria-label={i + " із 5"}
            aria-pressed={i === rating}
            onClick={() => choose(i === rating ? 0 : i)}
          >
            {icon}
          </button>
        ) : (
          icon
        );
      })}
    </span>
  );
}
function Review({ book, save, close, stale }) {
  const [rating, choose] = useState(book.rating || 0);
  return (
    <Box name="Резюме книги" close={close} kind="review">
      <form
        onSubmit={(e) => {
          e.preventDefault();
          if (stale) return;
          save({ ...book, rating, note: e.target.note.value.trim() });
        }}
      >
        <h3>Обрати рейтинг книги</h3>
        {stale && (
          <p role="alert">
            Книга змінилася на іншому пристрої. Скопіюй свій текст і відкрий
            резюме ще раз.
          </p>
        )}
        <Stars rating={rating} choose={choose} />
        <label>
          Резюме
          <textarea maxLength={4000} name="note" defaultValue={book.note} />
        </label>
        <div className="choices">
          <button type="button" className="outline" onClick={close}>
            Назад
          </button>
          <button disabled={stale} className="orange">
            Зберегти
          </button>
        </div>
      </form>
    </Box>
  );
}
function Library({ data, commit }) {
  const [review, open] = useState(null),
    [error, say] = useState("");
  const [q, search] = useState(""),
    [sort, order] = useState(""),
    [edit, editing] = useState(null);
  const { books, plan } = data;
  const stale = (original) =>
    JSON.stringify(original) !==
    JSON.stringify(books.find((b) => b.id === original.id));
  const selected = plan?.started ? plan.ids : [];
  const visible = books.filter((b) =>
    (b.title + " " + b.author).toLowerCase().includes(q.trim().toLowerCase()),
  );
  if (sort)
    visible.sort((a, b) =>
      sort === "title"
        ? a.title.localeCompare(b.title, "uk")
        : b[sort] - a[sort],
    );
  const categories = [
    visible.filter((b) => b.done),
    visible.filter((b) => !b.done && selected.includes(b.id)),
    visible.filter((b) => !b.done && !selected.includes(b.id)),
  ];
  function add(e) {
    e.preventDefault();
    const form = e.target;
    const { title, author, year, pages } = Object.fromEntries(
      new FormData(form),
    );
    if (!title.trim() || !author.trim()) return say("Заповни назву й автора.");
    if (
      books.some(
        (b) =>
          b.title.toLowerCase() === title.trim().toLowerCase() &&
          b.author.toLowerCase() === author.trim().toLowerCase() &&
          b.year === Number(year),
      )
    )
      return say("Таке видання вже є в бібліотеці.");
    commit({
      ...data,
      books: [
        ...books,
        {
          id: crypto.randomUUID(),
          title: title.trim(),
          author: author.trim(),
          year: Number(year),
          pages: Number(pages),
        },
      ],
    });
    say("");
    search("");
    form.reset();
    form.elements.namedItem("title").focus();
  }
  return (
    <main className="br-main">
      <form className="add-book" onSubmit={add}>
        <label>
          Назва книги
          <input name="title" placeholder="..." required maxLength={160} />
        </label>
        <label>
          Автор книги
          <input name="author" placeholder="..." required maxLength={90} />
        </label>
        <label>
          Рік випуску
          <input
            name="year"
            type="number"
            placeholder="..."
            min="1"
            max={new Date().getFullYear()}
            required
          />
        </label>
        <label>
          Кількість сторінок
          <input
            name="pages"
            type="number"
            placeholder="..."
            min="1"
            max="99999"
            required
          />
        </label>
        <button className="outline">Додати</button>
      </form>
      {error && <p role="alert">{error}</p>}
      {books.length > 0 && (
        <div className="utilities">
          <label className="finder">
            <input
              type="search"
              aria-label="Пошук книг"
              placeholder="Пошук за назвою чи автором"
              value={q}
              onChange={(e) => search(e.target.value)}
            />
          </label>
          <select
            aria-label="Сортування"
            value={sort}
            onChange={(e) => order(e.target.value)}
          >
            <option value="">За додаванням</option>
            <option value="title">За назвою</option>
            <option value="year">Найновіші</option>
            <option value="pages">Найдовші</option>
          </select>
          <span className="tool-msg">
            {visible.length} / {books.length}
          </span>
        </div>
      )}
      {edit && (
        <EditBook
          data={data}
          book={edit}
          stale={stale(edit)}
          Box={Box}
          commit={commit}
          close={() => editing(null)}
        />
      )}
      {books.length > 0 && !visible.length && (
        <p>Нічого не знайдено. Спробуй іншу назву або автора.</p>
      )}
      {!books.length ? (
        <section className="steps">
          <h2>Крок 1.</h2>
          <h3>
            <BookOpen />
            Створіть особисту бібліотеку
          </h3>
          <p>
            <CornerDownRight />
            Додайте до неї книжки, які маєте намір прочитати.
          </p>
          <h2>Крок 2.</h2>
          <h3>
            <Flag />
            Сформуйте своє перше тренування
          </h3>
          <p>
            <CornerDownRight />
            Визначте ціль, оберіть період, розпочинайте тренування.
          </p>
        </section>
      ) : (
        categories.map(
          (items, index) =>
            items.length > 0 && (
              <section key={index} className={"shelf shelf" + index}>
                <h2>{["Прочитано", "Читаю", "Маю намір прочитати"][index]}</h2>
                <div className="br-row headings">
                  <span>Назва книги</span>
                  <span>Автор</span>
                  <span>Рік</span>
                  <span>Стор.</span>
                  {!index && <span>Рейтинг книги</span>}
                </div>
                {items.map((b) => (
                  <div key={b.id} className="br-row book-row">
                    <span className="row-title">
                      <BookOpen size={21} />
                      <button
                        className="title-button"
                        title={b.title + " • Редагувати"}
                        onClick={() => editing(b)}
                      >
                        {b.title}
                      </button>
                    </span>
                    <span data-label="Автор">{b.author}</span>
                    <span data-label="Рік">{b.year}</span>
                    <span data-label="Стор.">{b.pages}</span>
                    {!index && (
                      <>
                        <Stars rating={b.rating} />
                        <button className="slate" onClick={() => open(b)}>
                          Резюме
                        </button>
                      </>
                    )}
                  </div>
                ))}
              </section>
            ),
        )
      )}
      {books.length > 0 && (
        <div className="next">
          <a className="orange" href="#training">
            {plan?.started ? "Моє тренування" : "Далі"}
          </a>
        </div>
      )}
      {review && (
        <Review
          book={review}
          stale={stale(review)}
          close={() => open(null)}
          save={(book) => {
            commit({
              ...data,
              books: books.map((b) => (b.id === book.id ? book : b)),
            });
            open(null);
          }}
        />
      )}
    </main>
  );
}
function Workspace({
  profile,
  route,
  exit,
  theme,
  cloudData,
  cloudCommit,
  prepareTransfer,
}) {
  const key = "br.data.2." + profile.id;
  const [localData, set] = useState(() =>
    profile.cloud
      ? null
      : initial(key, profile.id === "demo" ? examples() : empty()),
  );
  const data = cloudData || localData;
  const [logout, ask] = useState(false),
    [warning, warn] = useState(false);
  function commit(next) {
    if (profile.cloud) return cloudCommit(next);
    set(next);
    try {
      localStorage.setItem(key, JSON.stringify(next));
      warn(false);
    } catch {
      warn(true);
    }
  }
  const [tools, toggle] = useState(false);
  const train = route === "#training";
  return (
    <>
      <header className="br-head">
        <a href="#library" className="monogram">
          BR
        </a>
        {theme}
        <span className="profile">
          <b>{profile.name[0].toUpperCase()}</b>
          {profile.name}
        </span>
        <nav>
          <button
            title="Книги та дані"
            aria-label="Книги та дані"
            onClick={() => toggle(true)}
          >
            <Settings2 size={20} />
          </button>
          <a
            href="#library"
            title="Бібліотека"
            aria-label="Бібліотека"
            className={!train ? "active" : ""}
          >
            <BookOpen size={22} />
          </a>
          <a
            href="#training"
            title="Моє тренування"
            aria-label="Моє тренування"
            className={train ? "active" : ""}
          >
            <House size={21} />
          </a>
          <button className="logout" onClick={() => ask(true)}>
            Вихід
          </button>
        </nav>
      </header>
      {tools && (
        <Settings
          Box={Box}
          cloud={profile.cloud}
          cancelTransfer={() => prepareTransfer(null)}
          transfer={
            enabled && !profile.cloud && profile.id !== "demo"
              ? () => prepareTransfer({ data, name: profile.name })
              : null
          }
          data={data}
          commit={commit}
          close={() => toggle(false)}
          reset={profile.id === "demo" ? () => commit(examples()) : null}
        />
      )}
      {warning && (
        <p role="alert">
          Браузер заборонив збереження. Зміни діють до закриття сторінки.
        </p>
      )}
      {train ? (
        <Training data={data} commit={commit} Box={Box} />
      ) : (
        <Library data={data} commit={commit} />
      )}
      {logout && (
        <Box name="Вихід" close={() => ask(false)}>
          <p>Якщо ви вийдете з програми, незбережені дані буде втрачено</p>
          <div className="choices">
            <button className="outline" onClick={() => ask(false)}>
              Відміна
            </button>
            <button className="orange" onClick={exit}>
              Вийти
            </button>
          </div>
        </Box>
      )}
    </>
  );
}
export default function Reader({ route }) {
  const [google, setGoogle] = useState(null);
  const [loading, setLoading] = useState(enabled);
  const [transfer, prepareTransfer] = useState(null);
  const [user, set] = useState(() => {
    try {
      const saved = JSON.parse(sessionStorage.getItem(sessionKey));
      return saved?.cloud ? null : saved;
    } catch {
      return null;
    }
  });
  useEffect(
    () =>
      watchAuth((profile) => {
        setGoogle(profile);
        setLoading(false);
        if (profile) {
          try {
            sessionStorage.removeItem(sessionKey);
          } catch {}
          set(null);
          if (!["#training", "#library", "#demo"].includes(location.hash))
            location.hash = "library";
        }
      }),
    [],
  );
  async function enter(profile) {
    prepareTransfer(null);
    if (google) await logoutGoogle();

    try {
      sessionStorage.setItem(sessionKey, JSON.stringify(profile));
    } catch {}
    set(profile);
    location.hash = profile ? "library" : "login";
  }
  useEffect(() => {
    if (!loading && route === "#demo") enter(demo);
  }, [route, loading]);
  const [dark, toggle] = useState(() => initial("br.dark", false));
  const theme = (
    <button
      className="theme-switch"
      aria-label={dark ? "Світла тема" : "Темна тема"}
      onClick={() => {
        toggle(!dark);
        try {
          localStorage.setItem("br.dark", JSON.stringify(!dark));
        } catch {}
      }}
    >
      {dark ? <Sun size={18} /> : <Moon size={18} />}
    </button>
  );
  if (loading) return <div className="br sync-wait">Відновлюю сеанс…</div>;
  if (google)
    return (
      <div className={dark ? "br dark" : "br"}>
        <CloudLibrary
          key={google.id}
          profile={google}
          exit={() => enter(null)}
          transfer={transfer}
          clearTransfer={() => prepareTransfer(null)}
        >
          {(data, commit) => (
            <Workspace
              profile={google}
              route={route}
              theme={theme}
              cloudData={data}
              cloudCommit={commit}
              exit={() => enter(null)}
            />
          )}
        </CloudLibrary>
      </div>
    );
  const login = !user || route === "#register" || route === "#login";
  return (
    <div className={dark ? "br dark" : "br"}>
      {login ? (
        <>
          <header className="br-head">
            <a className="monogram" href="#login">
              BR
            </a>
            {theme}
            <nav className="intro-nav">
              <a href="#board">Дошка</a>
              <a href="#slides">Презентація</a>
              <a className="demo-link" href="#demo">
                Демо
              </a>
            </nav>
          </header>
          <Auth key={route} register={route === "#register"} enter={enter} />
        </>
      ) : (
        <Workspace
          theme={theme}
          key={user.id}
          profile={user}
          prepareTransfer={prepareTransfer}
          route={route}
          exit={() => enter(null)}
        />
      )}
    </div>
  );
}
