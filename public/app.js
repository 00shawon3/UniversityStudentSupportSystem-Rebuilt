'use strict';
const state={user:null,mode:'student',loginRole:'student',theme:'dark',view:'dashboard',complaints:[],notices:[],items:[],myClaims:[],adminClaims:[],stats:{},students:[],admins:[],noticeFilter:'All',complaintFilter:'All',lostFilter:'All',search:'',noticeSearch:'',complaintSearch:'',lostSearch:''};
const $=id=>document.getElementById(id);
let exitGuardActive = false;
let exitConfirmationResolver = null;
const esc=value=>String(value??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const initials=name=>String(name||'Student').trim().split(/\s+/).slice(0,2).map(x=>x[0]||'').join('').toUpperCase()||'ST';
const dateText=value=>{if(!value)return '—';const d=new Date(value);return Number.isNaN(d.getTime())?String(value):d.toLocaleDateString(undefined,{month:'short',day:'numeric',year:'numeric'});};
function showToast(message,type='success'){const el=document.createElement('div');el.className=`toast ${type}`;el.innerHTML=`<i data-lucide="${type==='error'?'circle-alert':type==='info'?'info':'circle-check'}"></i><span>${esc(message)}</span>`;$('toast-stack').appendChild(el);if(window.lucide)lucide.createIcons({root:el});setTimeout(()=>el.remove(),4200);}
async function api(url,options={}){const opts={credentials:'same-origin',...options,headers:{...(options.headers||{})}};if(opts.body&&!(opts.body instanceof FormData)&&typeof opts.body==='object'){opts.headers['Content-Type']='application/json';opts.body=JSON.stringify(opts.body);}const res=await fetch(url,opts);let data={};try{data=await res.json();}catch{}if(!res.ok)throw new Error(data.message||`Request failed (${res.status})`);return data;}
function setTheme(theme){state.theme=theme;document.documentElement.dataset.theme=theme;try{localStorage.setItem('unisupport-theme',theme)}catch{}document.querySelectorAll('[data-theme-choice]').forEach(b=>b.classList.toggle('active',b.dataset.themeChoice===theme));if(window.lucide)lucide.createIcons();}
function setLoginRole(role){state.loginRole=role;$('login-role-student').classList.toggle('active',role==='student');$('login-role-admin').classList.toggle('active',role==='admin');}
function showAuthPanel(panel){$('login-form-view').classList.toggle('hidden',panel!=='login');$('register-form-view').classList.toggle('hidden',panel!=='register');$('forgot-form-view').classList.toggle('hidden',panel!=='forgot');if(panel==='register'){$('register-form').classList.remove('hidden');$('registration-otp-form').classList.add('hidden');}if(panel==='forgot'){$('forgot-send-form').classList.remove('hidden');$('forgot-verify-form').classList.add('hidden');$('forgot-reset-form').classList.add('hidden');}if(window.lucide)lucide.createIcons();}
function togglePassword(){const input=$('login-password');input.type=input.type==='password'?'text':'password';}
function setBusy(button,busy,label){if(!button)return;button.disabled=busy;if(busy){button.dataset.oldText=button.innerHTML;button.textContent=label||'Please wait...';}else if(button.dataset.oldText){button.innerHTML=button.dataset.oldText;delete button.dataset.oldText;}}
async function login(e) {
    e.preventDefault();

    const button = e.submitter;
    const identifier = $('login-identifier').value.trim();
    const password = $('login-password').value;

    setBusy(button, true, 'Authenticating...');

    try {
        await api('/api/login', {
            method: 'POST',
            body: {
                identifier,
                password,
                requestedRole: state.loginRole,
                rememberMe: $('remember-session').checked
            }
        });

        const result = await api('/api/me');

        state.user = result.student;
        state.mode = state.user.role === 'admin' ? 'admin' : 'student';
        state.view = 'dashboard';

        $('login-view').classList.add('hidden');
        $('app-shell').classList.remove('hidden');

        await loadWorkspace();

        activateExitGuard();

        showToast(
            `Welcome to ${state.mode === 'admin' ? 'Admin Console' : 'Student Portal'}, ${state.user.name}.`
        );

    } catch (err) {
        showToast(err.message, 'error');

    } finally {
        setBusy(button, false);
    }
}
async function sendRegistrationOTP(e){e.preventDefault();const button=e.submitter;const password=$('reg-password').value;if(password!==$('reg-confirm-password').value){showToast('Passwords do not match.','error');return;}const body={name:$('reg-name').value.trim(),student_id:$('reg-student-id').value.trim(),email:$('reg-email').value.trim().toLowerCase(),department:$('reg-department').value,password};setBusy(button,true,'Sending code...');try{const result=await api('/api/send-otp',{method:'POST',body});state.registrationEmail=body.email;$('register-form').classList.add('hidden');$('registration-otp-form').classList.remove('hidden');showToast(result.message||'Verification code sent.');}catch(err){showToast(err.message,'error');}finally{setBusy(button,false);}}
async function verifyRegistrationOTP(e){e.preventDefault();const button=e.submitter;setBusy(button,true,'Verifying...');try{const result=await api('/api/verify-otp',{method:'POST',body:{email:state.registrationEmail,otp:$('reg-otp').value.trim()}});showToast(result.message||'Registration complete.');$('register-form').reset();$('registration-otp-form').reset();showAuthPanel('login');$('login-identifier').value=state.registrationEmail;setLoginRole('student');}catch(err){showToast(err.message,'error');}finally{setBusy(button,false);}}
async function sendResetOTP(e){e.preventDefault();const button=e.submitter;state.resetEmail=$('forgot-email').value.trim().toLowerCase();setBusy(button,true,'Sending code...');try{const result=await api('/api/forgot-password/send-otp',{method:'POST',body:{email:state.resetEmail}});$('forgot-send-form').classList.add('hidden');$('forgot-verify-form').classList.remove('hidden');showToast(result.message||'Reset code sent.');}catch(err){showToast(err.message,'error');}finally{setBusy(button,false);}}
async function verifyResetOTP(e){e.preventDefault();const button=e.submitter;setBusy(button,true,'Verifying...');try{const result=await api('/api/forgot-password/verify-otp',{method:'POST',body:{email:state.resetEmail,otp:$('forgot-otp').value.trim()}});$('forgot-verify-form').classList.add('hidden');$('forgot-reset-form').classList.remove('hidden');showToast(result.message||'Email verified.');}catch(err){showToast(err.message,'error');}finally{setBusy(button,false);}}
async function resetPassword(e){e.preventDefault();const button=e.submitter;const p=$('reset-password').value;if(p!==$('reset-confirm-password').value){showToast('Passwords do not match.','error');return;}setBusy(button,true,'Saving...');try{const result=await api('/api/forgot-password/reset',{method:'POST',body:{email:state.resetEmail,newPassword:p}});showToast(result.message||'Password reset successful.');$('forgot-send-form').reset();$('forgot-verify-form').reset();$('forgot-reset-form').reset();showAuthPanel('login');$('login-identifier').value=state.resetEmail;}catch(err){showToast(err.message,'error');}finally{setBusy(button,false);}}
async function checkSession() {
    try {
        const result = await api('/api/me');

        if (result.loggedIn && result.student) {

            state.user = result.student;
            state.mode = state.user.role === 'admin' ? 'admin' : 'student';

            $('login-view').classList.add('hidden');
            $('app-shell').classList.remove('hidden');

            await loadWorkspace();

            activateExitGuard();
        }

    } catch {
        // No active session: show login page
    }
}
function currentRole(){return state.mode;}
function switchMode(mode){if(!state.user)return;if(mode==='admin'&&state.user.role!=='admin'){showToast('Only an admin account can access Admin Console.','error');return;}state.mode=mode;state.view='dashboard';renderChrome();loadWorkspace();}
function renderChrome(){const admin=currentRole()==='admin';$('header-role-badge').textContent=admin?'ADMIN':'STUDENT';$('header-username').textContent=state.user?.name||'Student';$('header-avatar').textContent=initials(state.user?.name);$('mode-student').classList.toggle('active',state.mode==='student');$('mode-admin').classList.toggle('active',state.mode==='admin');$('mode-admin').disabled=state.user?.role!=='admin';const items=admin?[['dashboard','Admin Overview','shield'],['complaints','Manage Complaints','list-checks'],['notices','Manage Notices','megaphone'],['lost-found','Lost & Found Desk','package-search'],['students','Student Directory','users']]:[['dashboard','Dashboard','layout-grid'],['complaints','Complaints','message-square-warning'],['notices','Notices','megaphone'],['lost-found','Lost & Found','compass'],['profile','Smart ID & Profile','id-card']];$('sidebar-nav').innerHTML=items.map(([id,label,icon])=>`<button class="nav-link ${state.view===id?'active':''}" onclick="navigateTo('${id}')"><span class="nav-main"><i data-lucide="${icon}"></i><span>${label}</span></span><span class="nav-count" id="nav-count-${id}">${navCount(id)}</span></button>`).join('');if(window.lucide)lucide.createIcons();}
function navCount(id){if(id==='complaints')return state.complaints.length;if(id==='notices')return state.notices.length;if(id==='lost-found')return state.items.length;return '';}
async function loadWorkspace(){renderChrome();$('view-root').innerHTML='<div class="empty-state"><i data-lucide="loader-circle"></i><strong>Loading workspace</strong><p>Connecting to university services...</p></div>';try{const tasks=[api('/api/notices').then(x=>state.notices=(x.notices||[]).map(n=>({...n,category:'Academic'}))),api(state.mode==='admin'?'/api/admin/complaints':'/api/complaints').then(x=>state.complaints=x.complaints||[]),api(state.mode==='admin'?'/api/admin/lost-found':'/api/lost-found').then(x=>state.items=x.items||[]),state.mode==='admin'?api('/api/admin/item-claims').then(x=>state.adminClaims=x.claims||[]):api('/api/my-claims').then(x=>state.myClaims=x.claims||[])];if(state.mode==='admin'){tasks.push(api('/api/admin/statistics').then(x=>state.stats=x));tasks.push(api('/api/admin/students').then(x=>state.students=x.students||[]));tasks.push(api('/api/admin/admins').then(x=>state.admins=Array.isArray(x)?x:x.admins||[]));}await Promise.all(tasks);}catch(err){showToast(err.message,'error');}renderChrome();renderView();}
function navigateTo(view){state.view=view;renderChrome();renderView();toggleSidebar(false);window.scrollTo({top:0,behavior:'smooth'});}
function toggleSidebar(force){const open=typeof force==='boolean'?force:!$('sidebar').classList.contains('open');$('sidebar').classList.toggle('open',open);$('mobile-overlay').classList.toggle('hidden',!open);}
// ==========================================
// BROWSER BACK EXIT GUARD
// ==========================================

function activateExitGuard() {
    if (!state.user || exitGuardActive) return;

    history.pushState(
        { unisupportExitGuard: true },
        '',
        location.href
    );

    exitGuardActive = true;
}

window.addEventListener('popstate', async function () {

    if (!state.user) {
        exitGuardActive = false;
        return;
    }

    // Restore browser history guard
    history.pushState(
        { unisupportExitGuard: true },
        '',
        location.href
    );

    exitGuardActive = true;

    const confirmExit = await askExitConfirmation();

    if (confirmExit) {
        exitGuardActive = false;
        await logout();
    }
});
async function logout(){try{await api('/api/logout',{method:'POST'});}catch{}state.user=null;state.mode='student';state.view='dashboard';$('app-shell').classList.add('hidden');$('login-view').classList.remove('hidden');$('login-password').value='';showAuthPanel('login');showToast('You have signed out.','info');}
function renderView(){if(!state.user)return;renderChrome();const root=$('view-root');const admin=state.mode==='admin';if(state.view==='dashboard')root.innerHTML=admin?renderAdminDashboard():renderStudentDashboard();else if(state.view==='complaints')root.innerHTML=admin?renderAdminComplaints():renderStudentComplaints();else if(state.view==='notices')root.innerHTML=renderNotices();else if(state.view==='lost-found')root.innerHTML=renderLostFound();else if(state.view==='claims')root.innerHTML=admin?renderAdminClaims():renderMyClaims();else if(state.view==='profile')root.innerHTML=renderProfile();else if(state.view==='search')root.innerHTML=renderSearchResults();else if(state.view==='students')root.innerHTML=renderStudents();else if(state.view==='admins')root.innerHTML=renderAdmins();else root.innerHTML=renderStudentDashboard();if(window.lucide)lucide.createIcons();}
function hero(name,subtitle,admin=false,actions=''){return `<section class="hero-panel"><div class="hero-main"><div class="hero-avatar">${admin?'<i data-lucide="crown"></i>':esc(initials(name))}</div><div><span class="hero-kicker">${admin?'ADMIN COMMAND CENTER':`AUTUMN 2026 · ID: ${esc(state.user.student_id||'—')}`}</span><h1>Welcome back,<br><em>${esc(name||'Student')}</em></h1><p>${esc(subtitle||state.user.department||'Your university support workspace')}</p></div></div><div class="hero-actions">${actions}</div></section>`;}
function statCard(icon,tag,label,value,linkText,link){return `<article class="stat-card"><div class="stat-top"><span class="stat-icon"><i data-lucide="${icon}"></i></span><span class="stat-tag">${esc(tag)}</span></div><div><div class="stat-label">${esc(label)}</div><div class="stat-value">${esc(value)}</div><div class="stat-bottom"><span>Updated from portal</span><a href="#" onclick="navigateTo('${link}');return false">${esc(linkText)} ↗</a></div></div></article>`;}
function renderStudentDashboard(){const mine=state.complaints.length;const open=state.complaints.filter(c=>c.status!=='Resolved').length;return `<div class="view-stack">${hero(state.user.name,`${state.user.department||'University Student'} · Student Support Workspace`,false,`<button class="btn-gold" onclick="openComplaintModal()"><i data-lucide="plus-circle"></i> New Support Ticket</button><button class="btn-outline" onclick="navigateTo('profile')"><i data-lucide="id-card"></i> Smart ID</button>`)}<div class="stats-grid">${statCard('message-square-warning','Active Desk','My Complaints',mine,'View Details','complaints')}${statCard('megaphone','Official','Latest Notices',state.notices.length,'Read Circulars','notices')}${statCard('compass','Campus Vault','Lost & Found Items',state.items.length,'Browse Vault','lost-found')}</div><div class="content-grid"><section class="panel-card"><div class="section-heading"><div><span class="eyebrow">ACADEMIC BULLETIN</span><h2>Recent Official Notices</h2></div><button class="text-link" onclick="navigateTo('notices')">View All →</button></div>${noticeRows(state.notices.slice(0,4))}</section><section class="panel-card navy-panel"><span class="eyebrow gold-text">CONCIERGE</span><h2>Quick Actions</h2><div class="quick-actions"><button class="btn-gold" onclick="openComplaintModal()"><i data-lucide="square-pen"></i> Submit Support Complaint</button><button class="btn-outline" onclick="openLostItemModal()"><i data-lucide="package-plus"></i> Report Lost / Found Item</button><button class="btn-outline" onclick="navigateTo('claims')"><i data-lucide="clipboard-check"></i> Check Claim Requests</button></div></section></div></div>`;}
function renderAdminDashboard(){const s=state.stats;return `<div class="view-stack">${hero(state.user.name,'Registrar Admin · University Administration Workspace',true,`<button class="btn-gold" onclick="openNoticeModal()"><i data-lucide="megaphone"></i> Publish Notice</button><button class="btn-outline" onclick="navigateTo('complaints')">Manage Tickets</button>`)}<div class="stats-grid four">${statCard('users','Campus','Total Students',Number(s.totalStudents??state.students.length).toLocaleString(),'Student Directory','students')}${statCard('clipboard-list',`${s.pendingComplaints??0} Open`,'Total Complaints',s.totalComplaints??state.complaints.length,'Manage Tickets','complaints')}${statCard('package-search','Vault','Lost & Found Items',s.totalLostFoundItems??state.items.length,'Open Desk','lost-found')}${statCard('megaphone','Live','Published Notices',s.totalNotices??state.notices.length,'Manage Notices','notices')}</div><div class="content-grid"><section class="panel-card"><div class="section-heading"><div><span class="eyebrow">AUDIT STREAM</span><h2>Latest Support Tickets</h2></div><button class="text-link" onclick="navigateTo('complaints')">Open Desk →</button></div>${ticketRows(state.complaints.slice(0,4),true)}</section><section class="panel-card navy-panel"><span class="eyebrow gold-text">OPERATIONS</span><h2>Quick Actions</h2><div class="quick-actions"><button class="btn-gold" onclick="openNoticeModal()"><i data-lucide="megaphone"></i> Publish Official Notice</button><button class="btn-outline" onclick="navigateTo('claims')"><i data-lucide="clipboard-check"></i> Review Claim Requests</button><button class="btn-outline" onclick="navigateTo('admins')"><i data-lucide="user-cog"></i> Admin Accounts</button></div></section></div></div>`;}
function pageHeading(kicker,title,desc='',action=''){return `<div class="page-heading"><div><span class="eyebrow">${esc(kicker)}</span><h1>${esc(title)}</h1>${desc?`<p>${esc(desc)}</p>`:''}</div>${action?`<div class="page-tools">${action}</div>`:''}</div>`;}
function statusBadge(status){const cls=String(status||'Pending').toLowerCase().replace(/\s+/g,'-');return `<span class="status-badge ${['resolved','approved','rejected'].includes(cls)?cls:cls==='in-progress'?'progress':''}">${esc(status||'Pending')}</span>`;}
function ticketRows(list,admin=false){if(!list.length)return empty('No support tickets yet','Submitted complaints will appear here.');return list.map(c=>`<div class="notice-row"><span class="notice-icon"><i data-lucide="message-square-warning"></i></span><div class="notice-copy"><strong>${esc(c.title)}</strong><p>${esc(admin?`${c.student_name||'Student'} · ${c.student_id||''}`:c.description)}</p></div>${statusBadge(c.status)}</div>`).join('');}
function noticeRows(list){if(!list.length)return empty('No notices published','Official university circulars will appear here.');return list.map(n=>`<button class="notice-row" style="width:100%;text-align:left" onclick="openNoticeReader(${Number(n.id)})"><span class="notice-icon"><i data-lucide="file-text"></i></span><span class="notice-copy"><strong>${esc(n.title)}</strong><p>${esc((n.description||'').slice(0,130))}</p></span><span class="notice-date">${esc(dateText(n.created_at))}</span></button>`).join('');}
function empty(title,desc){return `<div class="empty-state"><i data-lucide="inbox"></i><strong>${esc(title)}</strong><p>${esc(desc)}</p></div>`;}
function renderStudentComplaints(){const list=state.complaints.filter(c=>(state.complaintFilter==='All'||c.status===state.complaintFilter)&&(`${c.title} ${c.description}`).toLowerCase().includes(state.complaintSearch.toLowerCase()));return `<div class="view-stack">${pageHeading('STUDENT SUPPORT LEDGER','My Support Tickets','Track the status of your submitted complaints.',`<button class="btn-gold" onclick="openComplaintModal()"><i data-lucide="plus"></i> Submit Complaint</button>`)}<div class="filter-row">${['All','Pending','In Progress','Resolved','Rejected'].map(x=>`<button class="filter-chip ${state.complaintFilter===x?'active':''}" onclick="state.complaintFilter='${x}';renderView()">${x}</button>`).join('')}</div><div class="card-grid">${list.length?list.map(c=>`<article class="ticket-card"><div class="ticket-head"><span class="eyebrow">TICKET #${esc(c.id)}</span>${statusBadge(c.status)}</div><h3>${esc(c.title)}</h3><p>${esc(c.description)}</p>${c.image_path?`<img class="image-preview" src="${esc(c.image_path)}" alt="Complaint attachment">`:''}<div class="ticket-meta"><span>${esc(dateText(c.created_at))}</span><span>Campus Support</span></div></article>`).join(''):empty('No matching tickets','Try another status filter or submit a new complaint.')}</div></div>`;}
function renderAdminComplaints(){const list=state.complaints.filter(c=>`${c.title} ${c.description} ${c.student_name||''} ${c.student_id||''} ${c.id}`.toLowerCase().includes(state.complaintSearch.toLowerCase()));return `<div class="view-stack">${pageHeading('RESOLUTION DESK','Complaints Management','Review submitted tickets and update resolution status.',`<input class="field-control search-control" placeholder="Search ID, title, student..." value="${esc(state.complaintSearch)}" oninput="state.complaintSearch=this.value;renderView()"><button class="btn-outline" onclick="exportComplaints()"><i data-lucide="download"></i> Export CSV</button>`)}<div class="table-wrap"><table><thead><tr><th>Ticket</th><th>Student</th><th>Submitted</th><th>Status</th><th>Update</th></tr></thead><tbody>${list.length?list.map(c=>`<tr><td><strong>${esc(c.title)}</strong><div class="muted-line">#${esc(c.id)} · ${esc(c.description.slice(0,90))}</div>${c.image_path?`<a class="text-link" target="_blank" href="${esc(c.image_path)}">View attachment</a>`:''}</td><td>${esc(c.student_name||'Student')}<div class="muted-line">${esc(c.student_id||'')}</div></td><td>${esc(dateText(c.created_at))}</td><td>${statusBadge(c.status)}</td><td><select class="field-control" onchange="updateComplaintStatus(${Number(c.id)},this.value)">${['Pending','In Progress','Resolved','Rejected'].map(s=>`<option ${s===c.status?'selected':''}>${s}</option>`).join('')}</select></td></tr>`).join(''):`<tr><td colspan="5">${empty('No complaints','No tickets found for this search.')}</td></tr>`}</tbody></table></div></div>`;}
function renderNotices(){const list=state.notices.filter(n=>(state.noticeFilter==='All'||state.noticeFilter===n.category)&&`${n.title} ${n.description}`.toLowerCase().includes(state.noticeSearch.toLowerCase()));const action=state.mode==='admin'?`<button class="btn-gold" onclick="openNoticeModal()"><i data-lucide="plus"></i> Publish Notice</button>`:'';return `<div class="view-stack">${pageHeading('OFFICIAL GAZETTE','University Notice Board','Official announcements and academic circulars.',action)}<div class="page-tools"><input class="field-control search-control" placeholder="Search notices..." value="${esc(state.noticeSearch)}" oninput="state.noticeSearch=this.value;renderView()"></div><div class="filter-row"><span class="filter-chip active">All Official Notices</span></div><div class="view-stack">${list.length?list.map(n=>`<article class="ticket-card notice-card" style="cursor:pointer" onclick="openNoticeReader(${Number(n.id)})"><div class="ticket-head"><span class="eyebrow">UNIVERSITY CIRCULAR · ${esc(dateText(n.created_at))}</span><span class="status-badge">${esc(n.admin_name||'Administration')}</span></div><h3>${esc(n.title)}</h3><p>${esc(n.description)}</p>${state.mode==='admin'?`<div class="inline-actions"><button class="btn-small danger" onclick="event.stopPropagation();deleteNotice(${Number(n.id)})">Delete Notice</button></div>`:''}</article>`).join(''):empty('No notices available','Published notices will appear here.')}</div></div>`;}

function renderLostFound(){
    const list=state.items.filter(i=>
        (state.lostFilter==='All'||state.lostFilter===i.item_type)&&
        `${i.item_name} ${i.location} ${i.description}`
            .toLowerCase()
            .includes(state.lostSearch.toLowerCase())
    );

    const action=state.mode==='student'
        ? `<button class="btn-gold" onclick="openLostItemModal()"><i data-lucide="package-plus"></i> Report Item</button>`
        : '';

    return `<div class="view-stack">
        ${pageHeading(
            'CAMPUS SECURITY REGISTRY',
            'Lost & Found Vault',
            'Report lost belongings or help return found items.',
            `${action}${state.mode==='admin'
                ? `<button class="btn-outline" onclick="navigateTo('claims')"><i data-lucide="clipboard-check"></i> Review Claims (${state.adminClaims.length})</button>`
                : `<button class="btn-outline" onclick="navigateTo('claims')"><i data-lucide="clipboard-check"></i> My Claims (${state.myClaims.length})</button>`}`
        )}

        <div class="page-tools">
            <input
                id="lost-found-search"
                class="field-control search-control"
                placeholder="Search item or building..."
                value="${esc(state.lostSearch)}"
                oninput="state.lostSearch=this.value;filterLostFoundResults()"
            >
        </div>

        <div class="filter-row">
            ${['All','Lost','Found'].map(x=>
                `<button class="filter-chip ${state.lostFilter===x?'active':''}"
                onclick="state.lostFilter='${x}';renderView()">${x}</button>`
            ).join('')}
        </div>

        <div class="card-grid" id="lost-found-results">
            ${renderLostFoundCards(list)}
        </div>
    </div>`;
}

function renderLostFoundCards(list){
    return list.length
        ? list.map(i=>`<article class="item-card">
            <div class="item-head">
                <span class="status-badge ${i.item_type==='Found'?'approved':''}">${esc(i.item_type)} Item</span>
                ${statusBadge(i.status)}
            </div>
            <h3>${esc(i.item_name)}</h3>
            <p><i data-lucide="map-pin" style="width:14px;display:inline"></i> ${esc(i.location)}</p>
            <p>${esc(i.description)}</p>
            ${i.image_path?`<img class="image-preview" src="${esc(i.image_path)}" alt="${esc(i.item_name)}">`:''}
            <div class="ticket-meta">
                <span>Reported ${esc(dateText(i.reported_date||i.created_at))}</span>
                <span>${esc(i.student_name||'Campus member')}</span>
            </div>
            ${state.mode==='student'&&i.item_type==='Found'&&i.status==='Active'
                ? `<div class="inline-actions"><button class="btn-gold" onclick="openClaimModal(${Number(i.id)})">Claim Item</button></div>`
                : ''}
            ${state.mode==='admin'
                ? `<div class="inline-actions">
                    <button class="btn-small" onclick="updateLostStatus(${Number(i.id)},'${i.status==='Active'?'Resolved':'Active'}')">Mark ${i.status==='Active'?'Resolved':'Active'}</button>
                    <button class="btn-small danger" onclick="deleteLostItem(${Number(i.id)})">Delete</button>
                </div>`
                : ''}
        </article>`).join('')
        : empty('No items found','Try a different filter or report an item.');
}

function filterLostFoundResults(){
    const list=state.items.filter(i=>
        (state.lostFilter==='All'||state.lostFilter===i.item_type)&&
        `${i.item_name} ${i.location} ${i.description}`
            .toLowerCase()
            .includes(state.lostSearch.toLowerCase())
    );

    $('lost-found-results').innerHTML=renderLostFoundCards(list);

    if(window.lucide) lucide.createIcons();
}

function renderMyClaims(){return `<div class="view-stack">${pageHeading('OWNERSHIP VERIFICATION','My Claim Requests','Check the review status of claims you have submitted.',`<button class="btn-outline" onclick="navigateTo('lost-found')">← Back to Lost & Found</button>`)}<div class="table-wrap"><table><thead><tr><th>Item</th><th>Claim Message</th><th>Status</th><th>Submitted</th></tr></thead><tbody>${state.myClaims.length?state.myClaims.map(c=>`<tr><td><strong>${esc(c.item_name)}</strong><div class="muted-line">${esc(c.item_type)}</div></td><td>${esc(c.claim_message)}</td><td>${statusBadge(c.status)}</td><td>${esc(dateText(c.created_at))}</td></tr>`).join(''):`<tr><td colspan="4">${empty('No claim requests','Your submitted claims will appear here.')}</td></tr>`}</tbody></table></div></div>`;}
function renderAdminClaims(){return `<div class="view-stack">${pageHeading('CAMPUS PROPERTY DESK','Claim Requests','Review ownership claims for found items.',`<button class="btn-outline" onclick="navigateTo('lost-found')">← Back to Lost & Found</button>`)}<div class="table-wrap"><table><thead><tr><th>Found Item</th><th>Claimant</th><th>Message</th><th>Status</th><th>Decision</th></tr></thead><tbody>${state.adminClaims.length?state.adminClaims.map(c=>`<tr><td><strong>${esc(c.item_name)}</strong></td><td>${esc(c.student_name)}<div class="muted-line">${esc(c.student_code)}</div></td><td>${esc(c.claim_message)}</td><td>${statusBadge(c.status)}</td><td><div class="table-actions"><button class="btn-small gold" ${c.status!=='Pending'?'disabled':''} onclick="updateClaimStatus(${Number(c.id)},'Approved')">Approve</button><button class="btn-small danger" ${c.status!=='Pending'?'disabled':''} onclick="updateClaimStatus(${Number(c.id)},'Rejected')">Reject</button></div></td></tr>`).join(''):`<tr><td colspan="5">${empty('No claim requests','Student claims will appear here.')}</td></tr>`}</tbody></table></div></div>`;}
function renderProfile(){const u=state.user;return `<div class="view-stack">${pageHeading('DIGITAL CREDENTIAL','Smart ID & Academic Profile','Your university identity and account details.')}<div class="profile-grid"><section class="smart-id"><div class="smart-id-top"><div><strong>UNISUPPORT UNIVERSITY</strong><small>OFFICIAL STUDENT SMART ID</small></div><span class="status-badge approved">VERIFIED</span></div><div class="smart-id-body"><div class="smart-id-avatar">${esc(initials(u.name))}</div><div><h3>${esc(u.name)}</h3><p>${esc(u.department||'University Department')}</p><p>ID: ${esc(u.student_id||'—')}</p></div></div><div class="smart-id-footer"><span>STUDENT CREDENTIAL</span><span>UNISUPPORT · ${esc(String(u.id||'').padStart(4,'0'))}</span></div></section><div class="profile-details"><div class="detail-item"><small>FULL NAME</small><strong>${esc(u.name)}</strong></div><div class="detail-item"><small>UNIVERSITY ID</small><strong>${esc(u.student_id)}</strong></div><div class="detail-item"><small>EMAIL ADDRESS</small><strong>${esc(u.email)}</strong></div><div class="detail-item"><small>DEPARTMENT</small><strong>${esc(u.department||'—')}</strong></div><div class="detail-item"><small>ACCOUNT ROLE</small><strong>${esc(u.role)}</strong></div></div></div></div>`;}
function renderStudents(){return `<div class="view-stack">${pageHeading('REGISTRAR ROSTER','Student Directory','Registered student accounts in the university portal.',`<input class="field-control search-control" placeholder="Search student..." value="${esc(state.studentSearch||'')}" oninput="state.studentSearch=this.value;renderView()"><button class="btn-outline" onclick="navigateTo('admins')"><i data-lucide="user-cog"></i> Admin Accounts</button>`)}<div class="card-grid">${state.students.filter(s=>`${s.name} ${s.student_id} ${s.email} ${s.department}`.toLowerCase().includes((state.studentSearch||'').toLowerCase())).map(s=>`<article class="ticket-card"><div class="ticket-head"><span class="avatar">${esc(initials(s.name))}</span><span class="status-badge approved">Student</span></div><h3>${esc(s.name)}</h3><p>${esc(s.department||'—')}</p><div class="ticket-meta"><span>${esc(s.student_id)}</span><span>${esc(s.email)}</span></div></article>`).join('')||empty('No students found','No matching student records.')}</div></div>`;}
function renderAdmins(){return `<div class="view-stack">${pageHeading('ACCESS CONTROL','Admin Accounts','Create and manage administrative access.',`<button class="btn-outline" onclick="navigateTo('students')">← Student Directory</button><button class="btn-gold" onclick="openAdminModal()"><i data-lucide="user-plus"></i> Create Admin</button>`)}<div class="card-grid">${state.admins.map(a=>`<article class="ticket-card"><div class="ticket-head"><span class="avatar">${esc(initials(a.name))}</span><span class="status-badge">Administrator</span></div><h3>${esc(a.name)}</h3><p>${esc(a.department||'')}</p><div class="ticket-meta"><span>${esc(a.student_id)}</span><span>${esc(a.email)}</span></div><div class="inline-actions">${Number(a.id)!==Number(state.user.id)?`<button class="btn-small danger" onclick="deleteAdmin(${Number(a.id)})">Remove Admin</button><button class="btn-small" onclick="demoteAdmin(${Number(a.id)})">Change to Student</button>`:'<span class="muted-line">Current account</span>'}</div></article>`).join('')||empty('No admin accounts','Admin account records will appear here.')}</div></div>`;}
function openModal(title,html){$('modal-title').textContent=title;$('modal-body').innerHTML=html;$('modal-layer').classList.remove('hidden');if(window.lucide)lucide.createIcons();}
function closeModal() {
    if (exitConfirmationResolver) {
        const resolve = exitConfirmationResolver;
        exitConfirmationResolver = null;
        resolve(false);
    }

    $('modal-layer').classList.add('hidden');
    $('modal-body').innerHTML = '';
}

function finishExitConfirmation(confirmed) {
    if (!exitConfirmationResolver) return;

    const resolve = exitConfirmationResolver;
    exitConfirmationResolver = null;

    $('modal-layer').classList.add('hidden');
    $('modal-body').innerHTML = '';

    resolve(confirmed);
}

function askExitConfirmation() {
    return new Promise(resolve => {
        exitConfirmationResolver = resolve;

        openModal(
            'Confirm Account Exit',
            `
            <div class="exit-confirmation">
                <div class="exit-confirmation-icon">
                    <i data-lucide="log-out"></i>
                </div>

                <h3>Leaving so soon?</h3>

                <p>
                    Are you sure you want to exit from your account?
                    Your current session will be signed out.
                </p>

                <div class="exit-confirmation-actions">
                    <button
                        class="exit-stay-btn"
                        onclick="finishExitConfirmation(false)">
                        Stay Logged In
                    </button>

                    <button
                        class="exit-leave-btn"
                        onclick="finishExitConfirmation(true)">
                        <i data-lucide="log-out"></i>
                        Exit Account
                    </button>
                </div>

                <div class="exit-confirm-footer">
                    <i data-lucide="shield-check"></i>
                    Your account remains protected.
                </div>
            </div>
            `
        );
    });
}
$('modal-layer').addEventListener('click',e=>{if(e.target===$('modal-layer'))closeModal();});
function openComplaintModal(){openModal('Submit Support Complaint',`<form class="modal-form" onsubmit="submitComplaint(event)"><div class="field"><label>ISSUE TITLE</label><input name="title" required maxlength="180" placeholder="e.g. WiFi issue in CSE lab"></div><div class="field"><label>DESCRIPTION</label><textarea name="description" required maxlength="5000" placeholder="Describe the issue and where it happened..."></textarea></div><div class="field"><label>ATTACH IMAGE (OPTIONAL)</label><input name="image" type="file" accept="image/*"><small class="muted-line">Image is optional · Maximum 5 MB</small></div><button class="btn-primary full-btn" type="submit">Dispatch Support Ticket <i data-lucide="send"></i></button></form>`);}
async function submitComplaint(e){e.preventDefault();const button=e.submitter;const form=e.target;const fd=new FormData(form);setBusy(button,true,'Submitting...');try{const result=await api('/api/complaints',{method:'POST',body:fd});closeModal();showToast(result.message||'Complaint submitted.');await loadWorkspace();navigateTo('complaints');}catch(err){showToast(err.message,'error');}finally{setBusy(button,false);}}
function openNoticeModal(){openModal('Publish Official Notice',`<form class="modal-form" onsubmit="publishNotice(event)"><div class="field"><label>NOTICE TITLE</label><input name="title" required maxlength="180" placeholder="Official notice headline"></div><div class="field"><label>NOTICE DETAILS</label><textarea name="description" required maxlength="10000" placeholder="Write the full announcement..."></textarea></div><button class="btn-primary full-btn" type="submit">Publish Notice <i data-lucide="megaphone"></i></button></form>`);}
async function publishNotice(e){e.preventDefault();const button=e.submitter;const fd=new FormData(e.target);setBusy(button,true,'Publishing...');try{const result=await api('/api/admin/notices',{method:'POST',body:{title:fd.get('title'),description:fd.get('description')}});closeModal();showToast(result.message||'Notice published.');await loadWorkspace();navigateTo('notices');}catch(err){showToast(err.message,'error');}finally{setBusy(button,false);}}
function openNoticeReader(id){const n=state.notices.find(x=>Number(x.id)===Number(id));if(!n)return;openModal(n.title,`<div class="notice-detail"><span class="status-badge">Official Circular</span><p class="muted-line" style="margin:12px 0">Published ${esc(dateText(n.created_at))} · ${esc(n.admin_name||'University Administration')}</p><div style="white-space:pre-wrap;line-height:1.8;color:var(--sub)">${esc(n.description)}</div><div class="inline-actions"><button class="btn-primary full-btn" onclick="closeModal()">Close Notice</button></div></div>`);}
async function deleteNotice(id){if(!confirm('Delete this notice permanently?'))return;try{const result=await api(`/api/admin/notices/${id}`,{method:'DELETE'});showToast(result.message||'Notice deleted.');await loadWorkspace();navigateTo('notices');}catch(err){showToast(err.message,'error');}}
function openLostItemModal(){openModal('Report Lost / Found Item',`<form class="modal-form" onsubmit="submitLostItem(event)"><div class="field"><label>REPORT TYPE</label><select name="item_type" required><option value="Lost">I lost an item</option><option value="Found">I found an item</option></select></div><div class="field"><label>ITEM NAME</label><input name="item_name" required maxlength="180" placeholder="e.g. Black wallet"></div><div class="field"><label>DESCRIPTION</label><textarea name="description" required maxlength="5000" placeholder="Describe item details..."></textarea></div><div class="field"><label>LOCATION</label><input name="location" required placeholder="Building / room / area"></div><div class="field"><label>DATE REPORTED</label><input name="reported_date" type="date" required value="${new Date(Date.now()-new Date().getTimezoneOffset()*60000).toISOString().slice(0,10)}"></div><div class="field"><label>IMAGE (OPTIONAL)</label><input name="image" type="file" accept="image/*"><small class="muted-line">Image is optional · Maximum 5 MB</small></div><button class="btn-primary full-btn" type="submit">Submit Item Report <i data-lucide="package-plus"></i></button></form>`);}
async function submitLostItem(e){e.preventDefault();const button=e.submitter;const fd=new FormData(e.target);setBusy(button,true,'Submitting...');try{const result=await api('/api/lost-found',{method:'POST',body:fd});closeModal();showToast(result.message||'Item report submitted.');await loadWorkspace();navigateTo('lost-found');}catch(err){showToast(err.message,'error');}finally{setBusy(button,false);}}
function openClaimModal(id){const item=state.items.find(x=>Number(x.id)===Number(id));if(!item)return;openModal(`Claim ${item.item_name}`,`<form class="modal-form" onsubmit="submitClaim(event,${Number(id)})"><div class="detail-item"><small>FOUND ITEM</small><strong>${esc(item.item_name)}</strong><p class="muted-line">${esc(item.location)}</p></div><div class="field"><label>OWNERSHIP DETAILS</label><textarea name="claim_message" required maxlength="2000" placeholder="Describe identifying details to verify ownership..."></textarea></div><button class="btn-primary full-btn" type="submit">Submit Ownership Claim <i data-lucide="send"></i></button></form>`);}
async function submitClaim(e,id){e.preventDefault();const button=e.submitter;const claim_message=new FormData(e.target).get('claim_message');setBusy(button,true,'Submitting...');try{const result=await api(`/api/lost-found/${id}/claim`,{method:'POST',body:{claim_message}});closeModal();showToast(result.message||'Claim submitted.');await loadWorkspace();navigateTo('claims');}catch(err){showToast(err.message,'error');}finally{setBusy(button,false);}}
async function updateComplaintStatus(id,status){try{const result=await api(`/api/admin/complaints/${id}/status`,{method:'PATCH',body:{status}});showToast(result.message||'Ticket status updated.');await loadWorkspace();navigateTo('complaints');}catch(err){showToast(err.message,'error');}}
async function updateLostStatus(id,status){try{const result=await api(`/api/admin/lost-found/${id}/status`,{method:'PATCH',body:{status}});showToast(result.message||'Item updated.');await loadWorkspace();navigateTo('lost-found');}catch(err){showToast(err.message,'error');}}
async function deleteLostItem(id){if(!confirm('Delete this Lost & Found record and related claims?'))return;try{const result=await api(`/api/admin/lost-found/${id}`,{method:'DELETE'});showToast(result.message||'Item deleted.');await loadWorkspace();navigateTo('lost-found');}catch(err){showToast(err.message,'error');}}
async function updateClaimStatus(id,status){try{const result=await api(`/api/admin/item-claims/${id}/status`,{method:'PATCH',body:{status}});showToast(result.message||'Claim updated.');await loadWorkspace();navigateTo('claims');}catch(err){showToast(err.message,'error');}}
function exportComplaints(){const rows=[['ID','Title','Description','Student','Student ID','Status','Date'],...state.complaints.map(c=>[c.id,c.title,c.description,c.student_name||'',c.student_id||'',c.status,c.created_at||''])];const csv=rows.map(row=>row.map(v=>'"'+String(v??'').replace(/"/g,'""')+'"').join(',')).join('\r\n');const blob=new Blob([csv],{type:'text/csv;charset=utf-8;'});const url=URL.createObjectURL(blob);const a=document.createElement('a');a.href=url;a.download='unisupport-complaints.csv';a.click();URL.revokeObjectURL(url);}
function openAdminModal(){openModal('Create Admin Account',`<form class="modal-form" onsubmit="createAdmin(event)"><div class="field"><label>FULL NAME</label><input name="name" required></div><div class="field"><label>STUDENT / ADMIN ID</label><input
    name="student_id"
    type="text"
    placeholder="222-111-444"
    pattern="[0-9]{3}-[0-9]{3}-[0-9]{3}"
    maxlength="11"
    minlength="11"
    title="Enter ID in this format: 222-111-444"
    required
></div><div class="field"><label>EMAIL</label><input name="email" type="email" required></div><div class="field"><label>DEPARTMENT</label><select name="department" required><option value="">Select department</option><option>CSE</option><option>EEE</option><option>BBA</option><option>English</option><option>LLB</option><option>Data Science</option></select></div><div class="field"><label>TEMPORARY PASSWORD (MIN 6)</label><input name="password" type="password" minlength="6" required></div><button class="btn-primary full-btn" type="submit">Create Admin <i data-lucide="user-plus"></i></button></form>`);}
async function createAdmin(e){e.preventDefault();const button=e.submitter;const fd=new FormData(e.target);const body=Object.fromEntries(fd.entries());setBusy(button,true,'Creating...');try{const result=await api('/api/admin/admins',{method:'POST',body});closeModal();showToast(result.message||'Admin created.');await loadWorkspace();navigateTo('admins');}catch(err){showToast(err.message,'error');}finally{setBusy(button,false);}}
async function deleteAdmin(id){if(!confirm('Remove this admin account?'))return;try{const result=await api(`/api/admin/admins/${id}`,{method:'DELETE'});showToast(result.message||'Admin removed.');await loadWorkspace();navigateTo('admins');}catch(err){showToast(err.message,'error');}}
async function demoteAdmin(id){if(!confirm('Change this admin account to Student role?'))return;try{const result=await api(`/api/admin/admins/${id}/role`,{method:'PATCH',body:{role:'student'}});showToast(result.message||'Role changed.');await loadWorkspace();navigateTo('admins');}catch(err){showToast(err.message,'error');}}
function toggleNotifications(){const panel=$('notification-panel');panel.classList.toggle('hidden');if(!panel.classList.contains('hidden')){$('notification-list').innerHTML=`<div class="notification-item"><strong>${state.complaints.filter(c=>c.status==='Pending').length} pending complaints</strong>Campus support tickets awaiting review.</div><div class="notification-item"><strong>${state.notices.length} official notices</strong>Current university circulars in the portal.</div><div class="notification-item"><strong>${state.mode==='admin'?state.adminClaims.length:state.myClaims.length} claim requests</strong>Lost & Found ownership verification updates.</div>`;}}
function globalSearch(value){state.search=value;const q=value.trim();if(q.length>0){state.view='search';renderView();}else if(state.view==='search'){state.view='dashboard';renderView();}}
function renderSearchResults(){const q=state.search.toLowerCase();const complaints=state.complaints.filter(c=>`${c.title} ${c.description} ${c.student_name||''} ${c.student_id||''}`.toLowerCase().includes(q));const notices=state.notices.filter(n=>`${n.title} ${n.description}`.toLowerCase().includes(q));const items=state.items.filter(i=>`${i.item_name} ${i.description} ${i.location}`.toLowerCase().includes(q));return `<div class="view-stack">${pageHeading('CAMPUS SEARCH',`Search results for “${state.search}”`,'Matching support tickets, notices and Lost & Found records.') }<section class="panel-card"><h2>Support Tickets (${complaints.length})</h2>${ticketRows(complaints,state.mode==='admin')}</section><section class="panel-card"><h2>Notices (${notices.length})</h2>${noticeRows(notices)}</section><section class="panel-card"><h2>Lost & Found (${items.length})</h2>${items.length?items.map(i=>`<div class="notice-row"><span class="notice-icon"><i data-lucide="package-search"></i></span><span class="notice-copy"><strong>${esc(i.item_name)}</strong><p>${esc(i.location)} · ${esc(i.item_type)}</p></span></div>`).join(''):empty('No matching items','')}</section></div>`;}
function handleSearchShortcut(e){if((e.ctrlKey||e.metaKey)&&e.key.toLowerCase()==='k'){e.preventDefault();$('global-search').focus();$('global-search').select();}if(e.key==='Escape'){closeModal();$('notification-panel').classList.add('hidden');toggleSidebar(false);}}
async function init(){try{const saved=localStorage.getItem('unisupport-theme');if(saved==='light'||saved==='dark')state.theme=saved;}catch{}setTheme(state.theme);if(window.lucide)lucide.createIcons();document.addEventListener('keydown',handleSearchShortcut);await checkSession();}
document.addEventListener('DOMContentLoaded',init);
