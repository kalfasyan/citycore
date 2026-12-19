// politeFetch: a host that has gone silent is given up on quickly (js/net.js).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { politeFetch, DOWN_AFTER, DOWN_FOR } from '../js/net.js';

const realFetch = globalThis.fetch;
const realNow = Date.now;

// A fake network. `behave(url)` returns 'silent' (never answers until aborted) or a status code.
function fakeNet(behave) {
  const calls = [];
  globalThis.fetch = (url, { signal } = {}) => {
    calls.push(url);
    const b = behave(url);
    if (b === 'silent') {
      return new Promise((_, reject) => signal.addEventListener('abort', () => reject(new DOMException('aborted', 'AbortError'))));
    }
    return Promise.resolve(new Response('{}', { status: b, headers: { 'content-type': 'application/json' } }));
  };
  return calls;
}
const restore = () => { globalThis.fetch = realFetch; Date.now = realNow; };
const opts = { cache: 'no-store' };

test('a silent host: after two timeouts the queued requests fail at once, as timeouts', async () => {
  const calls = fakeNet(() => 'silent');
  const t0 = realNow();
  // Six cards asking the same host, two at a time (the default for hosts without published rules).
  const results = await Promise.allSettled(
    Array.from({ length: 6 }, (_, i) => politeFetch(`https://dead.example/wms?q=${i}`, opts, 200)),
  );
  const ms = realNow() - t0;
  restore();
  assert.ok(results.every((r) => r.status === 'rejected' && r.reason.name === 'AbortError'), 'every request reads as a timeout');
  // The first two are sent 150 ms apart; when the first times out its slot lets a third start,
  // which is cancelled as soon as the second times out too. The other three are never sent.
  assert.ok(calls.length <= DOWN_AFTER + 1, `at most ${DOWN_AFTER + 1} sent (sent ${calls.length})`);
  assert.ok(ms < 2 * 200 + 150, `done after about one timeout, not three waves (took ${ms} ms)`);
});

test('the host is asked again once DOWN_FOR has passed', async () => {
  let silent = true;
  const calls = fakeNet(() => (silent ? 'silent' : 200));
  await Promise.allSettled([1, 2].map((i) => politeFetch(`https://back.example/wms?q=${i}`, opts, 50)));
  await assert.rejects(politeFetch('https://back.example/wms?q=3', opts, 50), { name: 'AbortError' });
  assert.equal(calls.length, 2, 'not sent while the host is down');
  silent = false;
  const start = realNow();
  Date.now = () => start + DOWN_FOR + 1;
  const r = await politeFetch('https://back.example/wms?q=4', opts, 50);
  restore();
  assert.equal(r.status, 200);
  assert.equal(calls.length, 3);
});

test('one slow request does not mark a working host down', async () => {
  let n = 0;
  const calls = fakeNet(() => (n++ === 0 ? 'silent' : 200));
  await assert.rejects(politeFetch('https://slow.example/wms?q=1', opts, 50), { name: 'AbortError' });
  const r = await politeFetch('https://slow.example/wms?q=2', opts, 50);
  restore();
  assert.equal(r.status, 200);
  assert.equal(calls.length, 2);
});

test('an answer resets the count, even an error status', async () => {
  const seq = ['silent', 404, 'silent', 200];
  const calls = fakeNet(() => seq.shift());
  await assert.rejects(politeFetch('https://flaky.example/a', opts, 50), { name: 'AbortError' });
  assert.equal((await politeFetch('https://flaky.example/b', opts, 50)).status, 404);
  await assert.rejects(politeFetch('https://flaky.example/c', opts, 50), { name: 'AbortError' });
  // One timeout since the last answer: still asked.
  assert.equal((await politeFetch('https://flaky.example/d', opts, 50)).status, 200);
  restore();
  assert.equal(calls.length, 4);
});

test('a silent service does not take down other services on the same host', async () => {
  // geo.api.vlaanderen.be serves GRB, DHMV, VMM...: GRB hanging says nothing about VMM.
  const calls = fakeNet((url) => (url.includes('/GRB/') ? 'silent' : 200));
  await Promise.allSettled([1, 2].map((i) => politeFetch(`https://shared.example/GRB/wms?q=${i}`, opts, 50)));
  await assert.rejects(politeFetch('https://shared.example/GRB/wms?q=3', opts, 50), { name: 'AbortError' });
  const r = await politeFetch('https://shared.example/VMM/wms?q=1', opts, 50);
  restore();
  assert.equal(r.status, 200);
  assert.deepEqual(calls.map((u) => new URL(u).pathname), ['/GRB/wms', '/GRB/wms', '/VMM/wms']);
});
