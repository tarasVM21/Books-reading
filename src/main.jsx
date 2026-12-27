import React, { useEffect, useRef, useState } from "react";
import { createRoot } from "react-dom/client";
import {
  BookOpen,
  Presentation,
  LibraryBig,
  ListTodo,
  CircleDashed,
  GitPullRequest,
  CircleCheckBig,
  X,
  Search,
  Download,
  Upload,
  Plus,
  Paperclip,
  CalendarDays,
  Trash2,
  ArrowUpRight,
  ArrowLeft,
  ArrowRight,
} from "lucide-react";
import "@fontsource-variable/manrope";
import "./board.css";
import "./theme.css";
import {
  stages,
  validate,
  progress,
  initial,
  readCards,
  saveFile,
} from "./logic";
import { seed, slides, figma } from "./plan";
import Reader from "./Reader";

const storageKey = "books-reading.board.v1";
const icons = [
  LibraryBig,
  ListTodo,
  CircleDashed,
  GitPullRequest,
  CircleCheckBig,
];
function Modal({ title, close, large, children }) {
  const ref = useRef(null);
  useEffect(() => {
    const dialog = ref.current;
    dialog.showModal();
    return () => dialog.close();
  }, []);
  return (
    <dialog
      ref={ref}
      className={large ? "large" : ""}
      onCancel={close}
      onClick={(e) => e.target === ref.current && close()}
      aria-label={title}
    >
      <div className="dialogBody">
        <button className="icon close" aria-label="Закрити" onClick={close}>
          <X size={20} />
        </button>
        {children}
      </div>
    </dialog>
  );
}
function Editor({ card, cards, save, remove, close }) {
  const [item, setItem] = useState(card);
  const [error, setError] = useState("");
  const [confirm, setConfirm] = useState(false);
  const bind = (key) => ({
    value: item[key],
    onChange: (e) => {
      setError("");
      setItem({
        ...item,
        [key]: key === "week" ? Number(e.target.value) : e.target.value,
      });
    },
  });
  const title = item.id ? "Картка" : "Нова картка";
  function submit(e) {
    e.preventDefault();
    const msg = validate(item, cards);
    if (msg) return setError(msg);
    save({
      ...item,
      id: item.id || crypto.randomUUID(),
      title: item.title.trim(),
      person: item.person.trim(),
      revision: item.stage === "In progress" && item.revision,
    });
  }
  return (
    <Modal title={title} close={close}>
      <h2>{title}</h2>
      <form onSubmit={submit}>
        <label>
          Назва
          <input required maxLength={105} {...bind("title")} />
        </label>
        <div className="pair">
          <label>
            Колонка
            <select {...bind("stage")}>
              {stages.map((s) => (
                <option key={s}>{s}</option>
              ))}
            </select>
          </label>
          <label>
            План
            <select {...bind("week")}>
              <option value="0">Без терміну</option>
              <Weeks />
            </select>
          </label>
        </div>
        <label>
          Опис і критерії готовності
          <textarea maxLength={3000} rows="6" {...bind("text")} />
        </label>
        <div className="pair">
          <label>
            Виконавець
            <input
              {...bind("person")}
              maxLength={36}
              placeholder="Ім’я або роль"
            />
          </label>
          <label>
            Мітка
            <input {...bind("label")} maxLength={24} />
          </label>
        </div>
        <label>
          Посилання
          <input
            type="url"
            maxLength={500}
            placeholder="https://"
            {...bind("link")}
          />
        </label>
        {/^https:\/\//.test(item.link) && (
          <a className="ext" href={item.link} target="_blank" rel="noreferrer">
            Відкрити матеріал <ArrowUpRight size={16} />
          </a>
        )}
        {item.stage === "In progress" && (
          <label className="check">
            <input
              type="checkbox"
              checked={item.revision}
              onChange={(e) => setItem({ ...item, revision: e.target.checked })}
            />
            Повернуто на правки викладачем
          </label>
        )}
        {error && <p role="alert">{error}</p>}
        <div className="actions">
          {item.id && (
            <button
              type="button"
              className="remove"
              onClick={() => (confirm ? remove(item.id) : setConfirm(true))}
            >
              <Trash2 size={16} />
              {confirm ? "Так, видалити" : "Видалити"}
            </button>
          )}
          <button className="primary">Зберегти</button>
        </div>
      </form>
    </Modal>
  );
}
function Weeks() {
  return [1, 2, 3, 4, 5, 6].map((w) => (
    <option value={w} key={w}>
      Тиждень {w}
    </option>
  ));
}
function Talk({ close }) {
  const [index, go] = useState(0),
    [notes, toggle] = useState(false),
    [full, expand] = useState(false);
  const slide = slides[index];
  const next = (step) =>
    go((i) => Math.max(0, Math.min(slides.length - 1, i + step)));
  useEffect(() => {
    function key(e) {
      if (e.key === "ArrowRight") next(1);
      if (e.key === "ArrowLeft") next(-1);
    }
    window.addEventListener("keydown", key);
    return () => window.removeEventListener("keydown", key);
  }, []);
  return (
    <Modal title="Презентація проєкту" close={close} large>
      <div className={"stage" + (full ? " theater" : "")}>
        <div className="talk" aria-live="polite">
          <div className="words">
            <span className="eyebrow">BOOKS READING　 /　0{index + 1}</span>
            <h2>{slide.title}</h2>
            <p>{slide.sub}</p>
            {index === slides.length - 1 && (
              <a href="#demo" className="primary">
                Відкрити демо <ArrowRight size={18} />
              </a>
            )}
          </div>
          <div className="scene">
            {slide.image ? (
              <img src={slide.image} alt={slide.alt} />
            ) : (
              <ol>
                {slide.steps.map((s) => (
                  <li key={s}>{s}</li>
                ))}
              </ol>
            )}
          </div>
        </div>
        {notes && (
          <section aria-label="Нотатки до виступу" className="cue">
            <p>{slide.notes}</p>
          </section>
        )}
        <div className="slideNav">
          <button aria-pressed={notes} onClick={() => toggle(!notes)}>
            Нотатки
          </button>
          <button className="expand" onClick={() => expand(!full)}>
            {full ? "Зменшити" : "Розгорнути"}
          </button>
          <button
            disabled={!index}
            aria-label="Попередній слайд"
            onClick={() => next(-1)}
          >
            <ArrowLeft size={18} />
          </button>
          <span>
            {index + 1} / {slides.length}
          </span>
          <button
            className="primary"
            onClick={() => (index === slides.length - 1 ? go(0) : next(1))}
            aria-label={
              index === slides.length - 1 ? "Спочатку" : "Наступний слайд"
            }
          >
            {index === slides.length - 1 ? (
              "Спочатку"
            ) : (
              <ArrowRight size={18} />
            )}
          </button>
        </div>
      </div>
    </Modal>
  );
}
function Board() {
  const [cards, setCards] = useState(() =>
    initial(storageKey, seed, readCards),
  );
  const [editor, setEditor] = useState(null),
    [notice, say] = useState(""),
    [drag, highlight] = useState("");
  const [query, search] = useState(""),
    [week, filter] = useState(0);
  const file = useRef(null);
  const stats = progress(cards);
  function commit(next) {
    setCards(next);
    setEditor(null);
    try {
      localStorage.setItem(storageKey, JSON.stringify(next));
      say("Зміни збережено в цьому браузері.");
    } catch {
      say("Браузер заборонив збереження. Експортуй дошку перед виходом.");
    }
  }
  function save(c) {
    commit(
      cards.some((item) => item.id === c.id)
        ? cards.map((item) => (item.id === c.id ? c : item))
        : [c, ...cards],
    );
  }
  function add(stage = "To do") {
    setEditor({
      title: "",
      text: "",
      id: "",
      link: "",
      stage,
      label: "",
      person: "",
      week,
      revision: false,
    });
  }
  function drop(e, stage) {
    e.preventDefault();
    highlight("");
    const old = cards.find(
      (c) => c.id === e.dataTransfer.getData("text/plain"),
    );
    if (!old || old.stage === stage) return;
    const next = { ...old, stage, revision: false };
    if (validate(next, cards)) setEditor(next);
    else save(next);
  }
  async function upload(e) {
    const f = e.target.files[0];
    e.target.value = "";
    if (!f) return;
    try {
      if (f.size > 3000000) throw Error();
      const next = readCards(await f.text());
      if (
        window.confirm(
          "Замінити локальну дошку картками з файлу (" + next.length + ")?",
        )
      )
        commit(next);
    } catch {
      say("Не вдалося прочитати файл. Вибери JSON з експорту дошки.");
    }
  }
  const visible = cards.filter(
    (c) =>
      (!week || c.week === week) &&
      [c.title, c.label, c.text, c.person]
        .join(" ")
        .toLowerCase()
        .includes(query.trim().toLowerCase()),
  );
  return (
    <main>
      <section className="intro">
        <div>
          <p className="eyebrow">КОМАНДНИЙ ПРОЄКТ　 /　6 ТИЖНІВ</p>
          <h1>Дошка Books Reading</h1>
        </div>
        <div className="progress">
          <div>
            <strong>
              Виконано {stats.done} з {stats.count}
            </strong>
            <b>{stats.percent}%</b>
          </div>
          <progress
            aria-label="Прогрес проєкту"
            value={stats.percent}
            max="100"
          />
        </div>
      </section>
      <div className="tools">
        <label className="search">
          <Search size={18} />
          <input
            aria-label="Пошук"
            type="search"
            value={query}
            onChange={(e) => search(e.target.value)}
            placeholder="Пошук карток"
          />
        </label>
        <select
          aria-label="Фільтр за тижнем"
          value={week}
          onChange={(e) => filter(Number(e.target.value))}
        >
          <option value="0">Усі тижні</option>
          <Weeks />
        </select>
        <div className="io">
          <button
            title="Імпортувати дошку"
            aria-label="Імпортувати дошку"
            className="icon"
            onClick={() => file.current.click()}
          >
            <Upload size={18} />
          </button>
          <input
            hidden
            type="file"
            ref={file}
            accept=".json,application/json"
            onChange={upload}
          />
          <button
            className="icon"
            title="Експортувати дошку"
            aria-label="Експортувати дошку"
            onClick={() => saveFile(cards, "Books-Reading.json")}
          >
            <Download size={18} />
          </button>
        </div>
        <button className="primary" onClick={() => add()}>
          <Plus size={19} />
          Додати картку
        </button>
      </div>
      <p className="notice" role="status">
        {notice ||
          "Перетягни картку або відкрий її для редагування. Зміни зберігаються у цьому браузері."}
      </p>
      <div className="lanes">
        {stages.map((s, i) => {
          const items = visible.filter((c) => c.stage === s),
            Icon = icons[i];
          return (
            <section
              key={s}
              aria-label={s}
              className={"lane lane" + i + (drag === s ? " over" : "")}
              onDragOver={(e) => {
                e.preventDefault();
                highlight(s);
              }}
              onDrop={(e) => drop(e, s)}
            >
              <div className="laneTitle">
                <Icon size={18} />
                <h2>{s}</h2>
                <span>{items.length}</span>
                <button aria-label={"Додати в " + s} onClick={() => add(s)}>
                  <Plus size={17} />
                </button>
              </div>
              {items.map((c) => (
                <button
                  draggable
                  key={c.id}
                  onDragStart={(e) =>
                    e.dataTransfer.setData("text/plain", c.id)
                  }
                  onDragEnd={() => highlight("")}
                  onClick={() => setEditor(c)}
                  className="card"
                >
                  <span className="meta">
                    <span className="tag">{c.label || "Завдання"}</span>
                    {c.link && <Paperclip size={14} />}
                  </span>
                  <strong>{c.title}</strong>
                  <span className="excerpt">{c.text}</span>
                  {(!!c.week || !!c.person) && (
                    <span className="by">
                      <span>
                        {!!c.week && (
                          <>
                            <CalendarDays size={14} />
                            Тиж. {c.week}
                          </>
                        )}
                      </span>
                      <span>{c.person}</span>
                    </span>
                  )}
                  {c.revision && <span className="rev">Правки викладача</span>}
                </button>
              ))}
              {!items.length && (
                <button className="empty" onClick={() => add(s)}>
                  <Plus size={18} />
                  {query || week ? "Немає збігів" : "Додати картку"}
                </button>
              )}
            </section>
          );
        })}
      </div>
      {editor && (
        <Editor
          card={editor}
          cards={cards}
          save={save}
          close={() => setEditor(null)}
          remove={(id) => commit(cards.filter((c) => c.id !== id))}
        />
      )}
    </main>
  );
}
function App() {
  const [route, navigate] = useState(location.hash);
  useEffect(() => {
    function update() {
      navigate(location.hash);
      window.scrollTo(0, 0);
    }
    window.addEventListener("hashchange", update);
    return () => window.removeEventListener("hashchange", update);
  }, []);
  if (!["#board", "#slides"].includes(route)) return <Reader route={route} />;
  return (
    <>
      <header>
        <a className="brand" href="#board">
          <BookOpen size={29} strokeWidth={2.2} />
          Books Reading
        </a>
        <nav aria-label="Проєкт">
          <a
            href={figma}
            className="site figma"
            target="_blank"
            rel="noreferrer"
          >
            Figma <ArrowUpRight size={16} />
          </a>
          <a href="#slides" className="site presentation">
            <Presentation size={18} />
            Презентація
          </a>
          <a className="site" href="#demo">
            <BookOpen size={17} />
            Демо
          </a>
        </nav>
      </header>
      <Board />
      {route === "#slides" && <Talk close={() => (location.hash = "board")} />}
    </>
  );
}
createRoot(document.getElementById("root")).render(<App />);
