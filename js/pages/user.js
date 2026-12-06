/**
 * CivicPulse — Separate Citizen / User Pages Controller (user.html)
 */
(function () {
  'use strict';

  var P = window.CivicPortal;
  var $ = P.$;
  var $$ = P.$$;
  var currentView = 'user-dashboard';
  var uploadedPhotos = [];

  function requireCitizenSession() {
    var user = CivicStore.getCurrentUser();
    if (!user) {
      window.location.replace('index.html');
      return null;
    }
    if (user.role === 'admin') {
      window.location.replace('admin.html');
      return null;
    }
    return user;
  }

  function navigateTo(viewName) {
    var allowed = ['user-dashboard', 'home', 'submit', 'my-complaints', 'track', 'profile', 'notifications', 'feedback', 'about'];
    if (allowed.indexOf(viewName) === -1) viewName = 'user-dashboard';
    currentView = viewName;

    $$('.view').forEach(function (v) {
      v.classList.toggle('active', v.id === 'view-' + viewName);
    });
    $$('.side-link[data-nav]').forEach(function (btn) {
      btn.classList.toggle('active', btn.dataset.nav === viewName);
    });

    var titleMap = {
      'user-dashboard': P.t('nav_user_dashboard') || 'Citizen Dashboard',
      home: P.t('nav_overview') || 'City Home',
      submit: P.t('nav_complaint') || 'Submit Complaint',
      'my-complaints': P.t('nav_my') || 'My Complaints',
      track: P.t('nav_track') || 'Tracking',
      profile: 'My Profile',
      notifications: 'Notification Center',
      feedback: 'Citizen Feedback',
      about: P.t('nav_about') || 'About',
    };
    var topbarTitle = $('#topbarTitle');
    if (topbarTitle) topbarTitle.textContent = titleMap[viewName] || 'Citizen Dashboard';

    renderActiveView();
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  function renderHome() {
    var complaints = CivicStore.getComplaints();
    var stats = CivicStore.computeAnalytics(complaints);
    var heroStats = $('#heroStats');
    if (heroStats) {
      heroStats.innerHTML =
        '<div class="hero-stat"><strong>' + stats.total + '</strong><span>Total Issues Logged</span></div>' +
        '<div class="hero-stat"><strong>' + stats.resolved + '</strong><span>Issues Resolved</span></div>' +
        '<div class="hero-stat"><strong>' + stats.resolutionRate + '%</strong><span>Resolution Rate</span></div>';
    }

    CivicPortal.renderDepartmentDirectory('homeDeptHelplines');

    var feed = $('#homeRecentFeed');
    if (feed) {
      feed.innerHTML = complaints.slice(0, 6).map(P.buildComplaintCard).join('');
    }
  }

  function renderUserDashboard() {
    var user = CivicStore.getCurrentUser();
    if (!user) return;
    var all = CivicStore.getComplaints();
    var mine = all.filter(function (c) { return c.userId === user.id; });
    var stats = CivicStore.computeAnalytics(mine);

    var banner = $('#userWelcomeBanner');
    if (banner) {
      banner.innerHTML =
        '<div class="user-welcome-left">' +
          '<div class="user-welcome-avatar">' + P.escapeHtml((user.name || 'C').charAt(0).toUpperCase()) + '</div>' +
          '<div>' +
            '<span class="user-portal-chip">👤 Citizen Portal</span>' +
            '<h2>Welcome, ' + P.escapeHtml(user.name) + '</h2>' +
            '<p class="user-welcome-meta"><span>📍 ' + P.escapeHtml(user.ward) + '</span><span>✉️ ' + P.escapeHtml(user.email) + '</span></p>' +
          '</div>' +
        '</div>' +
        '<div class="user-welcome-stats">' +
          '<div class="uws-pill"><strong>' + stats.total + '</strong><small>Submitted</small></div>' +
          '<div class="uws-pill"><strong>' + stats.inProgress + '</strong><small>In Progress</small></div>' +
          '<div class="uws-pill"><strong>' + stats.resolved + '</strong><small>Resolved</small></div>' +
        '</div>';
    }

    var kpis = $('#userDashKpis');
    if (kpis) {
      kpis.innerHTML =
        '<div class="kpi-card"><span class="kpi-label">My Total Reports</span><strong class="kpi-value">' + stats.total + '</strong><span class="kpi-sub">Submitted by you</span></div>' +
        '<div class="kpi-card kpi-pending"><span class="kpi-label">Pending</span><strong class="kpi-value">' + stats.pending + '</strong><span class="kpi-sub">Awaiting assignment</span></div>' +
        '<div class="kpi-card kpi-progress"><span class="kpi-label">In Progress</span><strong class="kpi-value">' + stats.inProgress + '</strong><span class="kpi-sub">Field crew active</span></div>' +
        '<div class="kpi-card kpi-resolved"><span class="kpi-label">Resolved</span><strong class="kpi-value">' + stats.resolved + '</strong><span class="kpi-sub">' + stats.resolutionRate + '% completion</span></div>';
    }

    var gamCard = $('#userGamificationCard');
    if (gamCard) {
      var g = CivicStore.computeCitizenGamification(user.id);
      gamCard.innerHTML =
        '<div class="gamification-head">' +
          '<div><h3 style="margin:0 0 2px;">Civic Impact &amp; Citizen Badges</h3>' +
          '<small class="muted">Level: <strong>' + P.escapeHtml(g.level) + '</strong> • Earn points by reporting issues, uploading evidence, upvoting, and rating resolutions.</small></div>' +
          '<div class="gamification-points">🏅 ' + g.points + ' Civic Points</div>' +
        '</div>' +
        '<div class="badge-grid">' +
          g.badges.map(function (b) {
            return (
              '<div class="badge-chip ' + (b.unlocked ? 'unlocked' : 'locked') + '">' +
                '<span class="badge-chip-icon">' + b.icon + '</span>' +
                '<div><strong>' + P.escapeHtml(b.label) + '</strong><small>' + P.escapeHtml(b.desc) + (b.unlocked ? ' ✔' : ' (Locked)') + '</small></div>' +
              '</div>'
            );
          }).join('') +
        '</div>';
    }

    CivicCharts.renderDonut(
      $('#userStatusChart'),
      [
        { label: 'Pending', value: stats.pending, color: '#E69A32' },
        { label: 'In Progress', value: stats.inProgress, color: '#174A78' },
        { label: 'Resolved', value: stats.resolved, color: '#23834A' },
      ],
      'My Issues'
    );

    CivicCharts.renderHorizontalBars(
      $('#userCategoryChart'),
      stats.byCategory.map(function (b) {
        return { label: b.category, value: b.total };
      })
    );

    var q = $('#userDashSearchInput') ? $('#userDashSearchInput').value : '';
    var st = $('#userDashStatusFilter') ? $('#userDashStatusFilter').value : 'All';
    var cat = $('#userDashCategoryFilter') ? $('#userDashCategoryFilter').value : 'All';
    var filtered = CivicStore.filterComplaints(mine, { query: q, status: st, category: cat });

    var tbody = $('#userDashTableBody');
    if (tbody) {
      tbody.innerHTML = filtered.length
        ? filtered
            .map(function (c) {
              var pct = typeof c.progressPct === 'number' ? c.progressPct : 15;
              var thumb = (c.photos && c.photos[0]) || 'assets/logo.svg';
              return (
                '<tr>' +
                  '<td><strong>' + P.escapeHtml(c.id) + '</strong></td>' +
                  '<td><div class="table-issue-cell"><img class="table-thumb" src="' + P.escapeHtml(thumb) + '" alt="" /><span>' + P.escapeHtml(c.title) + '</span></div></td>' +
                  '<td>' + P.escapeHtml(c.category) + '</td>' +
                  '<td>' + P.escapeHtml(c.landmark) + '</td>' +
                  '<td>' + P.priorityBadgeHtml(c.priority) + '</td>' +
                  '<td>' + P.statusBadgeHtml(c.status) + '</td>' +
                  '<td><strong>' + pct + '%</strong></td>' +
                  '<td>' + P.formatDate(c.createdAt) + '</td>' +
                  '<td><div class="header-actions"><button type="button" class="btn btn-outline btn-sm" data-open-id="' + P.escapeHtml(c.id) + '">View</button><button type="button" class="btn btn-ghost btn-sm" data-receipt-id="' + P.escapeHtml(c.id) + '" title="Download Receipt">🧾</button></div></td>' +
                '</tr>'
              );
            })
            .join('')
        : '<tr><td colspan="9"><div class="empty-state">No complaints match your filters.</div></td></tr>';
    }

    var feed = $('#userOfficerReviewsFeed');
    if (feed) {
      var entries = [];
      all.forEach(function (c) {
        (c.officerUpdates || []).forEach(function (u) {
          entries.push({ complaint: c, update: u });
        });
      });
      entries.sort(function (a, b) {
        return new Date(b.update.at) - new Date(a.update.at);
      });
      feed.innerHTML = entries.length
        ? entries.slice(0, 6).map(function (item) { return P.buildOfficerReviewCard(item, user.id); }).join('')
        : '<div class="empty-state">No official field reviews posted yet.</div>';
    }
  }

  function renderMyComplaints() {
    var user = CivicStore.getCurrentUser();
    if (!user) return;
    var mine = CivicStore.getComplaints().filter(function (c) { return c.userId === user.id; });
    var q = $('#mySearchInput') ? $('#mySearchInput').value : '';
    var st = $('#myStatusFilter') ? $('#myStatusFilter').value : 'All';
    var cat = $('#myCategoryFilter') ? $('#myCategoryFilter').value : 'All';
    var filtered = CivicStore.filterComplaints(mine, { query: q, status: st, category: cat });

    var grid = $('#myComplaintsGrid');
    if (grid) {
      grid.innerHTML = filtered.length
        ? filtered.map(P.buildComplaintCard).join('')
        : '<div class="empty-state">No complaints submitted yet. Click "+ New Complaint" to report an issue.</div>';
    }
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
      'Helpline: <a href="tel:' + P.escapeHtml(d.helpline) + '">' + P.escapeHtml(d.helpline) + '</a> • Officer: ' + P.escapeHtml(d.officer);
    box.classList.remove('hidden');
  }

  function renderPhotoPreviews() {
    var grid = $('#photoPreviewGrid');
    if (!grid) return;
    grid.innerHTML = uploadedPhotos
      .map(function (src, idx) {
        return (
          '<div class="photo-thumb">' +
            '<img src="' + P.escapeHtml(src) + '" alt="Upload preview" />' +
            '<button type="button" class="photo-remove" data-remove-photo="' + idx + '" aria-label="Remove photo">&times;</button>' +
          '</div>'
        );
      })
      .join('');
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
            hintBoxSel: '#userPhotoAutoTagHint',
            onDeptRefresh: renderSubmitDeptBox,
          });
        };
        img.src = ev.target.result;
      };
      reader.readAsDataURL(file);
    });
  }

  function renderProfile() {
    var user = CivicStore.getCurrentUser();
    if (!user) return;
    if ($('#profName')) $('#profName').value = user.name || '';
    if ($('#profEmail')) $('#profEmail').value = user.email || '';
    if ($('#profPhone')) $('#profPhone').value = user.phone || '';
    if ($('#profWard') && user.ward) $('#profWard').value = user.ward;
  }

  function renderNotificationsCenter() {
    var user = CivicStore.getCurrentUser();
    var listEl = $('#userNotifCenterList');
    if (!listEl) return;
    var filterVal = $('#notifFilterSelect') ? $('#notifFilterSelect').value : 'all';
    var notifs = CivicStore.getNotifications(user);
    if (filterVal === 'unread') {
      notifs = notifs.filter(function (n) { return !n.read; });
    }
    listEl.innerHTML = notifs.length
      ? notifs.map(function (n) {
          return (
            '<div class="notif-center-card' + (n.read ? '' : ' unread') + '">' +
              '<div>' +
                '<div style="display:flex;align-items:center;gap:8px;margin-bottom:3px;">' +
                  (n.read ? '<span class="badge">Read</span>' : '<span class="badge badge-progress">Unread</span>') +
                  '<strong>' + P.escapeHtml(n.title) + '</strong>' +
                '</div>' +
                '<p class="muted" style="margin:0;font-size:0.84rem;">' + P.escapeHtml(n.message) + ' • ' + P.formatDate(n.at) + '</p>' +
              '</div>' +
              '<div class="header-actions">' +
                (n.read ? '' : '<button type="button" class="btn btn-outline btn-sm" data-mark-read="' + P.escapeHtml(n.id) + '">Mark Read</button>') +
                (n.complaintId ? '<button type="button" class="btn btn-primary btn-sm" data-open-id="' + P.escapeHtml(n.complaintId) + '">Inspect</button>' : '') +
              '</div>' +
            '</div>'
          );
        }).join('')
      : '<div class="empty-state">No notifications to display.</div>';
  }

  function renderFeedbackView() {
    var user = CivicStore.getCurrentUser();
    var grid = $('#userFeedbackGrid');
    if (!grid || !user) return;
    var resolvedMine = CivicStore.getComplaints().filter(function (c) {
      return c.userId === user.id && c.status === 'Resolved';
    });
    grid.innerHTML = resolvedMine.length
      ? resolvedMine.map(function (c) {
          var stars = c.feedbackRating ? ('★'.repeat(c.feedbackRating) + '☆'.repeat(5 - c.feedbackRating)) : 'Not rated yet';
          return (
            '<article class="complaint-card">' +
              '<div class="card-body">' +
                '<div class="card-badges"><span class="badge">' + P.escapeHtml(c.id) + '</span>' + P.statusBadgeHtml(c.status) + '</div>' +
                '<h4 class="card-title">' + P.escapeHtml(c.title) + '</h4>' +
                '<p class="muted" style="font-size:0.84rem;">Department: ' + P.escapeHtml(c.department) + '</p>' +
                '<div class="rating-box" style="margin-top:4px;">' +
                  '<strong>Current Rating: ' + P.escapeHtml(stars) + '</strong>' +
                  (c.feedbackComment ? '<p style="margin:4px 0 0;font-size:0.82rem;">"' + P.escapeHtml(c.feedbackComment) + '"</p>' : '') +
                '</div>' +
              '</div>' +
              '<div class="card-footer">' +
                '<small class="muted">Resolved ' + P.formatDate(c.updatedAt) + '</small>' +
                '<button type="button" class="btn btn-primary btn-sm" data-open-id="' + P.escapeHtml(c.id) + '">' + (c.feedbackRating ? 'Update Rating' : 'Rate Resolution') + '</button>' +
              '</div>' +
            '</article>'
          );
        }).join('')
      : '<div class="empty-state">Resolved complaints will appear here so you can rate the municipal service quality.</div>';
  }

  function renderActiveView() {
    if (currentView === 'user-dashboard') renderUserDashboard();
    else if (currentView === 'home') renderHome();
    else if (currentView === 'my-complaints') renderMyComplaints();
    else if (currentView === 'track') P.renderTrackView();
    else if (currentView === 'profile') renderProfile();
    else if (currentView === 'notifications') renderNotificationsCenter();
    else if (currentView === 'feedback') renderFeedbackView();
  }

  function init() {
    var user = requireCitizenSession();
    if (!user) return;

    P.initSharedShell({
      onNavigate: navigateTo,
      onRefresh: renderActiveView,
      logoutRedirect: 'index.html',
    });

    var brandBtn = $('#sidebarBrandBtn');
    if (brandBtn) brandBtn.addEventListener('click', function () { navigateTo('user-dashboard'); });

    var heroReportBtn = $('#heroReportBtn');
    if (heroReportBtn) heroReportBtn.addEventListener('click', function () { navigateTo('submit'); });

    // Category cards on Home -> prefill Submit Complaint
    document.addEventListener('click', function (e) {
      var catCard = e.target.closest('[data-quick-cat], .cat-card[data-cat]');
      if (catCard) {
        var catVal = catCard.dataset.quickCat || catCard.dataset.cat;
        navigateTo('submit');
        if ($('#compCategory') && catVal) {
          $('#compCategory').value = catVal;
          renderSubmitDeptBox();
        }
        return;
      }
      var rmPhoto = e.target.closest('[data-remove-photo]');
      if (rmPhoto) {
        uploadedPhotos.splice(Number(rmPhoto.dataset.removePhoto), 1);
        renderPhotoPreviews();
      }
    });

    // Filters
    ['#userDashSearchInput', '#userDashStatusFilter', '#userDashCategoryFilter'].forEach(function (sel) {
      var el = $(sel);
      if (el) el.addEventListener('input', renderUserDashboard);
    });
    ['#mySearchInput', '#myStatusFilter', '#myCategoryFilter'].forEach(function (sel) {
      var el = $(sel);
      if (el) el.addEventListener('input', renderMyComplaints);
    });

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

    // Submit Complaint Form
    var compCat = $('#compCategory');
    if (compCat) compCat.addEventListener('change', renderSubmitDeptBox);

    P.attachComplaintFormIntelligence({
      catSel: '#compCategory',
      wardSel: '#compWard',
      titleSel: '#compTitle',
      descSel: '#compDesc',
      prioSel: '#compPriority',
      landmarkSel: '#compLandmark',
      dupBoxSel: '#userDupAlert',
      prioHintSel: '#userSmartPrioHint',
    });

    P.attachVoiceInput({ btnSel: '#voiceTitleBtn', targetSel: '#compTitle', langSel: '#langSwitcher' });
    P.attachVoiceInput({ btnSel: '#voiceDescBtn', targetSel: '#compDesc', langSel: '#langSwitcher' });

    var notifFilter = $('#notifFilterSelect');
    if (notifFilter) notifFilter.addEventListener('change', renderNotificationsCenter);
    var markAllPageBtn = $('#markAllReadPageBtn');
    if (markAllPageBtn) {
      markAllPageBtn.addEventListener('click', function () {
        CivicStore.markAllNotificationsRead(user);
        P.renderNotifications(renderActiveView);
        renderNotificationsCenter();
      });
    }
    document.addEventListener('click', function (e) {
      var mr = e.target.closest('[data-mark-read]');
      if (mr) {
        CivicStore.markNotificationRead(mr.dataset.markRead);
        P.renderNotifications(renderActiveView);
        renderNotificationsCenter();
      }
    });

    var compForm = $('#complaintForm');
    if (compForm) {
      if ($('#compWard') && user.ward) $('#compWard').value = user.ward;
      compForm.addEventListener('submit', function (e) {
        e.preventDefault();
        var created = CivicStore.createComplaint({
          category: $('#compCategory').value,
          priority: $('#compPriority').value,
          title: $('#compTitle').value,
          description: $('#compDesc').value,
          ward: $('#compWard').value,
          landmark: $('#compLandmark').value,
          lat: $('#compLat').value || 19.076,
          lng: $('#compLng').value || 72.8777,
          photos: uploadedPhotos.slice(),
        }, CivicStore.getCurrentUser());
        uploadedPhotos = [];
        renderPhotoPreviews();
        compForm.reset();
        if ($('#compWard') && user.ward) $('#compWard').value = user.ward;
        renderSubmitDeptBox();
        P.renderNotifications(renderActiveView);
        P.showToast('Complaint ' + created.id + ' submitted successfully!', 'success');
        navigateTo('my-complaints');
      });
    }

    var profileForm = $('#citizenProfileForm');
    if (profileForm) {
      profileForm.addEventListener('submit', function (e) {
        e.preventDefault();
        var res = CivicStore.updateUserProfile(user.id, {
          name: $('#profName').value,
          phone: $('#profPhone').value,
          ward: $('#profWard').value,
        });
        if (res.ok) {
          user = res.user;
          if ($('#userNameDisplay')) $('#userNameDisplay').textContent = res.user.name;
          if ($('#userAvatar')) $('#userAvatar').textContent = (res.user.name || 'C').charAt(0).toUpperCase();
          P.showToast('Citizen profile updated.', 'success');
        }
      });
    }

    var profChgPwd = $('#profileChangePwdBtn');
    if (profChgPwd && $('#openChangePwdBtn')) {
      profChgPwd.addEventListener('click', function () {
        $('#openChangePwdBtn').click();
      });
    }

    navigateTo('user-dashboard');
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})();
