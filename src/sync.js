import { restore } from "./logic.js";

const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);
function change(base, mine, remote) {
  if (same(base, mine)) return remote;
  if (same(base, remote) || same(mine, remote)) return mine;
  throw Error("concurrent edit");
}
// Never replace a different edit made on another device. Separate book changes
// can merge, but the training journal and its assignments must stay consistent.
export function mergeLibrary(base, mine, remote) {
  const index = (library) =>
    new Map(library.books.map((book) => [book.id, book]));
  const a = index(base),
    b = index(mine),
    c = index(remote);
  const ids = new Set([...c.keys(), ...b.keys()]);
  const books = [...ids]
    .map((id) => change(a.get(id), b.get(id), c.get(id)))
    .filter(Boolean);
  const plan = change(base.plan, mine.plan, remote.plan);
  const archive = change(base.archive, mine.archive, remote.archive);
  return restore(JSON.stringify({ books, plan, archive }));
}
export function unpack(record) {
  if (record === null) return { books: [], plan: null };
  if (!Number.isSafeInteger(record.version) || record.version < 1)
    throw Error("version");
  return restore(record.payload);
}
export function prepareWrite(current, base, mine) {
  const remote = unpack(current);
  const merged = mergeLibrary(base, mine, remote);
  const payload = JSON.stringify(merged);
  if (payload.length > 5000000) throw Error("size");
  return { version: (current?.version || 0) + 1, payload };
}
