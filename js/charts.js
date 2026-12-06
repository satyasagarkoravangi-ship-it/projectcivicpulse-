/**
 * Pure Vanilla SVG & HTML Charts for CivicPulse Government Portal (Zero external dependencies)
 */
const CivicCharts = (() => {
  const GOV_PALETTE = ['#174A78', '#E69A32', '#23834A', '#2B6CB0', '#D4AF37', '#64748B'];

  function renderHorizontalBars(container, items, palette = GOV_PALETTE) {
    if (!container) return;
    const total = items.reduce((s, i) => s + i.value, 0) || 1;
    const max = Math.max(1, ...items.map((i) => i.value));
    container.innerHTML = items
      .map((item, idx) => {
        const pct = item.pct !== undefined ? item.pct : Math.round((item.value / max) * 100);
        const sharePct = Math.round((item.value / total) * 100);
        const color = item.color || palette[idx % palette.length];
        const suffix = item.unit ? `${item.value} ${item.unit}` : `${sharePct}% <span class="muted">(${item.value})</span>`;
        return `
          <div class="cat-prog-row">
            <div class="cat-prog-label" title="${item.label}">${item.shortLabel || item.label}</div>
            <div class="cat-prog-right">
              <div class="cat-prog-track">
                <div class="cat-prog-fill" style="width:${Math.max(item.value ? 10 : 0, pct)}%;background:${color};"></div>
              </div>
              <div class="cat-prog-meta">${suffix}</div>
            </div>
          </div>
        `;
      })
      .join('');
  }

  function renderServiceRing(container, percentage, labelText = 'Service Level', targetText = 'Target 75%') {
    if (!container) return;
    const pct = Math.max(0, Math.min(100, Number(percentage) || 0));
    const size = 114;
    const stroke = 9;
    const radius = (size - stroke) / 2;
    const circumference = 2 * Math.PI * radius;
    const filled = (pct / 100) * circumference;
    const strokeColor = pct >= 75 ? '#23834A' : pct >= 45 ? '#E69A32' : '#DC2626';

    container.innerHTML = `
      <div class="service-ring-box">
        <svg width="${size}" height="${size}" viewBox="0 0 ${size} ${size}" aria-label="${labelText}">
          <circle cx="${size / 2}" cy="${size / 2}" r="${radius}" fill="none" stroke="#E2E8F0" stroke-width="${stroke}" />
          <circle cx="${size / 2}" cy="${size / 2}" r="${radius}" fill="none"
            stroke="${strokeColor}" stroke-width="${stroke}" stroke-linecap="round"
            stroke-dasharray="${filled} ${circumference - filled}"
            transform="rotate(-90 ${size / 2} ${size / 2})" />
        </svg>
        <div class="service-ring-center">
          <small class="ring-title">${labelText}</small>
          <strong class="ring-val">${pct.toFixed(1)}%</strong>
          <small class="ring-target">${targetText}</small>
        </div>
      </div>
    `;
  }

  function renderDualLineChart(container, series, labels = { primary: 'Pending', secondary: 'In Progress' }) {
    if (!container || !series || !series.length) return;
    const w = 860;
    const h = 240;
    const padL = 44;
    const padR = 24;
    const padT = 26;
    const padB = 34;
    const innerW = w - padL - padR;
    const innerH = h - padT - padB;

    const maxVal = Math.max(5, ...series.map((p) => Math.max(p.primary, p.secondary)));
    const yCeiling = Math.ceil(maxVal / 5) * 5;
    const stepX = series.length > 1 ? innerW / (series.length - 1) : innerW;

    const pCoords = series.map((p, i) => ({
      ...p,
      x: padL + i * stepX,
      y1: padT + innerH - (p.primary / yCeiling) * innerH,
      y2: padT + innerH - (p.secondary / yCeiling) * innerH,
    }));

    const line1 = pCoords.map((c) => `${c.x.toFixed(1)},${c.y1.toFixed(1)}`).join(' ');
    const line2 = pCoords.map((c) => `${c.x.toFixed(1)},${c.y2.toFixed(1)}`).join(' ');

    const ySteps = [0, 0.25, 0.5, 0.75, 1];
    const grid = ySteps
      .map((ratio) => {
        const y = padT + innerH * (1 - ratio);
        const val = Math.round(yCeiling * ratio);
        return `
          <line x1="${padL}" y1="${y}" x2="${w - padR}" y2="${y}" stroke="#E2E8F0" stroke-width="1"/>
          <text x="${padL - 10}" y="${y + 4}" text-anchor="end" font-size="11" fill="#64748B">${val}</text>
        `;
      })
      .join('');

    const xLabels = pCoords
      .map(
        (c, idx) =>
          pCoords.length > 15 && idx % 2 === 1
            ? ''
            : `<text x="${c.x}" y="${h - 8}" text-anchor="middle" font-size="11" fill="#64748B">${c.label}</text>`
      )
      .join('');

    const focusIdx = Math.max(0, pCoords.length - 2);
    const focus = pCoords[focusIdx] || pCoords[0];
    const tooltipX = Math.min(Math.max(focus.x - 95, padL + 10), w - 210);
    const tooltipY = Math.max(12, Math.min(focus.y1 - 68, 70));

    container.innerHTML = `
      <div class="dual-chart-wrap">
        <svg viewBox="0 0 ${w} ${h}" width="100%" height="240" aria-label="Total Complaints Trend">
          ${grid}
          <polyline fill="none" stroke="#174A78" stroke-width="2.5" points="${line1}" />
          <polyline fill="none" stroke="#23834A" stroke-width="2.5" points="${line2}" />
          ${pCoords
            .map(
              (c, i) => `
              <g class="chart-hover-col" data-idx="${i}" style="cursor:pointer;">
                <line x1="${c.x}" y1="${padT}" x2="${c.x}" y2="${padT + innerH}" stroke="transparent" stroke-width="26" />
                <circle class="pt-p" cx="${c.x}" cy="${c.y1}" r="${i === focusIdx ? 5.5 : 3.5}" fill="#174A78" stroke="#FFFFFF" stroke-width="2" />
                <circle class="pt-s" cx="${c.x}" cy="${c.y2}" r="${i === focusIdx ? 5 : 3}" fill="#23834A" stroke="#FFFFFF" stroke-width="1.8" />
              </g>
            `
            )
            .join('')}
          ${xLabels}
          <g transform="translate(${tooltipX}, ${tooltipY})" class="svg-tooltip" id="svgDualTooltip">
            <rect width="186" height="62" rx="8" fill="#FFFFFF" stroke="#CBD5E1" filter="drop-shadow(0 4px 12px rgba(16,36,58,0.12))" />
            <text class="tt-date" x="12" y="16" font-size="10.5" font-weight="700" fill="#64748B">${focus.label}</text>
            <line x1="12" y1="31" x2="24" y2="31" stroke="#174A78" stroke-width="2.5" stroke-linecap="round"/>
            <text x="32" y="35" font-size="11.5" fill="#334155">${labels.primary}</text>
            <text class="tt-val1" x="174" y="35" text-anchor="end" font-size="12" font-weight="700" fill="#10243A">${focus.primary}</text>
            <line x1="12" y1="50" x2="24" y2="50" stroke="#23834A" stroke-width="2.5" stroke-linecap="round"/>
            <text x="32" y="54" font-size="11.5" fill="#334155">${labels.secondary}</text>
            <text class="tt-val2" x="174" y="54" text-anchor="end" font-size="12" font-weight="700" fill="#10243A">${focus.secondary}</text>
          </g>
        </svg>
      </div>
    `;

    const svg = container.querySelector('svg');
    const tt = container.querySelector('#svgDualTooltip');
    if (svg && tt) {
      svg.querySelectorAll('.chart-hover-col').forEach((col) => {
        col.addEventListener('mouseenter', () => {
          const idx = Number(col.dataset.idx);
          const pt = pCoords[idx];
          if (!pt) return;
          const tx = Math.min(Math.max(pt.x - 95, padL + 10), w - 210);
          const ty = Math.max(10, Math.min(pt.y1 - 68, 70));
          tt.setAttribute('transform', `translate(${tx}, ${ty})`);
          tt.querySelector('.tt-date').textContent = pt.label;
          tt.querySelector('.tt-val1').textContent = pt.primary;
          tt.querySelector('.tt-val2').textContent = pt.secondary;
        });
      });
    }
  }

  function renderBarChart(container, series, options = {}) {
    if (!container || !series || !series.length) return;
    const w = 520;
    const h = 215;
    const padL = 36;
    const padR = 16;
    const padT = 22;
    const padB = 34;
    const innerW = w - padL - padR;
    const innerH = h - padT - padB;

    const primaryColor = options.primaryColor || '#174A78';
    const secondaryColor = options.secondaryColor || '#23834A';
    const maxVal = Math.max(4, ...series.map((s) => Math.max(s.total || 0, s.resolved || 0)));
    const yCeiling = Math.ceil(maxVal / 2) * 2;
    const groupW = innerW / series.length;
    const barW = Math.min(22, groupW * 0.34);

    const grid = [0, 0.5, 1]
      .map((r) => {
        const y = padT + innerH * (1 - r);
        const v = Math.round(yCeiling * r);
        return `
          <line x1="${padL}" y1="${y}" x2="${w - padR}" y2="${y}" stroke="#E2E8F0" stroke-width="1"/>
          <text x="${padL - 8}" y="${y + 4}" text-anchor="end" font-size="10.5" fill="#64748B">${v}</text>
        `;
      })
      .join('');

    const bars = series
      .map((s, i) => {
        const cx = padL + i * groupW + groupW / 2;
        const h1 = ((s.total || 0) / yCeiling) * innerH;
        const h2 = ((s.resolved || 0) / yCeiling) * innerH;
        const y1 = padT + innerH - h1;
        const y2 = padT + innerH - h2;
        return `
          <g>
            <rect x="${(cx - barW - 2).toFixed(1)}" y="${y1.toFixed(1)}" width="${barW.toFixed(1)}" height="${h1.toFixed(1)}" rx="3" fill="${primaryColor}">
              <title>${s.label} — Logged: ${s.total || 0}</title>
            </rect>
            <rect x="${(cx + 2).toFixed(1)}" y="${y2.toFixed(1)}" width="${barW.toFixed(1)}" height="${h2.toFixed(1)}" rx="3" fill="${secondaryColor}">
              <title>${s.label} — Resolved: ${s.resolved || 0}</title>
            </rect>
            <text x="${cx.toFixed(1)}" y="${h - 10}" text-anchor="middle" font-size="11" fill="#475569">${s.label}</text>
          </g>
        `;
      })
      .join('');

    container.innerHTML = `
      <div class="bar-chart-wrap">
        <div class="bar-chart-legend">
          <span><i style="background:${primaryColor}"></i> ${options.primaryLabel || 'Logged'}</span>
          <span><i style="background:${secondaryColor}"></i> ${options.secondaryLabel || 'Resolved'}</span>
        </div>
        <svg viewBox="0 0 ${w} ${h}" width="100%" height="205" aria-label="Period Complaint Bar Chart">
          ${grid}
          ${bars}
        </svg>
      </div>
    `;
  }

  function renderDonut(container, segments, totalLabel = 'Total') {
    if (!container) return;
    const total = segments.reduce((sum, s) => sum + s.value, 0);
    const size = 165;
    const stroke = 24;
    const radius = (size - stroke) / 2;
    const circumference = 2 * Math.PI * radius;

    let offset = 0;
    const circles =
      total === 0
        ? `<circle cx="${size / 2}" cy="${size / 2}" r="${radius}" fill="none" stroke="#E2E8F0" stroke-width="${stroke}" />`
        : segments
            .filter((s) => s.value > 0)
            .map((seg) => {
              const len = (seg.value / total) * circumference;
              const el = `<circle cx="${size / 2}" cy="${size / 2}" r="${radius}" fill="none"
                stroke="${seg.color}" stroke-width="${stroke}"
                stroke-dasharray="${len} ${circumference - len}"
                stroke-dashoffset="${-offset}"
                transform="rotate(-90 ${size / 2} ${size / 2})"/>`;
              offset += len;
              return el;
            })
            .join('');

    const legend = segments
      .map(
        (s) => `
        <div class="legend-item">
          <span class="legend-dot" style="background:${s.color}"></span>
          <span>${s.label}: <strong>${s.value}</strong></span>
        </div>`
      )
      .join('');

    container.innerHTML = `
      <div class="donut-wrap">
        <svg width="${size}" height="${size}" viewBox="0 0 ${size} ${size}" aria-label="Status distribution donut chart">
          ${circles}
          <text x="50%" y="48%" text-anchor="middle" font-size="22" font-weight="800" fill="#10243A">${total}</text>
          <text x="50%" y="62%" text-anchor="middle" font-size="11" fill="#64748B">${totalLabel}</text>
        </svg>
        <div class="donut-legend">${legend}</div>
      </div>
    `;
  }

  return {
    renderHorizontalBars,
    renderServiceRing,
    renderDualLineChart,
    renderBarChart,
    renderDonut,
  };
})();
