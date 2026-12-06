const {createConnection, isIP} = require('node:net');

function parseEndpoints(config) {
  if (!config || Array.isArray(config) || typeof config !== 'object') throw new Error('Invalid endpoint configuration');
  const entries = Object.entries(config);
  if (entries.length > 50) throw new Error('Too many endpoints');
  return new Map(entries.map(([id, value]) => {
    if (!/^(0|[1-9]\d{0,9})$/.test(id) || BigInt(id) > 0xffffffffn || !value || !isIP(value.ip) ||
        !Number.isInteger(value.port) || value.port < 1 || value.port > 65535) throw new Error('Invalid node endpoint');
    return [id, {ip: value.ip, port: value.port}];
  }));
}

function tcpReachable({ip, port}, signal) {
  return new Promise(resolve => {
    const socket = createConnection({host: ip, port, signal});
    function finish(ok) {
      socket.destroy();
      resolve(ok);
    }
    socket.setTimeout(2500, () => finish(false));
    socket.once('connect', () => finish(true));
    socket.once('error', () => finish(false));
  });
}

module.exports = {parseEndpoints, tcpReachable};
