/**
 * CivicPulse — Separate Municipal Admin Page Controller (admin.html)
 */
(function () {
  'use strict';

  var P = window.CivicPortal;
  var $ = P.$;
  var $$ = P.$$;
  var currentView = 'admin';
  var officerMedia = [];
  var adminTableState = {
    sortKey: 'createdAt',
    sortDir: 'desc',
    page: 1,
    pageSize: 6,
  };

  function requireAdminSession() {
    var user = CivicStore.getCurrentUser();
    if (!user || user.role !== 'admin') {
      window.location.replace('index.html?tab=admin-login');
      return null;
    }
    return user;
  }

  function navigateTo(viewName) {
    var allowed = ['admin', 'analytics', 'intake', 'track', 'officers', 'about', 'settings'];
    if (allowed.indexOf(viewName) === -1) viewName = 'admin';
    currentView = viewName;

    $$('.view').forEach(function (v) {
      v.classList.toggle('active', v.id === 'view-' + viewName);
    });
    $$('.side-link[data-nav]').forEach(function (btn) {
      btn.classList.toggle('active', btn.dataset.nav === viewName);
    });

    var titleMap = {
      admin: P.t('nav_admin_dashboard') || 'Admin Dashboard',
      analytics: P.t('nav_dashboard') || 'City Overview & Analytics',
      intake: P.t('admin_intake_title') || 'Citizen Complaints',
      track: P.t('nav_track') || 'Live City Map & Tracking',
      officers: 'Officer Performance',
      about: P.t('nav_about') || 'Departments & SLA',
      settings: 'Portal Settings',
    };
    var topbarTitle = $('#topbarTitle');
    if (topbarTitle) topbarTitle.textContent = titleMap[viewName] || 'Admin Dashboard';

    renderActiveView();
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  function renderAdminDashboard() {
    var complaints = CivicStore.getComplaints();
    var stats = CivicStore.computeAnalytics(complaints);

    var kpis = $('#adminKpis');
    if (kpis) {
      kpis.innerHTML =
        '<div class="kpi-card"><span class="kpi-label">Total City Issues</span><strong class="kpi-value">' + stats.total + '</strong><span class="kpi-sub">All wards combined</span></div>' +
        '<div class="kpi-card kpi-pending"><span class="kpi-label">Pending Review</span><strong class="kpi-value">' + stats.pending + '</strong><span class="kpi-sub">Needs dispatch</span></div>' +
        '<div class="kpi-card kpi-progress"><span class="kpi-label">In Progress</span><strong class="kpi-value">' + stats.inProgress + '</strong><span class="kpi-sub">Crews assigned</span></div>' +
        '<div class="kpi-card kpi-resolved"><span class="kpi-label">Resolved</span><strong class="kpi-value">' + stats.resolved + '</strong><span class="kpi-sub">' + stats.resolutionRate + '% resolution rate</span></div>' +
        '<div class="kpi-card kpi-critical"><span class="kpi-label">Critical Priority</span><strong class="kpi-value">' + stats.criticalCount + '</strong><span class="kpi-sub">' + stats.criticalOpenCount + ' active critical</span></div>';
    }

    var adminStrip = $('#adminTopStrip');
    if (adminStrip) {
      adminStrip.innerHTML =
        '<div class="strip-metric"><div class="strip-icon amber">⏳</div><span class="strip-label">Pending</span><span class="strip-sub">Awaiting assignment</span><div class="strip-val-row"><strong class="strip-val">' + stats.pending + '</strong></div></div>' +
        '<div class="strip-metric"><div class="strip-icon blue">🔧</div><span class="strip-label">In Progress</span><span class="strip-sub">Field crews active</span><div class="strip-val-row"><strong class="strip-val">' + stats.inProgress + '</strong></div></div>' +
        '<div class="strip-metric"><div class="strip-icon green">✅</div><span class="strip-label">Resolved</span><span class="strip-sub">Avg ' + stats.avgDays + ' days</span><div class="strip-val-row"><strong class="strip-val">' + stats.resolved + '</strong><span class="delta-pill delta-green">' + stats.resolutionRate + '%</span></div></div>' +
        '<div class="strip-divider-left" id="adminServiceRingSlot"></div>' +
        '<div class="strip-divider-left feedback-box"><div class="feedback-face">⭐</div><span class="strip-label">Feedback Rating</span><div class="feedback-score">' + stats.feedbackAvg + ' <span>of 5</span></div></div>';
      CivicCharts.renderServiceRing($('#adminServiceRingSlot'), stats.serviceLevel, 'Service Level', 'Target 75%');
    }

    CivicCharts.renderDonut(
      $('#adminStatusChart'),
      [
        { label: 'Pending', value: stats.pending, color: '#E69A32' },
        { label: 'In Progress', value: stats.inProgress, color: '#174A78' },
        { label: 'Resolved', value: stats.resolved, color: '#23834A' },
      ],
      'Total'
    );

    CivicCharts.renderHorizontalBars(
      $('#adminWardChart'),
      stats.byWard.map(function (w) {
        return { label: w.ward, value: w.count };
      })
    );

    CivicCharts.renderHorizontalBars(
      $('#adminQuickWardSummary'),
      stats.byCategory.map(function (b) {
        var rate = b.total ? Math.round((b.resolved / b.total) * 100) : 0;
        return { label: b.department, shortLabel: b.category, value: b.total, unit: 'issues (' + rate + '% resolved)' };
      })
    );

    // Populate Officer Complaint Select dropdown
    var compSelect = $('#officerCompSelect');
    if (compSelect) {
      var prevVal = compSelect.value;
      compSelect.innerHTML = complaints
        .map(function (c) {
          return '<option value="' + P.escapeHtml(c.id) + '">' + P.escapeHtml(c.id + ' — ' + c.title + ' (' + c.status + ')') + '</option>';
        })
        .join('');
      if (prevVal && complaints.some(function (c) { return c.id === prevVal; })) {
        compSelect.value = prevVal;
      }
    }

    // Filterable, Sortable, Paginated Admin Table (10 columns)
    var q = $('#adminSearchInput') ? $('#adminSearchInput').value : '';
    var st = $('#adminStatusFilter') ? $('#adminStatusFilter').value : 'All';
    var cat = $('#adminCategoryFilter') ? $('#adminCategoryFilter').value : 'All';
    var prio = $('#adminPriorityFilter') ? $('#adminPriorityFilter').value : 'All';
    var ward = $('#adminWardFilter') ? $('#adminWardFilter').value : 'All';
    var filtered = CivicStore.filterComplaints(complaints, {
      query: q,
      status: st,
      category: cat,
      priority: prio,
      ward: ward,
    });
    var sorted = P.sortComplaints(filtered, adminTableState.sortKey, adminTableState.sortDir);
    var totalPages = Math.max(1, Math.ceil(sorted.length / adminTableState.pageSize));
    if (adminTableState.page > totalPages) adminTableState.page = totalPages;
    var startIdx = (adminTableState.page - 1) * adminTableState.pageSize;
    var pageRows = sorted.slice(startIdx, startIdx + adminTableState.pageSize);

    $$('#adminManageTable th.sortable').forEach(function (th) {
      var ind = th.querySelector('.sort-ind');
      if (!ind) return;
      ind.textContent = th.dataset.adminSort === adminTableState.sortKey
        ? (adminTableState.sortDir === 'asc' ? '▲' : '▼')
        : '';
    });

    var tbody = $('#adminTableBody');
    if (tbody) {
      tbody.innerHTML = pageRows.length
        ? pageRows
            .map(function (c) {
              var pct = typeof c.progressPct === 'number' ? c.progressPct : 15;
              return (
                '<tr>' +
                  '<td><strong>' + P.escapeHtml(c.id) + '</strong></td>' +
                  '<td><strong>' + P.escapeHtml(c.citizenName) + '</strong><br /><small class="muted">' + P.escapeHtml(c.title) + '</small></td>' +
                  '<td>' + P.escapeHtml(c.category) + '</td>' +
                  '<td><strong>' + P.escapeHtml(c.ward) + '</strong><br /><small class="muted">' + P.escapeHtml(c.landmark) + '</small></td>' +
                  '<td>' + P.escapeHtml(c.department) + '</td>' +
                  '<td>' + P.priorityBadgeHtml(c.priority) + '<br /><small class="muted">👍 ' + (c.upvotes || 0) + ' votes</small></td>' +
                  '<td>' + P.formatDate(c.createdAt) + '</td>' +
                  '<td>' + P.statusBadgeHtml(c.status) + ' <small class="muted">(' + pct + '%)</small></td>' +
                  '<td>' + P.escapeHtml(c.assignedOfficer || 'Duty Officer') + '</td>' +
                  '<td><button type="button" class="btn btn-outline btn-sm" data-open-id="' + P.escapeHtml(c.id) + '">Manage</button></td>' +
                '</tr>'
              );
            })
            .join('')
        : '<tr><td colspan="10"><div class="empty-state">No complaints match your admin filters.</div></td></tr>';
    }

    P.renderPagination($('#adminTablePagination'), sorted.length, adminTableState.page, adminTableState.pageSize, function (nextPage) {
      adminTableState.page = nextPage;
      renderAdminDashboard();
    });

    // Officer Reviews Feed
    var feed = $('#adminOfficerFeed');
    if (feed) {
      var entries = [];
      complaints.forEach(function (c) {
        (c.officerUpdates || []).forEach(function (u) {
          entries.push({ complaint: c, update: u });
        });
      });
      entries.sort(function (a, b) {
        return new Date(b.update.at) - new Date(a.update.at);
      });
      feed.innerHTML = entries.length
        ? entries.slice(0, 6).map(function (item) { return P.buildOfficerReviewCard(item, null); }).join('')
        : '<div class="empty-state">No officer field reviews posted yet.</div>';
    }
  }

  function renderAnalytics() {
    var complaints = CivicStore.getComplaints();
    var stats = CivicStore.computeAnalytics(complaints);

    var strip = $('#dashboardTopStrip');
    if (strip) {
      strip.innerHTML =
        '<div class="strip-metric accent-blue"><div class="strip-icon blue">📋</div><span class="strip-label">Total Complaints</span><span class="strip-sub">City-wide logged</span><div class="strip-val-row"><strong class="strip-val">' + stats.total + '</strong></div></div>' +
        '<div class="strip-metric accent-amber"><div class="strip-icon amber">⏳</div><span class="strip-label">Active Pending</span><span class="strip-sub">Open issues</span><div class="strip-val-row"><strong class="strip-val">' + (stats.pending + stats.inProgress) + '</strong></div></div>' +
        '<div class="strip-metric accent-cyan"><div class="strip-icon green">✅</div><span class="strip-label">Resolved Issues</span><span class="strip-sub">Avg ' + stats.avgDays + ' days</span><div class="strip-val-row"><strong class="strip-val">' + stats.resolved + '</strong><span class="delta-pill delta-green">' + stats.resolutionRate + '%</span></div></div>' +
        '<div class="strip-divider-left" id="serviceRingSlot"></div>' +
        '<div class="strip-divider-left feedback-box"><div class="feedback-face">⭐</div><span class="strip-label">Feedback Rating</span><div class="feedback-score">' + stats.feedbackAvg + ' <span>of 5</span></div></div>';
      CivicCharts.renderServiceRing($('#serviceRingSlot'), stats.serviceLevel, 'Service Level', 'Target 75%');
    }

    var days = Number($('#trendRangeSelect') ? $('#trendRangeSelect').value : 12) || 12;
    CivicCharts.renderDualLineChart($('#trendChart'), stats.buildDualTrend(days), {
      primary: 'Pending / Active',
      secondary: 'In Progress / Resolved',
    });

    CivicCharts.renderBarChart($('#adminMonthlyChart'), stats.buildMonthlyTrend(6), {
      primaryColor: '#174A78',
      secondaryColor: '#23834A',
      primaryLabel: 'Logged',
      secondaryLabel: 'Resolved',
    });

    CivicCharts.renderBarChart($('#adminWeeklyChart'), stats.buildWeeklyTrend(6), {
      primaryColor: '#10243A',
      secondaryColor: '#E69A32',
      primaryLabel: 'Logged',
      secondaryLabel: 'Resolved',
    });

    CivicCharts.renderHorizontalBars(
      $('#adminAvgTimeChart'),
      stats.byCategory.map(function (b) {
        return { label: b.department, shortLabel: b.category, value: b.avgDays, unit: 'days', color: '#E69A32' };
      })
    );

    CivicCharts.renderHorizontalBars(
      $('#adminDeptPerfChart'),
      stats.byCategory.map(function (b) {
        var rate = b.total ? Math.round((b.resolved / b.total) * 100) : 0;
        return { label: b.department, shortLabel: b.category, value: b.resolved, pct: rate, unit: '(' + rate + '%)', color: '#23834A' };
      })
    );

    var recentBody = $('#recentDashTableBody');
    if (recentBody) {
      recentBody.innerHTML = complaints
        .slice(0, 6)
        .map(function (c) {
          return (
            '<tr data-open-id="' + P.escapeHtml(c.id) + '">' +
              '<td>' + P.formatDate(c.createdAt) + '</td>' +
              '<td><strong>' + P.escapeHtml(c.citizenName) + '</strong></td>' +
              '<td>' + P.escapeHtml(c.category) + '</td>' +
              '<td>' + P.statusBadgeHtml(c.status) + '</td>' +
            '</tr>'
          );
        })
        .join('');
    }

    CivicCharts.renderHorizontalBars(
      $('#categoryChart'),
      stats.byCategory.map(function (b) { return { label: b.category, value: b.total }; })
    );

    CivicCharts.renderDonut(
      $('#statusChart'),
      [
        { label: 'Pending', value: stats.pending, color: '#E69A32' },
        { label: 'In Progress', value: stats.inProgress, color: '#174A78' },
        { label: 'Resolved', value: stats.resolved, color: '#23834A' },
      ],
      'Total'
    );

    CivicCharts.renderHorizontalBars(
      $('#wardChart'),
      stats.byWard.map(function (w) { return { label: w.ward, value: w.count }; })
    );

    var q = $('#dashSearchInput') ? $('#dashSearchInput').value : '';
    var st = $('#dashStatusFilter') ? $('#dashStatusFilter').value : 'All';
    var cat = $('#dashCategoryFilter') ? $('#dashCategoryFilter').value : 'All';
    var prio = $('#dashPriorityFilter') ? $('#dashPriorityFilter').value : 'All';
    var ward = $('#dashWardFilter') ? $('#dashWardFilter').value : 'All';
    var filtered = CivicStore.filterComplaints(complaints, { query: q, status: st, category: cat, priority: prio, ward: ward });

    var pubBody = $('#dashTableBody');
    if (pubBody) {
      pubBody.innerHTML = filtered.length
        ? filtered
            .map(function (c) {
              var thumb = (c.photos && c.photos[0]) || 'assets/logo.svg';
              return (
                '<tr>' +
                  '<td><strong>' + P.escapeHtml(c.id) + '</strong></td>' +
                  '<td><div class="table-issue-cell"><img class="table-thumb" src="' + P.escapeHtml(thumb) + '" alt="" /><span>' + P.escapeHtml(c.title) + '</span></div></td>' +
                  '<td>' + P.escapeHtml(c.category) + '</td>' +
                  '<td>' + P.escapeHtml(c.ward) + '</td>' +
                  '<td>' + P.priorityBadgeHtml(c.priority) + '<br /><small class="muted">👍 ' + (c.upvotes || 0) + ' votes</small></td>' +
                  '<td>' + P.statusBadgeHtml(c.status) + '</td>' +
                  '<td>' + P.formatDate(c.createdAt) + '</td>' +
                  '<td><button type="button" class="btn btn-outline btn-sm" data-open-id="' + P.escapeHtml(c.id) + '">Manage</button></td>' +
                '</tr>'
              );
            })
            .join('')
        : '<tr><td colspan="8"><div class="empty-state">No complaints match your filters.</div></td></tr>';
    }

    var sumBody = $('#analyticsSummaryBody');
    if (sumBody) {
      sumBody.innerHTML = stats.byCategory
        .map(function (b) {
          var rate = b.total ? Math.round((b.resolved / b.total) * 100) : 0;
          return (
            '<tr>' +
              '<td><strong>' + P.escapeHtml(b.category) + '</strong><br /><small class="muted">' + P.escapeHtml(b.department) + '</small></td>' +
              '<td>' + b.total + '</td>' +
              '<td>' + b.pending + '</td>' +
              '<td>' + b.inProgress + '</td>' +
              '<td>' + b.resolved + '</td>' +
              '<td><strong>' + rate + '%</strong></td>' +
            '</tr>'
          );
        })
        .join('');
    }
  }

  function renderIntake() {
    var citizenList = CivicStore.getCitizenComplaints();
    var badge = $('#intakeTotalBadge');
    if (badge) badge.textContent = citizenList.length + ' User Complaints';

    var q = $('#intakeSearchInput') ? $('#intakeSearchInput').value : '';
    var st = $('#intakeStatusFilter') ? $('#intakeStatusFilter').value : 'All';
    var cat = $('#intakeCategoryFilter') ? $('#intakeCategoryFilter').value : 'All';
    var ward = $('#intakeWardFilter') ? $('#intakeWardFilter').value : 'All';
    var filtered = CivicStore.filterComplaints(citizenList, { query: q, status: st, category: cat, ward: ward });

    var grid = $('#adminReceivedComplaintsGrid');
    if (grid) {
      grid.innerHTML = filtered.length
        ? filtered.map(P.buildComplaintCard).join('')
        : '<div class="empty-state">No citizen complaints match your filters.</div>';
    }
  }

  function renderOfficerMediaPreviews() {
    var grid = $('#officerMediaPreviewGrid');
    if (!grid) return;
    grid.innerHTML = officerMedia
      .map(function (m, idx) {
        var body = m.type === 'video' ? '<video src="' + P.escapeHtml(m.src) + '" controls></video>' : '<img src="' + P.escapeHtml(m.src) + '" alt="" />';
        return (
          '<div class="media-thumb">' +
            body +
            '<span class="media-type-tag">' + (m.type === 'video' ? 'VIDEO' : 'PHOTO') + '</span>' +
            '<button type="button" class="photo-remove" data-remove-officer-media="' + idx + '" aria-label="Remove">&times;</button>' +
          '</div>'
        );
      })
      .join('');
  }

  function handleOfficerMediaFiles(files) {
    Array.prototype.slice.call(files || []).forEach(function (file) {
      if (officerMedia.length >= 4) return;
      var isVideo = file.type.startsWith('video/');
      var isImage = file.type.startsWith('image/');
      if (!isVideo && !isImage) return;
      var reader = new FileReader();
      reader.onload = function (ev) {
        officerMedia.push({
          type: isVideo ? 'video' : 'image',
          src: ev.target.result,
          name: file.name,
        });
        renderOfficerMediaPreviews();
      };
      reader.readAsDataURL(file);
    });
  }

  function renderOfficers() {
    var rows = CivicStore.computeOfficerPerformance();
    CivicCharts.renderHorizontalBars(
      $('#officerPerfChart'),
      rows.map(function (r) {
        return { label: r.officer, value: r.resolutionRate, pct: r.resolutionRate, unit: '%', color: '#23834A' };
      })
    );
    CivicCharts.renderHorizontalBars(
      $('#officerAvgDaysChart'),
      rows.map(function (r) {
        return { label: r.officer, value: r.avgDays || 0, unit: 'days', color: '#E69A32' };
      })
    );
    var tbody = $('#officerPerfTableBody');
    if (tbody) {
      tbody.innerHTML = rows.map(function (r) {
        return (
          '<tr>' +
            '<td><strong>' + P.escapeHtml(r.officer) + '</strong>' + (r.phone ? '<br /><small class="muted">' + P.escapeHtml(r.phone) + '</small>' : '') + '</td>' +
            '<td>' + P.escapeHtml(r.department) + '</td>' +
            '<td>' + r.assigned + '</td>' +
            '<td>' + r.pending + '</td>' +
            '<td>' + r.inProgress + '</td>' +
            '<td>' + r.resolved + '</td>' +
            '<td>' + (r.avgDays ? r.avgDays + ' days' : '—') + '</td>' +
            '<td><strong>' + r.resolutionRate + '%</strong></td>' +
            '<td>⭐ ' + r.avgRating + ' / 5</td>' +
          '</tr>'
        );
      }).join('');
    }
  }

  function renderActiveView() {
    if (currentView === 'admin') renderAdminDashboard();
    else if (currentView === 'analytics') renderAnalytics();
    else if (currentView === 'intake') renderIntake();
    else if (currentView === 'track') P.renderTrackView();
    else if (currentView === 'officers') renderOfficers();
  }

  function init() {
    var user = requireAdminSession();
    if (!user) return;

    P.initSharedShell({
      onNavigate: navigateTo,
      onRefresh: renderActiveView,
      logoutRedirect: 'index.html?tab=admin-login',
    });

    var dept = localStorage.getItem('civicpulse_admin_dept');
    if (dept && $('#sideRoleBadge')) {
      $('#sideRoleBadge').textContent = '🛡️ ' + dept;
    }

    var brandBtn = $('#sidebarBrandBtn');
    if (brandBtn) brandBtn.addEventListener('click', function () { navigateTo('admin'); });

    // Officer Progress Slider
    var range = $('#officerProgressRange');
    var badge = $('#officerProgressBadge');
    if (range && badge) {
      range.addEventListener('input', function () {
        badge.textContent = range.value + '%';
      });
    }

    // Officer Media Upload
    var mediaZone = $('#officerMediaZone');
    var mediaInput = $('#officerMediaInput');
    if (mediaZone && mediaInput) {
      mediaZone.addEventListener('click', function () { mediaInput.click(); });
      mediaZone.addEventListener('dragover', function (e) { e.preventDefault(); mediaZone.classList.add('dragover'); });
      mediaZone.addEventListener('dragleave', function () { mediaZone.classList.remove('dragover'); });
      mediaZone.addEventListener('drop', function (e) {
        e.preventDefault();
        mediaZone.classList.remove('dragover');
        handleOfficerMediaFiles(e.dataTransfer.files);
      });
      mediaInput.addEventListener('change', function () { handleOfficerMediaFiles(mediaInput.files); });
    }

    document.addEventListener('click', function (e) {
      var rm = e.target.closest('[data-remove-officer-media]');
      if (rm) {
        officerMedia.splice(Number(rm.dataset.removeOfficerMedia), 1);
        renderOfficerMediaPreviews();
      }
    });

    // Officer Post Form
    var officerForm = $('#officerPostForm');
    if (officerForm) {
      officerForm.addEventListener('submit', function (e) {
        e.preventDefault();
        var compId = $('#officerCompSelect').value;
        var res = CivicStore.addOfficerUpdate(compId, {
          department: dept || 'Municipal HQ',
          assignedOfficer: user.name,
          status: $('#officerUpdateStatus').value,
          progressPct: Number($('#officerProgressRange').value),
          reviewNote: $('#officerReviewNote').value,
          media: officerMedia.slice(),
        }, user);
        if (res) {
          officerMedia = [];
          renderOfficerMediaPreviews();
          officerForm.reset();
          if (badge) badge.textContent = '65%';
          P.renderNotifications(renderActiveView);
          renderActiveView();
          P.showToast('Officer review posted on ' + compId + '.', 'success');
        }
      });
    }

    // Admin Table Sorting & Filters & Exports
    $$('#adminManageTable th.sortable').forEach(function (th) {
      th.addEventListener('click', function () {
        var key = th.dataset.adminSort;
        if (adminTableState.sortKey === key) {
          adminTableState.sortDir = adminTableState.sortDir === 'asc' ? 'desc' : 'asc';
        } else {
          adminTableState.sortKey = key;
          adminTableState.sortDir = 'asc';
        }
        adminTableState.page = 1;
        renderAdminDashboard();
      });
    });

    ['#adminSearchInput', '#adminStatusFilter', '#adminCategoryFilter', '#adminPriorityFilter', '#adminWardFilter'].forEach(function (sel) {
      var el = $(sel);
      if (el) el.addEventListener('input', function () {
        adminTableState.page = 1;
        renderAdminDashboard();
      });
    });
    ['#dashSearchInput', '#dashStatusFilter', '#dashCategoryFilter', '#dashPriorityFilter', '#dashWardFilter', '#trendRangeSelect'].forEach(function (sel) {
      var el = $(sel);
      if (el) el.addEventListener('input', renderAnalytics);
    });
    ['#intakeSearchInput', '#intakeStatusFilter', '#intakeCategoryFilter', '#intakeWardFilter'].forEach(function (sel) {
      var el = $(sel);
      if (el) el.addEventListener('input', renderIntake);
    });

    ['#adminExportCsvBtn', '#reportCsvBtn'].forEach(function (sel) {
      var btn = $(sel);
      if (btn) btn.addEventListener('click', function () { CivicStore.exportComplaintsCsv(CivicStore.getComplaints()); });
    });

    ['#adminExportExcelBtn', '#reportExcelBtn'].forEach(function (sel) {
      var btn = $(sel);
      if (btn) btn.addEventListener('click', function () { CivicStore.exportComplaintsExcel(CivicStore.getComplaints()); });
    });

    ['#adminPrintBtn', '#printReportBtn'].forEach(function (sel) {
      var btn = $(sel);
      if (btn) btn.addEventListener('click', function () { window.print(); });
    });

    var settingsExcel = $('#settingsExportExcelBtn');
    if (settingsExcel) settingsExcel.addEventListener('click', function () { CivicStore.exportComplaintsExcel(CivicStore.getComplaints()); });

    var resetBtn = $('#settingsResetDemoBtn');
    if (resetBtn) {
      resetBtn.addEventListener('click', function () {
        CivicStore.resetDemoData();
        P.renderNotifications(renderActiveView);
        renderActiveView();
        P.showToast('Demo data reset to defaults.', 'info');
      });
    }

    navigateTo('admin');
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})();
