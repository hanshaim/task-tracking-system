// login.js
document.getElementById('loginForm').addEventListener('submit', (e) => {
  e.preventDefault();
  const username = document.getElementById('loginUsername').value.trim();
  const password = document.getElementById('loginPassword').value;

  const usersRaw = localStorage.getItem('tts_users') || '{}';
  const users = JSON.parse(usersRaw);

  if (!users[username] || users[username].password !== password) {
    alert('Неверный логин или пароль.');
    return;
  }

  localStorage.setItem('tts_currentUser', username);
  window.location.href = 'app.html';
});
