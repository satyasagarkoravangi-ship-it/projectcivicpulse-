/**
 * CivicPulse — Auth Modal Controller for Public Portal (index.html)
 */
(function () {
  'use strict';

  function $(sel) {
    return document.querySelector(sel);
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

  function switchAuthTab(tabName) {
    document.querySelectorAll('.auth-tab, .as-role-btn').forEach(function (btn) {
      btn.classList.toggle('active', btn.dataset.authTab === tabName);
    });

    var switchContainer = $('#authSwitchContainer');
    var rolePills = $('#asRolePills');
    var userForm = $('#userLoginForm');
    var adminForm = $('#adminLoginForm');
    var regForm = $('#registerForm');
    var forgotForm = $('#forgotPasswordForm');

    if (switchContainer) {
      var isSignUp = tabName === 'register';
      switchContainer.classList.toggle('sign-up-mode', isSignUp);
      if (rolePills) rolePills.classList.toggle('hidden', tabName === 'forgot-password');
      if (userForm) userForm.classList.toggle('hidden', tabName !== 'user-login' && !isSignUp);
      if (adminForm) adminForm.classList.toggle('hidden', tabName !== 'admin-login');
      if (forgotForm) forgotForm.classList.toggle('hidden', tabName !== 'forgot-password');
      if (regForm) regForm.classList.remove('hidden');
    } else {
      if (userForm) userForm.classList.toggle('hidden', tabName !== 'user-login');
      if (adminForm) adminForm.classList.toggle('hidden', tabName !== 'admin-login');
      if (regForm) regForm.classList.toggle('hidden', tabName !== 'register');
      if (forgotForm) forgotForm.classList.toggle('hidden', tabName !== 'forgot-password');
    }

    ['#userLoginError', '#adminLoginError', '#registerError', '#forgotPwdError'].forEach(function (id) {
      var errEl = $(id);
      if (errEl) errEl.classList.add('hidden');
    });
  }

  function openAuthModal(tabName) {
    var modal = $('#authModal');
    if (!modal) return;
    switchAuthTab(tabName || 'user-login');
    modal.classList.remove('hidden');
  }

  function closeAuthModal() {
    var modal = $('#authModal');
    if (modal) modal.classList.add('hidden');
  }

  function showFormError(sel, msg) {
    var el = $(sel);
    if (!el) return;
    el.textContent = msg;
    el.classList.remove('hidden');
  }

  function init() {
    // Initialize i18n, live clock, and accessibility when running on standalone index.html login page
    if (!$('#authModal')) {
      if (window.CivicI18n && typeof window.CivicI18n.initLanguageSwitcher === 'function') {
        window.CivicI18n.initLanguageSwitcher('#langSwitcher');
      }
      if (window.CivicPortal) {
        window.CivicPortal.initLiveClock();
        window.CivicPortal.initAccessibility();
      }
    }

    var params = new URLSearchParams(window.location.search);
    var requestedTab = params.get('tab');
    if (requestedTab === 'admin-login' || requestedTab === 'register' || requestedTab === 'user-login') {
      if ($('#authModal')) {
        openAuthModal(requestedTab);
      } else {
        switchAuthTab(requestedTab);
      }
    }

    var topUserBtn = $('#topUserTabBtn');
    var topAdminBtn = $('#topAdminTabBtn');
    var topRegBtn = $('#topRegisterTabBtn');
    var goSignUpBtn = $('#asGoSignUpBtn');
    var goSignInBtn = $('#asGoSignInBtn');
    if (topUserBtn) topUserBtn.addEventListener('click', function () { switchAuthTab('user-login'); });
    if (topAdminBtn) topAdminBtn.addEventListener('click', function () { switchAuthTab('admin-login'); });
    if (topRegBtn) topRegBtn.addEventListener('click', function () { switchAuthTab('register'); });
    if (goSignUpBtn) goSignUpBtn.addEventListener('click', function () { switchAuthTab('register'); });
    if (goSignInBtn) goSignInBtn.addEventListener('click', function () { switchAuthTab('user-login'); });

    // Check if already logged in -> add quick dashboard link
    var currentUser = CivicStore.getCurrentUser();
    var authActions = $('#pubAuthActions');
    if (currentUser && authActions) {
      var target = currentUser.role === 'admin' ? 'admin.html' : 'user.html';
      var label = currentUser.role === 'admin' ? '🛡️ Admin Dashboard' : '👤 Citizen Dashboard';
      authActions.innerHTML =
        '<a href="' + target + '" class="btn btn-primary btn-sm">' + label + '</a>' +
        '<button type="button" class="btn btn-outline btn-sm" id="pubLogoutBtn">Logout</button>';
      var pubLogout = $('#pubLogoutBtn');
      if (pubLogout) {
        pubLogout.addEventListener('click', function () {
          CivicStore.logoutUser();
          window.location.reload();
        });
      }
    }

    document.querySelectorAll('.auth-tab, .as-role-btn').forEach(function (btn) {
      btn.addEventListener('click', function () {
        switchAuthTab(btn.dataset.authTab);
      });
    });

    var openUserBtn = $('#openUserLoginBtn');
    var openAdminBtn = $('#openAdminLoginBtn');
    var aboutCitBtn = $('#aboutCitizenLoginBtn');
    var closeBtn = $('#closeAuthModalBtn');
    var authModal = $('#authModal');

    if (openUserBtn) openUserBtn.addEventListener('click', function () { openAuthModal('user-login'); });
    if (openAdminBtn) openAdminBtn.addEventListener('click', function () { openAuthModal('admin-login'); });
    if (aboutCitBtn) aboutCitBtn.addEventListener('click', function () { openAuthModal('user-login'); });
    if (closeBtn) closeBtn.addEventListener('click', closeAuthModal);
    if (authModal) {
      authModal.addEventListener('click', function (e) {
        if (e.target === authModal) closeAuthModal();
      });
    }

    // Fill demo credentials
    var fillCit = $('#fillCitizenDemoBtn');
    if (fillCit) {
      fillCit.addEventListener('click', function () {
        $('#userLoginEmail').value = 'aarav@citizen.city';
        $('#userLoginPassword').value = 'citizen123';
      });
    }
    var fillAdm = $('#fillAdminDemoBtn');
    if (fillAdm) {
      fillAdm.addEventListener('click', function () {
        $('#adminLoginEmail').value = 'admin@smartcity.gov';
        $('#adminLoginPassword').value = 'admin123';
      });
    }

    // Forgot Password buttons
    var userForgotBtn = $('#userForgotPwdBtn');
    var adminForgotBtn = $('#adminForgotPwdBtn');
    var backToLoginBtn = $('#forgotBackToLoginBtn');
    var forgotReturnTab = 'user-login';

    if (userForgotBtn) {
      userForgotBtn.addEventListener('click', function () {
        forgotReturnTab = 'user-login';
        var roleSel = $('#forgotRoleSelect');
        if (roleSel) roleSel.value = 'citizen';
        switchAuthTab('forgot-password');
      });
    }
    if (adminForgotBtn) {
      adminForgotBtn.addEventListener('click', function () {
        forgotReturnTab = 'admin-login';
        var roleSel = $('#forgotRoleSelect');
        if (roleSel) roleSel.value = 'admin';
        switchAuthTab('forgot-password');
      });
    }
    if (backToLoginBtn) {
      backToLoginBtn.addEventListener('click', function () {
        switchAuthTab(forgotReturnTab);
      });
    }

    // Citizen User Login -> user.html
    var userLoginForm = $('#userLoginForm');
    if (userLoginForm) {
      userLoginForm.addEventListener('submit', function (e) {
        e.preventDefault();
        var email = $('#userLoginEmail').value.trim();
        var pwd = $('#userLoginPassword').value;
        var res = CivicStore.loginUser(email, pwd);
        if (!res.ok) {
          showFormError('#userLoginError', res.error);
          return;
        }
        if (res.user.role === 'admin') {
          CivicStore.logoutUser();
          var msg = window.CivicI18n ? window.CivicI18n.t('err_not_citizen') : 'This is an Admin account. Please use the Admin Login tab.';
          showFormError('#userLoginError', msg);
          return;
        }
        window.location.href = 'user.html';
      });
    }

    // Municipal Admin Login -> admin.html
    var adminLoginForm = $('#adminLoginForm');
    if (adminLoginForm) {
      adminLoginForm.addEventListener('submit', function (e) {
        e.preventDefault();
        var email = $('#adminLoginEmail').value.trim();
        var pwd = $('#adminLoginPassword').value;
        var dept = $('#adminLoginDept') ? $('#adminLoginDept').value : 'Headquarters';
        var res = CivicStore.loginUser(email, pwd);
        if (!res.ok) {
          showFormError('#adminLoginError', res.error);
          return;
        }
        if (res.user.role !== 'admin') {
          CivicStore.logoutUser();
          var msg = window.CivicI18n ? window.CivicI18n.t('err_not_admin') : 'Access denied. Please sign in with a Municipal Admin account.';
          showFormError('#adminLoginError', msg);
          return;
        }
        localStorage.setItem('civicpulse_admin_dept', dept);
        window.location.href = 'admin.html';
      });
    }

    // Citizen Registration -> user.html
    var registerForm = $('#registerForm');
    if (registerForm) {
      registerForm.addEventListener('submit', function (e) {
        e.preventDefault();
        var res = CivicStore.registerUser({
          name: $('#regName').value,
          phone: $('#regPhone').value,
          email: $('#regEmail').value,
          ward: $('#regWard').value,
          password: $('#regPassword').value,
        });
        if (!res.ok) {
          showFormError('#registerError', res.error);
          return;
        }
        window.location.href = 'user.html';
      });
    }

    // Forgot Password Form
    var forgotForm = $('#forgotPasswordForm');
    if (forgotForm) {
      forgotForm.addEventListener('submit', function (e) {
        e.preventDefault();
        var newPwd = $('#forgotNewPassword').value;
        var confirmPwd = $('#forgotConfirmPassword').value;
        if (newPwd !== confirmPwd) {
          showFormError('#forgotPwdError', 'Passwords do not match.');
          return;
        }
        var role = $('#forgotRoleSelect').value;
        var res = CivicStore.resetPassword({
          role: role,
          email: $('#forgotEmail').value,
          phone: $('#forgotPhone').value,
          newPassword: newPwd,
        });
        if (!res.ok) {
          showFormError('#forgotPwdError', res.error);
          return;
        }
        forgotForm.reset();
        switchAuthTab(role === 'admin' ? 'admin-login' : 'user-login');
        showToast('Password updated successfully. You can now sign in.', 'success');
      });
    }

    // Password Visibility Toggle
    document.addEventListener('click', function (e) {
      var btn = e.target.closest('[data-toggle-pwd]');
      if (!btn) return;
      var input = document.getElementById(btn.getAttribute('data-toggle-pwd'));
      if (!input) return;
      input.type = input.type === 'password' ? 'text' : 'password';
    });
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})();
