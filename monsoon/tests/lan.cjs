'use strict';
// node --test monsoon/tests/lan.cjs. All connections stay on this computer.
const { test } = require('node:test');
const assert = require('node:assert/strict');
const { createServer, connect } = require('node:net');
const { EventEmitter, once } = require('node:events');
const { setTimeout: wait } = require('node:timers/promises');
const { createLan } = require('../desktop/lan.cjs');

const local = '127.0.0.1';
const fixture = t => {
  const events = new EventEmitter();
  const history = [];
  const lan = createLan((type, message, id) => {
    history.push([type, message, id]);
    events.emit(type, message, id);
  });
  t.after(() => lan.close());
  return { ...lan, events, history, next: name => once(events, name).then(([message]) => message) };
};

async function room(lan, limit) {
  const { codes } = await lan.host(limit);
  const code = codes.find(item => item.startsWith(local + ':'));
  assert.ok(code);
  return code;
}

async function localServer(t, accept) {
  const server = createServer(accept);
  server.listen(0, local);
  await once(server, 'listening');
  t.after(() => server.close());
  return server.address().port;
}

test('open callbacks can send immediately, including data alongside the handshake', { timeout: 5000 }, async t => {
  const a = fixture(t), b = fixture(t);
  const code = await room(a);
  const helloA = '{"角色":"灰鹭"}', helloB = '{"角色":"云雀"}';
  a.events.once('open', () => a.send(helloA));
  b.events.once('open', () => b.send(helloB));
  const incoming = Promise.all([a.next('data'), b.next('data')]);
  await b.join('  ' + code + '\n');
  assert.deepEqual(await incoming, [helloB, helloA]);
  const closed = a.next('close');
  b.close();
  assert.match(await closed, /离开|关闭/);
  assert.equal(a.send('{}'), false);
  assert.deepEqual(a.history.map(e => e[0]), ['open', 'data', 'close']);
  assert.deepEqual(b.history.map(e => e[0]), ['open', 'data']);
});

test('reject malformed, public and mistyped invitations before starting a game', { timeout: 5000 }, async t => {
  const a = fixture(t), b = fixture(t);
  const code = await room(a);
  const [endpoint, secret] = code.split('#');
  for (const invalid of [
    null, 123, {}, [], '', 'x'.repeat(100), code + 'A', code.slice(0, -1), endpoint + '#',
    ...['example.test:63214', '192.168.0.8:0', '192.168.0.8:96500', 'localhost:61234',
        '127.1:61234', '127.0.0.10:50121', '198.51.100.10:65000', '0.0.0.0:52114',
        '[::1]:55212', '172.32.0.8:52322', '192.168.01.9:12345', '224.0.0.1:55111']
      .map(ep => ep + '#' + secret)
  ]) await assert.rejects(b.join(invalid), /邀请码/);
  await assert.rejects(b.join(endpoint + '#' + (secret[0] === 'A' ? 'B' : 'A') + secret.slice(1)), /不匹配/);
  assert.equal(a.history.length, 0);
  assert.equal(b.history.length, 0);
  await b.join(code);
  assert.equal(a.history[0][0], 'open');
  assert.equal(b.history[0][0], 'open');
});

test('single guest, isolated sessions and reconnecting with a fresh invitation', { timeout: 5000 }, async t => {
  const a = fixture(t), b = fixture(t), c = fixture(t);
  const old = await room(a);
  const attempts = await Promise.allSettled([b.join(old), c.join(old)]);
  const winner = attempts.findIndex(res => res.status === 'fulfilled');
  assert.notEqual(winner, -1);
  assert.equal(attempts[1 - winner].status, 'rejected');
  const guest = [b, c][winner];
  const closed = guest.next('close');
  const fresh = await room(a);
  assert.notEqual(old.split('#')[1], fresh.split('#')[1]);
  await closed;
  await assert.rejects(guest.join(old));
  await guest.join(fresh);
  assert.equal(a.history.filter(e => e[0] === 'open').length, 2);
  assert.equal(a.history.filter(e => e[0] === 'close').length, 0);
  assert.equal(guest.history.filter(e => e[0] === 'close').length, 1);
  const incoming = a.next('data');
  assert.equal(guest.send('{"ok":true}'), true);
  assert.equal(await incoming, '{"ok":true}');
});

test('UTF-8 size, ordered delivery of 50 Hz snapshots, and no silent truncation', { timeout: 6500 }, async t => {
  const a = fixture(t), b = fixture(t);
  assert.equal(b.send('[]'), false);
  await b.join(await room(a));
  for (const bad of [null, {}, '', 'not JSON', '["', ' '.repeat(65537), JSON.stringify('雾'.repeat(22000))]) {
    assert.equal(a.send(bad), false);
  }
  const max = JSON.stringify('雪'.repeat(21844) + 'xx');
  assert.equal(Buffer.byteLength(max), 65536);
  const incoming = b.next('data');
  assert.equal(a.send(max), true);
  assert.equal(await incoming, max);
  const received = [];
  const replies = [];
  const gotReplies = new Promise(resolve => {
    a.events.on('data', str => {
      replies.push(JSON.parse(str).index);
      if (replies.length === 75) resolve();
    });
  });
  const done = new Promise(resolve => {
    b.events.on('data', str => {
      received.push(JSON.parse(str).index);
      if (received.length === 75) resolve();
    });
  });
  for (let index = 0; index < 75; index++) {
    assert.equal(a.send(JSON.stringify({ index, state: 'f'.repeat(12000) })), true);
    assert.equal(b.send(JSON.stringify({ index, x: 5 })), true);
    await wait(20);
  }
  await Promise.all([done, gotReplies]);
  assert.deepEqual(received, Array.from({ length: 75 }, (_, i) => i));
  assert.deepEqual(replies, received);
  assert.equal(a.history.length, 76);
});

test('slow consumer has a bounded backlog, with a clean restart after overload', { timeout: 5000 }, async t => {
  const a = fixture(t), b = fixture(t);
  await b.join(await room(a));
  // Do not give the receiver an event loop turn until TCP buffers are full.
  const full = JSON.stringify('x'.repeat(65534));
  let accepted = 0;
  while (accepted < 512 && a.send(full)) accepted++;
  assert.ok(accepted < 512);
  assert.equal(a.history.length, 2);
  assert.equal(a.history[1][0], 'close');
  assert.match(a.history[1][1], /拥塞/);
  b.close();
  await b.join(await room(a));
  const next = b.next('data');
  assert.ok(a.send('["new game"]'));
  assert.equal(await next, '["new game"]');
  assert.equal(a.history.filter(e => e[0] === 'close').length, 1);
});

test('closing in-flight rooms does not leave stale listeners or notifications', { timeout: 5000 }, async t => {
  const a = fixture(t), b = fixture(t);
  for (let i = 0; i < 20; i++) {
    const pending = a.host();
    a.close();
    await assert.rejects(pending, /取消/);
  }
  const code = await room(a);
  a.close();
  await assert.rejects(b.join(code));
  assert.deepEqual(a.history, []);
  assert.deepEqual(b.history, []);
});

test('one-byte fragments, multiple frames in a TCP chunk, and rejection of modified frames', { timeout: 6500 }, async t => {
  const a = fixture(t), b = fixture(t);
  const [endpoint, key] = (await room(a)).split('#');
  let changeNext = false;
  const port = await localServer(t, downstream => {
    const upstream = connect(+endpoint.split(':')[1], local);
    downstream.pipe(upstream);
    upstream.on('data', async chunk => {
      if (changeNext) { chunk[chunk.length - 1] ^= 1; changeNext = false; }
      // Only fragment the initial challenge, then relay normal traffic as is.
      if (chunk.subarray(0, 7).toString() === 'MONSOON') {
        for (const byte of chunk) { downstream.write(Buffer.from([byte])); await wait(1); }
      } else downstream.write(chunk);
    });
    upstream.on('close', () => downstream.destroy());
    downstream.on('close', () => upstream.destroy());
    t.after(() => { upstream.destroy(); downstream.destroy(); });
  });
  await b.join(local + ':' + port + '#' + key);
  const frames = [];
  const burst = new Promise(resolve => b.events.on('data', s => {
    frames.push(s);
    if (frames.length === 50) resolve();
  }));
  for (let i = 0; i < 50; i++) assert.equal(a.send('[' + i + ']'), true);
  await burst;
  assert.deepEqual(frames, Array.from({ length: 50 }, (_, i) => '[' + i + ']'));
  const closed = b.next('close');
  changeNext = true;
  assert.equal(a.send('{"next":true}'), true);
  assert.match(await closed, /无效/);
  assert.equal(frames.length, 50);
});

test('cancel a pending host or join, and reject an unresponsive peer', { timeout: 11000 }, async t => {
  const a = fixture(t);
  const first = a.host();
  a.close();
  await assert.rejects(first, /取消/);
  const pending = [];
  const port = await localServer(t, socket => pending.push(socket));
  t.after(() => pending.forEach(socket => socket.destroy()));
  const unreachable = local + ':' + port + '#' + 'A'.repeat(22);
  const canceled = a.join(unreachable);
  await wait(10);
  a.close();
  await assert.rejects(canceled, /取消/);
  await assert.rejects(a.join(unreachable), /超时/);
  assert.equal(a.history.length, 0);
});

function afterData(peer, count) {
  return new Promise(resolve => {
    const onData = () => {
      if (--count === 0) {
        peer.events.off('data', onData);
        resolve();
      }
    };
    peer.events.on('data', onData);
  });
}
const eventIds = (peer, type) => peer.history.filter(row => row[0] === type).map(row => row[2]);
const idOf = client => eventIds(client, 'open').at(-1);

test('three guests receive broadcasts and private replies without crossing connections', { timeout: 5000 }, async t => {
  const server = fixture(t);
  const clients = Array.from({ length: 3 }, () => fixture(t));
  const code = await room(server, 3);
  assert.equal(server.send('{}'), false);
  await Promise.all(clients.map(g => g.join(code)));
  assert.deepEqual(eventIds(server, 'open'), [1, 2, 3]);
  assert.deepEqual(clients.map(idOf).sort(), [1, 2, 3]);
  for (const limit of [0, -1, 10, 1.5, '3', null, NaN, true]) await assert.rejects(server.host(limit), /整数/);
  for (const badId of [0, -1, 4, 1.5, '1', null, NaN, true]) {
    assert.equal(server.send('{"invalid":true}', badId), false);
    assert.equal(server.drop(badId), false);
  }
  const received = clients.map(g => afterData(g, 2));
  const replies = afterData(server, clients.length);
  assert.equal(server.send('{"world":0}'), true);
  for (const client of clients) {
    const id = idOf(client);
    assert.equal(server.send(JSON.stringify({ private: id }), id), true);
    assert.equal(client.send(JSON.stringify({ guest: id })), true);
    assert.equal(client.drop(id), false);
  }
  await Promise.all([replies, ...received]);
  for (const client of clients) {
    const id = idOf(client);
    assert.deepEqual(client.history.slice(1), [
      ['data', '{"world":0}', id],
      ['data', JSON.stringify({ private: id }), id]
    ]);
  }
  for (const [event, message, id] of server.history.slice(3)) {
    assert.equal(event, 'data');
    assert.deepEqual(JSON.parse(message), { guest: id });
  }

  const removed = clients[1];
  const left = once(server.events, 'leave');
  const closed = once(removed.events, 'close');
  const removedId = idOf(removed);
  assert.equal(server.drop(removedId), true);
  assert.equal(server.drop(removedId), false);
  assert.equal((await left)[1], removedId);
  assert.equal((await closed)[1], removedId);
  assert.equal(server.send('{}', removedId), false);
  await removed.join(code);
  assert.equal(idOf(removed), 4);
  assert.deepEqual(eventIds(server, 'leave'), [removedId]);
  assert.deepEqual(eventIds(server, 'close'), []);
  const final = clients.map(g => once(g.events, 'close'));
  server.close();
  const results = await Promise.all(final);
  assert.deepEqual(results.map(([, id]) => id), clients.map(idOf));
  assert.deepEqual(eventIds(server, 'leave'), [removedId]);
});

test('the last slot is atomic, wrong keys do not occupy it, and empty rooms stay open', { timeout: 5000 }, async t => {
  const server = fixture(t), guests = [fixture(t), fixture(t), fixture(t), fixture(t)];
  const code = await room(server, 2);
  const [endpoint, token] = code.split('#');
  await assert.rejects(guests[0].join(endpoint + '#' + (token[0] === 'A' ? 'B' : 'A') + token.slice(1)), /不匹配/);
  const joins = await Promise.allSettled(guests.map(g => g.join(code)));
  assert.equal(joins.filter(r => r.status === 'fulfilled').length, 2);
  assert.ok(joins.filter(r => r.status === 'rejected').every(r => /房间已满/.test(r.reason.message)));
  assert.deepEqual(eventIds(server, 'open'), [1, 2]);
  for (const g of guests) {
    if (idOf(g)) {
      const onLeave = once(server.events, 'leave');
      g.close();
      assert.equal((await onLeave)[1], idOf(g));
    } else assert.equal(g.history.length, 0);
  }
  assert.equal(eventIds(server, 'leave').length, 2);
  assert.equal(server.send('{}'), false);
  await guests[0].join(code);
  assert.equal(idOf(guests[0]), 3);
  const renewed = await room(server, 2);
  assert.notEqual(renewed, code);
  await guests[1].join(renewed);
  assert.equal(idOf(guests[1]), 4);
  assert.deepEqual(eventIds(server, 'close'), []);
});

test('per-guest backpressure removes only the stalled connection', { timeout: 5000 }, async t => {
  const server = fixture(t), stalled = fixture(t), fast = fixture(t);
  const code = await room(server, 2);
  await Promise.all([stalled.join(code), fast.join(code)]);
  const payload = JSON.stringify('s'.repeat(65534));
  let n = 0;
  while (n < 512 && server.send(payload, idOf(stalled))) n++;
  assert.ok(n < 512);
  assert.deepEqual(eventIds(server, 'leave'), [idOf(stalled)]);
  const incoming = fast.next('data');
  assert.ok(server.send('{"still":true}'));
  assert.equal(await incoming, '{"still":true}');
  const ack = once(server.events, 'data');
  assert.ok(fast.send('[1]'));
  assert.deepEqual(await ack, ['[1]', idOf(fast)]);
  await stalled.join(code);
  assert.equal(idOf(stalled), 3);
});

test('nine simultaneous guests exchange ordered snapshots and replace a departed client', { timeout: 9000 }, async t => {
  const server = fixture(t);
  const clients = Array.from({ length: 9 }, () => fixture(t));
  const waiting = fixture(t);
  const code = await room(server, 9);
  await Promise.all(clients.map(g => g.join(code)));
  const ids = Array.from({ length: 9 }, (_, i) => i + 1);
  assert.deepEqual(eventIds(server, 'open'), ids);
  assert.deepEqual(clients.map(idOf).sort(), ids);
  await assert.rejects(waiting.join(code), /房间已满/);
  const frames = 50;
  const all = [afterData(server, frames * clients.length), ...clients.map(c => afterData(c, frames))];
  for (let tick = 0; tick < frames; tick++) {
    assert.equal(server.send(JSON.stringify({ tick, snapshot: 'y'.repeat(16384) })), true);
    for (const g of clients) assert.equal(g.send(JSON.stringify({ tick, id: idOf(g) })), true);
    await wait(20);
  }
  await Promise.all(all);
  const ticks = Array.from({ length: frames }, (_, i) => i);
  for (const client of clients) {
    const expected = idOf(client);
    assert.deepEqual(client.history.slice(1).map(([, payload, id]) => {
      assert.equal(id, expected);
      const frame = JSON.parse(payload);
      assert.equal(frame.snapshot.length, 16384);
      return frame.tick;
    }), ticks);
    assert.deepEqual(server.history.filter(([event, , id]) => event === 'data' && id === expected).map(([, payload]) => {
      const cmd = JSON.parse(payload);
      assert.equal(cmd.id, expected);
      return cmd.tick;
    }), ticks);
  }
  const left = once(server.events, 'leave');
  clients[0].close();
  assert.equal((await left)[1], idOf(clients[0]));
  await waiting.join(code);
  assert.equal(idOf(waiting), 10);
  const members = [waiting, ...clients.slice(1)];
  const messages = members.map(c => c.next('data'));
  assert.ok(server.send('{"final":true}'));
  assert.deepEqual(await Promise.all(messages), new Array(9).fill('{"final":true}'));
  assert.deepEqual(eventIds(server, 'close'), []);
});
