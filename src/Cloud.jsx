import React, { useEffect, useRef, useState } from "react";
import { Cloud, CloudOff, LoaderCircle, CloudCheck } from "lucide-react";
import { loginGoogle, watchLibrary, writeLibrary, enabled } from "./firebase";
import { saveFile } from "./logic";

export function GoogleButton({ before, cancel, children }) {
  const [busy, wait] = useState(false),
    [error, report] = useState("");
  if (!enabled)
    return (
      <small>
        <a
          href="https://tarasvm21.github.io/Books-reading/"
          target="_blank"
          rel="noopener noreferrer"
        >
          Увійти через Google на сайті ↗
        </a>
      </small>
    );
  async function login() {
    wait(true);
    report("");
    try {
      before?.();
      await loginGoogle();
    } catch (e) {
      cancel?.();
      report(
        {
          "auth/popup-closed-by-user":
            "Вікно входу закрито. Можна спробувати ще раз.",
          "auth/popup-blocked":
            "Дозволь спливні вікна для сайту та спробуй знову.",
          "auth/network-request-failed": "Перевір з’єднання з інтернетом.",
          "auth/unauthorized-domain":
            "Цю адресу сайту ще не додано до дозволених у Firebase.",
          "auth/cancelled-popup-request": "Вхід скасовано.",
        }[e.code] ||
          "Вхід не вдався. Відкрий сайт у Safari або Chrome та спробуй знову.",
      );
    } finally {
      wait(false);
    }
  }
  return (
    <>
      <button
        type="button"
        className="google-br"
        onClick={login}
        disabled={busy}
      >
        <b aria-hidden="true">G</b>
        {busy ? "Зачекай…" : children || "Увійти через Google"}
      </button>
      {error && <p role="alert">{error}</p>}
    </>
  );
}

export function CloudLibrary({
  profile,
  exit,
  children,
  transfer,
  clearTransfer,
}) {
  const [data, set] = useState(null),
    [online, connect] = useState(false),
    [error, fail] = useState(""),
    [saving, save] = useState(false);
  const [draft, draftSet] = useState(null);
  const remote = useRef(null),
    active = useRef(false),
    pending = useRef(false);
  const uid = profile.id;
  useEffect(() => {
    active.current = true;
    const stop = watchLibrary(
      uid,
      (value) => {
        remote.current = value;
        if (!pending.current) set(value);
      },
      connect,
      () =>
        fail(
          "Не вдалося завантажити бібліотеку. Перевір підключення або увійди повторно.",
        ),
    );
    function unload(e) {
      if (pending.current) {
        e.preventDefault();
        e.returnValue = true;
      }
    }
    window.addEventListener("beforeunload", unload);
    return () => {
      active.current = false;
      stop();
      window.removeEventListener("beforeunload", unload);
    };
  }, [uid]);
  async function commit(next) {
    if (pending.current || !active.current || !data) return;
    pending.current = true;
    save(true);
    set(next);
    try {
      const confirmed = await writeLibrary(uid, data, next);
      if (active.current) set(remote.current || confirmed);
    } catch (e) {
      if (active.current) {
        set(remote.current || data);
        draftSet(next);
        fail(
          e.message === "size"
            ? "Бібліотека перевищила ліміт. Завантаж копію змін."
            : e.message === "concurrent edit"
              ? "Цей запис уже змінився на іншому пристрої. Показано хмарну версію."
              : "Не вдалося зберегти зміни. Перевір мережу та повтори дію.",
        );
      }
    } finally {
      pending.current = false;
      if (active.current) save(false);
    }
  }
  if (!data)
    return (
      <main className="br-main sync-wait">
        <h2>{error || "Завантажую бібліотеку…"}</h2>
        <p>{profile.email}</p>
        <button className="outline" onClick={() => location.reload()}>
          Оновити
        </button>{" "}
        <button className="outline" onClick={exit}>
          Вийти
        </button>
      </main>
    );
  const Icon = !online
    ? CloudOff
    : saving
      ? LoaderCircle
      : error
        ? Cloud
        : CloudCheck;
  return (
    <>
      <section
        className="sync-bar"
        data-state={
          !online ? "offline" : saving ? "saving" : error ? "error" : "ok"
        }
        role="status"
      >
        <Icon size={16} />
        {!online
          ? "Немає зв’язку. Не закривай сторінку."
          : saving
            ? "Зберігаю у хмарі…"
            : error
              ? "Перевір синхронізацію"
              : "Синхронізовано"}{" "}
        · {profile.email}
      </section>
      {error && (
        <div className="cloud-alert" role="alert">
          {error}
          {draft && (
            <button
              onClick={() => saveFile(draft, "Books-reading-unsaved.json")}
            >
              Завантажити незбережені зміни
            </button>
          )}
          <button
            onClick={() => {
              fail("");
              draftSet(null);
            }}
          >
            Закрити
          </button>
        </div>
      )}
      {transfer && (
        <div className="cloud-alert">
          Перенести книги з локального профілю «{transfer.name}» до{" "}
          {profile.email}? Локальна копія залишиться.
          <button
            disabled={saving || !online}
            onClick={() => {
              const old = transfer.data;
              if (data.books.length || data.plan || data.archive?.length) {
                const fresh = old.books.filter(
                  (b) =>
                    !data.books.some(
                      (x) =>
                        x.id === b.id ||
                        (x.title === b.title &&
                          x.author === b.author &&
                          x.year === b.year),
                    ),
                );
                if (
                  !confirm(
                    "У хмарі вже є дані. Додати лише нові книги (" +
                      fresh.length +
                      "), зберігши поточний хмарний план і архів?",
                  )
                )
                  return;
                if (fresh.length)
                  commit({ ...data, books: [...data.books, ...fresh] });
              } else commit(old);
              clearTransfer();
            }}
          >
            Перенести
          </button>
          <button onClick={clearTransfer}>Пропустити</button>
        </div>
      )}
      <div
        className="cloud-area"
        inert={saving || !!error || !online || !!transfer}
      >
        {children(data, commit, saving)}
      </div>
      {!online && !saving && (
        <button className="outline" onClick={exit}>
          Вийти
        </button>
      )}
    </>
  );
}
