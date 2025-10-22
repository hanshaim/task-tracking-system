// app.js

// Simple state & storage helpers
const LS_USERS = 'tts_users';
const LS_TEAM = 'tts_team';
const CURRENT_USER_KEY = 'tts_currentUser';

function loadUsers(){ return JSON.parse(localStorage.getItem(LS_USERS) || '{}') }
function loadTeam(){ return JSON.parse(localStorage.getItem(LS_TEAM) || '[]') }
function saveTeam(team){ localStorage.setItem(LS_TEAM, JSON.stringify(team)) }
function getCurrentUser(){ return localStorage.getItem(CURRENT_USER_KEY) }
function ensureTasksStore(user){
  if(!localStorage.getItem(`${user}_tasks`)) localStorage.setItem(`${user}_tasks`, JSON.stringify({todo:[],inprogress:[],done:[]}));
}
function loadTasks(user){
  const raw = localStorage.getItem(`${user}_tasks`) || '{"todo":[],"inprogress":[],"done":[]}';
  return JSON.parse(raw);
}
function saveTasks(user, tasks){ localStorage.setItem(`${user}_tasks`, JSON.stringify(tasks)) }

const user = getCurrentUser();
if(!user){ window.location.href = 'index.html' }
const users = loadUsers();
const team = loadTeam();
ensureTasksStore(user);

// UI refs
const currentUserShort = document.getElementById('currentUserShort');
const currentUserFull = document.getElementById('currentUserFull');
const pageTitle = document.getElementById('pageTitle');

currentUserShort.textContent = user;
currentUserFull.textContent = users[user] ? users[user].fullname : user;

// NAV
document.querySelectorAll('.nav-item').forEach(btn => {
  btn.addEventListener('click', ()=> {
    document.querySelectorAll('.nav-item').forEach(n=>n.classList.remove('active'));
    btn.classList.add('active');
    const page = btn.dataset.page;
    showPage(page);
  });
});
function showPage(name){
  document.querySelectorAll('.page').forEach(p=>p.classList.remove('active'));
  const el = document.getElementById('page-' + name);
  if(el){ el.classList.add('active'); pageTitle.textContent = capitalize(name); }
}

// Search
document.getElementById('globalSearch').addEventListener('input', ()=> renderTasks())

document.getElementById('clearSearch').addEventListener('click', ()=>{
  document.getElementById('globalSearch').value = '';
  renderTasks();
})

// Logout
document.getElementById('logoutBtn').addEventListener('click', ()=>{
  localStorage.removeItem(CURRENT_USER_KEY);
  window.location.href = 'index.html';
})

// PAGE: Overview -> populate team and stats
function renderOverview(){
  const tasks = loadTasks(user);
  const all = tasks.todo.length + tasks.inprogress.length + tasks.done.length;
  document.getElementById('statAll').textContent = all;
  document.getElementById('statPending').textContent = tasks.inprogress.length;
  document.getElementById('statDone').textContent = tasks.done.length;
  document.getElementById('statTeam').textContent = loadTeam().length;

  // team cards
  const teamGrid = document.getElementById('teamGrid'); teamGrid.innerHTML = '';
  const t = loadTeam();
  if(t.length===0){ teamGrid.innerHTML = '<div class="muted">Нет участников команды</div>'; return; }
  t.forEach(m => {
    const node = document.createElement('div'); node.className='team-card';
    node.innerHTML = `<h4>${m.fullname || m.username}</h4><p class="muted">${m.role || 'Member'}</p><p class="muted">${m.tasks || 0} tasks</p>`;
    teamGrid.appendChild(node);
  });
}

// PAGE: Team list
function renderTeamList(){
  const list = document.getElementById('teamList'); list.innerHTML = '';
  loadTeam().forEach(m=>{
    const n = document.createElement('div'); n.className='team-card';
    n.innerHTML = `<h4>${m.fullname || m.username}</h4><p class="muted">${m.role || 'Member'}</p><p class="muted">${m.username}</p>`;
    list.appendChild(n);
  });
}

// TASKS CRUD & UI
const taskListEl = document.getElementById('taskList');
const colTodo = document.getElementById('col-todo');
const colIn = document.getElementById('col-inprogress');
const colDone = document.getElementById('col-done');

function uid(prefix='id'){ return prefix + '_' + Math.random().toString(36).slice(2,9) }

function renderTasks(){
  const tasks = loadTasks(user);
  const q = document.getElementById('globalSearch').value.trim().toLowerCase();
  const filterStatus = document.getElementById('filterStatus').value;
  // fill list
  taskListEl.innerHTML = '';
  [ ...tasks.todo, ...tasks.inprogress, ...tasks.done ].forEach(t=>{
    if(filterStatus!=='all' && t.status!==filterStatus) return;
    if(q && !(t.title+t.assignee+t.desc).toLowerCase().includes(q)) return;

    const node = document.createElement('div'); node.className='task-item';
    node.innerHTML = `
      <div class="task-left">
        <div class="avatar">${(t.assignee||'').slice(0,1).toUpperCase() || 'U'}</div>
        <div>
          <div style="font-weight:700">${t.title}</div>
          <div class="task-meta">${t.project || 'No project'} • ${t.assignee || '—'}</div>
        </div>
      </div>
      <div style="display:flex;flex-direction:column;gap:6px;align-items:end">
        <div class="task-meta">${t.deadline || ''}</div>
        <div style="display:flex;gap:6px">
          <button class="btn small ghost" data-action="edit" data-id="${t.id}">Edit</button>
          <button class="btn small" data-action="move" data-id="${t.id}">→</button>
          <button class="btn small ghost" data-action="del" data-id="${t.id}">✕</button>
        </div>
      </div>
    `;
    taskListEl.appendChild(node);
  });

  // attach handlers
  taskListEl.querySelectorAll('[data-action]').forEach(b=>{
    const id = b.dataset.id; const action = b.dataset.action;
    b.addEventListener('click', ()=> {
      if(action==='edit') openModalForEdit(id);
      if(action==='move') moveNext(id);
      if(action==='del') removeTask(id);
    })
  });

  // Kanban columns
  [colTodo, colIn, colDone].forEach(c=>c.innerHTML='');
  tasks.todo.forEach(t=>appendKanbanCard(t));
  tasks.inprogress.forEach(t=>appendKanbanCard(t));
  tasks.done.forEach(t=>appendKanbanCard(t));

  // refresh project filter options
  refreshProjectOptions();

  renderOverview();
}

function appendKanbanCard(t){
  const el = document.createElement('div'); el.className='kanban-card';
  el.draggable = true; el.dataset.id = t.id;
  el.innerHTML = `<div>${t.title}</div><div style="font-size:12px;color:var(--muted)">${t.assignee||'—'}</div>`;
  const target = t.status==='done' ? colDone : (t.status==='inprogress' ? colIn : colTodo);
  target.appendChild(el);

  // drag handlers
  el.addEventListener('dragstart', (ev)=> {
    ev.dataTransfer.setData('text/plain', t.id);
    setTimeout(()=>el.style.opacity = '0.4', 50);
  });
  el.addEventListener('dragend', ()=> el.style.opacity = '1');
}

// drag-over for columns
[ colTodo, colIn, colDone ].forEach(col=>{
  col.addEventListener('dragover', (e)=> e.preventDefault());
  col.addEventListener('drop', (e)=> {
    e.preventDefault();
    const id = e.dataTransfer.getData('text/plain');
    changeTaskStatus(id, col.parentElement.dataset.status || col.dataset.status || col.parentElement.getAttribute('data-status'));
  });
});

// helpers
function changeTaskStatus(id, status){
  const tasks = loadTasks(user);
  ['todo','inprogress','done'].forEach(k=>{
    const idx = tasks[k].findIndex(x=>x.id===id);
    if(idx>-1){
      const t = tasks[k].splice(idx,1)[0];
      t.status = status;
      tasks[status].push(t);
    }
  });
  saveTasks(user, tasks);
  renderTasks();
}

function moveNext(id){
  const tasks = loadTasks(user);
  ['todo','inprogress','done'].forEach(k=>{
    const idx = tasks[k].findIndex(x=>x.id===id);
    if(idx>-1){
      const t = tasks[k][idx];
      if(t.status==='todo') t.status='inprogress';
      else if(t.status==='inprogress') t.status='done';
      else t.status='todo';
      tasks[k].splice(idx,1);
      tasks[t.status].push(t);
    }
  });
  saveTasks(user, tasks); renderTasks();
}
function removeTask(id){
  if(!confirm('Удалить задачу?')) return;
  const tasks = loadTasks(user);
  ['todo','inprogress','done'].forEach(k=>{
    const idx = tasks[k].findIndex(x=>x.id===id);
    if(idx>-1) tasks[k].splice(idx,1);
  });
  saveTasks(user, tasks); renderTasks();
}

// modal create/edit
const modal = document.getElementById('modalBackdrop');
const modalTitle = document.getElementById('modalTitle');
const taskProject = document.getElementById('taskProject');
let editingId = null;

document.getElementById('btnNewTask').addEventListener('click', ()=>openModalForCreate());
document.getElementById('btnImport').addEventListener('click', ()=>importDemo());
document.getElementById('closeModal').addEventListener('click', ()=>closeModal());
document.getElementById('saveTask').addEventListener('click', ()=>saveModalTask());
modal.addEventListener('click', (e)=>{ if(e.target === modal) closeModal(); });

function openModalForCreate(){
  editingId = null;
  modalTitle.textContent = 'Create Task';
  document.getElementById('taskTitle').value = '';
  document.getElementById('taskAssignee').value = '';
  document.getElementById('taskPriority').value = 'medium';
  document.getElementById('taskDeadline').value = '';
  document.getElementById('taskDesc').value = '';
  document.getElementById('taskStatus').value = 'todo';
  refreshProjectOptions(true);
  modal.classList.add('show');
}
function openModalForEdit(id){
  const tasks = loadTasks(user);
  let found = null;
  ['todo','inprogress','done'].forEach(k=>{
    const t = tasks[k].find(x=>x.id===id);
    if(t) found = t;
  });
  if(!found) return;
  editingId = id;
  modalTitle.textContent = 'Edit Task';
  document.getElementById('taskTitle').value = found.title;
  document.getElementById('taskAssignee').value = found.assignee;
  document.getElementById('taskPriority').value = found.priority;
  document.getElementById('taskDeadline').value = found.deadline || '';
  document.getElementById('taskDesc').value = found.desc || '';
  document.getElementById('taskStatus').value = found.status || 'todo';
  refreshProjectOptions(true, found.project);
  modal.classList.add('show');
}
function closeModal(){ modal.classList.remove('show'); }

function saveModalTask(){
  const title = document.getElementById('taskTitle').value.trim() || 'Untitled';
  const project = document.getElementById('taskProject').value || 'General';
  const assignee = document.getElementById('taskAssignee').value.trim();
  const priority = document.getElementById('taskPriority').value;
  const deadline = document.getElementById('taskDeadline').value;
  const desc = document.getElementById('taskDesc').value;
  const status = document.getElementById('taskStatus').value;

  const tasks = loadTasks(user);

  if(editingId){
    // find and update
    ['todo','inprogress','done'].forEach(k=>{
      const idx = tasks[k].findIndex(x=>x.id===editingId);
      if(idx>-1){
        tasks[k][idx] = { ...tasks[k][idx], title, project, assignee, priority, deadline, desc, status };
        // if status changed, move
        if(k !== status){
          const t = tasks[k].splice(idx,1)[0];
          t.status = status;
          tasks[status].push(t);
        }
      }
    });
  } else {
    const t = { id: uid('t'), title, project, assignee, priority, deadline, desc, status };
    tasks[status].push(t);
  }

  saveTasks(user, tasks);
  closeModal();
  renderTasks();
}

// projects filter / project select
function refreshProjectOptions(selectOnly=false, selectValue){
  // gather projects from team / tasks
  const tasks = loadTasks(user);
  const set = new Set(['General']);
  ['todo','inprogress','done'].forEach(k=>tasks[k].forEach(t=> set.add(t.project || 'General')));

  const arr = Array.from(set);
  const filterProject = document.getElementById('filterProject');
  filterProject.innerHTML = '<option value="all">All Projects</option>';
  arr.forEach(p=>{
    const o = document.createElement('option'); o.value = p; o.textContent = p;
    filterProject.appendChild(o);
  });

  taskProject.innerHTML = '';
  arr.forEach(p=>{
    const o = document.createElement('option'); o.value = p; o.textContent = p;
    taskProject.appendChild(o);
  });

  if(selectValue) taskProject.value = selectValue;
}

// import demo data
function importDemo(){
  const demoTasks = {
    todo:[
      {id:uid('t'),title:'Design homepage',project:'Website',assignee:'Aaliya',priority:'high',deadline:'2025-11-05',desc:'Create hero, sections',status:'todo'},
      {id:uid('t'),title:'Write API spec',project:'Mobile App',assignee:'Murat',priority:'medium',deadline:'2025-10-10',desc:'Endpoints list',status:'todo'}
    ],
    inprogress:[
      {id:uid('t'),title:'Implement auth',project:'Website',assignee:'Zhans',priority:'high',deadline:'2025-10-01',desc:'JWT + sessions',status:'inprogress'}
    ],
    done:[
      {id:uid('t'),title:'Setup repo',project:'Website',assignee:'Admin',priority:'low',deadline:'2025-09-01',desc:'Initialize Git',status:'done'}
    ]
  };
  localStorage.setItem(`${user}_tasks`, JSON.stringify(demoTasks));
  // demo team
  const demoTeam = [
    {username:'admin',fullname:'Admin',role:'Administrator',tasks:5},
    {username:'aaliya',fullname:'Aaliya',role:'UI/UX Designer',tasks:12},
    {username:'murat',fullname:'Murat',role:'Backend Dev',tasks:8},
    {username:user,fullname: (loadUsers()[user] ? loadUsers()[user].fullname : user),role:'You',tasks:3}
  ];
  saveTeam(demoTeam);
  renderTasks(); renderTeamList(); renderOverview();
  alert('Demo data imported');
}

// edit helpers
function openEditById(id){
  openModalForEdit(id);
}

// small utilities
function capitalize(s){ return s.charAt(0).toUpperCase() + s.slice(1) }

// filter handlers
document.getElementById('filterStatus').addEventListener('change', ()=>renderTasks());
document.getElementById('sortBy').addEventListener('change', ()=> {
  const v = document.getElementById('sortBy').value;
  // for demo, just re-render (sorting can be implemented)
  renderTasks();
});
document.getElementById('filterProject').addEventListener('change', ()=> {
  const val = document.getElementById('filterProject').value;
  // if project selected - set search to project name (simple)
  if(val === 'all') document.getElementById('globalSearch').value = '';
  else document.getElementById('globalSearch').value = val;
  renderTasks();
});

// initial render
showPage('overview');
renderTasks();
renderTeamList();
renderOverview();
