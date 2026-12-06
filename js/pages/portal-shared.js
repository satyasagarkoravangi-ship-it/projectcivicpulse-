/**
 * CivicPulse — Shared UI Helpers for Separate User (user.html) & Admin (admin.html) Pages
 */
window.CivicPortal = (function () {
  'use strict';

  var mapState = {
    mode: 'google',
    statusFilter: 'All',
    zoom: 1,
    selectedId: null,
    crewActive: false,
    crewProgress: 0.15,
    crewTimer: null,
    userLat: null,
    userLng: null,
    leafletMap: null,
    leafletLayer: null,
  };

  function $(sel) {
    return document.querySelector(sel);
  }

  function $$(sel) {
    return Array.prototype.slice.call(document.querySelectorAll(sel));
  }

  function t(key) {
    return window.CivicI18n ? window.CivicI18n.t(key) : key;
  }

  function escapeHtml(str) {
    return String(str == null ? '' : str)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  function formatDate(iso) {
    if (!iso) return '—';
    try {
      return new Date(iso).toLocaleDateString(undefined, {
        month: 'short',
        day: '2-digit',
        year: 'numeric',
      });
    } catch (e) {
      return String(iso).slice(0, 10);
    }
  }

  function showToast(message, type) {
    var container = $('#toastContainer');
    if (!container) return;
    var el = document.createElement('div');
    el.className = 'toast ' + (type || 'info');
    el.textContent = message;
    container.appendChild(el);
    setTimeout(function () {
      el.remove();
    }, 3400);
  }

  function statusBadgeHtml(status) {
    var cls = status === 'Resolved' ? 'badge-resolved' : status === 'In Progress' ? 'badge-progress' : 'badge-pending';
    var key = 'status_' + String(status || 'Pending').replace(/\s+/g, '_');
    return '<span class="badge ' + cls + '">' + escapeHtml(t(key) || status) + '</span>';
  }

  function priorityBadgeHtml(priority) {
    var cls =
      priority === 'Critical'
        ? 'prio-critical'
        : priority === 'High'
        ? 'prio-high'
        : priority === 'Low'
        ? 'prio-low'
        : 'prio-medium';
    var key = 'prio_' + String(priority || 'Medium');
    return '<span class="badge ' + cls + '">' + escapeHtml(t(key) || priority) + '</span>';
  }

  function categoryPhotoUrl(category) {
    var map = {
      'Road Damage & Potholes': 'assets/photo-road.jpg',
      'Drainage & Sewage': 'assets/photo-drain.jpg',
      'Water Supply': 'assets/photo-water.jpg',
      'Garbage & Sanitation': 'assets/photo-sanitation.jpg',
      'Streetlight Failure': 'assets/photo-streetlight.jpg',
    };
    return map[category] || 'assets/logo.svg';
  }

  function upvoteButtonHtml(c) {
    var voted = CivicStore.hasUserUpvoted(c);
    var count = typeof c.upvotes === 'number' ? c.upvotes : 0;
    return (
      '<button type="button" class="upvote-btn' + (voted ? ' voted' : '') + '" data-upvote-id="' + escapeHtml(c.id) + '" title="Upvote to prioritize">' +
        '👍 <span>' + count + '</span>' +
      '</button>'
    );
  }

  function buildComplaintCard(c) {
    var photo = (c.photos && c.photos[0]) || categoryPhotoUrl(c.category);
    var pct = typeof c.progressPct === 'number' ? c.progressPct : c.status === 'Resolved' ? 100 : c.status === 'In Progress' ? 65 : 15;
    var fillCls = c.status === 'Resolved' ? 'wp-fill-resolved' : c.status === 'In Progress' ? 'wp-fill-progress' : 'wp-fill-pending';

    return (
      '<article class="complaint-card">' +
        '<div class="card-media">' +
          '<img src="' + escapeHtml(photo) + '" alt="' + escapeHtml(c.title) + '" loading="lazy" />' +
          '<span class="card-id-tag">' + escapeHtml(c.id) + '</span>' +
        '</div>' +
        '<div class="card-body">' +
          '<div class="card-badges">' + statusBadgeHtml(c.status) + priorityBadgeHtml(c.priority) + '</div>' +
          '<h4 class="card-title">' + escapeHtml(c.title) + '</h4>' +
          '<p class="card-desc">' + escapeHtml(c.description) + '</p>' +
          '<div class="work-progress-wrap">' +
            '<div class="work-progress-top"><span>' + escapeHtml(t('th_progress')) + '</span><span>' + pct + '%</span></div>' +
            '<div class="work-progress-track"><div class="work-progress-fill ' + fillCls + '" style="width:' + pct + '%"></div></div>' +
          '</div>' +
          '<div class="card-meta">' +
            '<span>📍 ' + escapeHtml(c.ward) + '</span>' +
            '<span>' + formatDate(c.createdAt) + '</span>' +
          '</div>' +
        '</div>' +
        '<div class="card-footer">' +
          upvoteButtonHtml(c) +
          '<button type="button" class="btn btn-outline btn-sm" data-open-id="' + escapeHtml(c.id) + '">' + escapeHtml(t('btn_details') || 'Details') + '</button>' +
        '</div>' +
      '</article>'
    );
  }

  function buildOfficerReviewCard(entry, currentUserId) {
    var c = entry.complaint;
    var u = entry.update;
    var isOwn = currentUserId && c.userId === currentUserId;
    var fillCls = u.status === 'Resolved' ? 'wp-fill-resolved' : u.status === 'In Progress' ? 'wp-fill-progress' : 'wp-fill-pending';
    var mediaHtml = (u.media || [])
      .slice(0, 2)
      .map(function (m) {
        if (m.type === 'video') {
          return '<div class="orm-item"><video src="' + escapeHtml(m.src) + '" controls preload="metadata"></video></div>';
        }
        return '<div class="orm-item"><img src="' + escapeHtml(m.src) + '" alt="' + escapeHtml(m.name || 'Field photo') + '" loading="lazy" /></div>';
      })
      .join('');

    return (
      '<article class="officer-review-card">' +
        '<div class="officer-review-head">' +
          '<div class="officer-id-left">' +
            '<div class="officer-avatar-badge">👷</div>' +
            '<div><strong>' + escapeHtml(u.officerName || 'Municipal Officer') + '</strong><small>' + escapeHtml(u.department || c.department) + '</small></div>' +
          '</div>' +
          '<div class="officer-head-badges">' +
            '<span class="officer-verified-chip">✔ Official</span>' +
            (isOwn ? '<span class="officer-own-chip">My Issue</span>' : '') +
          '</div>' +
        '</div>' +
        '<div class="officer-comp-ref">' +
          '<code>' + escapeHtml(c.id) + '</code>' +
          '<span>' + escapeHtml(c.title) + '</span>' +
        '</div>' +
        '<div class="work-progress-wrap">' +
          '<div class="work-progress-top"><span>Work Completion</span><span>' + u.progressPct + '%</span></div>' +
          '<div class="work-progress-track"><div class="work-progress-fill ' + fillCls + '" style="width:' + u.progressPct + '%"></div></div>' +
        '</div>' +
        '<p class="officer-review-note">' + escapeHtml(u.reviewNote) + '</p>' +
        (mediaHtml ? '<div class="officer-review-media">' + mediaHtml + '</div>' : '') +
        '<div class="officer-review-foot">' +
          '<small>' + formatDate(u.at) + '</small>' +
          '<button type="button" class="btn btn-outline btn-sm" data-open-id="' + escapeHtml(c.id) + '">Inspect Issue</button>' +
        '</div>' +
      '</article>'
    );
  }

  function renderDepartmentDirectory(containerId) {
    var grid = document.getElementById(containerId || 'deptDirectoryGrid');
    if (!grid) return;
    var depts = CivicStore.getAllDepartments();
    grid.innerHTML = depts
      .map(function (d, idx) {
        return (
          '<article class="dept-contact-card">' +
            '<span class="dept-order-badge">#' + (idx + 1) + '</span>' +
            '<div class="dept-contact-head">' +
              '<span class="cat-icon">' + d.emoji + '</span>' +
              '<div><strong>' + escapeHtml(d.department) + '</strong><small class="muted">' + escapeHtml(d.category) + '</small></div>' +
            '</div>' +
            '<div class="dept-contact-lines">' +
              '<span>📞 Helpline: <a href="tel:' + escapeHtml(d.helpline) + '">' + escapeHtml(d.helpline) + '</a></span>' +
              '<span>🏢 Control Room: <a href="tel:' + escapeHtml(d.controlRoom) + '">' + escapeHtml(d.controlRoom) + '</a></span>' +
              '<span>👮 ' + escapeHtml(d.officer) + ': <a href="tel:' + escapeHtml(d.officerPhone) + '">' + escapeHtml(d.officerPhone) + '</a></span>' +
              '<span>✉️ <a href="mailto:' + escapeHtml(d.email) + '">' + escapeHtml(d.email) + '</a></span>' +
            '</div>' +
          '</article>'
        );
      })
      .join('');
  }

  function coordsToMapPct(lat, lng) {
    var x = Math.max(8, Math.min(92, ((Number(lng || 72.8777) - 72.82) / 0.11) * 100));
    var y = Math.max(10, Math.min(88, ((19.12 - Number(lat || 19.076)) / 0.09) * 100));
    return { x: x, y: y };
  }

  function renderLiveMap(allList) {
    var complaints = allList || CivicStore.getComplaints();
    var visible = CivicStore.filterComplaints(complaints, { status: mapState.statusFilter });

    $$('.map-pill').forEach(function (p) {
      p.classList.toggle('active', p.dataset.mapStatus === mapState.statusFilter);
    });

    var canvas = $('#liveMapCanvas');
    if (canvas) canvas.style.transform = 'scale(' + mapState.zoom + ')';

    var pinsLayer = $('#liveMapPinsLayer');
    var routeSvg = $('#mapRouteSvg');
    var infoCard = $('#mapInfoCard');

    if (!visible.length) {
      if (pinsLayer) pinsLayer.innerHTML = '';
      if (routeSvg) routeSvg.innerHTML = '';
      if (infoCard) infoCard.classList.add('hidden');
      return;
    }

    var selected = visible.find(function (c) { return c.id === mapState.selectedId; }) || visible[0];
    mapState.selectedId = selected.id;

    if (pinsLayer) {
      pinsLayer.innerHTML = visible
        .map(function (c) {
          var pos = coordsToMapPct(c.lat, c.lng);
          var cls = c.status === 'Resolved' ? 'resolved' : c.status === 'In Progress' ? 'progress' : 'pending';
          var selCls = c.id === selected.id ? 'selected' : '';
          return (
            '<button type="button" class="live-pin-btn ' + selCls + '" data-map-pin-id="' + escapeHtml(c.id) + '" style="left:' + pos.x + '%;top:' + pos.y + '%;">' +
              '<span class="pin-bubble ' + cls + '">' + escapeHtml(c.id.replace('SCC-2026-', '#')) + '</span>' +
              '<span class="pin-stem"></span>' +
            '</button>'
          );
        })
        .join('');
    }

    var selPos = coordsToMapPct(selected.lat, selected.lng);
    var crewPin = $('#liveCrewPin');
    if (crewPin && routeSvg) {
      if (mapState.crewActive) {
        var startX = 16;
        var startY = 82;
        var curX = startX + (selPos.x - startX) * mapState.crewProgress;
        var curY = startY + (selPos.y - startY) * mapState.crewProgress;
        crewPin.style.left = curX + '%';
        crewPin.style.top = curY + '%';
        crewPin.classList.remove('hidden');
        routeSvg.innerHTML =
          '<line x1="' + startX + '" y1="' + startY + '" x2="' + selPos.x + '" y2="' + selPos.y + '" stroke="#d4af37" stroke-width="0.9" stroke-dasharray="2.5 2" />';
      } else {
        crewPin.classList.add('hidden');
        routeSvg.innerHTML = '';
      }
    }

    if (infoCard) {
      infoCard.classList.remove('hidden');
      infoCard.innerHTML =
        '<div style="display:flex;justify-content:space-between;align-items:center;gap:8px;margin-bottom:6px;">' +
          '<strong>' + escapeHtml(selected.id) + '</strong>' +
          statusBadgeHtml(selected.status) +
        '</div>' +
        '<div style="font-size:0.86rem;font-weight:600;margin-bottom:4px;">' + escapeHtml(selected.title) + '</div>' +
        '<div style="font-size:0.78rem;color:var(--text-muted);margin-bottom:8px;">📍 ' + escapeHtml(selected.landmark) + ' (' + selected.lat + ', ' + selected.lng + ')</div>' +
        '<div style="display:flex;gap:8px;flex-wrap:wrap;">' +
          '<button type="button" class="btn btn-primary btn-sm" data-open-id="' + escapeHtml(selected.id) + '">Details</button>' +
          '<a class="btn btn-outline btn-sm" target="_blank" rel="noopener noreferrer" href="https://www.google.com/maps?q=' + encodeURIComponent(selected.lat + ',' + selected.lng) + '">Google Maps ↗</a>' +
        '</div>';
    }

    if (window.CivicGoogleMaps && selected.lat && selected.lng) {
      window.CivicGoogleMaps.focusTrackingLocation(selected.lat, selected.lng, selected.id + ' • ' + selected.landmark);
    }

    // Leaflet + OpenStreetMap interactive markers (when Leaflet is loaded)
    var leafletBox = $('#leafletMapBox');
    if (leafletBox && window.L) {
      if (canvas) canvas.classList.add('hidden');
      leafletBox.classList.remove('hidden');
      if (!mapState.leafletMap) {
        mapState.leafletMap = window.L.map(leafletBox).setView([Number(selected.lat || 19.076), Number(selected.lng || 72.8777)], 12);
        window.L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
          attribution: '&copy; OpenStreetMap contributors',
          maxZoom: 19,
        }).addTo(mapState.leafletMap);
        mapState.leafletLayer = window.L.layerGroup().addTo(mapState.leafletMap);
      }
      setTimeout(function () {
        if (mapState.leafletMap) mapState.leafletMap.invalidateSize();
      }, 60);
      mapState.leafletLayer.clearLayers();
      visible.forEach(function (c) {
        var color = c.status === 'Resolved' ? '#23834A' : c.status === 'In Progress' ? '#174A78' : '#E69A32';
        var marker = window.L.circleMarker([Number(c.lat || 19.076), Number(c.lng || 72.8777)], {
          radius: c.id === selected.id ? 10 : 8,
          fillColor: color,
          color: '#FFFFFF',
          weight: 2,
          fillOpacity: 0.92,
        });
        marker.bindPopup(
          '<strong>' + escapeHtml(c.id) + '</strong> (' + escapeHtml(c.status) + ')<br />' +
          escapeHtml(c.title) + '<br /><small>' + escapeHtml(c.ward) + ' • ' + escapeHtml(c.landmark) + '</small>'
        );
        marker.on('click', function () {
          mapState.selectedId = c.id;
          renderLiveMap(complaints);
        });
        marker.addTo(mapState.leafletLayer);
      });
      mapState.leafletMap.panTo([Number(selected.lat || 19.076), Number(selected.lng || 72.8777)]);
    }
  }

  function downloadComplaintReceipt(c) {
    if (!c) return;
    var estDate = CivicStore.getEstimatedResolutionDate(c);
    var html = '<!DOCTYPE html><html lang="en"><head><meta charset="UTF-8" /><title>Receipt - ' + escapeHtml(c.id) + '</title>' +
      '<style>body{font-family:Inter,Arial,sans-serif;background:#F3F5F7;color:#10243A;padding:30px;}' +
      '.box{max-width:680px;margin:0 auto;background:#fff;border:2px solid #10243A;border-radius:10px;padding:26px;}' +
      '.top{display:flex;justify-content:space-between;align-items:center;border-bottom:3px solid #D4AF37;padding-bottom:14px;margin-bottom:18px;}' +
      '.grid{display:grid;grid-template-columns:1fr 1fr;gap:12px 20px;font-size:14px;}' +
      '.item small{display:block;color:#5A6B80;font-size:11px;text-transform:uppercase;font-weight:700;}' +
      '.note{margin-top:18px;padding:10px 14px;background:#FAF4E1;border-left:4px solid #D4AF37;font-size:12px;}' +
      '@media print{.no-print{display:none;}body{background:#fff;padding:0;}}</style></head><body>' +
      '<div class="box"><div class="top"><div><h2 style="margin:0;">CivicPulse Complaint Receipt</h2><small>Smart City Grievance Portal (Frontend Demo)</small></div>' +
      '<strong>' + escapeHtml(c.id) + '</strong></div>' +
      '<div class="grid">' +
      '<div class="item"><small>Citizen Name</small><strong>' + escapeHtml(c.citizenName) + '</strong></div>' +
      '<div class="item"><small>Submission Date</small><strong>' + formatDate(c.createdAt) + '</strong></div>' +
      '<div class="item"><small>Category</small><strong>' + escapeHtml(c.category) + '</strong></div>' +
      '<div class="item"><small>Priority</small><strong>' + escapeHtml(c.priority) + '</strong></div>' +
      '<div class="item"><small>Assigned Department</small><strong>' + escapeHtml(c.department) + '</strong></div>' +
      '<div class="item"><small>Assigned Officer</small><strong>' + escapeHtml(c.assignedOfficer || 'Duty Officer') + '</strong></div>' +
      '<div class="item"><small>Ward & Landmark</small><strong>' + escapeHtml(c.ward) + ' — ' + escapeHtml(c.landmark) + '</strong></div>' +
      '<div class="item"><small>Current Status</small><strong>' + escapeHtml(c.status) + ' (' + (c.progressPct ?? 15) + '%)</strong></div>' +
      '<div class="item"><small>Est. Resolution (Demo SLA)</small><strong>' + formatDate(estDate) + '</strong></div>' +
      '<div class="item"><small>GPS Coordinates</small><strong>' + escapeHtml(c.lat) + ', ' + escapeHtml(c.lng) + '</strong></div>' +
      '</div><p style="margin-top:16px;font-size:14px;"><strong>Issue:</strong> ' + escapeHtml(c.title) + '<br />' + escapeHtml(c.description) + '</p>' +
      '<div class="note">Demonstration Receipt: Generated locally by CivicPulse frontend prototype. Not an official government document.</div>' +
      '<div class="no-print" style="margin-top:16px;text-align:right;"><button onclick="window.print()" style="padding:8px 16px;background:#174A78;color:#fff;border:none;border-radius:6px;cursor:pointer;font-weight:700;">🖨 Print / Save as PDF</button></div>' +
      '</div></body></html>';

    var blob = new Blob([html], { type: 'text/html;charset=utf-8;' });
    var url = URL.createObjectURL(blob);
    var a = document.createElement('a');
    a.href = url;
    a.download = 'CivicPulse-Receipt-' + c.id + '.html';
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
    showToast('Receipt downloaded for ' + c.id + '.', 'success');
  }

  function renderTrackResult(complaint, queryText) {
    var box = $('#trackResultContainer');
    if (!box) return;
    if (!queryText && !complaint) {
      box.innerHTML = '';
      return;
    }
    if (!complaint) {
      box.innerHTML = '<div class="empty-state">No complaint found matching "' + escapeHtml(queryText) + '".</div>';
      return;
    }

    var estDate = CivicStore.getEstimatedResolutionDate(complaint);
    var steps = ['Pending', 'In Progress', 'Resolved'];
    var activeIdx = steps.indexOf(complaint.status);
    var timelineHtml = steps
      .map(function (st, idx) {
        var cls = idx < activeIdx ? 'done' : idx === activeIdx ? 'current' : '';
        return '<div class="timeline-step ' + cls + '"><strong>' + escapeHtml(st) + '</strong><small>' + (idx <= activeIdx ? 'Completed / Active' : 'Upcoming') + '</small></div>';
      })
      .join('');

    var historyHtml = (complaint.history || [])
      .map(function (h) {
        return '<li><strong>' + escapeHtml(h.status) + '</strong> — ' + escapeHtml(h.note) + ' <span class="muted">(' + formatDate(h.at) + ')</span></li>';
      })
      .join('');

    box.innerHTML =
      '<div class="panel" style="margin-bottom:20px;">' +
        '<div class="row-between" style="margin-bottom:10px;">' +
          '<div><span class="badge">' + escapeHtml(complaint.id) + '</span> <h3 style="margin:6px 0 2px;">' + escapeHtml(complaint.title) + '</h3>' +
          '<small class="muted">📍 ' + escapeHtml(complaint.ward) + ' • ' + escapeHtml(complaint.landmark) + ' • 🏢 ' + escapeHtml(complaint.department) + ' • ⏳ Est. Resolution (Demo): <strong>' + formatDate(estDate) + '</strong></small></div>' +
          '<div class="header-actions">' + statusBadgeHtml(complaint.status) + priorityBadgeHtml(complaint.priority) +
            '<button type="button" class="btn btn-outline btn-sm" data-receipt-id="' + escapeHtml(complaint.id) + '">🧾 Receipt</button>' +
            '<button type="button" class="btn btn-outline btn-sm" data-open-id="' + escapeHtml(complaint.id) + '">Full Details</button>' +
          '</div>' +
        '</div>' +
        '<div class="timeline">' + timelineHtml + '</div>' +
        '<h4 style="margin-bottom:6px;">Audit Trail</h4>' +
        '<ul class="history-list">' + historyHtml + '</ul>' +
      '</div>';
  }

  function renderTrackView() {
    var complaints = CivicStore.getComplaints();
    var quickBox = $('#quickTrackIds');
    if (quickBox) {
      quickBox.innerHTML =
        '<span class="muted">Quick IDs:</span> ' +
        complaints
          .slice(0, 5)
          .map(function (c) {
            return '<button type="button" class="quick-id-chip" data-quick-track="' + escapeHtml(c.id) + '">' + escapeHtml(c.id) + '</button>';
          })
          .join('');
    }

    var grid = $('#publicDirectoryGrid');
    if (grid) {
      var st = $('#publicStatusFilter') ? $('#publicStatusFilter').value : 'All';
      var cat = $('#publicCatFilter') ? $('#publicCatFilter').value : 'All';
      var filtered = CivicStore.filterComplaints(complaints, { status: st, category: cat });
      grid.innerHTML = filtered.length
        ? filtered.map(buildComplaintCard).join('')
        : '<div class="empty-state">No complaints match your filter.</div>';
    }

    renderLiveMap(complaints);
  }

  function initLiveClock() {
    var el = $('#liveDateTime');
    if (!el) return;
    function tick() {
      var now = new Date();
      el.textContent = now.toLocaleDateString(undefined, {
        weekday: 'short',
        month: 'short',
        day: '2-digit',
        year: 'numeric',
      }) + ' • ' + now.toLocaleTimeString(undefined, {
        hour: '2-digit',
        minute: '2-digit',
        second: '2-digit',
      });
    }
    tick();
    setInterval(tick, 1000);
  }

  function initAccessibility() {
    var fontKey = 'civicpulse_font_size';
    var contrastKey = 'civicpulse_high_contrast';
    var themeKey = 'civicpulse_theme';
    var savedFont = localStorage.getItem(fontKey) || 'md';
    var savedContrast = localStorage.getItem(contrastKey) === '1';
    var savedTheme = localStorage.getItem(themeKey) || 'light';

    function applyFont(size) {
      document.documentElement.classList.remove('font-sm', 'font-lg');
      if (size === 'sm') document.documentElement.classList.add('font-sm');
      if (size === 'lg') document.documentElement.classList.add('font-lg');
      $$('[data-a11y-font]').forEach(function (b) {
        b.classList.toggle('active', b.dataset.a11yFont === size);
      });
      localStorage.setItem(fontKey, size);
    }

    function applyContrast(on) {
      document.body.classList.toggle('high-contrast', on);
      var btn = $('#a11yContrastBtn');
      if (btn) btn.classList.toggle('active', on);
      localStorage.setItem(contrastKey, on ? '1' : '0');
    }

    function applyTheme(mode) {
      var isDark = mode === 'dark';
      document.body.classList.toggle('dark-mode', isDark);
      $$('[data-theme-toggle]').forEach(function (btn) {
        btn.classList.toggle('active', isDark);
        btn.textContent = isDark ? '☀️ Light' : '🌙 Dark';
      });
      localStorage.setItem(themeKey, mode);
    }

    applyFont(savedFont);
    applyContrast(savedContrast);
    applyTheme(savedTheme);

    $$('[data-a11y-font]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        applyFont(btn.dataset.a11yFont);
      });
    });

    var contrastBtn = $('#a11yContrastBtn');
    if (contrastBtn) {
      contrastBtn.addEventListener('click', function () {
        applyContrast(!document.body.classList.contains('high-contrast'));
      });
    }

    document.addEventListener('click', function (e) {
      var tBtn = e.target.closest('[data-theme-toggle]');
      if (!tBtn) return;
      var next = document.body.classList.contains('dark-mode') ? 'light' : 'dark';
      applyTheme(next);
    });
  }

  function attachComplaintFormIntelligence(config) {
    var catEl = $(config.catSel);
    var wardEl = $(config.wardSel);
    var titleEl = $(config.titleSel);
    var descEl = $(config.descSel);
    var prioEl = $(config.prioSel);
    var landmarkEl = $(config.landmarkSel);
    var dupBox = $(config.dupBoxSel);
    var prioHintBox = $(config.prioHintSel);
    if (!catEl || !titleEl) return;

    function checkDup() {
      if (!dupBox) return;
      var matches = CivicStore.detectSimilarComplaints({
        category: catEl.value,
        ward: wardEl ? wardEl.value : '',
        title: titleEl.value,
        landmark: landmarkEl ? landmarkEl.value : '',
      });
      if (!matches.length || (!catEl.value && titleEl.value.trim().length < 4)) {
        dupBox.classList.add('hidden');
        return;
      }
      dupBox.innerHTML =
        '<strong>⚠️ Possible Duplicate Complaint Detected (Demo):</strong> Similar active reports already exist:' +
        '<ul class="duplicate-alert-list">' +
          matches.map(function (m) {
            return '<li><code>' + escapeHtml(m.id) + '</code> — ' + escapeHtml(m.title) + ' (' + escapeHtml(m.status) + ') <button type="button" class="auth-link-btn" data-open-id="' + escapeHtml(m.id) + '">View</button></li>';
          }).join('') +
        '</ul>';
      dupBox.classList.remove('hidden');
    }

    function checkSmartPriority() {
      if (!prioHintBox || !prioEl) return;
      var suggestion = CivicStore.suggestSmartPriority(titleEl.value + ' ' + (descEl ? descEl.value : ''));
      if (!suggestion || prioEl.value === suggestion.priority) {
        prioHintBox.classList.add('hidden');
        return;
      }
      prioHintBox.innerHTML =
        '<span>🚨 <strong>Smart Priority Indicator:</strong> ' + escapeHtml(suggestion.reason) + ' Suggested: <strong>' + suggestion.priority + '</strong></span>' +
        '<button type="button" class="btn btn-outline btn-sm" id="applySmartPrioBtn">Apply ' + suggestion.priority + '</button>';
      prioHintBox.classList.remove('hidden');
      var applyBtn = $('#applySmartPrioBtn');
      if (applyBtn) {
        applyBtn.addEventListener('click', function () {
          prioEl.value = suggestion.priority;
          prioHintBox.classList.add('hidden');
        });
      }
    }

    [catEl, wardEl, titleEl, landmarkEl].forEach(function (el) {
      if (el) el.addEventListener('input', checkDup);
      if (el && el.tagName === 'SELECT') el.addEventListener('change', checkDup);
    });
    [titleEl, descEl, prioEl].forEach(function (el) {
      if (el) el.addEventListener('input', checkSmartPriority);
    });
  }

  function attachVoiceInput(config) {
    var btn = $(config.btnSel);
    var target = $(config.targetSel);
    if (!btn || !target) return;
    var SpeechRec = window.SpeechRecognition || window.webkitSpeechRecognition;
    if (!SpeechRec) {
      btn.addEventListener('click', function () {
        showToast('Voice dictation requires Chrome/Edge Web Speech support.', 'info');
      });
      return;
    }

    var recognition = null;
    var listening = false;
    var langMap = { en: 'en-IN', te: 'te-IN', hi: 'hi-IN', or: 'or-IN' };

    btn.addEventListener('click', function () {
      if (listening && recognition) {
        recognition.stop();
        return;
      }
      var langSelect = config.langSel ? $(config.langSel) : null;
      var code = (langSelect && langSelect.value) || (window.CivicI18n ? window.CivicI18n.getLang() : 'en');
      recognition = new SpeechRec();
      recognition.lang = langMap[code] || code || 'en-IN';
      recognition.interimResults = false;
      recognition.maxAlternatives = 1;

      listening = true;
      btn.classList.add('listening');
      btn.textContent = '⏹ Listening...';

      recognition.onresult = function (ev) {
        var transcript = ev.results && ev.results[0] && ev.results[0][0] ? ev.results[0][0].transcript : '';
        if (transcript) {
          target.value = target.value ? (target.value.trim() + ' ' + transcript) : transcript;
          target.dispatchEvent(new Event('input', { bubbles: true }));
          showToast('Voice captured (' + recognition.lang + ').', 'success');
        }
      };
      recognition.onerror = function () {
        showToast('Could not capture voice. Check microphone permission.', 'error');
      };
      recognition.onend = function () {
        listening = false;
        btn.classList.remove('listening');
        btn.textContent = '🎙️ Speak';
      };
      recognition.start();
    });
  }

  function analyzePhotoHeuristic(file, imgEl, config) {
    var hintBox = $(config.hintBoxSel);
    if (!hintBox || !imgEl) return;

    var name = String((file && file.name) || '').toLowerCase();
    var suggestedCat = '';
    var suggestedPrio = 'Medium';
    var reason = 'Client-side visual brightness & keyword heuristic (demo)';

    if (/pothole|road|crack|asphalt|street|highway/.test(name)) {
      suggestedCat = 'Road Damage & Potholes';
      suggestedPrio = 'High';
    } else if (/drain|sewage|manhole|flood|waterlog/.test(name)) {
      suggestedCat = 'Drainage & Sewage';
      suggestedPrio = 'Critical';
    } else if (/water|pipe|leak|tap|burst/.test(name)) {
      suggestedCat = 'Water Supply';
      suggestedPrio = 'High';
    } else if (/garbage|trash|waste|bin|dump|sanitation/.test(name)) {
      suggestedCat = 'Garbage & Sanitation';
      suggestedPrio = 'High';
    } else if (/light|lamp|dark|pole|bulb/.test(name)) {
      suggestedCat = 'Streetlight Failure';
      suggestedPrio = 'Medium';
    } else {
      // Sample average brightness & color channels via small canvas
      try {
        var c = document.createElement('canvas');
        c.width = 24;
        c.height = 24;
        var ctx = c.getContext('2d');
        ctx.drawImage(imgEl, 0, 0, 24, 24);
        var data = ctx.getImageData(0, 0, 24, 24).data;
        var rSum = 0, gSum = 0, bSum = 0, n = data.length / 4;
        for (var i = 0; i < data.length; i += 4) {
          rSum += data[i];
          gSum += data[i + 1];
          bSum += data[i + 2];
        }
        var rAvg = rSum / n, gAvg = gSum / n, bAvg = bSum / n;
        var brightness = (rAvg + gAvg + bAvg) / 3;
        if (brightness < 65) {
          suggestedCat = 'Streetlight Failure';
          suggestedPrio = 'High';
          reason = 'Low-light image detected (demo visual heuristic)';
        } else if (bAvg > rAvg + 15 && bAvg > gAvg + 5) {
          suggestedCat = 'Water Supply';
          suggestedPrio = 'High';
          reason = 'Cool/water tones detected (demo visual heuristic)';
        } else if (gAvg > rAvg + 10) {
          suggestedCat = 'Garbage & Sanitation';
          suggestedPrio = 'Medium';
          reason = 'Outdoor waste/foliage tones detected (demo visual heuristic)';
        } else {
          suggestedCat = 'Road Damage & Potholes';
          suggestedPrio = 'High';
          reason = 'Pavement/surface texture tones detected (demo visual heuristic)';
        }
      } catch (err) {
        suggestedCat = 'Road Damage & Potholes';
      }
    }

    hintBox.innerHTML =
      '<span>🤖 <strong>Demo Photo Auto-Tag:</strong> Detected <strong>' + escapeHtml(suggestedCat) + '</strong> (' + escapeHtml(suggestedPrio) + ') — <small class="muted">' + escapeHtml(reason) + '</small></span>' +
      '<button type="button" class="btn btn-primary btn-sm" id="applyPhotoTagBtn">Apply Suggestion</button>';
    hintBox.classList.remove('hidden');

    var applyBtn = $('#applyPhotoTagBtn');
    if (applyBtn) {
      applyBtn.addEventListener('click', function () {
        if ($(config.catSel)) $(config.catSel).value = suggestedCat;
        if ($(config.prioSel)) $(config.prioSel).value = suggestedPrio;
        if (typeof config.onDeptRefresh === 'function') config.onDeptRefresh();
        hintBox.classList.add('hidden');
        showToast('Applied photo suggestion: ' + suggestedCat, 'success');
      });
    }
  }

  function sortComplaints(list, sortKey, sortDir) {
    var dir = sortDir === 'asc' ? 1 : -1;
    var prioRank = { Critical: 4, High: 3, Medium: 2, Low: 1 };
    var statusRank = { Pending: 1, 'In Progress': 2, Resolved: 3 };
    return list.slice().sort(function (a, b) {
      if (sortKey === 'upvotes') {
        return ((a.upvotes || 0) - (b.upvotes || 0)) * dir;
      }
      if (sortKey === 'priority') {
        return ((prioRank[a.priority] || 0) - (prioRank[b.priority] || 0)) * dir;
      }
      if (sortKey === 'status') {
        return ((statusRank[a.status] || 0) - (statusRank[b.status] || 0)) * dir;
      }
      if (sortKey === 'createdAt') {
        return (new Date(a.createdAt) - new Date(b.createdAt)) * dir;
      }
      var va = String(a[sortKey] || '').toLowerCase();
      var vb = String(b[sortKey] || '').toLowerCase();
      if (va < vb) return -1 * dir;
      if (va > vb) return 1 * dir;
      return 0;
    });
  }

  function renderPagination(container, totalItems, page, pageSize, onPageChange) {
    if (!container) return;
    var totalPages = Math.max(1, Math.ceil(totalItems / pageSize));
    var safePage = Math.max(1, Math.min(page, totalPages));
    var start = totalItems === 0 ? 0 : (safePage - 1) * pageSize + 1;
    var end = Math.min(totalItems, safePage * pageSize);

    var buttonsHtml = '<button type="button" class="page-btn" data-pg="' + (safePage - 1) + '"' + (safePage <= 1 ? ' disabled' : '') + '>‹ Prev</button>';
    for (var p = 1; p <= totalPages; p++) {
      buttonsHtml += '<button type="button" class="page-btn' + (p === safePage ? ' active' : '') + '" data-pg="' + p + '">' + p + '</button>';
    }
    buttonsHtml += '<button type="button" class="page-btn" data-pg="' + (safePage + 1) + '"' + (safePage >= totalPages ? ' disabled' : '') + '>Next ›</button>';

    container.innerHTML =
      '<span>Showing <strong>' + start + '–' + end + '</strong> of <strong>' + totalItems + '</strong> records</span>' +
      '<div class="pagination-btns">' + buttonsHtml + '</div>';

    container.querySelectorAll('[data-pg]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        var next = Number(btn.dataset.pg);
        if (next >= 1 && next <= totalPages && next !== safePage) {
          onPageChange(next);
        }
      });
    });
  }

  function closeModal() {
    var modal = $('#detailModal');
    if (modal) modal.classList.add('hidden');
  }

  function openDetailModal(id, onAfterMutate) {
    var c = CivicStore.getComplaintById(id);
    if (!c) return;
    var modal = $('#detailModal');
    var body = $('#modalBody');
    if (!modal || !body) return;

    var user = CivicStore.getCurrentUser();
    var isAdmin = user && user.role === 'admin';

    $('#modalCompId').textContent = c.id;
    $('#modalTitle').textContent = c.title;

    var photosHtml = (c.photos || [])
      .map(function (p) {
        return '<img src="' + escapeHtml(p) + '" alt="Complaint evidence" />';
      })
      .join('');

    var historyHtml = (c.history || [])
      .map(function (h) {
        return '<li><strong>' + escapeHtml(h.status) + '</strong> — ' + escapeHtml(h.note) + ' <span class="muted">(' + formatDate(h.at) + ')</span></li>';
      })
      .join('');

    var adminBoxHtml = isAdmin
      ? '<div class="admin-action-box">' +
          '<h4 style="margin-bottom:10px;">Municipal Officer Action &amp; Assignment</h4>' +
          '<form id="modalAdminUpdateForm">' +
            '<div class="form-row">' +
              '<div class="form-group"><label for="modalStatusSelect">Current Status</label>' +
                '<select id="modalStatusSelect">' +
                  '<option value="Pending"' + (c.status === 'Pending' ? ' selected' : '') + '>Pending</option>' +
                  '<option value="In Progress"' + (c.status === 'In Progress' ? ' selected' : '') + '>In Progress</option>' +
                  '<option value="Resolved"' + (c.status === 'Resolved' ? ' selected' : '') + '>Resolved</option>' +
                '</select>' +
              '</div>' +
              '<div class="form-group"><label for="modalDeptInput">Department</label><input type="text" id="modalDeptInput" value="' + escapeHtml(c.department) + '" /></div>' +
            '</div>' +
            '<div class="form-row">' +
              '<div class="form-group"><label for="modalOfficerInput">Assigned Officer</label><input type="text" id="modalOfficerInput" value="' + escapeHtml(c.assignedOfficer || '') + '" /></div>' +
              '<div class="form-group"><label for="modalProgressInput">Completion (%)</label><input type="number" id="modalProgressInput" min="0" max="100" step="5" value="' + (c.progressPct ?? 15) + '" style="width:100%;padding:9px 12px;border:1px solid var(--border-strong);border-radius:var(--radius-sm);" /></div>' +
            '</div>' +
            '<div class="form-group"><label for="modalAdminNote">Official Remarks</label><textarea id="modalAdminNote" rows="2">' + escapeHtml(c.adminNote || '') + '</textarea></div>' +
            '<div class="row-between">' +
              '<button type="button" class="btn btn-danger btn-sm" id="modalDeleteCompBtn">Delete Record</button>' +
              '<button type="submit" class="btn btn-primary btn-sm">Save Status Update</button>' +
            '</div>' +
          '</form>' +
        '</div>'
      : '';

    var canRate = user && user.role !== 'admin' && c.userId === user.id && c.status === 'Resolved';
    var existingStars = c.feedbackRating ? ('★'.repeat(c.feedbackRating) + '☆'.repeat(5 - c.feedbackRating)) : '';
    var feedbackBoxHtml = canRate
      ? '<div class="rating-box">' +
          '<h4 style="margin:0 0 4px;">Rate Resolution Quality</h4>' +
          (c.feedbackRating
            ? '<p style="margin:0 0 6px;font-size:0.84rem;">Your Rating: <strong>' + existingStars + ' (' + c.feedbackRating + '/5)</strong>' + (c.feedbackComment ? ' — "' + escapeHtml(c.feedbackComment) + '"' : '') + '</p>'
            : '') +
          '<div class="star-picker" id="modalStarPicker">' +
            [1, 2, 3, 4, 5].map(function (s) {
              var active = (c.feedbackRating || 5) >= s ? ' active' : '';
              return '<button type="button" class="star-btn' + active + '" data-star="' + s + '">★</button>';
            }).join('') +
          '</div>' +
          '<div style="display:flex;gap:8px;">' +
            '<input type="text" id="modalFeedbackComment" placeholder="Optional citizen feedback..." value="' + escapeHtml(c.feedbackComment || '') + '" />' +
            '<button type="button" class="btn btn-primary btn-sm" id="modalSaveFeedbackBtn">Submit Rating</button>' +
          '</div>' +
        '</div>'
      : (c.feedbackRating
          ? '<p class="muted" style="font-size:0.82rem;margin-top:10px;"><strong>Citizen Feedback:</strong> ' + existingStars + ' (' + c.feedbackRating + '/5)' + (c.feedbackComment ? ' — ' + escapeHtml(c.feedbackComment) : '') + '</p>'
          : '');

    var estDate = CivicStore.getEstimatedResolutionDate(c);
    body.innerHTML =
      '<div style="display:flex;gap:8px;flex-wrap:wrap;margin-bottom:12px;">' +
        statusBadgeHtml(c.status) +
        priorityBadgeHtml(c.priority) +
        '<span class="badge">' + escapeHtml(c.category) + '</span>' +
        '<span class="badge">📍 ' + escapeHtml(c.ward) + '</span>' +
        '<span class="badge">' + (c.progressPct ?? 15) + '% Completed</span>' +
      '</div>' +
      '<p style="margin-bottom:10px;">' + escapeHtml(c.description) + '</p>' +
      '<p class="muted" style="font-size:0.84rem;margin-bottom:10px;"><strong>Location:</strong> ' + escapeHtml(c.landmark) + ' (' + c.lat + ', ' + c.lng + ') • <strong>Citizen:</strong> ' + escapeHtml(c.citizenName) + ' • <strong>Department:</strong> ' + escapeHtml(c.department) + ' • <strong>Assigned Officer:</strong> ' + escapeHtml(c.assignedOfficer || 'Duty Officer') + ' • <strong>Submitted:</strong> ' + formatDate(c.createdAt) + ' • <strong>Est. Resolution (Demo SLA):</strong> ' + formatDate(estDate) + '</p>' +
      (c.adminNote ? '<p class="dept-connect-banner"><strong>Official Note:</strong> ' + escapeHtml(c.adminNote) + '</p>' : '') +
      (photosHtml ? '<div class="modal-photos">' + photosHtml + '</div>' : '') +
      '<div style="display:flex;gap:8px;flex-wrap:wrap;margin:12px 0;">' +
        upvoteButtonHtml(c) +
        '<a class="btn btn-outline btn-sm" target="_blank" rel="noopener noreferrer" href="https://www.google.com/maps?q=' + encodeURIComponent(c.lat + ',' + c.lng) + '">Open in Google Maps ↗</a>' +
        '<button type="button" class="btn btn-outline btn-sm" id="modalFocusMapBtn">Focus on Tracking Map</button>' +
        '<button type="button" class="btn btn-primary btn-sm" data-receipt-id="' + escapeHtml(c.id) + '">🧾 Download Receipt</button>' +
      '</div>' +
      '<h4 style="margin:14px 0 6px;">Status History</h4>' +
      '<ul class="history-list">' + historyHtml + '</ul>' +
      feedbackBoxHtml +
      adminBoxHtml;

    modal.classList.remove('hidden');

    var selectedStars = c.feedbackRating || 5;
    var starPicker = $('#modalStarPicker');
    if (starPicker) {
      starPicker.querySelectorAll('[data-star]').forEach(function (sb) {
        sb.addEventListener('click', function () {
          selectedStars = Number(sb.dataset.star);
          starPicker.querySelectorAll('[data-star]').forEach(function (b) {
            b.classList.toggle('active', Number(b.dataset.star) <= selectedStars);
          });
        });
      });
    }
    var saveFbBtn = $('#modalSaveFeedbackBtn');
    if (saveFbBtn) {
      saveFbBtn.addEventListener('click', function () {
        var comment = $('#modalFeedbackComment') ? $('#modalFeedbackComment').value : '';
        CivicStore.submitCitizenFeedback(c.id, selectedStars, comment);
        showToast('Thank you! Citizen rating saved.', 'success');
        closeModal();
        if (typeof onAfterMutate === 'function') onAfterMutate();
      });
    }

    var focusBtn = $('#modalFocusMapBtn');
    if (focusBtn) {
      focusBtn.addEventListener('click', function () {
        mapState.selectedId = c.id;
        closeModal();
        var trackNav = document.querySelector('[data-nav="track"]') || document.querySelector('[data-pub-nav="tracking"]');
        if (trackNav) trackNav.click();
        renderTrackResult(c, c.id);
        renderLiveMap();
      });
    }

    var adminForm = $('#modalAdminUpdateForm');
    if (adminForm) {
      adminForm.addEventListener('submit', function (e) {
        e.preventDefault();
        CivicStore.updateComplaintStatus(c.id, {
          status: $('#modalStatusSelect').value,
          department: $('#modalDeptInput').value,
          assignedOfficer: $('#modalOfficerInput') ? $('#modalOfficerInput').value : undefined,
          progressPct: $('#modalProgressInput') ? Number($('#modalProgressInput').value) : undefined,
          adminNote: $('#modalAdminNote').value,
        }, user);
        showToast('Complaint ' + c.id + ' updated.', 'success');
        closeModal();
        if (typeof onAfterMutate === 'function') onAfterMutate();
      });
    }

    var delBtn = $('#modalDeleteCompBtn');
    if (delBtn) {
      delBtn.addEventListener('click', function () {
        CivicStore.deleteComplaint(c.id);
        showToast('Complaint ' + c.id + ' deleted.', 'info');
        closeModal();
        if (typeof onAfterMutate === 'function') onAfterMutate();
      });
    }
  }

  function renderNotifications(onNavigateTrack) {
    var listEl = $('#notifList');
    var bellBadge = $('#bellPendingCount');
    var qmBadge = $('#qmNotifCount');
    var user = CivicStore.getCurrentUser();
    var notifs = CivicStore.getNotifications(user);
    var unreadCount = notifs.filter(function (n) { return !n.read; }).length;
    if (bellBadge) bellBadge.textContent = String(unreadCount);
    if (qmBadge) qmBadge.textContent = String(unreadCount);
    if (!listEl) return;

    var markAllHtml = unreadCount
      ? '<div style="padding:6px 12px;border-bottom:1px solid var(--border);display:flex;justify-content:space-between;align-items:center;font-size:0.76rem;">' +
          '<span><strong>' + unreadCount + ' unread</strong></span>' +
          '<button type="button" class="auth-link-btn" id="markAllReadDropdownBtn">Mark all read</button>' +
        '</div>'
      : '';

    listEl.innerHTML = notifs.length
      ? markAllHtml + notifs
          .slice(0, 7)
          .map(function (n) {
            return (
              '<button type="button" class="notif-item' + (n.read ? '' : ' unread') + '" data-notif-id="' + escapeHtml(n.complaintId) + '" data-notif-item-id="' + escapeHtml(n.id) + '">' +
                '<div class="notif-item-top"><strong>' + escapeHtml(n.title) + '</strong>' + (n.read ? '' : '<span class="notif-unread-dot" title="Unread"></span>') + '</div>' +
                '<small>' + escapeHtml(n.message) + ' • ' + formatDate(n.at) + '</small>' +
              '</button>'
            );
          })
          .join('')
      : '<div style="padding:18px;text-align:center;" class="muted">No notifications right now.</div>';

    var markAllBtn = $('#markAllReadDropdownBtn');
    if (markAllBtn) {
      markAllBtn.addEventListener('click', function (e) {
        e.stopPropagation();
        CivicStore.markAllNotificationsRead(user);
        renderNotifications(onNavigateTrack);
        if (typeof onNavigateTrack === 'function') onNavigateTrack();
      });
    }

    listEl.querySelectorAll('[data-notif-id]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        if (btn.dataset.notifItemId) CivicStore.markNotificationRead(btn.dataset.notifItemId);
        renderNotifications(onNavigateTrack);
        var dd = $('#notifDropdown');
        if (dd) dd.classList.add('hidden');
        openDetailModal(btn.dataset.notifId, onNavigateTrack);
      });
    });
  }

  function initSharedShell(options) {
    var opts = options || {};
    var onNavigate = opts.onNavigate || function () {};
    var onRefresh = opts.onRefresh || function () {};
    var logoutTarget = opts.logoutRedirect || 'index.html';

    if (window.CivicI18n && typeof window.CivicI18n.initLanguageSwitcher === 'function') {
      window.CivicI18n.initLanguageSwitcher('#langSwitcher', onRefresh);
    }
    initLiveClock();
    initAccessibility();

    // Desktop sidebar collapse toggle
    var sidebarEl = $('#sidebar');
    var collapseBtn = $('#sidebarCollapseBtn');
    if (sidebarEl && collapseBtn) {
      if (localStorage.getItem('civicpulse_sidebar_collapsed') === '1') {
        sidebarEl.classList.add('collapsed');
      }
      collapseBtn.addEventListener('click', function () {
        var next = sidebarEl.classList.toggle('collapsed');
        localStorage.setItem('civicpulse_sidebar_collapsed', next ? '1' : '0');
      });
    }

    var user = CivicStore.getCurrentUser();
    if (user) {
      var avatar = $('#userAvatar');
      var nameEl = $('#userNameDisplay');
      var roleEl = $('#userRoleDisplay');
      var sideBadge = $('#sideRoleBadge');
      if (avatar) avatar.textContent = (user.name || 'U').charAt(0).toUpperCase();
      if (nameEl) nameEl.textContent = user.name;
      if (roleEl) roleEl.textContent = user.role === 'admin' ? 'Municipal Admin' : 'Citizen';
      if (sideBadge) {
        sideBadge.textContent = user.role === 'admin' ? '🛡️ Admin Workspace' : '👤 Citizen Workspace';
      }
    }

    // Sidebar mobile drawer & quick menu
    var sidebar = $('#sidebar');
    var backdrop = $('#sidebarBackdrop');
    var quickDropdown = $('#quickMenuDropdown');
    var mobileBtn = $('#mobileMenuBtn');

    function closeSidebar() {
      if (sidebar) sidebar.classList.remove('open');
      if (backdrop) backdrop.classList.add('hidden');
    }

    if (mobileBtn) {
      mobileBtn.addEventListener('click', function (e) {
        e.stopPropagation();
        if (window.innerWidth <= 900 && sidebar) {
          var isOpen = sidebar.classList.toggle('open');
          if (backdrop) backdrop.classList.toggle('hidden', !isOpen);
        } else if (quickDropdown) {
          quickDropdown.classList.toggle('hidden');
        }
      });
    }

    if (backdrop) backdrop.addEventListener('click', closeSidebar);

    var qmSidebarBtn = $('#qmSidebarBtn');
    if (qmSidebarBtn && sidebar) {
      qmSidebarBtn.addEventListener('click', function () {
        if (quickDropdown) quickDropdown.classList.add('hidden');
        sidebar.classList.add('open');
        if (backdrop) backdrop.classList.remove('hidden');
      });
    }

    // Notifications bell
    var bellBtn = $('#notifBellBtn');
    var notifDropdown = $('#notifDropdown');
    if (bellBtn && notifDropdown) {
      bellBtn.addEventListener('click', function (e) {
        e.stopPropagation();
        notifDropdown.classList.toggle('hidden');
      });
    }

    var qmNotifBtn = $('#qmNotifBtn');
    if (qmNotifBtn && notifDropdown) {
      qmNotifBtn.addEventListener('click', function () {
        if (quickDropdown) quickDropdown.classList.add('hidden');
        notifDropdown.classList.remove('hidden');
      });
    }

    var notifViewAllBtn = $('#notifViewAllBtn');
    if (notifViewAllBtn) {
      notifViewAllBtn.addEventListener('click', function () {
        if (notifDropdown) notifDropdown.classList.add('hidden');
        onNavigate('track');
      });
    }

    document.addEventListener('click', function (e) {
      if (quickDropdown && !e.target.closest('.quick-menu-wrap')) quickDropdown.classList.add('hidden');
      if (notifDropdown && !e.target.closest('.notif-wrap')) notifDropdown.classList.add('hidden');
    });

    // Global Search -> Tracking view
    var searchForm = $('#globalSearchForm');
    if (searchForm) {
      searchForm.addEventListener('submit', function (e) {
        e.preventDefault();
        var q = $('#globalSearchInput') ? $('#globalSearchInput').value.trim() : '';
        if (!q) return;
        onNavigate('track');
        var trackInput = $('#trackIdInput');
        if (trackInput) trackInput.value = q;
        var match = CivicStore.getComplaintById(q) || CivicStore.filterComplaints(CivicStore.getComplaints(), { query: q })[0] || null;
        if (match) {
          mapState.selectedId = match.id;
          renderLiveMap();
        }
        renderTrackResult(match, q);
      });
    }

    // Tracking form & filters
    var trackForm = $('#trackForm');
    if (trackForm) {
      trackForm.addEventListener('submit', function (e) {
        e.preventDefault();
        var q = $('#trackIdInput').value.trim();
        var match = CivicStore.getComplaintById(q) || CivicStore.filterComplaints(CivicStore.getComplaints(), { query: q })[0] || null;
        if (match) {
          mapState.selectedId = match.id;
          renderLiveMap();
        }
        renderTrackResult(match, q);
      });
    }

    ['#publicStatusFilter', '#publicCatFilter'].forEach(function (sel) {
      var el = $(sel);
      if (el) el.addEventListener('change', renderTrackView);
    });

    // Interactive map controls
    var zoomIn = $('#mapZoomInBtn');
    var zoomOut = $('#mapZoomOutBtn');
    var zoomReset = $('#mapResetBtn');
    var crewBtn = $('#liveCrewToggleBtn');
    if (zoomIn) zoomIn.addEventListener('click', function () { mapState.zoom = Math.min(2, +(mapState.zoom + 0.2).toFixed(1)); renderLiveMap(); });
    if (zoomOut) zoomOut.addEventListener('click', function () { mapState.zoom = Math.max(1, +(mapState.zoom - 0.2).toFixed(1)); renderLiveMap(); });
    if (zoomReset) zoomReset.addEventListener('click', function () { mapState.zoom = 1; renderLiveMap(); });
    if (crewBtn) {
      crewBtn.addEventListener('click', function () {
        mapState.crewActive = !mapState.crewActive;
        crewBtn.className = 'btn btn-sm ' + (mapState.crewActive ? 'btn-primary' : 'btn-outline');
        if (mapState.crewTimer) {
          clearInterval(mapState.crewTimer);
          mapState.crewTimer = null;
        }
        if (mapState.crewActive) {
          mapState.crewProgress = 0.15;
          renderLiveMap();
          mapState.crewTimer = setInterval(function () {
            mapState.crewProgress = mapState.crewProgress >= 0.94 ? 0.15 : mapState.crewProgress + 0.07;
            renderLiveMap();
          }, 700);
        } else {
          renderLiveMap();
        }
      });
    }

    // Delegated clicks (nav, detail modal, quick track, map pins)
    document.addEventListener('click', function (e) {
      var upBtn = e.target.closest('[data-upvote-id]');
      if (upBtn) {
        var res = CivicStore.toggleUpvote(upBtn.dataset.upvoteId);
        if (res) {
          showToast(res.added ? 'Issue upvoted (+1 community priority).' : 'Upvote removed.', 'info');
          onRefresh();
          var modal = $('#detailModal');
          if (modal && !modal.classList.contains('hidden') && $('#modalCompId') && $('#modalCompId').textContent === res.complaint.id) {
            openDetailModal(res.complaint.id, onRefresh);
          }
        }
        return;
      }
      var receiptBtn = e.target.closest('[data-receipt-id]');
      if (receiptBtn) {
        downloadComplaintReceipt(CivicStore.getComplaintById(receiptBtn.dataset.receiptId));
        return;
      }
      var openBtn = e.target.closest('[data-open-id]');
      if (openBtn) {
        openDetailModal(openBtn.dataset.openId, onRefresh);
        return;
      }
      var quickTrack = e.target.closest('[data-quick-track]');
      if (quickTrack) {
        var qid = quickTrack.dataset.quickTrack;
        if ($('#trackIdInput')) $('#trackIdInput').value = qid;
        var found = CivicStore.getComplaintById(qid);
        mapState.selectedId = qid;
        renderLiveMap();
        renderTrackResult(found, qid);
        return;
      }
      var pinBtn = e.target.closest('[data-map-pin-id]');
      if (pinBtn) {
        mapState.selectedId = pinBtn.dataset.mapPinId;
        renderLiveMap();
        return;
      }
      var mapPill = e.target.closest('[data-map-status]');
      if (mapPill) {
        mapState.statusFilter = mapPill.dataset.mapStatus;
        renderLiveMap();
        return;
      }
      var navBtn = e.target.closest('[data-nav]');
      if (navBtn) {
        closeSidebar();
        onNavigate(navBtn.dataset.nav);
      }
    });

    // Modal close
    var closeBtn = $('#closeModalBtn');
    var detailModal = $('#detailModal');
    if (closeBtn) closeBtn.addEventListener('click', closeModal);
    if (detailModal) {
      detailModal.addEventListener('click', function (e) {
        if (e.target === detailModal) closeModal();
      });
    }

    // Change Password Modal
    var chgModal = $('#changePasswordModal');
    var chgForm = $('#changePasswordForm');
    function openChgModal() {
      if (!chgModal) return;
      if (quickDropdown) quickDropdown.classList.add('hidden');
      var meta = $('#chgPwdUserMeta');
      if (meta && user) meta.textContent = user.email;
      var err = $('#chgPwdError');
      if (err) err.classList.add('hidden');
      chgModal.classList.remove('hidden');
    }
    function closeChgModal() {
      if (chgModal) chgModal.classList.add('hidden');
      if (chgForm) chgForm.reset();
    }

    ['#openChangePwdBtn', '#sideChangePwdBtn', '#qmChangePwdBtn'].forEach(function (sel) {
      var el = $(sel);
      if (el) el.addEventListener('click', openChgModal);
    });
    ['#closeChangePwdModalBtn', '#cancelChangePwdBtn'].forEach(function (sel) {
      var el = $(sel);
      if (el) el.addEventListener('click', closeChgModal);
    });

    if (chgForm) {
      chgForm.addEventListener('submit', function (e) {
        e.preventDefault();
        var cur = $('#chgCurrentPassword').value;
        var nw = $('#chgNewPassword').value;
        var cfm = $('#chgConfirmPassword').value;
        var err = $('#chgPwdError');
        if (nw !== cfm) {
          if (err) {
            err.textContent = 'New passwords do not match.';
            err.classList.remove('hidden');
          }
          return;
        }
        var res = CivicStore.changePassword(user.id, cur, nw);
        if (!res.ok) {
          if (err) {
            err.textContent = res.error;
            err.classList.remove('hidden');
          }
          return;
        }
        closeChgModal();
        showToast('Password updated successfully.', 'success');
      });
    }

    // Logout -> redirects back to Login page (index.html)
    ['#logoutBtn', '#sideLogoutBtn', '#qmLogoutBtn'].forEach(function (sel) {
      var el = $(sel);
      if (el) {
        el.addEventListener('click', function () {
          CivicStore.logoutUser();
          window.location.href = logoutTarget;
        });
      }
    });

    // Live cross-tab sync
    window.addEventListener('storage', function () {
      renderNotifications(onRefresh);
      onRefresh();
    });

    renderNotifications(onRefresh);
    renderDepartmentDirectory('deptDirectoryGrid');
  }

  return {
    $: $,
    $$: $$,
    t: t,
    escapeHtml: escapeHtml,
    formatDate: formatDate,
    showToast: showToast,
    statusBadgeHtml: statusBadgeHtml,
    priorityBadgeHtml: priorityBadgeHtml,
    upvoteButtonHtml: upvoteButtonHtml,
    buildComplaintCard: buildComplaintCard,
    buildOfficerReviewCard: buildOfficerReviewCard,
    renderDepartmentDirectory: renderDepartmentDirectory,
    initLiveClock: initLiveClock,
    initAccessibility: initAccessibility,
    attachComplaintFormIntelligence: attachComplaintFormIntelligence,
    attachVoiceInput: attachVoiceInput,
    analyzePhotoHeuristic: analyzePhotoHeuristic,
    downloadComplaintReceipt: downloadComplaintReceipt,
    sortComplaints: sortComplaints,
    renderPagination: renderPagination,
    openDetailModal: openDetailModal,
    closeModal: closeModal,
    renderTrackView: renderTrackView,
    renderTrackResult: renderTrackResult,
    renderLiveMap: renderLiveMap,
    renderNotifications: renderNotifications,
    initSharedShell: initSharedShell,
  };
})();
