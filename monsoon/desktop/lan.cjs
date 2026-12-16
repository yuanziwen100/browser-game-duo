'use strict';

// Desktop-only LAN rooms with up to nine guests. No name resolution or public listener.
const net = require('node:net');
const os = require('node:os');
const { randomBytes, createHmac, timingSafeEqual, createCipheriv, createDecipheriv } = require('node:crypto');
const { TextDecoder } = require('node:util');

const MAX_DATA = 65536;
const MAX_QUEUE = 1024 * 1024;
const HELLO = Buffer.from('MONSOON\x01');
const HELLO_MULTI = Buffer.from('MONSOON\x02');
const utf8 = new TextDecoder('utf-8', { fatal: true, ignoreBOM: true });
const loopback = '127.0.0.1';
const number = ip => ip.split('.').reduce((n, b) => n * 256 + Number(b), 0);

function privateIP(ip) {
  if (!net.isIPv4(ip)) return false;
  const [a, b] = ip.split('.').map(Number);
  return ip === loopback || a === 10 || (a === 172 && b >= 16 && b <= 31) || (a === 192 && b === 168);
}

function interfaces() {
  const adapters = new Map();
  for (const [name, entries] of Object.entries(os.networkInterfaces())) {
    for (const { address, netmask, internal } of entries) {
      if (internal || !privateIP(address) || !net.isIPv4(netmask) || adapters.has(address)) continue;
      const mask = number(netmask);
      if (!mask || mask === 0xffffffff) continue;
      const rank = /^(en\d|eth|wl|wi-fi|ethernet|以太网|无线)/i.test(name) ? 0 : 1;
      adapters.set(address, { address, mask, rank });
    }
  }
  // Keep the OS order within the preferred adapters. A virtual network can
  // have a narrower mask than the user's main Wi-Fi network.
  return [...adapters.values()].sort((a, b) => a.rank - b.rank)
    .concat({ address: loopback, mask: 0xffffffff, rank: 2 });
}

function sameNetwork({ address, mask }, ip) {
  if (!privateIP(ip)) return false;
  if (address === loopback || ip === loopback) return ip === address;
  const n = number(ip);
  if (((n ^ number(address)) & mask) !== 0) return false;
  return mask === 0xfffffffe || ((n & ~mask) !== 0 && (n & ~mask) !== ~mask);
}

function parseCode(code) {
  const match = typeof code === 'string' && code.length <= 96 &&
    /^(\d{1,3}(?:\.\d{1,3}){3}):(\d{4,5})#([\w-]{22})$/.exec(code.trim());
  if (!match || !privateIP(match[1]) || match[2][0] === '0' || +match[2] < 1024 || +match[2] > 65535) {
    throw new Error('局域网邀请码格式不对，请复制完整的邀请码');
  }
  const [, host, port, encoded] = match;
  const key = Buffer.from(encoded, 'base64url');
  if (key.toString('base64url') !== encoded) throw new Error('邀请码有误，请重新复制');
  const candidates = interfaces().filter(device => sameNetwork(device, host));
  const adapter = candidates.find(device => device.address === host)
    || candidates.sort((a, b) => b.mask - a.mask)[0];
  if (!adapter) throw new Error('不在同一网段。请连接同一个局域网，或选择房主的其他地址');
  return { key, address: { host, port: Number(port), localAddress: adapter.address, family: 4 } };
}

function mac(key, label, salt) {
  return createHmac('sha256', key).update(HELLO).update(label).update(salt).digest();
}

// The invite secret is never sent over TCP. Both peers contribute fresh random
// bytes and verify the other side before accepting game messages.
function frameCodec(key, salt, direction) {
  const sessionKey = mac(key, direction, salt);
  const iv = Buffer.alloc(12);
  let sequence = 0;
  function nextIV() {
    iv.writeBigUInt64BE(BigInt(sequence++), 4);
    return iv;
  }
  return {
    encode(data) {
      const size = Buffer.alloc(4);
      size.writeUInt32BE(data.length);
      const c = createCipheriv('aes-256-gcm', sessionKey, nextIV());
      c.setAAD(size);
      return Buffer.concat([size, c.update(data), c.final(), c.getAuthTag()]);
    },
    decode(frame) {
      const c = createDecipheriv('aes-256-gcm', sessionKey, nextIV());
      c.setAAD(frame.subarray(0, 4));
      c.setAuthTag(frame.subarray(-16));
      return Buffer.concat([c.update(frame.subarray(4, -16)), c.final()]);
    }
  };
}

function createLan(notify) {
  let current = null, lastId = 0;

  function stop(room, reason, peerId) {
    if (!room || current !== room) return;
    current = null;
    clearInterval(room.pulse);
    for (const server of room.servers) if (server.listening) server.close();
    for (const socket of room.sockets) socket.destroy();
    room.peers.clear();
    if (!room.ready) room.reject?.(new Error(reason || '已取消加入房间'));
    else if (reason) notify('close', reason, peerId);
  }

  function begin(key, hosting, limit = 1) {
    stop(current);
    current = { key, hosting, limit, peers: new Map(), servers: new Set(), sockets: new Set() };
    return current;
  }

  function leave(room, peer, reason) {
    if (current !== room || room.peers.get(peer.id) !== peer) return;
    if (!room.hosting || room.limit === 1) {
      stop(room, reason, peer.id);
      return;
    }
    // A disconnected client must neither close the listener nor invalidate
    // another client. Remove the id before notifying reentrant game callbacks.
    room.peers.delete(peer.id);
    peer.socket.destroy();
    if (!room.peers.size) {
      clearInterval(room.pulse);
      room.pulse = null;
    }
    notify('leave', reason, peer.id);
  }

  function write(room, peer, bytes) {
    const { socket } = peer;
    if (current !== room || room.peers.get(peer.id) !== peer || !socket.writable) return false;
    if (socket.writableLength + bytes.length + 20 > MAX_QUEUE) {
      leave(room, peer, '局域网连接拥塞，请重新加入');
      return false;
    }
    try {
      socket.write(peer.tx.encode(bytes));
      peer.lastWrite = Date.now();
      return true;
    } catch {
      leave(room, peer, '局域网连接已中断');
      return false;
    }
  }

  function pulse(room) {
    const time = Date.now();
    for (const peer of room.peers.values()) {
      if (time - peer.lastRead > 15000) leave(room, peer, '队友连接超时，请重新加入');
      else if (time - peer.lastWrite >= 3000) write(room, peer, Buffer.alloc(0));
    }
  }

  function attach(room, socket) {
    const { hosting, key } = room;
    room.sockets.add(socket);
    socket.setNoDelay(true);
    const buffer = Buffer.allocUnsafe(MAX_DATA + 20);
    let received = 0, expected = hosting ? 48 : HELLO.length + 16 + 32;
    let salt = hosting ? randomBytes(16) : null;
    // The original one-guest handshake reserves id 1. Extended handshakes
    // authenticate a host-assigned id, so both ends get the same stable id.
    let extended = hosting && (room.limit > 1 || lastId > 0);
    let peer, frameCount = 0, byteCount = 0, windowStart = Date.now();
    function disconnect(reason) {
      if (peer) leave(room, peer, reason);
      else if (!hosting) stop(room, reason);
      else socket.destroy();
    }

    const timer = setTimeout(() => disconnect('连接超时，请检查局域网和房间状态'), 7000);
    socket.on('error', () => disconnect('局域网连接已中断'));
    socket.on('close', () => {
      clearTimeout(timer);
      room.sockets.delete(socket);
      if (current === room) disconnect('队友已离开或房间已关闭');
    });

    function accept(id) {
      clearTimeout(timer);
      peer = {
        id, socket, lastRead: Date.now(), lastWrite: Date.now(),
        tx: frameCodec(key, salt, hosting ? 'h2g' : 'g2h'),
        rx: frameCodec(key, salt, hosting ? 'g2h' : 'h2g')
      };
      room.peers.set(id, peer);
      if (hosting && room.limit === 1) {
        for (const server of room.servers) server.close();
        for (const other of room.sockets) if (other !== socket) other.destroy();
      }
      if (!room.pulse) room.pulse = setInterval(() => pulse(room), 3000);
      room.ready = true;
      room.resolve?.();
      notify('open', undefined, id);
    }

    function handshake(data) {
      if (!salt) {
        const header = data.subarray(0, HELLO.length);
        extended = header.equals(HELLO_MULTI);
        if (!extended && !header.equals(HELLO)) throw Error();
        const challenge = data.subarray(HELLO.length, -32);
        if (!timingSafeEqual(mac(key, extended ? 'host-v2' : 'host', challenge), data.subarray(-32))) throw Error();
        const nonce = randomBytes(16);
        salt = Buffer.concat([challenge, nonce]);
        socket.write(Buffer.concat([nonce, mac(key, extended ? 'join-v2' : 'join', salt)]));
        return extended ? 36 : 32;
      }
      let id = 1;
      if (hosting) {
        salt = Buffer.concat([salt, data.subarray(0, 16)]);
        if (!timingSafeEqual(mac(key, extended ? 'join-v2' : 'join', salt), data.subarray(16))) throw Error();
        // Admission is atomic after authentication, including simultaneous
        // attempts at the last slot. A rejected connection never gets an id.
        id = room.peers.size < room.limit ? ++lastId : 0;
        if (extended) {
          const assigned = Buffer.alloc(4);
          assigned.writeUInt32BE(id);
          salt = Buffer.concat([salt, assigned]);
          const reply = Buffer.concat([assigned, mac(key, 'ready-v2', salt)]);
          if (id === 0) {
            socket.pause();
            socket.end(reply, () => socket.destroy());
            return 0;
          }
          socket.write(reply);
        } else socket.write(mac(key, 'ready', salt));
      } else {
        if (extended) {
          id = data.readUInt32BE();
          salt = Buffer.concat([salt, data.subarray(0, 4)]);
        }
        if (!timingSafeEqual(mac(key, extended ? 'ready-v2' : 'ready', salt), data.subarray(-32))) throw Error();
        if (id === 0) {
          disconnect('房间已满，请等有空位后再试');
          return 0;
        }
      }
      accept(id);
      return 4;
    }

    function consume(data) {
      if (!peer) return handshake(data);
      if (data.length === 4) {
        const size = data.readUInt32BE();
        if (size > MAX_DATA) throw Error();
        // Retain the length prefix for authentication with the next frame.
        received = 4;
        return 4 + size + 16;
      }
      const now = Date.now();
      if (now - windowStart >= 1000) { frameCount = 0; byteCount = 0; windowStart = now; }
      byteCount += data.length;
      if (++frameCount > 256 || byteCount > 8 * MAX_QUEUE) throw Error();
      const decoded = peer.rx.decode(data);
      peer.lastRead = now;
      if (decoded.length) {
        const message = utf8.decode(decoded);
        JSON.parse(message);
        notify('data', message, peer.id);
      }
      return 4;
    }

    socket.on('data', chunk => {
      try {
        for (let offset = 0; expected && offset < chunk.length && current === room && !socket.destroyed;) {
          const length = Math.min(expected - received, chunk.length - offset);
          chunk.copy(buffer, received, offset, offset + length);
          received += length;
          offset += length;
          if (received === expected) {
            received = 0;
            expected = consume(buffer.subarray(0, expected));
          }
        }
      } catch {
        disconnect(peer ? '收到无效的局域网数据' : '邀请码不匹配，请向房主确认');
      }
    });
    if (hosting) {
      socket.write(Buffer.concat([extended ? HELLO_MULTI : HELLO, salt,
        mac(key, extended ? 'host-v2' : 'host', salt)]));
    }
  }

  function listen(room, device) {
    return new Promise(resolve => {
      const server = net.createServer(socket => {
        if (current !== room || (room.limit === 1 && room.peers.size) ||
            room.sockets.size - room.peers.size >= Math.max(6, room.limit * 2) ||
            !sameNetwork(device, socket.remoteAddress)) return socket.destroy();
        attach(room, socket);
      });
      room.servers.add(server);
      server.on('error', () => server.close());
      server.once('close', () => {
        resolve(null);
        room.servers.delete(server);
        if (!room.servers.size && !room.peers.size && room.ready) stop(room, '局域网房间已关闭');
      });
      server.listen({ host: device.address, port: 0, backlog: 32, exclusive: true }, () => {
        if (current !== room || (room.limit === 1 && room.peers.size)) { server.close(); return resolve(null); }
        resolve(device.address + ':' + server.address().port + '#' + room.key.toString('base64url'));
      });
    });
  }

  return {
    async host(limit = 1) {
      if (!Number.isInteger(limit) || limit < 1 || limit > 9) throw new Error('客人人数必须是 1 至 9 之间的整数');
      const devices = interfaces();
      const room = begin(randomBytes(16), true, limit);
      const codes = (await Promise.all(devices.map(device => listen(room, device)))).filter(Boolean);
      if (current !== room) throw new Error('已取消创建房间');
      if (!codes.length) { stop(room); throw new Error('无法创建局域网房间，请检查网络权限'); }
      room.ready = true;
      return { codes };
    },
    async join(code) {
      const { key, address } = parseCode(code);
      const room = begin(key, false);
      return new Promise((resolve, reject) => {
        Object.assign(room, { resolve, reject });
        const socket = new net.Socket();
        attach(room, socket);
        try { socket.connect(address); } catch { stop(room, '无法连接该房间'); }
      });
    },
    send(data, peerId) {
      const room = current;
      if (!room?.peers.size || typeof data !== 'string' || data.length > MAX_DATA || Buffer.byteLength(data) > MAX_DATA) return false;
      const target = peerId === undefined ? undefined : room.peers.get(peerId);
      if (peerId !== undefined && !target) return false;
      try { JSON.parse(data); } catch { return false; }
      const bytes = Buffer.from(data);
      if (target) return write(room, target, bytes);
      let delivered = true;
      for (const peer of room.peers.values()) {
        if (!write(room, peer, bytes)) delivered = false;
      }
      return delivered;
    },
    drop(peerId) {
      const peer = current?.hosting && current.peers.get(peerId);
      if (!peer) return false;
      leave(current, peer, '房主已断开该连接');
      return true;
    },
    close() { stop(current); }
  };
}

module.exports = { createLan };
