import { GoogleButton } from "./Cloud";
import React, { useState, useRef } from "react";
import {
  Archive,
  Download,
  Upload,
  Printer,
  RotateCcw,
  Presentation,
  LayoutDashboard,
} from "lucide-react";
import { restore, saveFile } from "./logic";
export function Settings({
  data,
  commit,
  close,
  Box,
  reset,
  cloud,
  transfer,
  cancelTransfer,
}) {
  const ref = useRef(null);
  const [message, set] = useState("");
  async function upload(e) {
    const file = e.target.files[0];
    e.target.value = "";
    if (!file) return;
    try {
      if (file.size > 5000000) throw Error();
      const next = restore(await file.text());
      if (
        confirm(
          "Замінити цю бібліотеку з резервної копії? Книг у копії — " +
            next.books.length +
            ".",
        )
      ) {
        commit(next);
        close();
      }
    } catch {
      set("Вибери справну копію бібліотеки Books Reading у форматі JSON.");
    }
  }
  return (
    <Box name="Книги та дані" kind="settings" close={close}>
      <h2>Книги та дані</h2>
      <div className="tools-list">
        <button
          className="outline"
          onClick={() => saveFile(data, "Books-reading-library.json")}
        >
          <Download size={16} />
          Зберегти копію
        </button>
        <button className="outline" onClick={() => ref.current.click()}>
          <Upload size={16} />
          Відновити
        </button>
        <input
          hidden
          ref={ref}
          type="file"
          accept=".json,application/json"
          onChange={upload}
        />
        <button
          className="outline"
          onClick={() => {
            close();
            setTimeout(() => window.print(), 120);
          }}
        >
          <Printer size={16} />
          Друк / PDF
        </button>
        <a href="#board" className="outline">
          <LayoutDashboard size={16} />
          Дошка
        </a>
        <a href="#slides" className="outline">
          <Presentation size={16} />
          Презентація
        </a>
        {reset && (
          <button
            className="outline"
            onClick={() => {
              if (
                confirm(
                  "Повернути початкові приклади? Зміни демо буде втрачено.",
                )
              ) {
                reset();
                close();
              }
            }}
          >
            <RotateCcw size={16} />
            Скинути демо
          </button>
        )}
      </div>
      <p>
        {cloud
          ? "Книги, нотатки, тренування й архів синхронізуються через Google-акаунт."
          : "Книги й результати зберігаються на цьому пристрої."}{" "}
        Копія містить нотатки, бібліотеку й тренування без даних для входу.
      </p>
      {transfer && (
        <GoogleButton before={transfer} cancel={cancelTransfer}>
          Перенести до Google
        </GoogleButton>
      )}
      {message && <p role="alert">{message}</p>}
      <h3>
        <Archive size={16} /> Архів тренувань
      </h3>
      {data.archive?.length ? (
        data.archive.map((a, i) => (
          <details key={i} className="log">
            <summary>
              {a.start} — {a.end} · {a.read} / {a.pages} стор.
            </summary>
            <p>{a.titles}</p>
          </details>
        ))
      ) : (
        <p>Після завершення тренування тут з’явиться його підсумок.</p>
      )}
      <div className="choices">
        <button className="orange" onClick={close}>
          Закрити
        </button>
      </div>
    </Box>
  );
}
export function EditBook({ book, data, Box, commit, close, stale }) {
  const locked = data.plan?.ids.includes(book.id);
  const [error, set] = useState("");
  function submit(e) {
    e.preventDefault();
    if (stale) return;
    const form = new FormData(e.target);
    const b = {
      ...book,
      title: form.get("title").trim(),
      author: form.get("author").trim(),
      year: Number(form.get("year")),
      pages: locked ? book.pages : Number(form.get("pages")),
    };
    if (!b.title || !b.author) return set("Назва й автор потрібні.");
    if (
      data.books.some(
        (x) =>
          x.id !== b.id &&
          x.title.toLowerCase() === b.title.toLowerCase() &&
          x.author.toLowerCase() === b.author.toLowerCase() &&
          x.year === b.year,
      )
    )
      return set("Таке видання вже є.");
    commit({ ...data, books: data.books.map((x) => (x.id === b.id ? b : x)) });
    close();
  }
  return (
    <Box name="Редагування книги" close={close} kind="settings">
      <h2>Редагування книги</h2>
      {stale && (
        <p role="alert">
          Книга змінилася на іншому пристрої. Відкрий її ще раз, щоб побачити
          зміни.
        </p>
      )}
      <form onSubmit={submit}>
        <label>
          Назва книги
          <input
            name="title"
            defaultValue={book.title}
            maxLength={160}
            required
          />
        </label>
        <label>
          Автор книги
          <input
            name="author"
            defaultValue={book.author}
            maxLength={90}
            required
          />
        </label>
        <div className="pair">
          <label>
            Рік випуску
            <input
              name="year"
              type="number"
              defaultValue={book.year}
              required
              min="1"
              max={new Date().getFullYear()}
            />
          </label>
          <label>
            Кількість сторінок
            <input
              name="pages"
              type="number"
              defaultValue={book.pages}
              required
              min="1"
              max="99999"
              disabled={locked}
            />
          </label>
        </div>
        {locked ? (
          <p>
            Книга в плані. Змінити кількість сторінок або видалити її можна
            після завершення тренування чи вилучення з плану.
          </p>
        ) : (
          <button
            className="remove"
            disabled={stale}
            type="button"
            onClick={() => {
              if (confirm("Видалити цю книгу та її резюме?")) {
                commit({
                  ...data,
                  books: data.books.filter((b) => b.id !== book.id),
                });
                close();
              }
            }}
          >
            Видалити книгу
          </button>
        )}
        {error && <p role="alert">{error}</p>}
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
