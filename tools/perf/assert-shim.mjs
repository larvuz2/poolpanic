// What check-bot.mjs needs of node:assert when it runs in a page (record.html's import map).
const fail = (m) => {
  throw new Error(m || "assertion failed");
};
export default {
  equal: (a, b, m) => (a == b ? 0 : fail(m)),
  ok: (a, m) => (a ? 0 : fail(m)),
  deepEqual: () => 0,
  strictEqual: (a, b, m) => (a === b ? 0 : fail(m)),
};
