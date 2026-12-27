import React, { useState } from "react";
import { initial } from "./logic";
const profiles = "br.local.profiles.1";
async function verifier(password, salt) {
  const text = new TextEncoder();
  const key = await crypto.subtle.importKey(
    "raw",
    text.encode(password),
    "PBKDF2",
    false,
    ["deriveBits"],
  );
  const bytes = await crypto.subtle.deriveBits(
    {
      name: "PBKDF2",
      hash: "SHA-256",
      salt: text.encode(salt),
      iterations: 600000,
    },
    key,
    256,
  );
  return btoa(String.fromCharCode(...new Uint8Array(bytes)));
}
export default function Auth({ register, enter }) {
  const [msg, report] = useState(""),
    [busy, wait] = useState(false);
  async function submit(e) {
    e.preventDefault();
    const form = new FormData(e.target);
    const email = form.get("email").trim().toLowerCase(),
      pass = form.get("password");
    report("");
    wait(true);
    try {
      const list = initial(profiles, []);
      let account = list.find((p) => p.email === email);
      if (register) {
        if (account)
          return report(
            "Така пошта вже є в цьому браузері. Увійди до профілю.",
          );
        if (!form.get("name").trim()) return report("Введи ім’я.");
        if (pass !== form.get("confirm"))
          return report("Паролі не збігаються.");
        const salt = crypto.randomUUID();
        account = {
          id: crypto.randomUUID(),
          email,
          name: form.get("name").trim(),
          salt,
          proof: await verifier(pass, salt),
        };
        localStorage.setItem(profiles, JSON.stringify([...list, account]));
      } else if (
        !account ||
        (await verifier(pass, account.salt)) !== account.proof
      )
        return report(
          "Перевір пошту й пароль або створи профіль у цьому браузері.",
        );
      enter({ name: account.name, id: account.id });
    } catch {
      report("Локальне збереження недоступне. Можна відкрити демо.");
    } finally {
      wait(false);
    }
  }
  return (
    <div className="auth-page">
      <section className="library-photo">
        <form onSubmit={submit} className="login-card">
          <button
            className="google-br"
            type="button"
            aria-disabled="true"
            onClick={() =>
              report(
                "Вхід Google не налаштовано. Обери демо або локальну реєстрацію.",
              )
            }
            title="Google не підключено"
          >
            <b>G</b> Google <small>Недоступно</small>
          </button>
          {register && (
            <label>
              Ім’я <i>*</i>
              <input
                name="name"
                autoComplete="name"
                maxLength="36"
                required
                placeholder="Ім’я"
              />
            </label>
          )}
          <label>
            Електронна адреса <i>*</i>
            <input
              type="email"
              name="email"
              placeholder="your@email.com"
              autoComplete="username"
              required
              maxLength={150}
            />
          </label>
          <label>
            Пароль <i>*</i>
            <input
              type="password"
              autoComplete={register ? "new-password" : "current-password"}
              name="password"
              placeholder={register ? "Мінімум 8 символів" : "Пароль"}
              required
              minLength={8}
              maxLength="128"
            />
          </label>
          {register && (
            <label>
              Підтвердити пароль <i>*</i>
              <input
                type="password"
                name="confirm"
                required
                placeholder="Повтори пароль"
                autoComplete="new-password"
              />
            </label>
          )}
          {msg && <p role="alert">{msg}</p>}
          <button className="orange login-submit" disabled={busy}>
            {busy ? "Зачекай…" : register ? "Зареєструватися" : "Увійти"}
          </button>
          <div className="login-switch">
            {register ? "Вже з нами? " : ""}
            <a href={register ? "#login" : "#register"}>
              {register ? "Увійти" : "Реєстрація"}
            </a>
          </div>
          <small>
            Навчальний профіль лише в цьому браузері.
            {register ? " Використай тестовий пароль." : ""}
          </small>
        </form>
      </section>
      <section className="auth-copy">
        {register ? (
          <div className="benefits">
            <h1>Books Reading</h1>
            <h2>Допоможе вам</h2>
            <ul>
              <li>Сформулювати ціль і розпочати читання</li>
              <li>Розподілити навантаження на кожен день</li>
              <li>Відстежувати власний прогрес</li>
            </ul>
            <h2>Також ви зможете</h2>
            <ul>
              <li>Формувати власну думку про книгу</li>
              <li>Занотовувати нові знання</li>
              <li>Ділитися враженнями від прочитаного в розмові</li>
            </ul>
          </div>
        ) : (
          <blockquote>
            <strong>“</strong>Книги — це кораблі думки, що мандрують хвилями
            часу й дбайливо несуть свій дорогоцінний вантаж від покоління до
            покоління.<cite>Ф. Бекон</cite>
          </blockquote>
        )}
      </section>
    </div>
  );
}
