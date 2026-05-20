// charts.js — модуль візуалізації даних

// ─── Утиліти форматування ────────────────────────────────────────────────────

function formatMW(val) {
  if (val >= 1000) return `${(val / 1000).toFixed(2)} ГВт`;
  return `${val.toFixed(3)} МВт`;
}

function formatCurrency(val) {
  return val.toLocaleString('uk-UA', { style: 'currency', currency: 'UAH', maximumFractionDigits: 0 });
}

function formatTime(ts) {
  return new Date(ts).toLocaleTimeString('uk-UA', { hour: '2-digit', minute: '2-digit', second: '2-digit' });
}

function formatDate(ts) {
  return new Date(ts).toLocaleDateString('uk-UA', { weekday: 'short', day: '2-digit', month: '2-digit' });
}

// ─── Лінійний графік: добовий профіль навантаження ──────────────────────────

let loadProfileChart = null;

function initLoadProfileChart() {
  const ctx = document.getElementById('loadProfileChart').getContext('2d');
  loadProfileChart = new Chart(ctx, {
    type: 'line',
    data: {
      labels: [],
      datasets: [
        {
          label: 'Фактичне навантаження (МВт)',
          data: [],
          borderColor: '#0d6efd',
          backgroundColor: 'rgba(13,110,253,0.08)',
          borderWidth: 2,
          tension: 0.4,
          fill: true,
          pointRadius: 3,
        },
        {
          label: 'Пікове (МВт)',
          data: [],
          borderColor: '#dc3545',
          borderDash: [6, 3],
          borderWidth: 1.5,
          pointRadius: 0,
          fill: false,
        }
      ]
    },
    options: {
      responsive: true,
      animation: { duration: 300 },
      plugins: {
        legend: { position: 'top', labels: { font: { size: 11 } } },
        tooltip: {
          callbacks: {
            label: ctx => ` ${ctx.parsed.y.toFixed(3)} МВт`
          }
        }
      },
      scales: {
        x: { title: { display: true, text: 'Час' }, ticks: { font: { size: 10 } } },
        y: { title: { display: true, text: 'МВт' }, beginAtZero: true, ticks: { font: { size: 10 } } }
      }
    }
  });
  return loadProfileChart;
}

/**
 * Оновити графік профілю одною новою точкою (режим реального часу).
 * Зберігає не більше maxPoints останніх точок.
 */
function pushLoadProfilePoint(label, value, peakValue, maxPoints = 30) {
  if (!loadProfileChart) return;
  loadProfileChart.data.labels.push(label);
  loadProfileChart.data.datasets[0].data.push(value);
  loadProfileChart.data.datasets[1].data.push(peakValue);

  if (loadProfileChart.data.labels.length > maxPoints) {
    loadProfileChart.data.labels.shift();
    loadProfileChart.data.datasets[0].data.shift();
    loadProfileChart.data.datasets[1].data.shift();
  }
  loadProfileChart.update('none');
}

/**
 * Завантажити повний добовий профіль (масив з 24 об'єктів { hour, load, peak }).
 */
function setLoadProfileFull(hourlyData) {
  if (!loadProfileChart) return;
  loadProfileChart.data.labels = hourlyData.map(d => `${String(d.hour).padStart(2,'0')}:00`);
  loadProfileChart.data.datasets[0].data = hourlyData.map(d => d.load);
  loadProfileChart.data.datasets[1].data = hourlyData.map(d => d.peak);
  loadProfileChart.update();
}

// ─── Кругова діаграма: споживання по цехах ──────────────────────────────────

let workshopPieChart = null;
const PIE_COLORS = ['#0d6efd','#198754','#ffc107','#dc3545','#0dcaf0','#6f42c1','#fd7e14','#20c997'];

function initWorkshopPieChart() {
  const ctx = document.getElementById('workshopPieChart').getContext('2d');
  workshopPieChart = new Chart(ctx, {
    type: 'doughnut',
    data: { labels: [], datasets: [{ data: [], backgroundColor: PIE_COLORS, borderWidth: 1 }] },
    options: {
      responsive: true,
      plugins: {
        legend: { position: 'right', labels: { font: { size: 10 }, boxWidth: 12 } },
        tooltip: {
          callbacks: {
            label: ctx => ` ${ctx.label}: ${ctx.parsed.toFixed(3)} МВт (${
              ((ctx.parsed / ctx.chart.data.datasets[0].data.reduce((a,b)=>a+b,0))*100).toFixed(1)
            }%)`
          }
        }
      }
    }
  });
  return workshopPieChart;
}

function updateWorkshopPieChart(workshops) {
  if (!workshopPieChart) return;
  workshopPieChart.data.labels = workshops.map(w => w.name);
  workshopPieChart.data.datasets[0].data = workshops.map(w => w.currentMW);
  workshopPieChart.update();
}

// ─── Стовпчаста діаграма: прогноз витрат на тиждень ────────────────────────

let forecastChart = null;

function initForecastChart() {
  const ctx = document.getElementById('forecastChart').getContext('2d');
  forecastChart = new Chart(ctx, {
    type: 'bar',
    data: {
      labels: [],
      datasets: [{
        label: 'Прогноз витрат (грн)',
        data: [],
        backgroundColor: 'rgba(13,110,253,0.6)',
        borderColor: '#0d6efd',
        borderWidth: 1,
      }]
    },
    options: {
      responsive: true,
      plugins: { legend: { display: false } },
      scales: {
        x: { ticks: { font: { size: 10 } } },
        y: {
          title: { display: true, text: 'грн' },
          ticks: {
            font: { size: 10 },
            callback: v => v.toLocaleString('uk-UA')
          }
        }
      }
    }
  });
  return forecastChart;
}

function updateForecastChart(forecastData) {
  if (!forecastChart) return;
  forecastChart.data.labels = forecastData.map(d => formatDate(d.date));
  forecastChart.data.datasets[0].data = forecastData.map(d => d.costUAH);
  forecastChart.update();
}

// ─── Таблиця: споживання по цехах ────────────────────────────────────────────

function renderWorkshopTable(workshops) {
  const container = document.getElementById('workshopTable');

  const rows = workshops.map(w => {
    const pct = ((w.currentMW / w.maxMW) * 100).toFixed(1);
    const loadClass = pct >= 90 ? 'load-critical' : pct >= 75 ? 'load-high' : '';
    const barColor  = pct >= 90 ? 'bg-danger' : pct >= 75 ? 'bg-warning' : 'bg-success';
    return `
      <tr class="${loadClass}">
        <td>${w.name}</td>
        <td>${w.currentMW.toFixed(3)}</td>
        <td>${w.maxMW.toFixed(3)}</td>
        <td>
          <div class="progress" style="height:14px;min-width:80px">
            <div class="progress-bar ${barColor}" style="width:${pct}%" title="${pct}%"></div>
          </div>
          <small>${pct}%</small>
        </td>
        <td>${w.demandCoeff.toFixed(2)}</td>
        <td>${formatCurrency(w.costToday)}</td>
      </tr>`;
  }).join('');

  container.innerHTML = `
    <table class="table table-sm table-hover mb-0">
      <thead>
        <tr>
          <th>Цех</th>
          <th>Зараз, МВт</th>
          <th>Макс, МВт</th>
          <th>Завантаження</th>
          <th>Кд</th>
          <th>Витрати сьогодні</th>
        </tr>
      </thead>
      <tbody>${rows}</tbody>
    </table>`;
}

// ─── Журнал подій ─────────────────────────────────────────────────────────────

const MAX_LOG_ENTRIES = 50;
const eventEntries = [];

function logEvent(message, level = 'info') {
  const time = formatTime(Date.now());
  eventEntries.unshift({ time, message, level });
  if (eventEntries.length > MAX_LOG_ENTRIES) eventEntries.pop();

  const log = document.getElementById('eventLog');
  log.innerHTML = eventEntries
    .map(e => `<div class="event-item ${e.level === 'warn' ? 'warn' : e.level === 'error' ? 'error' : ''}">`
             + `[${e.time}] ${e.message}</div>`)
    .join('');
}
