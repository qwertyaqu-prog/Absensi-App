// Auth Utilities
const token = localStorage.getItem('token');
const user = JSON.parse(localStorage.getItem('user') || '{}');

function checkAuth() {
    if (!token) {
        window.location.href = '/';
    }
}

function loadUser() {
    const userName = document.getElementById('userName');
    const userAvatar = document.getElementById('userAvatar');
    if (userName && user.full_name) {
        userName.textContent = user.full_name;
        userAvatar.textContent = user.full_name.charAt(0).toUpperCase();
    }
}

function logout() {
    localStorage.removeItem('token');
    localStorage.removeItem('user');
    window.location.href = '/';
}

// Toast Notification
function showToast(message, type = 'success') {
    const toast = document.getElementById('toast');
    const icon = document.getElementById('toastIcon');
    const msg = document.getElementById('toastMessage');
    
    const icons = {
        success: '✅',
        error: '❌',
        warning: '⚠️'
    };
    
    toast.className = `toast ${type}`;
    icon.textContent = icons[type] || 'ℹ️';
    msg.textContent = message;
    
    toast.classList.add('show');
    setTimeout(() => toast.classList.remove('show'), 3000);
}

// API Helper
async function api(url, options = {}) {
    const res = await fetch(url, {
        ...options,
        headers: {
            'Authorization': `Bearer ${token}`,
            ...options.headers
        }
    });
    return res.json();
}