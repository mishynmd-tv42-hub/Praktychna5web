// api.js — модуль взаємодії з REST API / WebSocket

const API_BASE = 'http://localhost:3000/api';

/**
 * Виконати GET-запит до REST API з повторними спробами.
 * @param {string} endpoint  — шлях після /api
 * @param {number} retries   — кількість повторних спроб при помилці
 * @returns {Promise<any>}
 */
async function apiFetch(endpoint, retries = 3) {
  const url = `${API_BASE}${endpoint}`;
  for (let attempt = 1; attempt <= retries; attempt++) {
    try {
      const response = await fetch(url);
      if (!response.ok) {
        throw new Error(`HTTP ${response.status}: ${response.statusText}`);
      }
      return await response.json();
    } catch (err) {
      console.warn(`[API] Спроба ${attempt}/${retries} для ${url} — помилка:`, err.message);
      if (attempt === retries) throw err;
      // Затримка зростає з кожною спробою: 1с, 2с, 3с…
      await new Promise(resolve => setTimeout(resolve, 1000 * attempt));
    }
  }
}

/**
 * Отримати поточний стан підприємства (загальне споживання, піки, тариф).
 */
async function fetchCurrentStatus() {
  return apiFetch('/status');
}

/**
 * Отримати споживання по цехах.
 */
async function fetchWorkshops() {
  return apiFetch('/workshops');
}

/**
 * Отримати добовий профіль навантаження (24 точки — погодинно).
 */
async function fetchDailyProfile() {
  return apiFetch('/profile/daily');
}

/**
 * Отримати прогноз витрат на 7 днів уперед.
 */
async function fetchForecast() {
  return apiFetch('/forecast');
}

/**
 * WebSocket-клієнт для отримання даних у реальному часі.
 * Повертає об'єкт із методом close() для закриття з'єднання.
 *
 * @param {function} onMessage  — callback(data) при надходженні нових даних
 * @param {function} onStatus   — callback(status: 'online'|'offline'|'error')
 * @returns {{ close: function }}
 */
function createWebSocketClient(onMessage, onStatus) {
  let socket = null;
  let reconnectTimer = null;
  let stopped = false;

  function connect() {
    if (stopped) return;

    socket = new WebSocket('ws://localhost:8080');

    socket.onopen = () => {
      console.log('[WS] З\'єднання встановлено');
      onStatus('online');
    };

    socket.onmessage = (event) => {
      try {
        const data = JSON.parse(event.data);
        onMessage(data);
      } catch (e) {
        console.error('[WS] Помилка парсингу повідомлення:', e);
      }
    };

    socket.onerror = (err) => {
      console.error('[WS] Помилка:', err);
      onStatus('error');
    };

    socket.onclose = () => {
      console.warn('[WS] З\'єднання закрито. Перепідключення через 5 с…');
      onStatus('offline');
      if (!stopped) {
        reconnectTimer = setTimeout(connect, 5000);
      }
    };
  }

  connect();

  return {
    close() {
      stopped = true;
      clearTimeout(reconnectTimer);
      if (socket) socket.close();
    }
  };
}
