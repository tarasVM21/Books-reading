import test from "node:test";
import assert from "node:assert/strict";
import {
  daysTo,
  goal,
  chartData,
  completion,
  addResult,
  validate,
  progress,
  readCards,
  restore,
} from "./logic.js";
const books = [
  { id: "a", title: "A", author: "A", year: 2020, pages: 25 },
  { id: "b", title: "B", author: "B", year: 2026, pages: 95 },
];
const plan = {
  start: "2026-12-27",
  end: "2027-01-01",
  ids: ["a", "b"],
  entries: [],
  started: true,
};
const entry = { date: plan.start, pages: 48, time: "12:00:00" };
const next = addResult(plan, books, entry, plan.start);
test("Calendar days are inclusive", () => {
  assert.equal(daysTo(plan.end, plan.start), 6);
  assert.equal(daysTo(plan.start, plan.start), 1);
  assert.equal(daysTo(plan.start, plan.end), 0);
  assert.equal(daysTo("2028-03-01", "2028-02-28"), 3);
});
test("Reading target", () =>
  assert.deepEqual(goal(books, plan.start, plan.end), {
    days: 6,
    pages: 120,
    pace: 20,
  }));
test("Crossing a book boundary", () =>
  assert.deepEqual(
    completion(next, books).map((x) => [x.read, x.done]),
    [
      [25, true],
      [23, false],
    ],
  ));
test("Last page", () =>
  assert.ok(
    completion(
      addResult(next, books, { ...entry, pages: 72 }, plan.start),
      books,
    ).every((b) => b.done),
  ));
test("Reject excess, future and negative entries", () => {
  for (const bad of [
    { pages: 73 },
    { pages: 0 },
    { pages: -5 },
    { pages: 0.5 },
    { date: plan.end },
    { date: "2026-01-01" },
  ])
    assert.throws(() =>
      addResult(next, books, { ...entry, ...bad }, plan.start),
    );
});
test("Daily results aggregate and targets respond to actual reading", () => {
  const points = chartData(
    addResult(next, books, { ...entry, pages: 2 }, plan.start),
    books,
    plan.start,
  );
  assert.equal(points[0].actual, 50);
  assert.equal(points[1].target, 14);
  assert.equal(points[2].actual, null);
  assert.equal(points.at(-1).target, 14);
});
test("Library backup validates books and selected IDs", () => {
  const snapshot = { books, plan };
  assert.deepEqual(restore(JSON.stringify(snapshot)), snapshot);
  assert.throws(() => restore(JSON.stringify({ books: [], plan })));
  assert.throws(() => restore(JSON.stringify({ books: [books[0], books[0]] })));
});
const card = {
  id: "a",
  person: "Тест",
  stage: "In progress",
  revision: false,
  link: "",
  text: "",
  title: "Картка",
  week: 1,
  label: "UI",
};
test("Limit to one task and optional revision", () => {
  const second = { ...card, id: "b", person: " тест " };
  assert.ok(validate(second, [card]));
  assert.equal(validate({ ...second, revision: true }, [card]), "");
  assert.ok(
    validate({ ...second, id: "c" }, [card, { ...second, revision: true }]),
  );
});
test("Board import and progress", () => {
  assert.deepEqual(readCards(JSON.stringify([card])), [card]);
  assert.throws(() =>
    readCards(JSON.stringify([{ ...card, link: "javascript:void(0)" }])),
  );
  assert.deepEqual(
    progress([card, { stage: "Done" }, { stage: "Materials" }]),
    { count: 2, done: 1, percent: 50 },
  );
});
