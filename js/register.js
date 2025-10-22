// register.js
document.getElementById('registerForm').addEventListener('submit', (e) => {
  e.preventDefault();
  const username = document.getElementById('regUsername').value.trim();
  const fullname = document.getElementById('regFullname').value.trim();
  const password = document.getElementById('regPassword').value;

  if (!username || !password || !fullname) {
    alert('Пожалуйста, заполните все поля.');
    return;
  }

  // Users stored as object in LS under "tts_users" key
  const usersRaw = localStorage.getItem('tts_users') || '{}';
  const users = JSON.parse(usersRaw);

  if (users[username]) {
    alert('Пользователь с таким именем уже существует.');
    return;
  }

  users[username] = { username, fullname, password };
  localStorage.setItem('tts_users', JSON.stringify(users));

  // create empty tasks store for user
  localStorage.setItem(`${username}_tasks`, JSON.stringify({todo:[],inprogress:[],done:[]}));
  // create default profile entry in team
  const teamRaw = localStorage.getItem('tts_team') || '[]';
  const team = JSON.parse(teamRaw);
  team.push({username, fullname, role: 'Member', tasks: 0});
  localStorage.setItem('tts_team', JSON.stringify(team));

  alert('Регистрация успешна! Теперь войдите.');
  window.location.href = 'index.html';
});
