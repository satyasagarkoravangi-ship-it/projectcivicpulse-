/**
 * CivicPulse Data Store (localStorage-backed persistence + real-time cross-tab sync)
 */
const CivicStore = (() => {
  const KEYS = {
    USERS: 'civicpulse_users_v1',
    COMPLAINTS: 'civicpulse_complaints_v1',
    NOTIFICATIONS: 'civicpulse_notifications_v1',
    SESSION: 'civicpulse_session_v1',
    COUNTER: 'civicpulse_counter_v1',
  };

  const CATEGORIES = [
    'Road Damage & Potholes',
    'Drainage & Sewage',
    'Water Supply',
    'Garbage & Sanitation',
    'Streetlight Failure',
  ];

  const WARDS = [
    'Ward 1 - Central',
    'Ward 2 - North',
    'Ward 3 - South',
    'Ward 4 - East',
    'Ward 5 - West',
  ];

  /** Generates a crisp offline-safe SVG preview image for seeded complaints */
  function makeSamplePhoto(label, bg1, bg2, emoji) {
    const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="480" height="320" viewBox="0 0 480 320">
      <defs>
        <linearGradient id="g" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stop-color="${bg1}"/>
          <stop offset="100%" stop-color="${bg2}"/>
        </linearGradient>
      </defs>
      <rect width="480" height="320" fill="url(#g)"/>
      <circle cx="240" cy="135" r="56" fill="rgba(255,255,255,0.2)"/>
      <text x="240" y="152" font-size="52" text-anchor="middle">${emoji}</text>
      <text x="240" y="232" font-family="Segoe UI, Arial, sans-serif" font-size="20" font-weight="700" fill="#ffffff" text-anchor="middle">${label}</text>
      <text x="240" y="260" font-family="Segoe UI, Arial, sans-serif" font-size="13" fill="rgba(255,255,255,0.8)" text-anchor="middle">Citizen Field Evidence Photo</text>
    </svg>`;
    return `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;
  }

  function daysAgoIso(days) {
    const d = new Date(Date.now() - days * 86400000);
    return d.toISOString();
  }

  function defaultProgressForStatus(status) {
    if (status === 'Resolved') return 100;
    if (status === 'In Progress') return 65;
    return 15;
  }

  function sampleOfficerImage(cat) {
    const map = {
      'Road Damage & Potholes': 'assets/photo-road.jpg',
      'Drainage & Sewage': 'assets/photo-drain.jpg',
      'Water Supply': 'assets/photo-water.jpg',
      'Garbage & Sanitation': 'assets/photo-sanitation.jpg',
      'Streetlight Failure': 'assets/photo-streetlight.jpg',
    };
    return map[cat] || 'assets/logo.svg';
  }

  function normalizeComplaint(c) {
    if (!c) return c;
    const deptInfo = getDepartmentInfo(c.category);
    const progressPct =
      typeof c.progressPct === 'number'
        ? Math.max(0, Math.min(100, Math.round(c.progressPct)))
        : defaultProgressForStatus(c.status);

    let officerUpdates = Array.isArray(c.officerUpdates) ? c.officerUpdates : null;
    if (!officerUpdates) {
      if (c.status === 'In Progress' || c.status === 'Resolved') {
        officerUpdates = [
          {
            id: `upd-${c.id}-init`,
            officerName: c.assignedOfficer || deptInfo.officer,
            department: c.department || deptInfo.department,
            status: c.status,
            progressPct,
            reviewNote: c.adminNote || `Field inspection update (${c.status}).`,
            media: [
              {
                type: 'image',
                src: sampleOfficerImage(c.category),
                name: `${c.category} Site Update`,
              },
            ],
            at: c.updatedAt || c.createdAt,
          },
        ];
      } else {
        officerUpdates = [];
      }
    }

    let feedbackRating = typeof c.feedbackRating === 'number' ? c.feedbackRating : null;
    let feedbackComment = c.feedbackComment || '';
    if (feedbackRating === null && c.status === 'Resolved') {
      feedbackRating = c.id === 'SCC-2026-1003' ? 5 : 4;
      feedbackComment = feedbackComment || 'Prompt resolution by municipal field team.';
    }

    const defaultUpvotes = c.priority === 'Critical' ? 18 : c.priority === 'High' ? 11 : c.priority === 'Low' ? 2 : 5;
    const upvotedBy = Array.isArray(c.upvotedBy) ? c.upvotedBy : [];
    const upvotes = typeof c.upvotes === 'number' ? c.upvotes : defaultUpvotes;

    return {
      ...c,
      assignedOfficer: c.assignedOfficer || deptInfo.officer,
      progressPct,
      officerUpdates,
      feedbackRating,
      feedbackComment,
      upvotes,
      upvotedBy,
    };
  }

  function initSeedData() {
    if (!localStorage.getItem(KEYS.USERS)) {
      const seedUsers = [
        {
          id: 'usr-cit-1',
          name: 'Aarav Patel',
          email: 'aarav@citizen.city',
          phone: '+91 98765 43210',
          ward: 'Ward 1 - Central',
          password: 'citizen123',
          role: 'citizen',
          createdAt: daysAgoIso(30),
        },
        {
          id: 'usr-cit-2',
          name: 'Meera Nair',
          email: 'meera@citizen.city',
          phone: '+91 98220 11223',
          ward: 'Ward 2 - North',
          password: 'citizen123',
          role: 'citizen',
          createdAt: daysAgoIso(22),
        },
        {
          id: 'usr-adm-1',
          name: 'Municipal Commissioner',
          email: 'admin@smartcity.gov',
          phone: '+91 1800 112 233',
          ward: 'Headquarters',
          password: 'admin123',
          role: 'admin',
          createdAt: daysAgoIso(60),
        },
      ];
      localStorage.setItem(KEYS.USERS, JSON.stringify(seedUsers));
    }

    if (!localStorage.getItem(KEYS.COMPLAINTS)) {
      const seedComplaints = [
        {
          id: 'SCC-2026-1001',
          userId: 'usr-cit-1',
          citizenName: 'Aarav Patel',
          citizenEmail: 'aarav@citizen.city',
          category: 'Road Damage & Potholes',
          priority: 'High',
          title: 'Deep pothole near Central Metro Gate 2',
          description:
            'Large water-filled pothole in the left lane causing heavy slowdowns and two-wheeler skids during peak hours.',
          ward: 'Ward 1 - Central',
          landmark: 'MG Road, Metro Gate 2',
          lat: '19.0760',
          lng: '72.8777',
          mapX: 48,
          mapY: 52,
          photos: [makeSamplePhoto('Road Pothole Reported', '#334155', '#0f172a', '🛣️')],
          status: 'In Progress',
          department: 'Roads & Highways Dept',
          adminNote: 'Inspection completed. Asphalt patching crew scheduled within 24 hours.',
          createdAt: daysAgoIso(5),
          updatedAt: daysAgoIso(2),
          history: [
            {
              status: 'Pending',
              note: 'Complaint submitted by citizen with GPS & photo evidence.',
              by: 'Aarav Patel',
              at: daysAgoIso(5),
            },
            {
              status: 'In Progress',
              note: 'Assigned to Roads & Highways Dept. Repair crew dispatched.',
              by: 'Municipal Commissioner',
              at: daysAgoIso(2),
            },
          ],
        },
        {
          id: 'SCC-2026-1002',
          userId: 'usr-cit-2',
          citizenName: 'Meera Nair',
          citizenEmail: 'meera@citizen.city',
          category: 'Drainage & Sewage',
          priority: 'Critical',
          title: 'Overflowing stormwater drain on Link Avenue',
          description:
            'Blocked manhole cover causing sewage backflow onto the pedestrian walkway near the school gate.',
          ward: 'Ward 2 - North',
          landmark: 'Link Avenue, St. Xavier School',
          lat: '19.1136',
          lng: '72.8697',
          mapX: 44,
          mapY: 22,
          photos: [makeSamplePhoto('Drainage Overflow', '#0369a1', '#0f172a', '🚰')],
          status: 'Pending',
          department: 'Stormwater & Sewage Wing',
          adminNote: 'Awaiting field team assignment.',
          createdAt: daysAgoIso(1),
          updatedAt: daysAgoIso(1),
          history: [
            {
              status: 'Pending',
              note: 'Complaint logged with critical priority.',
              by: 'Meera Nair',
              at: daysAgoIso(1),
            },
          ],
        },
        {
          id: 'SCC-2026-1003',
          userId: 'usr-cit-1',
          citizenName: 'Aarav Patel',
          citizenEmail: 'aarav@citizen.city',
          category: 'Streetlight Failure',
          priority: 'Medium',
          title: 'Four consecutive streetlamps out on Park Lane',
          description:
            'Entire stretch between Park Lane Junction and Civic Library has been pitch dark for 3 nights.',
          ward: 'Ward 3 - South',
          landmark: 'Park Lane, Civic Library',
          lat: '19.0412',
          lng: '72.8561',
          mapX: 35,
          mapY: 78,
          photos: [makeSamplePhoto('Streetlight Outage', '#4338ca', '#1e1b4b', '💡')],
          status: 'Resolved',
          department: 'Electrical & Streetlighting',
          adminNote: 'Faulty underground feeder cable replaced and all 4 LED poles tested.',
          createdAt: daysAgoIso(10),
          updatedAt: daysAgoIso(6),
          history: [
            {
              status: 'Pending',
              note: 'Complaint registered by citizen.',
              by: 'Aarav Patel',
              at: daysAgoIso(10),
            },
            {
              status: 'In Progress',
              note: 'Electrical maintenance van assigned to inspect feeder box.',
              by: 'Municipal Commissioner',
              at: daysAgoIso(8),
            },
            {
              status: 'Resolved',
              note: 'Cable joint repaired and streetlights restored.',
              by: 'Municipal Commissioner',
              at: daysAgoIso(6),
            },
          ],
        },
        {
          id: 'SCC-2026-1004',
          userId: 'usr-cit-2',
          citizenName: 'Meera Nair',
          citizenEmail: 'meera@citizen.city',
          category: 'Garbage & Sanitation',
          priority: 'High',
          title: 'Uncollected garbage bins overflowing at Market Square',
          description:
            'Waste collection truck missed two scheduled pickups, creating foul odor and stray animal menace.',
          ward: 'Ward 4 - East',
          landmark: 'East Market Square, Gate B',
          lat: '19.0825',
          lng: '72.9120',
          mapX: 78,
          mapY: 48,
          photos: [makeSamplePhoto('Sanitation Alert', '#0f766e', '#134e4a', '🗑️')],
          status: 'Resolved',
          department: 'Solid Waste Management',
          adminNote: 'Area cleared and sanitized with disinfectant spray.',
          createdAt: daysAgoIso(7),
          updatedAt: daysAgoIso(5),
          history: [
            {
              status: 'Pending',
              note: 'Citizen submitted garbage overflow alert.',
              by: 'Meera Nair',
              at: daysAgoIso(7),
            },
            {
              status: 'Resolved',
              note: 'Compactor truck cleared waste and sanitized site.',
              by: 'Municipal Commissioner',
              at: daysAgoIso(5),
            },
          ],
        },
        {
          id: 'SCC-2026-1005',
          userId: 'usr-cit-1',
          citizenName: 'Aarav Patel',
          citizenEmail: 'aarav@citizen.city',
          category: 'Water Supply',
          priority: 'High',
          title: 'Main water pipeline leakage near West Reservoir',
          description:
            'Clean drinking water gushing out from valve joint since morning, lowering pressure in nearby apartments.',
          ward: 'Ward 5 - West',
          landmark: 'West Reservoir Crossroad',
          lat: '19.0688',
          lng: '72.8312',
          mapX: 20,
          mapY: 56,
          photos: [makeSamplePhoto('Water Pipeline Leak', '#0284c7', '#0c4a6e', '💧')],
          status: 'In Progress',
          department: 'Water Works & Supply',
          adminNote: 'Valve isolation underway; gasket replacement team on site.',
          createdAt: daysAgoIso(2),
          updatedAt: daysAgoIso(1),
          history: [
            {
              status: 'Pending',
              note: 'Reported pipeline burst with GPS coordinates.',
              by: 'Aarav Patel',
              at: daysAgoIso(2),
            },
            {
              status: 'In Progress',
              note: 'Water Works emergency unit dispatched to isolate valve.',
              by: 'Municipal Commissioner',
              at: daysAgoIso(1),
            },
          ],
        },
        {
          id: 'SCC-2026-1006',
          userId: 'usr-cit-2',
          citizenName: 'Meera Nair',
          citizenEmail: 'meera@citizen.city',
          category: 'Road Damage & Potholes',
          priority: 'Medium',
          title: 'Broken footpath tiles outside City Hospital',
          description:
            'Uneven and cracked pavement tiles making wheelchair and senior citizen access difficult.',
          ward: 'Ward 1 - Central',
          landmark: 'Hospital Main Road',
          lat: '19.0730',
          lng: '72.8810',
          mapX: 54,
          mapY: 55,
          photos: [makeSamplePhoto('Broken Footpath', '#475569', '#1e293b', '🛣️')],
          status: 'Pending',
          department: 'Roads & Highways Dept',
          adminNote: 'Queued for ward engineering review.',
          createdAt: daysAgoIso(3),
          updatedAt: daysAgoIso(3),
          history: [
            {
              status: 'Pending',
              note: 'Complaint submitted by citizen.',
              by: 'Meera Nair',
              at: daysAgoIso(3),
            },
          ],
        },
      ];
      localStorage.setItem(KEYS.COMPLAINTS, JSON.stringify(seedComplaints));
      localStorage.setItem(KEYS.COUNTER, '1007');
    }
  }

  function readJson(key, fallback) {
    try {
      const raw = localStorage.getItem(key);
      return raw ? JSON.parse(raw) : fallback;
    } catch {
      return fallback;
    }
  }

  function writeJson(key, value) {
    localStorage.setItem(key, JSON.stringify(value));
  }

  function getUsers() {
    return readJson(KEYS.USERS, []);
  }

  function getCurrentUser() {
    const sessionId = localStorage.getItem(KEYS.SESSION);
    if (!sessionId) return null;
    return getUsers().find((u) => u.id === sessionId) || null;
  }

  function loginUser(email, password) {
    const normalized = String(email || '').trim().toLowerCase();
    const user = getUsers().find(
      (u) => u.email.toLowerCase() === normalized && u.password === password
    );
    if (!user) {
      return { ok: false, error: 'Invalid email or password. Try the quick demo buttons below.' };
    }
    localStorage.setItem(KEYS.SESSION, user.id);
    return { ok: true, user };
  }

  function registerUser({ name, email, phone, ward, password }) {
    const users = getUsers();
    const normalized = String(email || '').trim().toLowerCase();
    if (users.some((u) => u.email.toLowerCase() === normalized)) {
      return { ok: false, error: 'An account with this email already exists.' };
    }
    const newUser = {
      id: `usr-${Date.now()}`,
      name: name.trim(),
      email: normalized,
      phone: phone.trim(),
      ward,
      password,
      role: 'citizen',
      createdAt: new Date().toISOString(),
    };
    users.push(newUser);
    writeJson(KEYS.USERS, users);
    localStorage.setItem(KEYS.SESSION, newUser.id);
    return { ok: true, user: newUser };
  }

  function logoutUser() {
    localStorage.removeItem(KEYS.SESSION);
  }

  function resetPassword({ role = 'citizen', email, phone, newPassword }) {
    const users = getUsers();
    const normEmail = String(email || '').trim().toLowerCase();
    const normPhone = String(phone || '').replace(/\s+/g, '');
    const user = users.find(
      (u) =>
        u.role === role &&
        u.email.toLowerCase() === normEmail &&
        String(u.phone || '').replace(/\s+/g, '') === normPhone
    );
    if (!user) {
      return { ok: false, error: 'Email and phone number do not match our records.' };
    }
    user.password = newPassword;
    writeJson(KEYS.USERS, users);
    return { ok: true, user };
  }

  function changePassword(userId, currentPassword, newPassword) {
    const users = getUsers();
    const user = users.find((u) => u.id === userId);
    if (!user || user.password !== currentPassword) {
      return { ok: false, error: 'Current password is incorrect.' };
    }
    user.password = newPassword;
    writeJson(KEYS.USERS, users);
    return { ok: true };
  }

  function updateUserProfile(userId, { name, phone, ward }) {
    const users = getUsers();
    const user = users.find((u) => u.id === userId);
    if (!user) return { ok: false, error: 'User not found.' };
    if (name && name.trim().length >= 2) user.name = name.trim();
    if (phone && phone.trim().length >= 7) user.phone = phone.trim();
    if (ward) user.ward = ward;
    writeJson(KEYS.USERS, users);
    return { ok: true, user };
  }

  function getComplaints() {
    const list = readJson(KEYS.COMPLAINTS, []).map(normalizeComplaint);
    return list.sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));
  }

  function getCitizenComplaints() {
    const adminIds = new Set(
      getUsers()
        .filter((u) => u.role === 'admin')
        .map((u) => u.id)
    );
    return getComplaints().filter((c) => !adminIds.has(c.userId));
  }

  function getComplaintById(id) {
    const target = String(id || '').trim().toUpperCase();
    return getComplaints().find((c) => c.id.toUpperCase() === target) || null;
  }

  function nextComplaintId() {
    const current = parseInt(localStorage.getItem(KEYS.COUNTER) || '1007', 10);
    localStorage.setItem(KEYS.COUNTER, String(current + 1));
    return `SCC-2026-${current}`;
  }

  const DEPARTMENT_CONTACTS = {
    'Road Damage & Potholes': {
      category: 'Road Damage & Potholes',
      department: 'Road & Transport Department',
      helpline: '1800-233-4100',
      controlRoom: '+91 22-2401-4100',
      officerPhone: '+91 98200-41100',
      email: 'roads.transport@smartcity.gov',
      officer: 'Chief Road Engineer',
      emoji: '🛣️',
    },
    'Water Supply': {
      category: 'Water Supply',
      department: 'Water & Pipeline Leakage Department',
      helpline: '1800-233-4200',
      controlRoom: '+91 22-2401-4200',
      officerPhone: '+91 98200-42100',
      email: 'water.pipeline@smartcity.gov',
      officer: 'Water Works Superintendent',
      emoji: '💧',
    },
    'Streetlight Failure': {
      category: 'Streetlight Failure',
      department: 'Streetlight & Electrical Department',
      helpline: '1800-233-4300',
      controlRoom: '+91 22-2401-4300',
      officerPhone: '+91 98200-43100',
      email: 'streetlights@smartcity.gov',
      officer: 'Executive Electrical Engineer',
      emoji: '💡',
    },
    'Drainage & Sewage': {
      category: 'Drainage & Sewage',
      department: 'Drainage & Sewage Department',
      helpline: '1800-233-4400',
      controlRoom: '+91 22-2401-4400',
      officerPhone: '+91 98200-44100',
      email: 'drainage.sewage@smartcity.gov',
      officer: 'Stormwater & Sewage Officer',
      emoji: '🚰',
    },
    'Garbage & Sanitation': {
      category: 'Garbage & Sanitation',
      department: 'Sanitation & Solid Waste Department',
      helpline: '1800-233-4500',
      shortCode: '1969',
      controlRoom: '+91 22-2401-4500',
      officerPhone: '+91 98200-45100',
      email: 'sanitation@smartcity.gov',
      officer: 'Chief Sanitation Officer',
      emoji: '🗑️',
    },
  };

  function getDepartmentInfo(category) {
    return (
      DEPARTMENT_CONTACTS[category] || {
        category,
        department: 'Municipal Operations Control',
        helpline: '1800-233-4000',
        controlRoom: '+91 22-2401-4000',
        officerPhone: '+91 98200-40100',
        email: 'support@smartcity.gov',
        officer: 'Duty Municipal Officer',
        emoji: '🏛️',
      }
    );
  }

  function getAllDepartments() {
    return CATEGORIES.map((cat) => getDepartmentInfo(cat));
  }

  function defaultDepartmentFor(category) {
    return getDepartmentInfo(category).department;
  }

  function createComplaint(payload, user) {
    const actor = user || payload.user || getCurrentUser() || {
      id: `guest-${Date.now()}`,
      name: (payload.citizenName || 'Public Citizen').trim(),
      email: (payload.citizenEmail || 'public@citizen.city').trim(),
    };
    const list = readJson(KEYS.COMPLAINTS, []);
    const now = new Date().toISOString();
    const deptInfo = getDepartmentInfo(payload.category);
    const complaint = {
      id: nextComplaintId(),
      userId: actor.id,
      citizenName: actor.name,
      citizenEmail: actor.email,
      citizenPhone: payload.citizenPhone || actor.phone || '',
      category: payload.category,
      priority: payload.priority,
      title: payload.title.trim(),
      description: payload.description.trim(),
      ward: payload.ward,
      landmark: payload.landmark.trim(),
      lat: payload.lat || '19.0760',
      lng: payload.lng || '72.8777',
      mapX: payload.mapX ?? 50,
      mapY: payload.mapY ?? 50,
      photos: payload.photos || [],
      status: 'Pending',
      progressPct: 10,
      department: deptInfo.department,
      assignedOfficer: deptInfo.officer,
      adminNote: 'Awaiting municipal department review.',
      createdAt: now,
      updatedAt: now,
      officerUpdates: [],
      feedbackRating: null,
      feedbackComment: '',
      upvotes: 1,
      upvotedBy: [actor.id],
      history: [
        {
          status: 'Pending',
          note: 'Complaint submitted with location & evidence.',
          by: actor.name,
          at: now,
        },
      ],
    };
    list.unshift(complaint);
    writeJson(KEYS.COMPLAINTS, list);
    addNotification({
      type: 'submission',
      complaintId: complaint.id,
      userId: complaint.userId,
      title: `Complaint ${complaint.id} Submitted`,
      message: `Routed to ${deptInfo.department} (${complaint.ward}).`,
    });
    return complaint;
  }

  function updateComplaintStatus(
    id,
    { status, department, assignedOfficer, adminNote, progressPct, media, reviewNote },
    adminUser
  ) {
    const list = readJson(KEYS.COMPLAINTS, []);
    const idx = list.findIndex((c) => c.id === id);
    if (idx === -1) return null;

    const now = new Date().toISOString();
    const prev = normalizeComplaint(list[idx]);
    const nextStatus = status || prev.status;
    const nextDept = department || prev.department;
    const nextOfficer = (assignedOfficer || prev.assignedOfficer || getDepartmentInfo(prev.category).officer).trim();
    const nextNote = (reviewNote || adminNote || '').trim() || `Status updated to ${nextStatus}.`;

    let nextProgress;
    if (typeof progressPct === 'number' && !Number.isNaN(progressPct)) {
      nextProgress = Math.max(0, Math.min(100, Math.round(progressPct)));
    } else if (nextStatus === 'Resolved') {
      nextProgress = 100;
    } else if (nextStatus !== prev.status) {
      nextProgress = defaultProgressForStatus(nextStatus);
    } else {
      nextProgress = prev.progressPct;
    }

    const attachedMedia = Array.isArray(media) ? media.slice(0, 4) : [];
    const officerUpdate = {
      id: `upd-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
      officerName: adminUser ? adminUser.name : nextOfficer,
      department: nextDept,
      status: nextStatus,
      progressPct: nextProgress,
      reviewNote: nextNote,
      media: attachedMedia,
      at: now,
    };

    const updated = {
      ...prev,
      status: nextStatus,
      progressPct: nextProgress,
      department: nextDept,
      assignedOfficer: nextOfficer,
      adminNote: nextNote,
      updatedAt: now,
      officerUpdates: [officerUpdate, ...(prev.officerUpdates || [])],
      history: [
        ...prev.history,
        {
          status: nextStatus,
          note: `${nextNote} (${nextProgress}% completed)`,
          by: adminUser ? adminUser.name : nextOfficer,
          at: now,
        },
      ],
    };

    list[idx] = updated;
    writeJson(KEYS.COMPLAINTS, list);
    addNotification({
      type: nextStatus !== prev.status ? 'status' : 'department',
      complaintId: updated.id,
      userId: updated.userId,
      title: `${updated.id}: ${nextStatus} (${nextProgress}%)`,
      message: `${nextDept} — ${nextNote}`,
    });
    return updated;
  }

  function submitCitizenFeedback(id, rating, comment) {
    const list = readJson(KEYS.COMPLAINTS, []);
    const idx = list.findIndex((c) => c.id === id);
    if (idx === -1) return null;
    const numeric = Math.max(1, Math.min(5, Math.round(Number(rating) || 5)));
    list[idx] = {
      ...normalizeComplaint(list[idx]),
      feedbackRating: numeric,
      feedbackComment: String(comment || '').trim(),
    };
    writeJson(KEYS.COMPLAINTS, list);
    return list[idx];
  }

  function addOfficerUpdate(id, payload, officerUser) {
    return updateComplaintStatus(id, payload, officerUser);
  }

  function deleteComplaint(id) {
    const list = readJson(KEYS.COMPLAINTS, []);
    const next = list.filter((c) => c.id !== id);
    writeJson(KEYS.COMPLAINTS, next);
  }

  function filterComplaints(complaints, { query = '', status = 'All', category = 'All', priority = 'All', ward = 'All', userId = null } = {}) {
    const q = query.trim().toLowerCase();
    return complaints.filter((c) => {
      if (userId && c.userId !== userId) return false;
      if (status !== 'All' && c.status !== status) return false;
      if (category !== 'All' && c.category !== category) return false;
      if (priority !== 'All' && c.priority !== priority) return false;
      if (ward !== 'All' && c.ward !== ward) return false;
      if (q) {
        const hay = `${c.id} ${c.title} ${c.description} ${c.landmark} ${c.ward} ${c.citizenName} ${c.category}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }

  function computeAnalytics(complaints) {
    const total = complaints.length;
    const pending = complaints.filter((c) => c.status === 'Pending').length;
    const inProgress = complaints.filter((c) => c.status === 'In Progress').length;
    const resolved = complaints.filter((c) => c.status === 'Resolved').length;
    const criticalCount = complaints.filter((c) => c.priority === 'Critical').length;
    const criticalOpenCount = complaints.filter((c) => c.priority === 'Critical' && c.status !== 'Resolved').length;
    const resolutionRate = total ? Math.round((resolved / total) * 100) : 0;

    // Feedback rating average
    const rated = complaints.filter((c) => typeof c.feedbackRating === 'number' && c.feedbackRating > 0);
    const feedbackAvg = rated.length
      ? Number((rated.reduce((s, c) => s + c.feedbackRating, 0) / rated.length).toFixed(1))
      : 4.5;

    // Average resolution time in days for resolved items
    const resolvedItems = complaints.filter((c) => c.status === 'Resolved');
    let avgDays = 0;
    if (resolvedItems.length) {
      const sumDays = resolvedItems.reduce((acc, c) => {
        const diff = Math.max(0.2, (new Date(c.updatedAt) - new Date(c.createdAt)) / 86400000);
        return acc + diff;
      }, 0);
      avgDays = +(sumDays / resolvedItems.length).toFixed(1);
    }

    const byCategory = CATEGORIES.map((cat) => {
      const items = complaints.filter((c) => c.category === cat);
      const resItems = items.filter((c) => c.status === 'Resolved');
      let catAvgDays = 0;
      if (resItems.length) {
        const s = resItems.reduce((acc, c) => acc + Math.max(0.2, (new Date(c.updatedAt) - new Date(c.createdAt)) / 86400000), 0);
        catAvgDays = +(s / resItems.length).toFixed(1);
      } else {
        catAvgDays = avgDays || 2.4;
      }
      return {
        category: cat,
        department: defaultDepartmentFor(cat),
        total: items.length,
        pending: items.filter((c) => c.status === 'Pending').length,
        inProgress: items.filter((c) => c.status === 'In Progress').length,
        resolved: resItems.length,
        avgDays: catAvgDays,
      };
    });

    const byWard = WARDS.map((ward) => ({
      ward,
      count: complaints.filter((c) => c.ward === ward).length,
    }));

    function buildDualTrend(days = 12) {
      const series = [];
      for (let i = days - 1; i >= 0; i--) {
        const d = new Date(Date.now() - i * 86400000);
        const dayIso = d.toISOString().slice(0, 10);
        const label = d.toLocaleDateString(undefined, { month: 'short', day: '2-digit' });
        const upToDay = complaints.filter((c) => c.createdAt.slice(0, 10) <= dayIso);
        const pCount = upToDay.filter((c) => c.status === 'Pending' || c.status === 'In Progress').length;
        const rCount = upToDay.filter((c) => c.status === 'In Progress' || c.status === 'Resolved').length;
        series.push({
          label,
          primary: pCount,
          secondary: rCount,
        });
      }
      return series;
    }

    function buildWeeklyTrend(weeks = 6) {
      const series = [];
      for (let w = weeks - 1; w >= 0; w--) {
        const end = new Date(Date.now() - w * 7 * 86400000);
        const start = new Date(end.getTime() - 7 * 86400000);
        const label = `Wk ${weeks - w}`;
        const inWin = complaints.filter((c) => {
          const t = new Date(c.createdAt);
          return t >= start && t <= end;
        });
        series.push({
          label,
          total: inWin.length,
          resolved: inWin.filter((c) => c.status === 'Resolved').length,
        });
      }
      return series;
    }

    function buildMonthlyTrend(months = 6) {
      const series = [];
      const now = new Date();
      for (let m = months - 1; m >= 0; m--) {
        const d = new Date(now.getFullYear(), now.getMonth() - m, 1);
        const ym = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
        const label = d.toLocaleDateString(undefined, { month: 'short' });
        const inMonth = complaints.filter((c) => String(c.createdAt || '').slice(0, 7) === ym);
        const baseFallback = m === 0 ? inMonth.length : inMonth.length;
        series.push({
          label,
          total: baseFallback,
          resolved: inMonth.filter((c) => c.status === 'Resolved').length,
        });
      }
      return series;
    }

    const trend = buildDualTrend(7).map((t) => ({ label: t.label, count: t.primary }));
    const serviceLevel = total ? Number((((resolved + inProgress * 0.5) / total) * 100).toFixed(1)) : 0;

    return {
      total,
      pending,
      inProgress,
      resolved,
      criticalCount,
      criticalOpenCount,
      resolutionRate,
      serviceLevel,
      feedbackAvg,
      feedbackCount: rated.length,
      avgDays,
      byCategory,
      byWard,
      trend,
      buildDualTrend,
      buildWeeklyTrend,
      buildMonthlyTrend,
    };
  }

  function exportComplaintsExcel(complaints) {
    const esc = (v) =>
      String(v ?? '')
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;');
    const rows = complaints
      .map(
        (c) => `<tr>
          <td>${esc(c.id)}</td>
          <td>${esc(c.citizenName)}</td>
          <td>${esc(c.category)}</td>
          <td>${esc(c.ward)} - ${esc(c.landmark)}</td>
          <td>${esc(c.department)}</td>
          <td>${esc(c.priority)}</td>
          <td>${esc(c.createdAt ? c.createdAt.slice(0, 10) : '')}</td>
          <td>${esc(c.status)}</td>
          <td>${esc(c.assignedOfficer || '')}</td>
          <td>${esc(c.progressPct ?? 0)}%</td>
          <td>${esc(c.adminNote || '')}</td>
        </tr>`
      )
      .join('');

    const html = `<html xmlns:o="urn:schemas-microsoft-com:office:office" xmlns:x="urn:schemas-microsoft-com:office:excel" xmlns="http://www.w3.org/TR/REC-html40">
      <head><meta charset="UTF-8" /></head>
      <body>
        <table border="1">
          <thead>
            <tr style="background:#10243A;color:#FFFFFF;font-weight:bold;">
              <th>Complaint ID</th><th>Citizen Name</th><th>Category</th><th>Location</th>
              <th>Department</th><th>Priority</th><th>Submission Date</th><th>Status</th>
              <th>Assigned Officer</th><th>Completion %</th><th>Official Remarks</th>
            </tr>
          </thead>
          <tbody>${rows}</tbody>
        </table>
      </body>
    </html>`;

    const blob = new Blob([html], { type: 'application/vnd.ms-excel;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `civicpulse-complaints-${new Date().toISOString().slice(0, 10)}.xls`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  }

  function exportComplaintsCsv(complaints) {
    const headers = [
      'Complaint ID',
      'Title',
      'Category',
      'Priority',
      'Status',
      'Ward',
      'Landmark',
      'Latitude',
      'Longitude',
      'Department',
      'Citizen',
      'Created At',
      'Updated At',
      'Official Note',
    ];
    const escapeCell = (val) => `"${String(val ?? '').replace(/"/g, '""')}"`;
    const rows = complaints.map((c) =>
      [
        c.id,
        c.title,
        c.category,
        c.priority,
        c.status,
        c.ward,
        c.landmark,
        c.lat,
        c.lng,
        c.department,
        c.citizenName,
        c.createdAt,
        c.updatedAt,
        c.adminNote,
      ]
        .map(escapeCell)
        .join(',')
    );
    const csv = [headers.map(escapeCell).join(','), ...rows].join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `civicpulse-complaints-${new Date().toISOString().slice(0, 10)}.csv`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  }

  function ensureNotificationsSeed() {
    if (localStorage.getItem(KEYS.NOTIFICATIONS)) return;
    const seed = [
      {
        id: 'notif-1',
        type: 'status',
        complaintId: 'SCC-2026-1001',
        userId: 'usr-cit-1',
        title: 'SCC-2026-1001: In Progress (65%)',
        message: 'Road & Transport Department — Asphalt patching crew scheduled within 24 hours.',
        read: false,
        at: daysAgoIso(2),
      },
      {
        id: 'notif-2',
        type: 'department',
        complaintId: 'SCC-2026-1005',
        userId: 'usr-cit-1',
        title: 'Department Update: SCC-2026-1005',
        message: 'Water & Pipeline Leakage Department isolated valve and dispatched crew.',
        read: false,
        at: daysAgoIso(1),
      },
      {
        id: 'notif-3',
        type: 'submission',
        complaintId: 'SCC-2026-1002',
        userId: 'usr-cit-2',
        title: 'Critical Complaint Logged: SCC-2026-1002',
        message: 'Drainage & Sewage Department notified for Ward 2 - North.',
        read: false,
        at: daysAgoIso(1),
      },
      {
        id: 'notif-4',
        type: 'status',
        complaintId: 'SCC-2026-1003',
        userId: 'usr-cit-1',
        title: 'SCC-2026-1003 Resolved (100%)',
        message: 'Electrical & Streetlighting restored all 4 LED poles on Park Lane.',
        read: true,
        at: daysAgoIso(6),
      },
    ];
    writeJson(KEYS.NOTIFICATIONS, seed);
  }

  function getNotifications(user) {
    ensureNotificationsSeed();
    const list = readJson(KEYS.NOTIFICATIONS, []);
    const filtered = user && user.role !== 'admin'
      ? list.filter((n) => !n.userId || n.userId === user.id)
      : list;
    return filtered.sort((a, b) => new Date(b.at) - new Date(a.at));
  }

  function addNotification({ type = 'status', complaintId, userId = null, title, message }) {
    ensureNotificationsSeed();
    const list = readJson(KEYS.NOTIFICATIONS, []);
    const item = {
      id: `notif-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
      type,
      complaintId,
      userId,
      title,
      message,
      read: false,
      at: new Date().toISOString(),
    };
    list.unshift(item);
    writeJson(KEYS.NOTIFICATIONS, list.slice(0, 60));
    return item;
  }

  function markNotificationRead(notifId) {
    ensureNotificationsSeed();
    const list = readJson(KEYS.NOTIFICATIONS, []);
    const next = list.map((n) => (n.id === notifId ? { ...n, read: true } : n));
    writeJson(KEYS.NOTIFICATIONS, next);
  }

  function markAllNotificationsRead(user) {
    ensureNotificationsSeed();
    const list = readJson(KEYS.NOTIFICATIONS, []);
    const next = list.map((n) => {
      if (!user || user.role === 'admin' || !n.userId || n.userId === user.id) {
        return { ...n, read: true };
      }
      return n;
    });
    writeJson(KEYS.NOTIFICATIONS, next);
  }

  function getUnreadNotificationCount(user) {
    return getNotifications(user).filter((n) => !n.read).length;
  }

  function getEstimatedResolutionDate(complaint) {
    if (!complaint) return null;
    if (complaint.status === 'Resolved') return complaint.updatedAt || complaint.createdAt;
    const daysByPriority = { Critical: 1, High: 2, Medium: 4, Low: 7 };
    const slaDays = daysByPriority[complaint.priority] || 4;
    const base = new Date(complaint.createdAt || Date.now());
    const target = new Date(base.getTime() + slaDays * 86400000);
    return target.toISOString();
  }

  function detectSimilarComplaints({ category, ward, title = '', landmark = '' }) {
    const openList = getComplaints().filter((c) => c.status !== 'Resolved');
    const stopWords = new Set(['near', 'the', 'and', 'for', 'with', 'from', 'road', 'issue', 'problem', 'area']);
    const tokens = `${title} ${landmark}`
      .toLowerCase()
      .split(/[^a-z0-9]+/)
      .filter((w) => w.length >= 4 && !stopWords.has(w));

    return openList.filter((c) => {
      const sameCat = category && c.category === category;
      const sameWard = ward && c.ward === ward;
      if (sameCat && sameWard) return true;
      if (!tokens.length) return false;
      const hay = `${c.title} ${c.landmark} ${c.description}`.toLowerCase();
      const overlap = tokens.filter((t) => hay.includes(t));
      return overlap.length >= 2 || (sameCat && overlap.length >= 1);
    }).slice(0, 3);
  }

  function suggestSmartPriority(text) {
    const t = String(text || '').toLowerCase();
    if (/(hospital|school|live wire|spark|electrocution|flood|collapse|sewage overflow|burst|emergency|accident)/.test(t)) {
      return { priority: 'Critical', reason: 'Urgent safety/infrastructure keywords detected (demo rule).' };
    }
    if (/(deep pothole|main pipeline|overflowing|dark|no water|traffic jam|blocked)/.test(t)) {
      return { priority: 'High', reason: 'High-disruption civic keywords detected (demo rule).' };
    }
    return null;
  }

  function computeOfficerPerformance() {
    const complaints = getComplaints();
    const map = {};
    getAllDepartments().forEach((d) => {
      map[d.officer] = {
        officer: d.officer,
        department: d.department,
        category: d.category,
        phone: d.officerPhone,
        assigned: 0,
        pending: 0,
        inProgress: 0,
        resolved: 0,
        avgDays: 0,
        ratingSum: 0,
        ratingCount: 0,
      };
    });

    complaints.forEach((c) => {
      const name = c.assignedOfficer || getDepartmentInfo(c.category).officer;
      if (!map[name]) {
        map[name] = {
          officer: name,
          department: c.department || 'Municipal Operations',
          category: c.category,
          phone: '',
          assigned: 0,
          pending: 0,
          inProgress: 0,
          resolved: 0,
          avgDays: 0,
          ratingSum: 0,
          ratingCount: 0,
        };
      }
      const rec = map[name];
      rec.assigned += 1;
      if (c.status === 'Pending') rec.pending += 1;
      else if (c.status === 'In Progress') rec.inProgress += 1;
      else if (c.status === 'Resolved') {
        rec.resolved += 1;
        const diff = Math.max(0.2, (new Date(c.updatedAt) - new Date(c.createdAt)) / 86400000);
        rec.avgDays += diff;
      }
      if (typeof c.feedbackRating === 'number' && c.feedbackRating > 0) {
        rec.ratingSum += c.feedbackRating;
        rec.ratingCount += 1;
      }
    });

    return Object.values(map).map((r) => ({
      ...r,
      resolutionRate: r.assigned ? Math.round((r.resolved / r.assigned) * 100) : 0,
      avgDays: r.resolved ? +(r.avgDays / r.resolved).toFixed(1) : 0,
      avgRating: r.ratingCount ? +(r.ratingSum / r.ratingCount).toFixed(1) : 4.5,
    }));
  }

  function getUpvoteActorId() {
    const u = getCurrentUser();
    if (u) return u.id;
    let guestId = localStorage.getItem('civicpulse_guest_voter_v1');
    if (!guestId) {
      guestId = `voter-${Date.now()}-${Math.floor(Math.random() * 1000)}`;
      localStorage.setItem('civicpulse_guest_voter_v1', guestId);
    }
    return guestId;
  }

  function hasUserUpvoted(complaint, actorId) {
    const id = actorId || getUpvoteActorId();
    return Array.isArray(complaint && complaint.upvotedBy) && complaint.upvotedBy.includes(id);
  }

  function toggleUpvote(complaintId, actorId) {
    const voter = actorId || getUpvoteActorId();
    const list = readJson(KEYS.COMPLAINTS, []);
    const idx = list.findIndex((c) => c.id === complaintId);
    if (idx === -1) return null;
    const prev = normalizeComplaint(list[idx]);
    const set = new Set(prev.upvotedBy || []);
    let added = false;
    let upvotes = prev.upvotes;
    if (set.has(voter)) {
      set.delete(voter);
      upvotes = Math.max(0, upvotes - 1);
    } else {
      set.add(voter);
      upvotes += 1;
      added = true;
    }
    const updated = {
      ...prev,
      upvotes,
      upvotedBy: Array.from(set),
    };
    list[idx] = updated;
    writeJson(KEYS.COMPLAINTS, list);
    return { complaint: updated, added };
  }

  function computeCitizenGamification(userId) {
    const all = getComplaints();
    const mine = all.filter((c) => c.userId === userId);
    const resolvedCount = mine.filter((c) => c.status === 'Resolved').length;
    const photoCount = mine.filter((c) => Array.isArray(c.photos) && c.photos.length > 0).length;
    const ratedCount = mine.filter((c) => typeof c.feedbackRating === 'number' && c.feedbackRating > 0).length;
    const upvotesGiven = all.filter((c) => Array.isArray(c.upvotedBy) && c.upvotedBy.includes(userId)).length;

    const points = mine.length * 20 + photoCount * 10 + resolvedCount * 15 + ratedCount * 10 + upvotesGiven * 5;
    const level = points >= 150 ? 'Gold Civic Champion' : points >= 75 ? 'Silver Neighborhood Guardian' : 'Bronze Civic Starter';

    const badges = [
      { id: 'starter', icon: '🌱', label: 'Civic Starter', desc: 'Submitted 1st complaint', unlocked: mine.length >= 1 },
      { id: 'photo', icon: '📸', label: 'Evidence Pro', desc: 'Uploaded photo evidence', unlocked: photoCount >= 1 },
      { id: 'resolver', icon: '✅', label: 'Issue Resolver', desc: '1+ reported issue resolved', unlocked: resolvedCount >= 1 },
      { id: 'supporter', icon: '👍', label: 'Community Voice', desc: 'Upvoted 2+ civic issues', unlocked: upvotesGiven >= 2 },
      { id: 'champion', icon: '🏆', label: 'Smart City Champion', desc: 'Reached 100+ Civic Points', unlocked: points >= 100 },
    ];

    return {
      points,
      level,
      reportsCount: mine.length,
      resolvedCount,
      photoCount,
      upvotesGiven,
      badges,
    };
  }

  function getCitizenLeaderboard() {
    const citizens = getUsers().filter((u) => u.role === 'citizen');
    return citizens
      .map((u) => ({
        id: u.id,
        name: u.name,
        ward: u.ward,
        ...computeCitizenGamification(u.id),
      }))
      .sort((a, b) => b.points - a.points);
  }

  function resetDemoData() {
    localStorage.removeItem(KEYS.COMPLAINTS);
    localStorage.removeItem(KEYS.NOTIFICATIONS);
    localStorage.removeItem(KEYS.COUNTER);
    initSeedData();
    ensureNotificationsSeed();
  }

  initSeedData();
  ensureNotificationsSeed();

  return {
    CATEGORIES,
    WARDS,
    getDepartmentInfo,
    getAllDepartments,
    getCurrentUser,
    loginUser,
    registerUser,
    logoutUser,
    resetPassword,
    changePassword,
    updateUserProfile,
    getComplaints,
    getCitizenComplaints,
    getComplaintById,
    createComplaint,
    updateComplaintStatus,
    addOfficerUpdate,
    submitCitizenFeedback,
    deleteComplaint,
    filterComplaints,
    computeAnalytics,
    getNotifications,
    addNotification,
    markNotificationRead,
    markAllNotificationsRead,
    getUnreadNotificationCount,
    getEstimatedResolutionDate,
    detectSimilarComplaints,
    suggestSmartPriority,
    computeOfficerPerformance,
    hasUserUpvoted,
    toggleUpvote,
    computeCitizenGamification,
    getCitizenLeaderboard,
    resetDemoData,
    exportComplaintsCsv,
    exportComplaintsExcel,
  };
})();
