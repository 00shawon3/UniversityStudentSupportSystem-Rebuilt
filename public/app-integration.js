/* UniSupport API integration — reference layout retained, live server data connected. */
var currentPortalUser = null;
var portalClaims = [];
var portalAdminStats = {};
var portalAdminAccounts = [];
var portalSessionChecking = false;
var portalOriginalRenderCurrentView = renderCurrentView;
var portalOriginalRenderStudentDashboard = renderStudentDashboard;
var portalOriginalRenderSmartIDProfile = renderSmartIDProfile;
var portalOriginalRenderAdminDashboard = renderAdminDashboard;
var portalOriginalRenderNoticesView = renderNoticesView;
var portalOriginalRenderAdminStudents = renderAdminStudents;
var portalOriginalRenderAdminComplaints = renderAdminComplaints;
var portalOriginalSetLoginRole = setLoginRole;

state.complaints = [];
state.notices = [];
state.lostItems = [];
state.students = [];
state.currentStudentId = '';
state.showMyClaims = false;

function portalEscape(value) {
  return String(value == null ? '' : value).replace(/[&<>"']/g, function (c) {
    return ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]);
  });
}
function portalDate(value) {
  if (!value) return '—';
  var d = new Date(value);
  if (Number.isNaN(d.getTime())) return String(value);
  return d.toLocaleDateString(undefined, {year:'numeric',month:'short',day:'numeric'});
}
function portalInitials(name) {
  return String(name || 'Student').trim().split(/\s+/).slice(0,2).map(function(x){return x[0] || '';}).join('').toUpperCase();
}
async function portalRequest(url, options) {
  options = options || {};
  options.credentials = 'same-origin';
  options.headers = options.headers || {};
  if (options.body && !(options.body instanceof FormData) && !options.headers['Content-Type']) {
    options.headers['Content-Type'] = 'application/json';
    options.body = JSON.stringify(options.body);
  }
  var response = await fetch(url, options);
  var result;
  var contentType = response.headers.get('content-type') || '';
  if (contentType.includes('application/json')) result = await response.json();
  else result = {message: (await response.text()).slice(0,300)};
  if (!response.ok) throw new Error(result.message || 'Request failed (' + response.status + ')');
  return result;
}
function portalNotice(message, type) {
  showToast(message || 'Completed.', type || 'success');
}
function portalShowLogin() {
  document.getElementById('app-shell').classList.add('hidden');
  document.getElementById('login-view').classList.remove('hidden');
  document.getElementById('login-id-input').value = '';
  document.getElementById('login-pass-input').value = '';
  setLoginRole('student');
  updateThemeSwitcherUI();
  lucide.createIcons();
}
function showLoginScreen() { portalShowLogin(); }
setLoginRole = function(role) {
  state.loginRole = role === 'admin' ? 'admin' : 'student';
  var stu = document.getElementById('login-role-student');
  var adm = document.getElementById('login-role-admin');
  var base = 'flex items-center justify-center gap-2 py-2.5 px-4 rounded-xl text-xs transition-all cursor-pointer';
  if (stu) stu.className = base + (state.loginRole === 'student' ? ' font-extrabold btn-champagne' : ' font-bold text-ink-sub hover:text-ink');
  if (adm) adm.className = base + (state.loginRole === 'admin' ? ' font-extrabold btn-champagne' : ' font-bold text-ink-sub hover:text-ink');
};
function fillDemoCredentials() {
  showToast('Use your registered Student ID/email and password.', 'info');
}
async function handleLoginSubmit(e) {
  e.preventDefault();
  var identifier = document.getElementById('login-id-input').value.trim();
  var password = document.getElementById('login-pass-input').value;
  if (!identifier || !password) return showToast('Enter your Student ID/email and password.', 'error');
  var submit = e.submitter;
  if (submit) submit.disabled = true;
  try {
    var result = await portalRequest('/api/login', {method:'POST', body:{
      identifier: identifier, password: password, requestedRole: state.loginRole
    }});
    currentPortalUser = result.student;
    await portalEnterWorkspace(currentPortalUser);
    portalNotice(result.message || 'Login successful.');
  } catch (err) {
    showToast(err.message, 'error');
  } finally {
    if (submit) submit.disabled = false;
  }
}
async function portalEnterWorkspace(user) {
  currentPortalUser = user;
  state.role = user.role === 'admin' ? 'admin' : 'student';
  state.currentStudentId = user.student_id || '';
  state.currentView = 'dashboard';
  state.showMyClaims = false;
  document.getElementById('login-view').classList.add('hidden');
  document.getElementById('app-shell').classList.remove('hidden');
  updateRoleChrome();
  renderSidebar();
  await portalLoadData();
  renderCurrentView();
}
async function portalCheckSession() {
  if (portalSessionChecking) return;
  portalSessionChecking = true;
  try {
    var result = await portalRequest('/api/me');
    if (result && result.loggedIn && result.student) {
      await portalEnterWorkspace(result.student);
    } else {
      portalShowLogin();
    }
  } catch (_) {
    currentPortalUser = null;
    portalShowLogin();
  } finally {
    portalSessionChecking = false;
  }
}
async function portalLoadData() {
  if (!currentPortalUser) return;
  try {
    if (state.role === 'admin') {
      var values = await Promise.all([
        portalRequest('/api/admin/statistics'),
        portalRequest('/api/admin/complaints'),
        portalRequest('/api/notices'),
        portalRequest('/api/admin/lost-found'),
        portalRequest('/api/admin/students'),
        portalRequest('/api/admin/item-claims'),
        portalRequest('/api/admin/admins')
      ]);
      portalAdminStats = values[0] || {};
      state.complaints = (values[1].complaints || []).map(function(c) {
        return {id:String(c.id), title:portalEscape(c.title), category:'Support', description:portalEscape(c.description),
          student:portalEscape(c.student_name), studentId:portalEscape(c.student_id), status:c.status || 'Pending',
          priority:'Normal', date:portalDate(c.created_at), image_path:c.image_path};
      });
      state.notices = (values[2].notices || []).map(function(n) {
        return {id:String(n.id), title:portalEscape(n.title), category:'Official', badge:'Standard',
          date:portalDate(n.created_at), summary:portalEscape((n.description || '').slice(0,150)),
          body:portalEscape(n.description), admin_name:portalEscape(n.admin_name)};
      });
      state.lostItems = (values[3].items || []).map(function(i) {
        return {id:String(i.id), name:portalEscape(i.item_name), location:portalEscape(i.location),
          type:i.item_type, status:i.status || 'Active', date:portalDate(i.reported_date || i.created_at),
          art:i.item_type === 'Lost' ? 'wallet' : 'watch', details:portalEscape(i.description),
          image_path:i.image_path, student:portalEscape(i.student_name), studentId:portalEscape(i.student_id),
          department:portalEscape(i.department)};
      });
      state.students = (values[4].students || []).map(function(s) {
        return {id:portalEscape(s.student_id), name:portalEscape(s.name), dept:portalEscape(s.department),
          batch:'Student', cgpa:'—', status:'Enrolled', email:portalEscape(s.email)};
      });
      portalClaims = values[5].claims || [];
      portalAdminAccounts = Array.isArray(values[6]) ? values[6] : [];
    } else {
      var studentValues = await Promise.all([
        portalRequest('/api/complaints'),
        portalRequest('/api/notices'),
        portalRequest('/api/lost-found'),
        portalRequest('/api/my-claims')
      ]);
      state.complaints = (studentValues[0].complaints || []).map(function(c) {
        return {id:String(c.id), title:portalEscape(c.title), category:'Support', description:portalEscape(c.description),
          student:portalEscape(currentPortalUser.name), studentId:'251-115-001', status:c.status || 'Pending',
          priority:'Normal', date:portalDate(c.created_at), image_path:c.image_path};
      });
      state.notices = (studentValues[1].notices || []).map(function(n) {
        return {id:String(n.id), title:portalEscape(n.title), category:'Official', badge:'Standard',
          date:portalDate(n.created_at), summary:portalEscape((n.description || '').slice(0,150)),
          body:portalEscape(n.description), admin_name:portalEscape(n.admin_name)};
      });
      state.lostItems = (studentValues[2].items || []).map(function(i) {
        return {id:String(i.id), name:portalEscape(i.item_name), location:portalEscape(i.location),
          type:i.item_type, status:i.status || 'Active', date:portalDate(i.reported_date || i.created_at),
          art:i.item_type === 'Lost' ? 'wallet' : 'watch', details:portalEscape(i.description),
          image_path:i.image_path, student:portalEscape(i.student_name)};
      });
      portalClaims = studentValues[3].claims || [];
    }
  } catch (err) {
    showToast(err.message || 'Could not load portal data.', 'error');
  }
}
function updateRoleChrome() {
  var badge = document.getElementById('header-role-badge');
  var avatar = document.getElementById('header-avatar');
  var username = document.getElementById('header-username');
  var isAdmin = state.role === 'admin';
  if (badge) badge.textContent = isAdmin ? 'Admin' : 'Student';
  if (avatar) avatar.textContent = portalInitials(currentPortalUser && currentPortalUser.name);
  if (username) username.textContent = currentPortalUser ? currentPortalUser.name : (isAdmin ? 'Administrator' : 'Student');
  var topStu = document.getElementById('top-role-student');
  var topAdm = document.getElementById('top-role-admin');
  var sideStu = document.getElementById('side-role-student');
  var sideAdm = document.getElementById('side-role-admin');
  if (topStu) topStu.className = 'px-3 py-1.5 rounded-full text-xs font-bold ' + (!isAdmin ? 'btn-champagne' : 'text-ink-sub');
  if (topAdm) topAdm.className = 'px-3 py-1.5 rounded-full text-xs font-bold ' + (isAdmin ? 'btn-champagne' : 'text-ink-sub');
  if (sideStu) sideStu.className = 'py-1.5 px-2 rounded-lg text-[11px] font-bold text-center ' + (!isAdmin ? 'btn-champagne' : 'text-ink-sub');
  if (sideAdm) sideAdm.className = 'py-1.5 px-2 rounded-lg text-[11px] font-bold text-center ' + (isAdmin ? 'btn-champagne' : 'text-ink-sub');
}
function switchRole(role) {
  if (!currentPortalUser) return portalShowLogin();
  if ((role === 'admin') !== (currentPortalUser.role === 'admin')) {
    return showToast('Your account does not have permission to switch to that role.', 'error');
  }
  state.role = currentPortalUser.role;
  renderSidebar();
  renderCurrentView();
}
function getNavItems() {
  if (state.role === 'student') return [
    {id:'dashboard',label:'Dashboard',icon:'layout-grid'},
    {id:'complaints',label:'Complaints',icon:'message-square-warning',count:state.complaints.length},
    {id:'notices',label:'Notices',icon:'megaphone',count:state.notices.length},
    {id:'lost-found',label:'Lost & Found',icon:'compass',count:state.lostItems.length},
    {id:'profile',label:'Smart ID & Profile',icon:'id-card'}
  ];
  return [
    {id:'dashboard',label:'Admin Overview',icon:'shield'},
    {id:'complaints',label:'Manage Complaints',icon:'list-checks',count:state.complaints.length},
    {id:'notices',label:'Manage Notices',icon:'megaphone',count:state.notices.length},
    {id:'lost-found',label:'Lost & Found Desk',icon:'package-search',count:state.lostItems.length},
    {id:'students',label:'Student Directory',icon:'users',count:state.students.length}
  ];
}
renderCurrentView = function() {
  if (!currentPortalUser) return;
  var container = document.getElementById('main-view-container');
  if (!container) return;
  if (state.role === 'student' && state.currentView === 'dashboard') {
    container.innerHTML = renderStudentDashboard();
  } else if (state.role === 'student' && state.currentView === 'complaints') {
    container.innerHTML = renderStudentComplaints();
  } else if (state.currentView === 'notices') {
    container.innerHTML = renderNoticesView();
  } else if (state.currentView === 'lost-found') {
    container.innerHTML = renderLostFoundView();
  } else if (state.role === 'student' && state.currentView === 'profile') {
    container.innerHTML = renderSmartIDProfile();
  } else if (state.role === 'admin' && state.currentView === 'dashboard') {
    container.innerHTML = renderAdminDashboard();
  } else if (state.role === 'admin' && state.currentView === 'complaints') {
    container.innerHTML = renderAdminComplaints();
  } else if (state.role === 'admin' && state.currentView === 'students') {
    container.innerHTML = renderAdminStudents();
  } else {
    container.innerHTML = '<div class="editorial-card rounded-3xl p-8 text-ink-sub">This section is not available.</div>';
  }
  lucide.createIcons();
};
renderStudentDashboard = function() {
  var html = portalOriginalRenderStudentDashboard();
  html = html.replace(/Test Student/g, function(){ return portalEscape(currentPortalUser.name); });
  html = html.replace(/251-115-001/g, function(){ return portalEscape(currentPortalUser.student_id); });
  html = html.replace(/AUTUMN 2026/g, 'STUDENT SUPPORT PORTAL');
  html = html.replace(/ • Semester 6/g, '');
  html = html.replace(/< 2 HRS/g, 'LIVE');
  html = html.replace(/Department of Computer Science &amp; Engineering/g, 'Department of ' + portalEscape(currentPortalUser.department));
  return html;
};
renderSmartIDProfile = function() {
  var html = portalOriginalRenderSmartIDProfile();
  html = html.replace(/Test Student/g, function(){ return portalEscape(currentPortalUser.name); });
  html = html.replace(/251-115-001/g, function(){ return portalEscape(currentPortalUser.student_id); });
  html = html.replace(/Computer Science &amp; Engineering/g, portalEscape(currentPortalUser.department));
  html = html.replace(/student@university\.edu/g, function(){ return portalEscape(currentPortalUser.email); });
  html = html.replace(/[0-9]{3}-[0-9]{3}-[0-9]{3}@university\.edu/g, function(){ return portalEscape(currentPortalUser.email); });
  html = html.replace(/3\.92 \/ 4\.00/g, 'Not provided');
  html = html.replace(/114 \/ 148/g, 'Not provided');
  html = html.replace(/B\.Sc\. in /g, 'Department: ');
  return html;
};
renderAdminDashboard = function() {
  var html = portalOriginalRenderAdminDashboard();
  html = html.replace(/Registrar Admin/g, portalEscape(currentPortalUser.name));
  html = html.replace('>1,250<', '>' + state.students.length.toLocaleString() + '<');
  html = html.replace('+4.2%', 'LIVE');
  return html;
};
renderAdminStudents = function() {
  var studentsHtml = state.students.length ? state.students.map(function(s) {
    return `<div class="editorial-card rounded-3xl p-6 flex items-center justify-between gap-4"><div class="flex items-center gap-4 min-w-0"><div class="w-12 h-12 rounded-2xl bg-[#DFD6AE] text-[#07101E] font-extrabold text-sm flex items-center justify-center shrink-0">${portalInitials(s.name)}</div><div class="min-w-0"><h3 class="text-base font-extrabold text-ink">${s.name}</h3><p class="text-xs text-ink-sub">${s.dept}</p><p class="text-[11px] font-mono text-gold-accent mt-1">ID: ${s.id}</p><p class="text-xs text-ink-muted mt-1 break-all">${s.email}</p></div></div><span class="px-3 py-1 rounded-full text-[11px] font-mono badge-resolved">Student</span></div>`;
  }).join('') : '<div class="editorial-card rounded-3xl p-8 text-ink-sub">No student records found.</div>';
  var adminsHtml = portalAdminAccounts.length ? portalAdminAccounts.map(function(a) {
    return `<div class="editorial-card rounded-2xl p-5 flex items-center justify-between gap-3"><div class="min-w-0"><h3 class="font-extrabold text-ink">${portalEscape(a.name)}</h3><p class="text-xs text-ink-sub mt-1">${portalEscape(a.student_id)} • ${portalEscape(a.department)}</p><p class="text-xs text-ink-muted mt-1 break-all">${portalEscape(a.email)}</p></div>${Number(a.id)===Number(currentPortalUser.id)?'<span class="text-xs font-bold text-gold-accent">Current account</span>':`<button onclick="portalDeleteAdmin('${a.id}')" class="px-3 py-2 rounded-xl bg-surface-alt text-ink-sub hover:text-red-500 text-xs"><i data-lucide="trash-2" class="w-4 h-4"></i></button>`}</div>`;
  }).join('') : '<div class="editorial-card rounded-2xl p-5 text-ink-sub">No other admin accounts.</div>';
  return `<div class="space-y-8 animate-view"><section class="space-y-5"><div><span class="text-[11px] font-mono uppercase tracking-widest text-gold-accent">Registrar Roster</span><h1 class="text-2xl sm:text-3xl font-extrabold text-ink">Enrolled Student Directory</h1><p class="text-sm text-ink-sub mt-2">${state.students.length} student accounts</p></div><div class="grid grid-cols-1 md:grid-cols-2 gap-5">${studentsHtml}</div></section><section class="space-y-5"><div><span class="text-[11px] font-mono uppercase tracking-widest text-gold-accent">Access Control</span><h2 class="text-xl sm:text-2xl font-extrabold text-ink mt-1">Admin Accounts</h2><p class="text-sm text-ink-sub mt-2">Create and manage administrator access.</p></div><div class="editorial-card rounded-3xl p-6 sm:p-8"><form id="portal-create-admin-form" onsubmit="portalCreateAdmin(event)" class="grid grid-cols-1 sm:grid-cols-2 gap-4"><div><label class="portal-label">Full name</label><input name="name" required class="luxury-input w-full px-4 py-3 rounded-xl text-sm"></div><div><label class="portal-label">Student ID</label><input name="student_id" required pattern="\\d{3}-\\d{3}-\\d{3}" class="luxury-input w-full px-4 py-3 rounded-xl text-sm"></div><div><label class="portal-label">Email</label><input name="email" type="email" required class="luxury-input w-full px-4 py-3 rounded-xl text-sm"></div><div><label class="portal-label">Department</label><select name="department" required class="luxury-input w-full px-4 py-3 rounded-xl text-sm"><option value="">Select department</option><option>CSE</option><option>EEE</option><option>BBA</option><option>English</option><option>LLB</option><option>Data Science</option></select></div><div class="sm:col-span-2"><label class="portal-label">Temporary password (minimum 6 characters)</label><input name="password" type="password" minlength="6" required class="luxury-input w-full px-4 py-3 rounded-xl text-sm"></div><div class="sm:col-span-2 flex justify-end"><button class="btn-primary-luxury px-5 py-3 rounded-xl text-xs">Create Admin Account</button></div></form></div><div class="space-y-3">${adminsHtml}</div></section></div>`;
};;
renderNoticesView = function() {
  var admin = state.role === 'admin';
  var filtered = state.notices.filter(function(n){return state.noticeFilter === 'All' || n.category === state.noticeFilter;});
  return `<div class="space-y-6 animate-view"><div class="flex flex-col sm:flex-row sm:items-center justify-between gap-4"><div><span class="text-[11px] font-mono uppercase tracking-widest text-gold-accent">Official Gazette</span><h1 class="text-2xl sm:text-3xl font-extrabold text-ink">University Notice Board</h1><p class="text-sm text-ink-sub mt-2">Official announcements from your university.</p></div>${admin?'<button onclick="openModal(&quot;notice-modal&quot;)" class="btn-primary-luxury px-5 py-3 rounded-2xl text-xs flex items-center gap-2 self-start cursor-pointer"><i data-lucide="plus" class="w-4 h-4"></i>Publish Official Notice</button>':''}</div><div class="flex flex-wrap items-center gap-2">${['All','Official'].map(function(cat){return `<button onclick="state.noticeFilter='${cat}';renderCurrentView();" class="px-4 py-2 rounded-full text-xs font-bold cursor-pointer ${state.noticeFilter===cat?'btn-champagne':'bg-surface border border-hairline text-ink-sub hover:text-ink'}">${cat}</button>`;}).join('')}</div><div class="space-y-4">${filtered.length?filtered.map(function(n){return `<div class="editorial-card rounded-3xl p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4"><div class="flex items-start gap-4 min-w-0 flex-1"><div class="w-12 h-12 rounded-2xl bg-surface-alt border border-hairline flex items-center justify-center text-gold-accent shrink-0"><i data-lucide="megaphone" class="w-5 h-5"></i></div><div class="min-w-0"><p class="text-[10px] font-mono uppercase tracking-widest text-gold-accent">${n.category} • ${n.date}</p><h3 class="text-base font-extrabold text-ink mt-1">${n.title}</h3><p class="text-sm text-ink-sub mt-2 leading-relaxed">${n.summary}</p></div></div><div class="flex items-center gap-2 shrink-0"><button onclick="openNoticeReader('${n.id}')" class="btn-primary-luxury px-4 py-2.5 rounded-xl text-xs cursor-pointer">Read Notice</button>${admin?`<button onclick="portalDeleteNotice('${n.id}')" class="px-3 py-2.5 rounded-xl bg-surface-alt text-ink-sub hover:text-red-500 text-xs cursor-pointer" title="Delete notice"><i data-lucide="trash-2" class="w-4 h-4"></i></button>`:''}</div></div>`;}).join(''):'<div class="editorial-card rounded-3xl p-8 text-ink-sub">No notices published yet.</div>'}</div></div>`;
};
function renderLostFoundView() {
  if (state.showMyClaims && state.role === 'student') {
    return `<div class="space-y-6 animate-view"><div class="flex items-center justify-between gap-3"><div><span class="text-[11px] font-mono uppercase tracking-widest text-gold-accent">Claim Ledger</span><h1 class="text-2xl sm:text-3xl font-extrabold text-ink">My Claim Requests</h1></div><button onclick="state.showMyClaims=false;renderCurrentView();" class="btn-primary-luxury px-4 py-2.5 rounded-xl text-xs">Back to Lost & Found</button></div><div class="space-y-4">${portalClaims.length?portalClaims.map(function(c){return `<div class="editorial-card rounded-3xl p-6"><div class="flex items-start justify-between gap-3"><div><h3 class="font-extrabold text-ink">${portalEscape(c.item_name)}</h3><p class="text-sm text-ink-sub mt-1">${portalEscape(c.claim_message)}</p></div><span class="px-3 py-1 rounded-full text-xs font-bold ${c.status==='Approved'?'badge-resolved':c.status==='Rejected'?'badge-urgent':'badge-pending'}">${portalEscape(c.status)}</span></div><p class="text-xs text-ink-muted mt-3">${portalDate(c.created_at)}</p></div>`;}).join(''):'<div class="editorial-card rounded-3xl p-8 text-ink-sub">You have not submitted any claim requests.</div>'}</div></div>`;
  }
  var filtered = state.lostItems.filter(function(i){
    var typeOk=state.lostFilter==='All'||i.type===state.lostFilter;
    var q=state.lostSearch.toLowerCase();
    return typeOk && (!q || (i.name+' '+i.location+' '+i.details).toLowerCase().includes(q));
  });
  var admin=state.role==='admin';
  var html=`<div class="space-y-6 animate-view"><div class="flex flex-col md:flex-row md:items-center justify-between gap-4"><div><span class="text-[11px] font-mono uppercase tracking-widest text-gold-accent">Campus Security Registry</span><h1 class="text-2xl sm:text-3xl font-extrabold text-ink">Lost &amp; Found Vault</h1><p class="text-sm text-ink-sub mt-2">A verified campus registry for missing and recovered items.</p></div><div class="flex flex-wrap items-center gap-2">${!admin?'<button onclick="openNewLostItemForm()" class="btn-primary-luxury px-4 py-2.5 rounded-xl text-xs"><i data-lucide="plus" class="w-4 h-4 inline mr-1"></i>Report an Item</button><button onclick="portalOpenMyClaims()" class="px-4 py-2.5 rounded-xl bg-surface border border-hairline text-ink-sub text-xs">My Claims</button>':''}</div></div><div class="flex flex-col sm:flex-row gap-3"><input class="luxury-input px-4 py-2.5 rounded-full text-xs flex-1" placeholder="Search item, description or location..." value="${portalEscape(state.lostSearch)}" oninput="state.lostSearch=this.value;renderCurrentView();"><div class="inline-flex p-1 rounded-full bg-surface border border-hairline">${['All','Lost','Found'].map(function(f){return `<button onclick="state.lostFilter='${f}';renderCurrentView();" class="px-3.5 py-1.5 rounded-full text-xs font-bold ${state.lostFilter===f?'btn-champagne':'text-ink-sub hover:text-ink'}">${f}</button>`;}).join('')}</div></div><div class="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-5">${filtered.length?filtered.map(function(i){var canClaim=!admin&&i.type==='Found'&&i.status==='Active'&&i.student!==portalEscape(currentPortalUser.name);return `<article class="editorial-card rounded-3xl overflow-hidden flex flex-col"><div class="h-44 bg-pedestal border-b border-hairline flex items-center justify-center relative champagne-dots-bg">${i.image_path?`<img src="${portalEscape(i.image_path)}" alt="${i.name}" class="w-full h-full object-cover">`:`<div class="w-20 h-20 rounded-3xl bg-surface border border-hairline flex items-center justify-center text-gold-accent"><i data-lucide="${i.type==='Lost'?'search':'package-check'}" class="w-10 h-10"></i></div>`}<span class="absolute top-3.5 left-3.5 px-2.5 py-1 rounded-full text-[10px] font-mono font-bold ${i.type==='Lost'?'badge-urgent':'badge-resolved'}">${portalEscape(i.type).toUpperCase()}</span><span class="absolute top-3.5 right-3.5 px-2.5 py-1 rounded-full text-[10px] font-mono badge-pending">${portalEscape(i.status)}</span></div><div class="p-6 flex-1"><h3 class="text-base font-extrabold text-ink">${i.name}</h3><p class="text-xs text-gold-accent font-semibold mt-1"><i data-lucide="map-pin" class="w-3.5 h-3.5 inline"></i> ${i.location}</p><p class="text-xs text-ink-sub mt-2.5 leading-relaxed">${i.details}</p><p class="text-[11px] text-ink-muted mt-3">${i.date}${i.student?' • Reported by '+i.student:''}</p></div><div class="px-6 pb-6 flex flex-wrap gap-2">${canClaim?`<button onclick="portalClaimItem('${i.id}')" class="flex-1 py-2.5 px-4 rounded-xl btn-primary-luxury text-xs">Submit Claim</button>`:''}${admin?`<select class="luxury-input px-3 py-2 rounded-xl text-xs" onchange="portalUpdateLostStatus('${i.id}',this.value)"><option ${i.status==='Active'?'selected':''} value="Active">Active</option><option ${i.status==='Resolved'?'selected':''} value="Resolved">Resolved</option></select><button onclick="portalDeleteLostItem('${i.id}')" class="px-3 py-2 rounded-xl bg-surface-alt text-ink-sub hover:text-red-500 text-xs"><i data-lucide="trash-2" class="w-4 h-4"></i></button>`:''}</div></article>`;}).join(''):'<div class="editorial-card rounded-3xl p-8 text-ink-sub md:col-span-2 xl:col-span-3">No matching items found.</div>'}</div>`;
  if(admin) html += `<div class="space-y-4 pt-4"><div><span class="text-[11px] font-mono uppercase tracking-widest text-gold-accent">Ownership Verification</span><h2 class="text-xl font-extrabold text-ink mt-1">Item Claim Requests</h2></div><div class="space-y-3">${portalClaims.length?portalClaims.map(function(c){return `<div class="editorial-card rounded-2xl p-5 flex flex-col md:flex-row md:items-center justify-between gap-4"><div><h3 class="font-extrabold text-ink">${portalEscape(c.item_name)} — ${portalEscape(c.student_name)}</h3><p class="text-xs text-ink-sub mt-1">${portalEscape(c.student_code)} • ${portalEscape(c.department)} • ${portalEscape(c.email)}</p><p class="text-sm text-ink-sub mt-2">${portalEscape(c.claim_message)}</p><span class="text-xs text-ink-muted">${portalDate(c.created_at)} • ${portalEscape(c.status)}</span></div><div class="flex gap-2">${c.status==='Pending'?`<button onclick="portalUpdateClaim('${c.id}','Approved')" class="btn-primary-luxury px-4 py-2 rounded-xl text-xs">Approve</button><button onclick="portalUpdateClaim('${c.id}','Rejected')" class="px-4 py-2 rounded-xl bg-surface-alt text-ink-sub text-xs">Reject</button>`:''}</div></div>`;}).join(''):'<div class="editorial-card rounded-2xl p-5 text-ink-sub">No claim requests.</div>'}</div></div>`;
  html+='</div>';
  return html;
}
async function handleNewComplaint(e) {
  e.preventDefault();
  var title=document.getElementById('comp-title').value.trim();
  var category=document.getElementById('comp-category').value;
  var priority=document.getElementById('comp-priority').value;
  var description=document.getElementById('comp-desc').value.trim();
  if(!title||!description) return showToast('Please enter a title and description.','error');
  var form=new FormData();
  form.append('title',title);
  form.append('description','Category: '+category+'\nPriority: '+priority+'\n\n'+description);
  var imageInput=document.getElementById('comp-image');
  if(imageInput&&imageInput.files&&imageInput.files[0]) form.append('image',imageInput.files[0]);
  try {
    var result=await portalRequest('/api/complaints',{method:'POST',body:form});
    closeModal('complaint-modal'); e.target.reset();
    await portalLoadData(); renderSidebar(); renderCurrentView();
    portalNotice(result.message || 'Complaint submitted.');
  } catch(err) { showToast(err.message,'error'); }
}
async function updateComplaintStatus(id,newStatus) {
  try {
    var result=await portalRequest('/api/admin/complaints/'+encodeURIComponent(id)+'/status',{method:'PATCH',body:{status:newStatus}});
    await portalLoadData(); renderSidebar(); renderCurrentView(); portalNotice(result.message || 'Status updated.');
  } catch(err) { showToast(err.message,'error'); }
}
async function handlePublishNotice(e) {
  e.preventDefault();
  var title=document.getElementById('notice-title').value.trim();
  var description=document.getElementById('notice-body').value.trim();
  try {
    var result=await portalRequest('/api/admin/notices',{method:'POST',body:{title:title,description:description}});
    e.target.reset(); closeModal('notice-modal'); await portalLoadData(); renderSidebar(); renderCurrentView();
    portalNotice(result.message || 'Notice published.');
  } catch(err) { showToast(err.message,'error'); }
}
async function portalCreateAdmin(e) {
  e.preventDefault(); var d=new FormData(e.target);
  var body={name:d.get('name').trim(),student_id:d.get('student_id').trim(),email:d.get('email').trim(),department:d.get('department'),password:d.get('password')};
  try { var result=await portalRequest('/api/admin/admins',{method:'POST',body:body}); await portalLoadData();renderSidebar();renderCurrentView();portalNotice(result.message||'Admin account created.'); }
  catch(err){showToast(err.message,'error');}
}
async function portalDeleteAdmin(id) {
  if(!confirm('Remove this admin account?')) return;
  try { var result=await portalRequest('/api/admin/admins/'+encodeURIComponent(id),{method:'DELETE'});await portalLoadData();renderCurrentView();portalNotice(result.message||'Admin account removed.'); }
  catch(err){showToast(err.message,'error');}
}
async function portalDeleteComplaint(id) {
  if(!confirm('Delete this complaint permanently?')) return;
  try { var result=await portalRequest('/api/admin/complaints/'+encodeURIComponent(id),{method:'DELETE'});await portalLoadData();renderSidebar();renderCurrentView();portalNotice(result.message||'Complaint deleted.'); }
  catch(err){showToast(err.message,'error');}
}
async function portalDeleteNotice(id) {
  if(!confirm('Delete this notice permanently?')) return;
  try { var result=await portalRequest('/api/admin/notices/'+encodeURIComponent(id),{method:'DELETE'}); await portalLoadData();renderSidebar();renderCurrentView();portalNotice(result.message||'Notice deleted.'); }
  catch(err){showToast(err.message,'error');}
}
async function portalUpdateLostStatus(id,status) {
  try { var result=await portalRequest('/api/admin/lost-found/'+encodeURIComponent(id)+'/status',{method:'PATCH',body:{status:status}}); await portalLoadData();renderSidebar();renderCurrentView();portalNotice(result.message||'Item status updated.'); }
  catch(err){showToast(err.message,'error');}
}
async function portalDeleteLostItem(id) {
  if(!confirm('Delete this Lost & Found item?')) return;
  try { var result=await portalRequest('/api/admin/lost-found/'+encodeURIComponent(id),{method:'DELETE'}); await portalLoadData();renderSidebar();renderCurrentView();portalNotice(result.message||'Item deleted.'); }
  catch(err){showToast(err.message,'error');}
}
async function portalUpdateClaim(id,status) {
  try { var result=await portalRequest('/api/admin/item-claims/'+encodeURIComponent(id)+'/status',{method:'PATCH',body:{status:status}}); await portalLoadData();renderSidebar();renderCurrentView();portalNotice(result.message||'Claim updated.'); }
  catch(err){showToast(err.message,'error');}
}
async function portalClaimItem(id) {
  var modal=portalOpenFlow('Submit Ownership Claim',`<form id="portal-claim-form" class="space-y-4"><p class="text-sm text-ink-sub">Explain how you can identify or verify ownership of this item. The campus administrator will review your request.</p><div><label class="portal-label">Claim details</label><textarea name="claim_message" required rows="4" class="luxury-input w-full px-4 py-3 rounded-xl text-sm" placeholder="Describe identifying details or proof of ownership..."></textarea></div><div class="flex justify-end gap-3"><button type="button" onclick="document.getElementById('portal-flow-modal').remove()" class="px-4 py-2.5 rounded-xl bg-surface-alt text-xs font-bold">Cancel</button><button type="submit" class="btn-primary-luxury px-5 py-2.5 rounded-xl text-xs">Submit Claim</button></div></form>`);
  document.getElementById('portal-claim-form').addEventListener('submit',async function(e){
    e.preventDefault(); var message=new FormData(e.target).get('claim_message').trim(); if(!message)return;
    try { var result=await portalRequest('/api/lost-found/'+encodeURIComponent(id)+'/claim',{method:'POST',body:{claim_message:message}}); modal.remove(); await portalLoadData();renderCurrentView();portalNotice(result.message||'Claim submitted.'); }
    catch(err){showToast(err.message,'error');}
  });
}
async function portalOpenMyClaims() {
  state.showMyClaims=true;
  try { var result=await portalRequest('/api/my-claims'); portalClaims=result.claims||[]; renderCurrentView(); }
  catch(err){showToast(err.message,'error');}
}
function openNewLostItemForm() {
  var old=document.getElementById('portal-new-lost-modal'); if(old) old.remove();
  var modal=document.createElement('div'); modal.id='portal-new-lost-modal';
  modal.className='fixed inset-0 z-[80] modal-backdrop flex items-center justify-center p-4';
  modal.innerHTML=`<div class="w-full max-w-lg rounded-3xl bg-surface border border-strong p-6 sm:p-8 shadow-2xl"><div class="flex items-center justify-between pb-4 mb-5 border-b border-hairline"><div><span class="text-[11px] font-mono uppercase tracking-widest text-gold-accent">Campus Registry</span><h3 class="text-xl font-extrabold text-ink mt-1">Report Lost or Found Item</h3></div><button type="button" onclick="document.getElementById('portal-new-lost-modal').remove()" class="px-3 py-2 rounded-xl bg-surface-alt">✕</button></div><form id="portal-new-lost-form" class="space-y-4"><div><label class="portal-label">Item type</label><select name="item_type" required class="luxury-input w-full px-4 py-3 rounded-xl text-sm"><option value="Lost">I lost an item</option><option value="Found">I found an item</option></select></div><div><label class="portal-label">Item name</label><input name="item_name" required class="luxury-input w-full px-4 py-3 rounded-xl text-sm" placeholder="e.g. Black wallet"></div><div><label class="portal-label">Description</label><textarea name="description" required rows="3" class="luxury-input w-full px-4 py-3 rounded-xl text-sm" placeholder="Describe the item and identifying details"></textarea></div><div><label class="portal-label">Location</label><input name="location" required class="luxury-input w-full px-4 py-3 rounded-xl text-sm" placeholder="Building / room / location"></div><div><label class="portal-label">Reported date</label><input name="reported_date" type="date" required value="${new Date().toISOString().slice(0,10)}" class="luxury-input w-full px-4 py-3 rounded-xl text-sm"></div><div><label class="portal-label">Photo (optional)</label><input name="image" type="file" accept="image/*" class="luxury-input w-full px-4 py-3 rounded-xl text-sm"></div><div class="flex justify-end gap-3 pt-2"><button type="button" onclick="document.getElementById('portal-new-lost-modal').remove()" class="px-4 py-2.5 rounded-xl bg-surface-alt text-xs font-bold">Cancel</button><button type="submit" class="btn-primary-luxury px-5 py-2.5 rounded-xl text-xs">Submit Report</button></div></form></div>`;
  document.body.appendChild(modal);
  document.getElementById('portal-new-lost-form').addEventListener('submit',async function(e){
    e.preventDefault(); var form=new FormData(e.target);
    try { var result=await portalRequest('/api/lost-found',{method:'POST',body:form}); modal.remove(); await portalLoadData();renderSidebar();renderCurrentView();portalNotice(result.message||'Item reported.'); }
    catch(err){showToast(err.message,'error');}
  });
}
function openLostItemModal(id) { portalClaimItem(id); }
async function logout() {
  try { await portalRequest('/api/logout',{method:'POST'}); } catch(_) {}
  currentPortalUser=null; portalClaims=[]; state.complaints=[];state.notices=[];state.lostItems=[];state.students=[];
  portalShowLogin();
  showToast('You have been logged out.','info');
}

/* Registration and password recovery use the existing server OTP endpoints. */
function portalOpenFlow(title, html) {
  var old=document.getElementById('portal-flow-modal'); if(old) old.remove();
  var modal=document.createElement('div'); modal.id='portal-flow-modal';
  modal.className='fixed inset-0 z-[90] modal-backdrop flex items-center justify-center p-4';
  modal.innerHTML=`<div class="w-full max-w-lg rounded-3xl bg-surface border border-strong p-6 sm:p-8 shadow-2xl max-h-[90vh] overflow-y-auto"><div class="flex items-center justify-between pb-4 mb-5 border-b border-hairline"><div><span class="text-[11px] font-mono uppercase tracking-widest text-gold-accent">UniSupport Account</span><h3 class="text-xl font-extrabold text-ink mt-1">${title}</h3></div><button type="button" onclick="document.getElementById('portal-flow-modal').remove()" class="px-3 py-2 rounded-xl bg-surface-alt">✕</button></div>${html}</div>`;
  document.body.appendChild(modal); lucide.createIcons(); return modal;
}
function showRegistrationFlow() {
  portalOpenFlow('Create Student Account',`<form id="portal-register-form" class="space-y-4"><div><label class="portal-label">Full name</label><input name="name" required class="luxury-input w-full px-4 py-3 rounded-xl text-sm"></div><div><label class="portal-label">Student ID (000-000-000)</label><input name="student_id" required pattern="\\d{3}-\\d{3}-\\d{3}" placeholder="251-115-001" class="luxury-input w-full px-4 py-3 rounded-xl text-sm"></div><div><label class="portal-label">University email</label><input name="email" type="email" required class="luxury-input w-full px-4 py-3 rounded-xl text-sm"></div><div><label class="portal-label">Department</label><select name="department" required class="luxury-input w-full px-4 py-3 rounded-xl text-sm"><option value="">Select department</option><option>CSE</option><option>EEE</option><option>BBA</option><option>English</option><option>LLB</option><option>Data Science</option></select></div><div><label class="portal-label">Password (minimum 8 characters)</label><input name="password" type="password" minlength="8" required class="luxury-input w-full px-4 py-3 rounded-xl text-sm"></div><div><label class="portal-label">Confirm password</label><input name="confirm_password" type="password" minlength="8" required class="luxury-input w-full px-4 py-3 rounded-xl text-sm"></div><button type="submit" class="btn-primary-luxury w-full py-3 rounded-xl text-sm">Send Email Verification Code</button></form><form id="portal-register-verify" class="space-y-4 mt-5 hidden"><p class="text-sm text-ink-sub">Enter the 6-digit code sent to your email.</p><input name="otp" inputmode="numeric" pattern="\\d{6}" maxlength="6" required placeholder="6-digit code" class="luxury-input w-full px-4 py-3 rounded-xl text-sm"><button class="btn-primary-luxury w-full py-3 rounded-xl text-sm">Verify & Create Account</button></form>`);
  var form=document.getElementById('portal-register-form');
  form.addEventListener('submit',async function(e){
    e.preventDefault(); var d=new FormData(form); if(d.get('password')!==d.get('confirm_password')) return showToast('Passwords do not match.','error');
    window.portalRegistrationData={name:d.get('name').trim(),student_id:d.get('student_id').trim(),email:d.get('email').trim().toLowerCase(),department:d.get('department'),password:d.get('password')};
    try { var result=await portalRequest('/api/send-otp',{method:'POST',body:window.portalRegistrationData}); form.classList.add('hidden');document.getElementById('portal-register-verify').classList.remove('hidden');showToast(result.message||'Verification code sent.','success'); }
    catch(err){showToast(err.message,'error');}
  });
  document.getElementById('portal-register-verify').addEventListener('submit',async function(e){
    e.preventDefault(); var otp=new FormData(e.target).get('otp');
    try { var result=await portalRequest('/api/verify-otp',{method:'POST',body:{email:window.portalRegistrationData.email,otp:otp}}); document.getElementById('portal-flow-modal').remove();showToast(result.message||'Registration complete.','success');document.getElementById('login-id-input').value=window.portalRegistrationData.student_id;setLoginRole('student'); }
    catch(err){showToast(err.message,'error');}
  });
}
function showForgotPasswordFlow() {
  portalOpenFlow('Recover Password',`<form id="portal-forgot-email" class="space-y-4"><div><label class="portal-label">Account email</label><input name="email" type="email" required class="luxury-input w-full px-4 py-3 rounded-xl text-sm" placeholder="Your registered email"></div><button class="btn-primary-luxury w-full py-3 rounded-xl text-sm">Send Reset Code</button></form><form id="portal-forgot-verify" class="space-y-4 mt-5 hidden"><p class="text-sm text-ink-sub">Enter the 6-digit code sent to your email.</p><input name="otp" inputmode="numeric" maxlength="6" pattern="\\d{6}" required placeholder="6-digit code" class="luxury-input w-full px-4 py-3 rounded-xl text-sm"><button class="btn-primary-luxury w-full py-3 rounded-xl text-sm">Verify Code</button></form><form id="portal-forgot-reset" class="space-y-4 mt-5 hidden"><div><label class="portal-label">New password (minimum 8 characters)</label><input name="newPassword" type="password" minlength="8" required class="luxury-input w-full px-4 py-3 rounded-xl text-sm"></div><div><label class="portal-label">Confirm new password</label><input name="confirm" type="password" minlength="8" required class="luxury-input w-full px-4 py-3 rounded-xl text-sm"></div><button class="btn-primary-luxury w-full py-3 rounded-xl text-sm">Reset Password</button></form>`);
  var emailForm=document.getElementById('portal-forgot-email'), verifyForm=document.getElementById('portal-forgot-verify'), resetForm=document.getElementById('portal-forgot-reset');
  emailForm.addEventListener('submit',async function(e){e.preventDefault();window.portalResetEmail=new FormData(emailForm).get('email').trim().toLowerCase();try{var r=await portalRequest('/api/forgot-password/send-otp',{method:'POST',body:{email:window.portalResetEmail}});emailForm.classList.add('hidden');verifyForm.classList.remove('hidden');showToast(r.message||'Reset code sent.','success');}catch(err){showToast(err.message,'error');}});
  verifyForm.addEventListener('submit',async function(e){e.preventDefault();var otp=new FormData(verifyForm).get('otp');try{var r=await portalRequest('/api/forgot-password/verify-otp',{method:'POST',body:{email:window.portalResetEmail,otp:otp}});verifyForm.classList.add('hidden');resetForm.classList.remove('hidden');showToast(r.message||'Email verified.','success');}catch(err){showToast(err.message,'error');}});
  resetForm.addEventListener('submit',async function(e){e.preventDefault();var d=new FormData(resetForm);if(d.get('newPassword')!==d.get('confirm'))return showToast('Passwords do not match.','error');try{var r=await portalRequest('/api/forgot-password/reset',{method:'POST',body:{email:window.portalResetEmail,newPassword:d.get('newPassword')}});document.getElementById('portal-flow-modal').remove();showToast(r.message||'Password reset successful.','success');}catch(err){showToast(err.message,'error');}});
}
renderAdminComplaints = function() {
  var filtered=state.complaints.filter(function(c){var q=state.complaintSearch.toLowerCase();return !q||(c.title+' '+c.student+' '+c.id+' '+c.studentId).toLowerCase().includes(q);});
  return `<div class="space-y-6 animate-view"><div class="flex flex-col sm:flex-row sm:items-center justify-between gap-4"><div><span class="text-[11px] font-mono uppercase tracking-widest text-gold-accent">Resolution Desk</span><h1 class="text-2xl sm:text-3xl font-extrabold text-ink">Complaints Management</h1><p class="text-sm text-ink-sub mt-2">${state.complaints.length} complaint records</p></div><div class="flex flex-wrap items-center gap-3"><input type="text" value="${portalEscape(state.complaintSearch)}" oninput="state.complaintSearch=this.value;renderCurrentView();" placeholder="Search ID, title, student..." class="luxury-input px-4 py-2.5 rounded-full text-xs w-56"><button onclick="exportCSVReport()" class="btn-primary-luxury px-4 py-2.5 rounded-full text-xs flex items-center gap-2"><i data-lucide="download" class="w-3.5 h-3.5"></i>Export Report</button></div></div><div class="editorial-card rounded-3xl overflow-hidden"><div class="overflow-x-auto"><table class="w-full text-left border-collapse"><thead><tr class="border-b border-hairline bg-surface-alt/70 text-[11px] font-mono uppercase tracking-wider text-ink-muted"><th class="py-4 px-5">Ticket</th><th class="py-4 px-5">Title &amp; Summary</th><th class="py-4 px-5">Student</th><th class="py-4 px-5">Status</th><th class="py-4 px-5">Date</th><th class="py-4 px-5">Action</th></tr></thead><tbody class="divide-y divide-[var(--border-hairline)] text-xs">${filtered.length?filtered.map(function(c){return `<tr class="hover:bg-surface-alt/45"><td class="py-4 px-5 font-mono font-bold text-gold-accent whitespace-nowrap">#${c.id}</td><td class="py-4 px-5 min-w-[220px]"><p class="font-extrabold text-ink">${c.title}</p><p class="text-ink-sub line-clamp-2 mt-1">${c.description}</p>${c.image_path?`<a href="${portalEscape(c.image_path)}" target="_blank" rel="noopener" class="inline-block mt-2 text-gold-accent font-bold">View attachment</a>`:''}</td><td class="py-4 px-5 whitespace-nowrap"><p class="font-bold text-ink">${c.student}</p><p class="font-mono text-[11px] text-ink-muted">${c.studentId}</p></td><td class="py-4 px-5 whitespace-nowrap"><select onchange="updateComplaintStatus('${c.id}',this.value)" class="px-3 py-1.5 rounded-full text-xs font-bold cursor-pointer focus:outline-none ${getStatusBadgeClass(c.status)}"><option value="Pending" ${c.status==='Pending'?'selected':''}>Pending</option><option value="In Progress" ${c.status==='In Progress'?'selected':''}>In Progress</option><option value="Resolved" ${c.status==='Resolved'?'selected':''}>Resolved</option><option value="Rejected" ${c.status==='Rejected'?'selected':''}>Rejected</option></select></td><td class="py-4 px-5 font-mono text-ink-muted whitespace-nowrap">${c.date}</td><td class="py-4 px-5"><button onclick="portalDeleteComplaint('${c.id}')" class="px-3 py-2 rounded-xl bg-surface-alt text-ink-sub hover:text-red-500" title="Delete complaint"><i data-lucide="trash-2" class="w-4 h-4"></i></button></td></tr>`;}).join(''):'<tr><td colspan="6" class="py-8 px-5 text-center text-ink-sub">No complaints found.</td></tr>'}</tbody></table></div></div></div>`;
};
var portalBaseSetTheme = setTheme;
setTheme = function(theme) {
  portalBaseSetTheme(theme);
  try { localStorage.setItem('unisupport-theme', theme === 'light' ? 'light' : 'dark'); } catch (_) {}
};
window.addEventListener('DOMContentLoaded',function(){
  var preferredTheme='dark';
  try { preferredTheme=localStorage.getItem('unisupport-theme') || 'dark'; } catch (_) {}
  setTheme(preferredTheme);
  portalShowLogin();
  portalCheckSession();
});
window.addEventListener('pageshow',function(){ portalCheckSession(); });
window.addEventListener('popstate',function(){ portalCheckSession(); });
