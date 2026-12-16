// Only the online room flow imports PeerJS. No discovery, camera or microphone.
const alphabet = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
const label = 'monsoon-duo-1';
const maxBytes = 65536, maxBacklog = 1024 * 1024;
const encoder = new TextEncoder();
const decoder = new TextDecoder('utf-8', {fatal: true, ignoreBOM: true});
const hex = bytes => Array.from(new Uint8Array(bytes), n => n.toString(16).padStart(2, '0')).join('');
const token = () => hex(crypto.getRandomValues(new Uint8Array(16)));
const unreachable = '无法连接互联网房间服务，请检查网络或改用局域网';
const blocked = '未能与队友建立连接，请更换网络或改用局域网';
const full = '房间已满，已有队友加入';
const disconnected = '队友已离开或网络中断，请重新建房';
const invalid = '房间号应为 10 位字母或数字，例如 ABCDE-FGHJK';

function signalingError(type) {
  switch (type) {
    case 'peer-unavailable': return '房间不存在、已满或已关闭，请核对房间号';
    case 'unavailable-id': return '房间号暂时不可用，请重新建房';
    case 'browser-incompatible': return '此浏览器不支持联机，请使用桌面版或更新浏览器';
    case 'webrtc': return blocked;
    default: return unreachable;
  }
}

// Publish a derived address, never the invitation itself. Bind both proofs to
// the joining peer's random ID so they cannot be reused for another pairing.
async function invitation(code) {
  const key = await crypto.subtle.importKey('raw', encoder.encode(code), {name: 'HMAC', hash: 'SHA-256'}, false, ['sign']);
  const sign = async purpose => hex(await crypto.subtle.sign('HMAC', key, encoder.encode(label + '/' + purpose)));
  const address = 'ms-room-' + (await sign('room')).slice(0, 32);
  const proofs = guest => Promise.all([sign('join/' + guest), sign('accept/' + guest)]);
  return {address, proofs};
}

export function createInternet(notify) {
  let current, nextId = 1;
  const validId = id => Number.isSafeInteger(id) && id > 0;
  const present = (s, link) => s === current && s.links.has(link);

  function finish(s, reason, byUser = false, id) {
    if (s !== current) return;
    current = null;
    clearTimeout(s.timeout);
    clearTimeout(s.retry);
    clearTimeout(s.recovery);
    clearTimeout(s.dial);
    clearInterval(s.pulse);
    for (const stop of s.refused) stop();
    for (const link of s.links) {
      clearTimeout(link.timeout);
      link.conn.close();
    }
    s.links.clear();
    s.live.clear();
    s.peer?.destroy();
    if (s.pending) s.pending.reject(new Error(reason));
    else if (!byUser) notify('close', reason, id);
  }

  function close() {
    if (current) finish(current, '已取消连接', true);
  }

  function wait(s, ms, reason) {
    clearTimeout(s.timeout);
    s.timeout = setTimeout(() => finish(s, reason), ms);
  }

  function idle(s) {
    wait(s, 15 * 60 * 1000, '房间已等待 15 分钟，请重新创建');
  }

  function ready(s, result) {
    s.pending.resolve(result);
    s.pending = null;
  }

  function remove(s, link, reason) {
    if (!present(s, link)) return;
    const {id} = link;
    if (!s.host || (id && s.limit === 1)) {
      finish(s, reason, false, id);
      return;
    }
    s.links.delete(link);
    s.live.delete(id);
    clearTimeout(link.timeout);
    link.conn.close();
    // Unauthenticated attempts never create players or reset the room's idle clock.
    if (!id) return;
    if (!s.live.size) {
      clearInterval(s.pulse);
      s.pulse = null;
      idle(s);
    }
    notify('leave', reason, id);
  }

  function drop(id) {
    const s = current;
    if (!s?.host || !validId(id) || !s.live.has(id)) return false;
    remove(s, s.live.get(id), '房主已断开该连接');
    return true;
  }

  function write(s, link, packet) {
    const conn = link.conn;
    if (!present(s, link) || !conn.open) return false;
    // Backpressure and timeouts are local to each guest, never shared by the room.
    if (conn.dataChannel.bufferedAmount + (packet.byteLength ?? packet.length) > maxBacklog || conn.bufferSize) {
      remove(s, link, '网络拥堵，已断开该连接');
      return false;
    }
    try {
      conn.send(packet);
      link.sent = performance.now();
      return present(s, link);
    } catch {
      remove(s, link, disconnected);
      return false;
    }
  }

  function send(data, id) {
    const s = current;
    if (!s?.live.size || typeof data !== 'string' || data.length > maxBytes) return false;
    if (id !== undefined && (!validId(id) || !s.live.has(id))) return false;
    const bytes = encoder.encode(data);
    if (bytes.length > maxBytes) return false;
    if (id !== undefined) return write(s, s.live.get(id), bytes.buffer);
    let delivered = false;
    for (const link of s.live.values()) {
      if (write(s, link, bytes.buffer)) delivered = true;
    }
    return delivered;
  }

  function pulse(s) {
    const now = performance.now();
    for (const link of s.live.values()) {
      if (now - link.received > 18000) remove(s, link, '队友长时间没有响应，请重新连接');
      else if (now - link.sent > 2200) write(s, link, 'ping');
    }
  }

  function start(s, link) {
    clearTimeout(s.timeout);
    clearTimeout(link.timeout);
    link.id = nextId++;
    link.received = performance.now();
    s.live.set(link.id, link);
    // A guest and a two-player host no longer need signaling. A larger room
    // stays listed under the same invitation so newly freed slots can be filled.
    if (!s.host || s.limit === 1) s.peer.disconnect();
    if (!s.pulse) s.pulse = setInterval(() => pulse(s), 2500);
    if (!s.host) ready(s);
    notify('open', undefined, link.id);
  }

  function refuse(s, conn) {
    if (s.refused.size >= 4) return conn.close();
    const end = () => {
      if (!s.refused.delete(end)) return;
      clearTimeout(timer);
      conn.close();
    };
    const timer = setTimeout(end, 5000);
    s.refused.add(end);
    conn.on('open', () => {
      try { conn.send('full'); } catch { end(); }
    });
    conn.on('error', end);
    conn.on('close', end);
  }

  function attach(s, conn, ticket, guest) {
    if (current !== s || !/^ms-user-[a-f0-9]{32}$/.test(guest) ||
        conn.label !== label || !conn.reliable || conn.serialization !== 'raw') {
      conn.close();
      return;
    }
    // Count handshakes as reservations. Simultaneous offers cannot overbook a room.
    if (s.links.size >= s.limit || [...s.links].some(link => link.guest === guest))
      return refuse(s, conn);
    const link = {conn, guest};
    s.links.add(link);
    const fail = () => remove(s, link, link.id
      ? (s.host && s.limit > 1 ? '队友已离开或网络中断' : disconnected) : blocked);
    const bad = () => remove(s, link, '队友验证失败或数据无效，请确认游戏版本一致');
    link.timeout = setTimeout(fail, 24000);
    conn.on('error', fail);
    conn.on('close', fail);
    conn.on('open', () => {
      if (!s.host) ticket.proofs(guest).then(([join]) => write(s, link, join), bad);
    });
    conn.on('data', packet => {
      if (!present(s, link)) return;
      // Text is reserved for the handshake and heartbeat. Game data uses byte
      // frames, so even a message reading "ping" survives unchanged.
      if (!link.id) {
        if (!s.host && packet === 'full') return finish(s, full);
        if (link.checking || typeof packet !== 'string' || packet.length !== 64) return bad();
        link.checking = true;
        ticket.proofs(guest).then(([join, accept]) => {
          if (!present(s, link)) return;
          if (packet !== (s.host ? join : accept)) return bad();
          if (s.host && !write(s, link, accept)) return;
          start(s, link);
        }, bad);
        return;
      }
      link.received = performance.now();
      if (packet === 'ping') return;
      if (!(packet instanceof ArrayBuffer) || packet.byteLength > maxBytes) return bad();
      let data;
      try { data = decoder.decode(packet); } catch { return bad(); }
      notify('data', data, link.id);
    });
  }

  // PeerJS signaling is only used to introduce new players. If the websocket
  // goes away, keep every existing WebRTC channel and reconnect with backoff.
  function recover(s) {
    if (s !== current || !s.host || s.pending || (s.limit === 1 && s.live.size) || s.retry) return;
    clearTimeout(s.dial);
    if (!s.recovery) {
      s.recovery = setTimeout(() => {
        s.recovery = null;
        if (s === current && !s.live.size && !s.peer.open) finish(s, unreachable);
      }, 36000);
    }
    s.retry = setTimeout(() => {
      s.retry = null;
      if (s !== current || s.peer.open || (s.limit === 1 && s.live.size)) return;
      s.dial = setTimeout(() => {
        if (s === current && !s.peer.open) s.peer.disconnect();
      }, 16000);
      try { s.peer.reconnect(); } catch { recover(s); }
    }, Math.min(30000, 1000 * (2 ** Math.min(s.attempt++, 5))));
  }

  async function connect(s, code) {
    const [{Peer, util}, ticket] = await Promise.all([import('peerjs'), invitation(code)]);
    if (s !== current) return;
    const id = s.host ? ticket.address : 'ms-user-' + token();
    const iceServers = [...util.defaultConfig.iceServers, {urls:'stun:stun.cloudflare.com:3478'}];
    const peer = s.peer = new Peer(id, {secure:true, token:token(), config:{iceServers}});
    peer.on('error', error => {
      if (s === current && s.pending && !(s.links.size && error.type === 'network'))
        finish(s, signalingError(error.type));
    });
    peer.on('disconnected', () => {
      if (s !== current || (!s.host && s.links.size)) return;
      if (s.pending) finish(s, unreachable);
      else recover(s);
    });
    peer.on('close', () => finish(s, s.live.size ? disconnected : unreachable));
    peer.on('call', call => call.close());
    peer.on('connection', conn => {
      if (s.host) attach(s, conn, ticket, conn.peer);
      else conn.close();
    });
    peer.on('open', () => {
      if (s !== current) return;
      clearTimeout(s.dial);
      clearTimeout(s.retry);
      clearTimeout(s.recovery);
      s.retry = s.recovery = null;
      s.attempt = 0;
      if (!s.pending) return;
      if (s.host) {
        idle(s);
        ready(s, {codes: [code.slice(0,5) + '-' + code.slice(5)]});
      } else {
        wait(s, 24000, blocked);
        const conn = peer.connect(ticket.address, {label, serialization: 'raw', reliable: true});
        if (conn) attach(s, conn, ticket, id);
        else finish(s, blocked);
      }
    });
  }

  async function begin(host, value, limit = 1) {
    if (!Number.isInteger(limit) || limit < 1 || limit > 9) throw new Error('来宾人数应为 1 到 9 的整数');
    if (!host && (typeof value !== 'string' || value.length > 64)) throw new Error(invalid);
    if (!globalThis.crypto?.subtle || !globalThis.RTCPeerConnection)
      throw new Error('请使用桌面版或通过 HTTPS 打开游戏后联机');
    const code = host
      ? Array.from(crypto.getRandomValues(new Uint8Array(10)), n => alphabet[n & 31]).join('')
      : value.normalize('NFKC').toUpperCase().replace(/[\s-]/g, '');
    if (!/^[A-HJ-NP-Z2-9]{10}$/.test(code)) throw new Error(invalid);
    close();
    return new Promise((resolve, reject) => {
      const s = current = {host, limit, links:new Set(), live:new Map(), refused:new Set(),
        pending:{resolve, reject}, attempt:0};
      wait(s, 16000, unreachable);
      connect(s, code).catch(() => finish(s, unreachable));
    });
  }
  return {host: (limit = 1) => begin(true, null, limit), join: code => begin(false, code), send, drop, close};
}
