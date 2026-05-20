// websocket-server.js — WebSocket сервер реального часу
// Запуск: node websocket-server.js

const WebSocket = require('ws');

const PORT = 8080;
const wss  = new WebSocket.Server({ port: PORT });

const WORKSHOPS = [
  { id: 1, name: 'Цех №1 (Механічний)',   maxMW: 3.5 },
  { id: 2, name: 'Цех №2 (Зварювальний)', maxMW: 2.8 },
  { id: 3, name: 'Цех №3 (Термічний)',    maxMW: 4.2 },
  { id: 4, name: 'Цех №4 (Складальний)',  maxMW: 1.6 },
  { id: 5, name: 'Цех №5 (Компресорний)',maxMW: 2.1 },
  { id: 6, name: 'Допоміжні служби',      maxMW: 0.8 },
];

const TARIFF   = 4.32;
const MAX_TOTAL = WORKSHOPS.reduce((s, w) => s + w.maxMW, 0);

function rnd(base, range) {
  return base + (Math.random() - 0.5) * 2 * range;
}

function generateSnapshot() {
  const workshops = WORKSHOPS.map(w => {
    const factor = 0.5 + Math.random() * 0.45;
    const current = parseFloat((w.maxMW * factor).toFixed(4));
    return {
      id: w.id,
      name: w.name,
      currentMW: current,
      maxMW: w.maxMW,
      demandCoeff: parseFloat(factor.toFixed(3)),
      costToday: parseFloat((current * 1000 * 8 * TARIFF).toFixed(2)),
    };
  });

  const totalMW = workshops.reduce((s, w) => s + w.currentMW, 0);
  const peakMW  = totalMW * rnd(1.12, 0.04);

  return {
    timestamp:    Date.now(),
    totalMW:      parseFloat(totalMW.toFixed(4)),
    peakMW:       parseFloat(peakMW.toFixed(4)),
    peakTime:     Date.now(),
    demandCoeff:  parseFloat((totalMW / MAX_TOTAL).toFixed(3)),
    tariffUAH:    TARIFF,
    dailyCostUAH: parseFloat((totalMW * 1000 * 8 * TARIFF).toFixed(2)),
    workshops,
  };
}

console.log(`WebSocket сервер запущено на ws://localhost:${PORT}`);

wss.on('connection', (ws) => {
  console.log('[WS] Клієнт підключився');

  // Надсилати знімок кожні 2 секунди
  const interval = setInterval(() => {
    if (ws.readyState === WebSocket.OPEN) {
      ws.send(JSON.stringify(generateSnapshot()));
    }
  }, 2000);

  ws.on('message', (msg) => {
    console.log('[WS] Повідомлення від клієнта:', msg.toString());
  });

  ws.on('close', () => {
    console.log('[WS] Клієнт відключився');
    clearInterval(interval);
  });

  ws.on('error', (err) => {
    console.error('[WS] Помилка:', err.message);
    clearInterval(interval);
  });
});
