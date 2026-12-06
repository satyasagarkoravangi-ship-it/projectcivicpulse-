/**
 * CivicPulse — Public Municipal Portal Controller (index.html)
 */
(function () {
  'use strict';

  var P = window.CivicPortal;
  var $ = P.$;
  var $$ = P.$$;
  var currentView = 'home';
  var uploadedPhotos = [];
  var tableState = {
    sortKey: 'createdAt',
    sortDir: 'desc',
    page: 1,
    pageSize: 6,
  };

  function navigateTo(viewName) {
    var allowed = ['home', 'city-overview', 'public-complaints', 'tracking', 'departments', 'reports', 'about'];
    if (allowed.indexOf(viewName) === -1) viewName = 'home';
    currentView = viewName;

    $$('.view').forEach(function (v) {
      v.classList.toggle('active', v.id === 'view-' + viewName);
    });
    $$('.pub-nav-btn[data-pub-nav]').forEach(function (btn) {
      btn.classList.toggle('active', btn.dataset.pubNav === viewName);
    });

    var navLinks = $('#pubNavLinks');
    if (navLinks) navLinks.classList.remove('open');

    renderActiveView();
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  function renderHome() {
    var complaints = CivicStore.getComplaints();
    var stats = CivicStore.computeAnalytics(complaints);

    var heroStats = $('#pubHeroStats');
    if (heroStats) {
      heroStats.innerHTML =
        '<div class="hero-stat"><strong>' + stats.total + '</strong><span>' + P.escapeHtml(P.t('stat_total_logged')) + '</span></div>' +
        '<div class="hero-stat"><strong>' + stats.resolved + '</strong><span>' + P.escapeHtml(P.t('stat_resolved')) + '</span></div>' +
        '<div class="hero-stat"><strong>' + stats.resolutionRate + '%</strong><span>' + P.escapeHtml(P.t('stat_rate')) + '</span></div>';
    }

    var resBar = $('#pubHomeResolutionBar');
    if (resBar) {
      resBar.innerHTML =
        '<span>📌 <strong>' + P.escapeHtml(P.t('status_Pending')) + ':</strong> ' + stats.pending + '</span>' +
        '<span>🔧 <strong>' + P.escapeHtml(P.t('status_In_Progress')) + ':</strong> ' + stats.inProgress + '</span>' +
        '<span>🚨 <strong>' + P.escapeHtml(P.t('kpi_critical')) + ':</strong> ' + stats.criticalOpenCount + '</span>' +
        '<span>⭐ <strong>' + P.escapeHtml(P.t('kpi_feedback')) + ':</strong> ' + stats.feedbackAvg + ' / 5</span>';
    }

    var kpis = $('#pubHomeKpis');
    if (kpis) {
      kpis.innerHTML =
        '<div class="kpi-card"><span class="kpi-label">' + P.escapeHtml(P.t('kpi_total')) + '</span><strong class="kpi-value">' + stats.total + '</strong><span class="kpi-sub">Logged across all wards</span></div>' +
        '<div class="kpi-card kpi-pending"><span class="kpi-label">' + P.escapeHtml(P.t('kpi_pending')) + '</span><strong class="kpi-value">' + stats.pending + '</strong><span class="kpi-sub">Awaiting field dispatch</span></div>' +
        '<div class="kpi-card kpi-progress"><span class="kpi-label">' + P.escapeHtml(P.t('kpi_progress')) + '</span><strong class="kpi-value">' + stats.inProgress + '</strong><span class="kpi-sub">Municipal crews active</span></div>' +
        '<div class="kpi-card kpi-resolved"><span class="kpi-label">' + P.escapeHtml(P.t('kpi_resolved')) + '</span><strong class="kpi-value">' + stats.resolved + '</strong><span class="kpi-sub">' + stats.resolutionRate + '% ' + P.escapeHtml(P.t('th_res_rate')) + '</span></div>' +
        '<div class="kpi-card kpi-critical"><span class="kpi-label">' + P.escapeHtml(P.t('kpi_critical')) + '</span><strong class="kpi-value">' + stats.criticalCount + '</strong><span class="kpi-sub">' + stats.criticalOpenCount + ' open</span></div>';
    }

    var tbody = $('#pubHomeRecentTable');
    if (tbody) {
      tbody.innerHTML = complaints.slice(0, 5).map(function (c) {
        return (
          '<tr>' +
            '<td><strong>' + P.escapeHtml(c.id) + '</strong></td>' +
            '<td><strong>' + P.escapeHtml(c.title) + '</strong><br /><small class="muted">' + P.escapeHtml(c.ward) + '</small></td>' +
            '<td>' + P.escapeHtml(c.department) + '</td>' +
            '<td>' + P.priorityBadgeHtml(c.priority) + '</td>' +
            '<td>' + P.statusBadgeHtml(c.status) + '</td>' +
            '<td><button type="button" class="btn btn-outline btn-sm" data-open-id="' + P.escapeHtml(c.id) + '">' + P.escapeHtml(P.t('btn_details')) + '</button></td>' +
          '</tr>'
        );
      }).join('');
    }
  }

  function renderCityOverview() {
    var complaints = CivicStore.getComplaints();
    var stats = CivicStore.computeAnalytics(complaints);

    var strip = $('#pubOverviewStrip');
    if (strip) {
      strip.innerHTML =
        '<div class="strip-metric"><div class="strip-icon amber">⏳</div><span class="strip-label">' + P.escapeHtml(P.t('status_Pending')) + '</span><span class="strip-sub">Awaiting action</span><div class="strip-val-row"><strong class="strip-val">' + stats.pending + '</strong></div></div>' +
        '<div class="strip-metric"><div class="strip-icon blue">🔧</div><span class="strip-label">' + P.escapeHtml(P.t('status_In_Progress')) + '</span><span class="strip-sub">Crews deployed</span><div class="strip-val-row"><strong class="strip-val">' + stats.inProgress + '</strong></div></div>' +
        '<div class="strip-metric"><div class="strip-icon green">✅</div><span class="strip-label">' + P.escapeHtml(P.t('status_Resolved')) + '</span><span class="strip-sub">Avg ' + stats.avgDays + ' days</span><div class="strip-val-row"><strong class="strip-val">' + stats.resolved + '</strong><span class="delta-pill delta-green">' + stats.resolutionRate + '%</span></div></div>' +
        '<div class="strip-divider-left" id="pubServiceRingSlot"></div>' +
        '<div class="strip-divider-left feedback-box"><div class="feedback-face">⭐</div><span class="strip-label">' + P.escapeHtml(P.t('kpi_feedback')) + '</span><div class="feedback-score">' + stats.feedbackAvg + ' <span>of 5</span></div></div>';
      CivicCharts.renderServiceRing($('#pubServiceRingSlot'), stats.serviceLevel, P.t('kpi_service_level'), 'Target 75%');
    }

    var days = Number($('#pubTrendRange') ? $('#pubTrendRange').value : 14) || 14;
    CivicCharts.renderDualLineChart($('#pubTrendChart'), stats.buildDualTrend(days), {
      primary: 'Pending / Active',
      secondary: 'In Progress / Resolved',
    });

    CivicCharts.renderDonut(
      $('#pubStatusDonut'),
      [
        { label: 'Pending', value: stats.pending, color: '#E69A32' },
        { label: 'In Progress', value: stats.inProgress, color: '#174A78' },
        { label: 'Resolved', value: stats.resolved, color: '#23834A' },
      ],
      'Total'
    );

    CivicCharts.renderHorizontalBars(
      $('#pubCategoryBars'),
      stats.byCategory.map(function (b) { return { label: b.category, value: b.total }; })
    );

    CivicCharts.renderHorizontalBars(
      $('#pubWardBars'),
      stats.byWard.map(function (w) { return { label: w.ward, value: w.count }; })
    );
  }

  function renderPublicComplaints() {
    var complaints = CivicStore.getComplaints();
    var q = $('#pubSearchInput') ? $('#pubSearchInput').value : '';
    var st = $('#pubStatusFilter') ? $('#pubStatusFilter').value : 'All';
    var cat = $('#pubCatFilter') ? $('#pubCatFilter').value : 'All';
    var prio = $('#pubPriorityFilter') ? $('#pubPriorityFilter').value : 'All';
    var ward = $('#pubWardFilter') ? $('#pubWardFilter').value : 'All';

    var filtered = CivicStore.filterComplaints(complaints, { query: q, status: st, category: cat, priority: prio, ward: ward });
    var sorted = P.sortComplaints(filtered, tableState.sortKey, tableState.sortDir);

    var totalPages = Math.max(1, Math.ceil(sorted.length / tableState.pageSize));
    if (tableState.page > totalPages) tableState.page = totalPages;
    var startIdx = (tableState.page - 1) * tableState.pageSize;
    var pageRows = sorted.slice(startIdx, startIdx + tableState.pageSize);

    $$('#pubComplaintsTable th.sortable').forEach(function (th) {
      var ind = th.querySelector('.sort-ind');
      if (!ind) return;
      if (th.dataset.sort === tableState.sortKey) {
        ind.textContent = tableState.sortDir === 'asc' ? '▲' : '▼';
      } else {
        ind.textContent = '';
      }
    });

    var tbody = $('#pubTableBody');
    if (tbody) {
      tbody.innerHTML = pageRows.length
        ? pageRows.map(function (c) {
            return (
              '<tr>' +
                '<td><strong>' + P.escapeHtml(c.id) + '</strong></td>' +
                '<td>' + P.escapeHtml(c.citizenName) + '</td>' +
                '<td>' + P.escapeHtml(c.category) + '</td>' +
                '<td><strong>' + P.escapeHtml(c.ward) + '</strong><br /><small class="muted">' + P.escapeHtml(c.landmark) + '</small></td>' +
                '<td>' + P.escapeHtml(c.department) + '</td>' +
                '<td>' + P.priorityBadgeHtml(c.priority) + '</td>' +
                '<td>' + P.formatDate(c.createdAt) + '</td>' +
                '<td>' + P.statusBadgeHtml(c.status) + '</td>' +
                '<td>' + P.upvoteButtonHtml(c) + '</td>' +
                '<td>' + P.escapeHtml(c.assignedOfficer || 'Duty Officer') + '</td>' +
                '<td><button type="button" class="btn btn-outline btn-sm" data-open-id="' + P.escapeHtml(c.id) + '">Details</button></td>' +
              '</tr>'
            );
          }).join('')
        : '<tr><td colspan="11"><div class="empty-state">No complaints match your search or filters.</div></td></tr>';
    }

    P.renderPagination($('#pubTablePagination'), sorted.length, tableState.page, tableState.pageSize, function (nextPage) {
      tableState.page = nextPage;
      renderPublicComplaints();
    });
  }

  function renderDepartments() {
    P.renderDepartmentDirectory('pubDeptGrid');
    var stats = CivicStore.computeAnalytics(CivicStore.getComplaints());
    var tbody = $('#pubDeptSummaryBody');
    if (tbody) {
      tbody.innerHTML = stats.byCategory.map(function (b) {
        var info = CivicStore.getDepartmentInfo(b.category);
        var rate = b.total ? Math.round((b.resolved / b.total) * 100) : 0;
        return (
          '<tr>' +
            '<td><strong>' + P.escapeHtml(b.department) + '</strong><br /><small class="muted">' + P.escapeHtml(b.category) + '</small></td>' +
            '<td>' + P.escapeHtml(info.officer) + '</td>' +
            '<td>' + b.total + '</td>' +
            '<td>' + b.pending + '</td>' +
            '<td>' + b.inProgress + '</td>' +
            '<td>' + b.resolved + '</td>' +
            '<td>' + b.avgDays + ' days</td>' +
            '<td><strong>' + rate + '%</strong></td>' +
          '</tr>'
        );
      }).join('');
    }
  }

  function renderReports() {
    var complaints = CivicStore.getComplaints();
    var stats = CivicStore.computeAnalytics(complaints);

    CivicCharts.renderBarChart($('#pubMonthlyChart'), stats.buildMonthlyTrend(6), {
      primaryColor: '#174A78',
      secondaryColor: '#23834A',
      primaryLabel: 'Logged',
      secondaryLabel: 'Resolved',
    });

    CivicCharts.renderBarChart($('#pubWeeklyChart'), stats.buildWeeklyTrend(6), {
      primaryColor: '#10243A',
      secondaryColor: '#E69A32',
      primaryLabel: 'Logged',
      secondaryLabel: 'Resolved',
    });

    CivicCharts.renderDonut(
      $('#pubReportsDonut'),
      [
        { label: 'Pending', value: stats.pending, color: '#E69A32' },
        { label: 'In Progress', value: stats.inProgress, color: '#174A78' },
        { label: 'Resolved', value: stats.resolved, color: '#23834A' },
      ],
      'Total'
    );

    CivicCharts.renderHorizontalBars(
      $('#pubAvgTimeChart'),
      stats.byCategory.map(function (b) {
        return { label: b.department, shortLabel: b.category, value: b.avgDays, unit: 'days', color: '#E69A32' };
      })
    );

    CivicCharts.renderHorizontalBars(
      $('#pubDeptPerfChart'),
      stats.byCategory.map(function (b) {
        var rate = b.total ? Math.round((b.resolved / b.total) * 100) : 0;
        return { label: b.department, shortLabel: b.category, value: b.resolved, pct: rate, unit: '(' + rate + '%)', color: '#23834A' };
      })
    );

    CivicCharts.renderHorizontalBars(
      $('#pubWardStatsChart'),
      stats.byWard.map(function (w) { return { label: w.ward, value: w.count }; })
    );
  }

  function renderSubmitDeptBox() {
    var cat = $('#compCategory') ? $('#compCategory').value : '';
    var box = $('#submitDeptConnectBox');
    if (!box) return;
    if (!cat) {
      box.classList.add('hidden');
      return;
    }
    var d = CivicStore.getDepartmentInfo(cat);
    box.innerHTML =
      '<strong>' + d.emoji + ' Routed to ' + P.escapeHtml(d.department) + '</strong><br />' +
      'Helpline: <a href="tel:' + P.escapeHtml(d.helpline) + '">' + P.escapeHtml(d.helpline) + '</a> • Assigned Officer: ' + P.escapeHtml(d.officer);
    box.classList.remove('hidden');
  }

  function renderPhotoPreviews() {
    var grid = $('#photoPreviewGrid');
    if (!grid) return;
    grid.innerHTML = uploadedPhotos.map(function (src, idx) {
      return (
        '<div class="photo-thumb">' +
          '<img src="' + P.escapeHtml(src) + '" alt="Upload preview" />' +
          '<button type="button" class="photo-remove" data-remove-photo="' + idx + '" aria-label="Remove photo">&times;</button>' +
        '</div>'
      );
    }).join('');
  }

  function handlePhotoFiles(files) {
    Array.prototype.slice.call(files || []).forEach(function (file) {
      if (uploadedPhotos.length >= 3 || !file.type.startsWith('image/')) return;
      var reader = new FileReader();
      reader.onload = function (ev) {
        var img = new Image();
        img.onload = function () {
          var maxW = 900;
          var scale = img.width > maxW ? maxW / img.width : 1;
          var canvas = document.createElement('canvas');
          canvas.width = Math.round(img.width * scale);
          canvas.height = Math.round(img.height * scale);
          canvas.getContext('2d').drawImage(img, 0, 0, canvas.width, canvas.height);
          uploadedPhotos.push(canvas.toDataURL('image/jpeg', 0.78));
          renderPhotoPreviews();
          P.analyzePhotoHeuristic(file, img, {
            catSel: '#compCategory',
            prioSel: '#compPriority',
            hintBoxSel: '#pubPhotoAutoTagHint',
            onDeptRefresh: renderSubmitDeptBox,
          });
        };
        img.src = ev.target.result;
      };
      reader.readAsDataURL(file);
    });
  }

  function renderActiveView() {
    if (currentView === 'home') renderHome();
    else if (currentView === 'city-overview') renderCityOverview();
    else if (currentView === 'public-complaints') renderPublicComplaints();
    else if (currentView === 'tracking') P.renderTrackView();
    else if (currentView === 'departments') renderDepartments();
    else if (currentView === 'reports') renderReports();
  }

  function openPublicSubmitPanel(preselectedCat) {
    navigateTo('public-complaints');
    var panel = $('#pubSubmitPanel');
    if (panel) panel.classList.remove('hidden');
    if (preselectedCat && $('#compCategory')) {
      $('#compCategory').value = preselectedCat;
      renderSubmitDeptBox();
    }
    var user = CivicStore.getCurrentUser();
    if (user && user.role === 'citizen') {
      if ($('#pubCompName') && !$('#pubCompName').value) $('#pubCompName').value = user.name;
      if ($('#pubCompPhone') && !$('#pubCompPhone').value) $('#pubCompPhone').value = user.phone || user.email;
      if ($('#compWard') && user.ward) $('#compWard').value = user.ward;
    }
  }

  function init() {
    if (window.CivicI18n && typeof window.CivicI18n.initLanguageSwitcher === 'function') {
      window.CivicI18n.initLanguageSwitcher('#langSwitcher', renderActiveView);
    }
    P.initLiveClock();
    P.initAccessibility();

    // Mobile Nav Toggle
    var mobToggle = $('#pubMobileToggle');
    var navLinks = $('#pubNavLinks');
    if (mobToggle && navLinks) {
      mobToggle.addEventListener('click', function () {
        var isOpen = navLinks.classList.toggle('open');
        mobToggle.setAttribute('aria-expanded', String(isOpen));
      });
    }

    // Navigation buttons
    document.addEventListener('click', function (e) {
      var pubNav = e.target.closest('[data-pub-nav]');
      if (pubNav) {
        e.preventDefault();
        navigateTo(pubNav.dataset.pubNav);
        return;
      }
      var catCard = e.target.closest('[data-pub-cat]');
      if (catCard) {
        openPublicSubmitPanel(catCard.dataset.pubCat);
        return;
      }
      var receiptBtn = e.target.closest('[data-receipt-id]');
      if (receiptBtn) {
        P.downloadComplaintReceipt(CivicStore.getComplaintById(receiptBtn.dataset.receiptId));
        return;
      }
      var upBtn = e.target.closest('[data-upvote-id]');
      if (upBtn) {
        var res = CivicStore.toggleUpvote(upBtn.dataset.upvoteId);
        if (res) {
          P.showToast(res.added ? 'Issue upvoted (+1 community priority).' : 'Upvote removed.', 'info');
          renderActiveView();
          var modal = $('#detailModal');
          if (modal && !modal.classList.contains('hidden') && $('#modalCompId') && $('#modalCompId').textContent === res.complaint.id) {
            P.openDetailModal(res.complaint.id, renderActiveView);
          }
        }
        return;
      }
      var openBtn = e.target.closest('[data-open-id]');
      if (openBtn) {
        P.openDetailModal(openBtn.dataset.openId, renderActiveView);
        return;
      }
      var quickTrack = e.target.closest('[data-quick-track]');
      if (quickTrack) {
        var qid = quickTrack.dataset.quickTrack;
        if ($('#trackIdInput')) $('#trackIdInput').value = qid;
        var found = CivicStore.getComplaintById(qid);
        P.renderTrackResult(found, qid);
        return;
      }
      var rmPhoto = e.target.closest('[data-remove-photo]');
      if (rmPhoto) {
        uploadedPhotos.splice(Number(rmPhoto.dataset.removePhoto), 1);
        renderPhotoPreviews();
      }
    });

    // Submit panel buttons
    ['#heroSubmitBtn', '#quickPublicReportBtn', '#togglePubSubmitBtn'].forEach(function (sel) {
      var btn = $(sel);
      if (btn) btn.addEventListener('click', function () { openPublicSubmitPanel(); });
    });
    ['#closePubSubmitBtn', '#cancelPubSubmitBtn'].forEach(function (sel) {
      var btn = $(sel);
      if (btn) btn.addEventListener('click', function () {
        var panel = $('#pubSubmitPanel');
        if (panel) panel.classList.add('hidden');
      });
    });

    // Table Sorting
    $$('#pubComplaintsTable th.sortable').forEach(function (th) {
      th.addEventListener('click', function () {
        var key = th.dataset.sort;
        if (tableState.sortKey === key) {
          tableState.sortDir = tableState.sortDir === 'asc' ? 'desc' : 'asc';
        } else {
          tableState.sortKey = key;
          tableState.sortDir = 'asc';
        }
        tableState.page = 1;
        renderPublicComplaints();
      });
    });

    // Public Table Filters
    ['#pubSearchInput', '#pubStatusFilter', '#pubCatFilter', '#pubPriorityFilter', '#pubWardFilter'].forEach(function (sel) {
      var el = $(sel);
      if (el) {
        el.addEventListener('input', function () {
          tableState.page = 1;
          renderPublicComplaints();
        });
      }
    });

    var trendRange = $('#pubTrendRange');
    if (trendRange) trendRange.addEventListener('change', renderCityOverview);

    // Tracking form
    var trackForm = $('#trackForm');
    if (trackForm) {
      trackForm.addEventListener('submit', function (e) {
        e.preventDefault();
        var q = $('#trackIdInput').value.trim();
        var match = CivicStore.getComplaintById(q) || CivicStore.filterComplaints(CivicStore.getComplaints(), { query: q })[0] || null;
        P.renderTrackResult(match, q);
      });
    }

    // Detail Modal Close
    var closeBtn = $('#closeModalBtn');
    var detailModal = $('#detailModal');
    if (closeBtn) closeBtn.addEventListener('click', P.closeModal);
    if (detailModal) {
      detailModal.addEventListener('click', function (e) {
        if (e.target === detailModal) P.closeModal();
      });
    }

    // Photo Upload
    var uploadZone = $('#uploadZone');
    var photoInput = $('#compPhotos');
    if (uploadZone && photoInput) {
      uploadZone.addEventListener('click', function () { photoInput.click(); });
      uploadZone.addEventListener('dragover', function (e) { e.preventDefault(); uploadZone.classList.add('dragover'); });
      uploadZone.addEventListener('dragleave', function () { uploadZone.classList.remove('dragover'); });
      uploadZone.addEventListener('drop', function (e) {
        e.preventDefault();
        uploadZone.classList.remove('dragover');
        handlePhotoFiles(e.dataTransfer.files);
      });
      photoInput.addEventListener('change', function () { handlePhotoFiles(photoInput.files); });
    }

    var compCat = $('#compCategory');
    if (compCat) compCat.addEventListener('change', renderSubmitDeptBox);

    P.attachComplaintFormIntelligence({
      catSel: '#compCategory',
      wardSel: '#compWard',
      titleSel: '#compTitle',
      descSel: '#compDesc',
      prioSel: '#compPriority',
      landmarkSel: '#compLandmark',
      dupBoxSel: '#pubDupAlert',
      prioHintSel: '#pubSmartPrioHint',
    });

    P.attachVoiceInput({ btnSel: '#voiceTitleBtn', targetSel: '#compTitle', langSel: '#langSwitcher' });
    P.attachVoiceInput({ btnSel: '#voiceDescBtn', targetSel: '#compDesc', langSel: '#langSwitcher' });

    var pubCompForm = $('#pubComplaintForm');
    if (pubCompForm) {
      pubCompForm.addEventListener('submit', function (e) {
        e.preventDefault();
        var current = CivicStore.getCurrentUser();
        var actor = (current && current.role === 'citizen') ? current : {
          id: 'pub-' + Date.now(),
          name: $('#pubCompName').value.trim(),
          email: $('#pubCompPhone').value.trim(),
        };
        var created = CivicStore.createComplaint({
          category: $('#compCategory').value,
          priority: $('#compPriority').value,
          title: $('#compTitle').value,
          description: $('#compDesc').value,
          ward: $('#compWard').value,
          landmark: $('#compLandmark').value,
          lat: $('#compLat').value || '19.0760',
          lng: $('#compLng').value || '72.8777',
          citizenPhone: $('#pubCompPhone').value.trim(),
          photos: uploadedPhotos.slice(),
        }, actor);

        uploadedPhotos = [];
        renderPhotoPreviews();
        pubCompForm.reset();
        renderSubmitDeptBox();
        var panel = $('#pubSubmitPanel');
        if (panel) panel.classList.add('hidden');
        P.showToast('Complaint ' + created.id + ' submitted! Receipt ready in details.', 'success');
        P.openDetailModal(created.id, renderActiveView);
        renderPublicComplaints();
      });
    }

    // Exports (CSV, Excel, PDF)
    var csvBtn = $('#pubExportCsvBtn');
    if (csvBtn) csvBtn.addEventListener('click', function () { CivicStore.exportComplaintsCsv(CivicStore.getComplaints()); });
    var xlsBtn = $('#pubExportExcelBtn');
    if (xlsBtn) xlsBtn.addEventListener('click', function () { CivicStore.exportComplaintsExcel(CivicStore.getComplaints()); });
    var pdfBtn = $('#pubExportPdfBtn');
    if (pdfBtn) pdfBtn.addEventListener('click', function () { window.print(); });

    navigateTo('home');
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})();
