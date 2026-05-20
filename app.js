// app.js — головна логіка застосунку «Моніторинг споживання підприємства»

class EnterpriseMonitor {
  constructor() {
    this.wsClient = null;
    this.viewMode = 'live';        // 'live' | 'day'
    this.lastStatus = null;

    // Ініціалізація графіків
    initLoadProfileChart();
    initWorkshopPieChart();
    initForecastChart();

    logEvent('Застосунок запущено. Ініціалізація…');

    // Завантаження статичних даних (добовий профіль + прогноз)
    this._loadStaticData();

    // Підключення до WebSocket (реальний час)
    this._connectWebSocket();
  }

  // ── Публічний метод: перемикання режиму перегляду ──────────────────────────

  setView(mode) {
    this.viewMode = mode;
    if (mode === 'day') {
      logEvent('Перемикання на добовий профіль…');
      fetchDailyProfile()
        .then(data => {
          setLoadProfileFull(data);
          logEvent(`Добовий профіль завантажено (${data.length} точок)`);
        })
        .catch(err => logEvent(`Помилка завантаження профілю: ${err.message}`, 'error'));
    } else {
      logEvent('Перемикання на реальний час');
    }
  }

  // ── Приватні методи ─────────────────────────────────────────────────────────

  _loadStaticData() {
    // Прогноз витрат
    fetchForecast()
      .then(data => {
        updateForecastChart(data);
        logEvent('Прогноз витрат на тиждень завантажено');
      })
      .catch(err => logEvent(`Помилка прогнозу: ${err.message}`, 'warn'));

    // Початковий стан цехів
    fetchWorkshops()
      .then(workshops => {
        updateWorkshopPieChart(workshops);
        renderWorkshopTable(workshops);
        logEvent(`Дані цехів завантажено (${workshops.length} цехів)`);
      })
      .catch(err => logEvent(`Помилка цехів: ${err.message}`, 'warn'));
  }

  _connectWebSocket() {
    this.wsClient = createWebSocketClient(
      (data) => this._onWsMessage(data),
      (status) => this._onWsStatus(status)
    );
  }

  _onWsStatus(status) {
    const badge = document.getElementById('connectionStatus');
    const labels = { online: 'Онлайн', offline: 'Офлайн', error: 'Помилка' };
    const classes = { online: 'status-online', offline: 'status-offline', error: 'status-offline' };
    badge.textContent = labels[status] || status;
    badge.className = `badge ${classes[status] || 'status-waiting'}`;
    logEvent(`WebSocket: ${labels[status] || status}`, status !== 'online' ? 'warn' : 'info');
  }

  _onWsMessage(data) {
    this.lastStatus = data;
    this._updateKpiCards(data);

    // Оновлення графіка реального часу
    if (this.viewMode === 'live') {
      const label = new Date(data.timestamp).toLocaleTimeString('uk-UA');
      pushLoadProfilePoint(label, data.totalMW, data.peakMW);
    }

    // Оновлення цехів
    if (data.workshops) {
      updateWorkshopPieChart(data.workshops);
      renderWorkshopTable(data.workshops);
    }

    // Попередження при критичному завантаженні
    if (data.demandCoeff >= 0.9) {
      logEvent(`⚠ Критичне навантаження: Кд = ${data.demandCoeff.toFixed(2)}`, 'warn');
    }
  }

  _updateKpiCards(data) {
    // Загальне споживання
    document.getElementById('totalConsumption').textContent =
      `${data.totalMW.toFixed(3)} МВт`;
    const delta = this.lastStatus ? (data.totalMW - (this.lastStatus.totalMW || data.totalMW)) : 0;
    document.getElementById('totalTrend').textContent =
      delta !== 0 ? `${delta > 0 ? '▲' : '▼'} ${Math.abs(delta).toFixed(3)} від попереднього` : '—';

    // Пікове навантаження
    document.getElementById('peakLoad').textContent = `${data.peakMW.toFixed(3)} МВт`;
    document.getElementById('peakTime').textContent =
      `Зафіксовано о ${new Date(data.peakTime || data.timestamp).toLocaleTimeString('uk-UA')}`;

    // Коефіцієнт попиту
    document.getElementById('demandCoeff').textContent =
      `${(data.demandCoeff * 100).toFixed(1)} %`;
    document.getElementById('demandNote').textContent =
      data.demandCoeff >= 0.9 ? '⚠ Критично' :
      data.demandCoeff >= 0.75 ? '⚠ Підвищений' : 'В нормі';

    // Вартість
    document.getElementById('dailyCost').textContent =
      data.dailyCostUAH.toLocaleString('uk-UA') + ' грн';
    document.getElementById('tariffInfo').textContent =
      `Тариф: ${data.tariffUAH.toFixed(4)} грн/кВт·год`;
  }
}

// Запуск після завантаження DOM
document.addEventListener('DOMContentLoaded', () => {
  window.app = new EnterpriseMonitor();
});
