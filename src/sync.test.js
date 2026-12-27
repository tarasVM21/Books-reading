import test from "node:test";
import assert from "node:assert/strict";
import { mergeLibrary, prepareWrite, unpack } from "./sync.js";
const book = { id: "a", title: "А", author: "Тест", year: 2024, pages: 120 };
const first = { books: [book], plan: null };
const blank = unpack(null);
const next = { books: [{ ...book, title: "Б" }], plan: null };
test("first cloud write and read back", () => {
  const record = prepareWrite(null, blank, first);
  assert.equal(record.version, 1);
  assert.deepEqual(unpack(record), first);
  assert.deepEqual(unpack(prepareWrite(record, first, next)), next);
});
test("concurrent adds and edits on separate books are kept", () => {
  const other = { books: [book, { ...book, id: "b" }], plan: null };
  const merged = mergeLibrary(first, next, other);
  assert.deepEqual(merged.books, [next.books[0], other.books[1]]);
});
test("refuse to overwrite a competing edit or deletion", () => {
  assert.throws(() => mergeLibrary(first, next, blank));
  assert.throws(() =>
    mergeLibrary(first, next, { books: [{ ...book, title: "В" }], plan: null }),
  );
  assert.deepEqual(mergeLibrary(first, blank, first), blank);
});
test("invalid data is never read as an empty cloud library", () => {
  assert.throws(() => unpack({ version: 1, payload: "{}" }));
  assert.throws(() => unpack({ version: 2, payload: "bad" }));
});
