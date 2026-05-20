// server.js — REST API сервер для моніторингу споживання підприємства
// Запуск: node server.js

const express = require('express');
const cors    = require('cors');
const path    = require('path');

const app  = express();
const PORT = process.env.PORT || 3000;

app.use(cors());
app.use(express.json());
app.use(express.static(path.join(__dirname, 'public')));

// ─── Конфігурація цехів ──────────────────────────────────────────────────────

const WORKSHOPS = [
  { id: 1, name: 'Цех №1 (Механічний)',    maxMW: 3.5  },
  { id: 2, name: 'Цех №2 (Зварювальний)',  maxMW: 2.8  },
  { id: 3, name: 'Цех №3 (Термічний)',     maxMW: 4.2  },
  { id: 4, name: 'Цех №4 (Складальний)',   maxMW: 1.6  },
  { id: 5, name: 'Цех №5 (Компресорний)', maxMW: 2.1  },
  { id: 6, name: 'Допоміжні служби',       maxMW: 0.8  },
];

const TARIFF = 4.32; // грн/кВт·год (тариф 2024)

// ─── Функції генерації даних ─────────────────────────────────────────────────

function rnd(base, range) {
  return base + (Math.random() - 0.5) * 2 * range;
}

function generateWorkshops() {
  return WORKSHOPS.map(w => {
    const factor = 0.55 + Math.random() * 0.4;
    const currentMW = w.maxMW * factor;
    const costToday = currentMW * 1000 * 8 * TARIFF; // приблизно 8 год роботи
    return {
      id: w.id,
      name: w.name,
      currentMW: parseFloat(currentMW.toFixed(4)),
      maxMW: w.maxMW,
      demandCoeff: parseFloat(factor.toFixed(3)),
      costToday: parseFloat(costToday.toFixed(2)),
    };
  });
}

function generateStatus(workshops) {
  const totalMW = workshops.reduce((s, w) => s + w.currentMW, 0);
  const maxTotal = WORKSHOPS.reduce((s, w) => s + w.maxMW, 0);
  const peakMW = totalMW * rnd(1.12, 0.05);
  return {
    timestamp: Date.now(),
    totalMW: parseFloat(totalMW.toFixed(4)),
    peakMW:  parseFloat(peakMW.toFixed(4)),
    peakTime: Date.now() - Math.floor(Math.random() * 7200000),
    demandCoeff: parseFloat((totalMW / maxTotal).toFixed(3)),
    tariffUAH: TARIFF,
    dailyCostUAH: parseFloat((totalMW * 1000 * 8 * TARIFF).toFixed(2)),
    workshops,
  };
}

// ─── API endpoints ────────────────────────────────────────────────────────────

// Поточний стан підприємства
app.get('/api/status', (req, res) => {
  const workshops = generateWorkshops();
  res.json(generateStatus(workshops));
});

// Споживання по цехах
app.get('/api/workshops', (req, res) => {
  res.json(generateWorkshops());
});

// Добовий профіль навантаження (24 точки)
app.get('/api/profile/daily', (req, res) => {
  const profile = [];
  const now = new Date();
  const baseLoad = 9.5; // базове навантаження МВт

  for (let h = 0; h < 24; h++) {
    // Типовий добовий профіль промислового підприємства
    let factor;
    if      (h < 6)  factor = 0.45 + Math.random() * 0.1;   // ніч
    else if (h < 8)  factor = 0.6  + Math.random() * 0.15;  // ранковий розгін
    else if (h < 12) factor = 0.82 + Math.random() * 0.12;  // перша зміна
    else if (h < 13) factor = 0.6  + Math.random() * 0.1;   // обід
    else if (h < 17) factor = 0.8  + Math.random() * 0.14;  // друга зміна
    else if (h < 19) factor = 0.65 + Math.random() * 0.1;   // вечірній спад
    else             factor = 0.4  + Math.random() * 0.1;   // ніч
    profile.push({
      hour: h,
      load: parseFloat((baseLoad * factor).toFixed(4)),
      peak: parseFloat((baseLoad * (factor + 0.12)).toFixed(4)),
    });
  }
  res.json(profile);
});

// Прогноз витрат на 7 днів
app.get('/api/forecast', (req, res) => {
  const forecast = [];
  const baseDaily = 1_200_000; // грн/день
  for (let i = 0; i < 7; i++) {
    const date = Date.now() + i * 86_400_000;
    const weekend = new Date(date).getDay() % 6 === 0; // сб/нд — менше
    forecast.push({
      date,
      costUAH: parseFloat((baseDaily * (weekend ? 0.55 : 1) * rnd(1, 0.1)).toFixed(2)),
    });
  }
  res.json(forecast);
});

// Статус сервера
app.get('/api/health', (req, res) => {
  res.json({ status: 'ok', uptime: process.uptime(), timestamp: Date.now() });
});

// ─── Запуск ───────────────────────────────────────────────────────────────────

app.listen(PORT, () => {
  console.log(`REST API сервер запущено: http://localhost:${PORT}`);
});
