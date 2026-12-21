import assert from 'node:assert/strict';
import test from 'node:test';
import { dev } from 'astro';
import { handleChat } from '../src/chat/handler.ts';

for (const enabled of [false, true]) {
  test('POST /api/chat with mock ' + (enabled ? 'on' : 'off'), async (t) => {
    if (enabled) process.env.CHAT_MOCK = '1';
    else delete process.env.CHAT_MOCK;
    const server = await dev({ server: { host: '127.0.0.1', port: 0 }, logLevel: 'error' });
    t.after(() => server.stop());
    const url = 'http://127.0.0.1:' + server.address.port + '/api/chat';
    const post = (body) => fetch(url, {
      method: 'POST', headers: { 'Content-Type': 'application/json' }, body,
    });
    const valid = JSON.stringify({ question: 'What color is the demo?' });
    if (!enabled) {
      assert.equal((await post(valid)).status, 503);
      return;
    }
    const response = await post(valid);
    assert.equal(response.status, 200);
    assert.deepEqual(await response.json(), { answer: 'The demo is teal.', sources: ['fixture-1'] });
    assert.equal((await post('{')).status, 400);
    assert.equal((await post('x'.repeat(8193))).status, 413);
  });
}

function request(fields = {}, signal) {
  return new Request('http://localhost/api/chat', {
    method: 'POST', headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ question: 'Hello', ...fields }), signal,
  });
}

test('invalid history, text or byte count cannot reach either service', async () => {
  let calls = 0;
  const count = () => { calls++; };
  const services = { lookup: count, respond: count };
  const turn = { role: 'user', content: 'x'.repeat(1000) };
  for (const fields of [
    { question: ' ' }, { question: 'x'.repeat(1001) }, { history: null },
    { history: [{ role: 'system', content: 'hello' }] }, { history: Array(7).fill(turn) },
  ]) {
    assert.equal((await handleChat(request(fields), services)).status, 400);
  }
  const large = request({ history: Array(6).fill({ ...turn, content: '界'.repeat(1000) }) });
  assert.equal((await handleChat(large, services)).status, 413);
  assert.equal(calls, 0);
});

test('provider errors and excessive answers stay private', async () => {
  for (const respond of [async () => { throw Error('private'); }, async () => 'x'.repeat(1001)]) {
    const result = await handleChat(request(), { lookup: async () => [], respond });
    assert.equal(result.status, 502);
    assert.deepEqual(await result.json(), { error: 'unavailable' });
  }
});

test('timeout and cancellation abort pending work even if it never settles', async () => {
  for (const cancel of [false, true]) {
    const controller = new AbortController();
    let observed;
    const result = await handleChat(request({}, controller.signal), {
      lookup: async () => [],
      respond(_input, _evidence, signal) {
        observed = signal;
        if (cancel) controller.abort();
        return new Promise(() => {});
      },
    }, 25);
    assert.equal(result.status, cancel ? 499 : 504);
    assert.ok(observed.aborted);
  }
});
