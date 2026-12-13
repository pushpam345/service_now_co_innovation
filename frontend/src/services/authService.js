import { USE_MOCK_API } from './config';
import { apiRequest } from './apiClient';
import { readStorage, writeStorage } from './storage';
import { DEMO_ADMIN_CREDENTIALS, DEMO_CREDENTIALS, DEMO_STAFF_CREDENTIALS } from '../utils/constants';

const USERS_KEY = 'unicare_demo_users_v1';
const SESSION_KEY = 'unicare_session_v1';

const defaultDemoUser = {
  id: 'student-demo-001',
  name: 'Student User',
  email: DEMO_CREDENTIALS.email,
  role: 'STUDENT',
  studentId: 'STU-2026-001',
  programme: 'B.E. Computer Science and Engineering',
  year: '3rd year',
  department: 'Computer Science',
  phone: '',
};

const defaultDemoStaff = {
  id: 'staff-demo-001',
  name: 'Finance Support Desk',
  email: DEMO_STAFF_CREDENTIALS.email,
  role: 'STAFF',
  department: 'Finance Office',
  department_key: 'finance',
  staffTitle: 'Student Support Officer',
  phone: '',
};

const defaultDemoAdmin = {
  id: 'admin-demo-001',
  name: 'CampusFlow Administrator',
  email: DEMO_ADMIN_CREDENTIALS.email,
  role: 'ADMIN',
  department: 'Student Services',
  department_key: null,
  staffTitle: 'System Administrator',
  phone: '',
};

function getDemoUsers() {
  const users = readStorage(USERS_KEY, null);
  const savedUsers = Array.isArray(users) ? users : [];
  const defaults = [
    { ...defaultDemoUser, password: DEMO_CREDENTIALS.password },
    { ...defaultDemoStaff, password: DEMO_STAFF_CREDENTIALS.password },
    { ...defaultDemoAdmin, password: DEMO_ADMIN_CREDENTIALS.password },
  ];
  const mergedUsers = [
    ...savedUsers,
    ...defaults.filter((defaultUser) => !savedUsers.some(
      (savedUser) => savedUser.email.toLowerCase() === defaultUser.email.toLowerCase(),
    )),
  ];
  if (!Array.isArray(users) || mergedUsers.length !== savedUsers.length) {
    writeStorage(USERS_KEY, mergedUsers);
  }
  return mergedUsers;
}

function publicUser(user) {
  const safeUser = { ...user };
  delete safeUser.password;
  return safeUser;
}

function wait(ms = 300) {
  return new Promise((resolve) => window.setTimeout(resolve, ms));
}

export function getStoredSession() {
  return readStorage(SESSION_KEY, null);
}

export async function fetchCurrentUser(token) {
  if (USE_MOCK_API) return getStoredSession()?.user || null;
  const result = await apiRequest('/api/users/me', { token });
  const user = result.user || result;
  const session = { user, token };
  writeStorage(SESSION_KEY, session);
  return user;
}

export async function login({ email, password }) {
  if (!USE_MOCK_API) {
    const result = await apiRequest('/api/auth/login', {
      method: 'POST',
      body: { email, password },
      skipAuthRedirect: true,
    });
    const session = {
      user: result.user,
      token: result.access_token || result.token,
    };
    writeStorage(SESSION_KEY, session);
    return session;
  }

  await wait(350);
  const user = getDemoUsers().find(
    (candidate) => candidate.email.toLowerCase() === email.trim().toLowerCase() && candidate.password === password,
  );
  if (!user) {
    throw new Error('The email or password is incorrect. Use the prototype account for the portal you selected.');
  }
  const session = { user: publicUser(user), token: 'demo-student-session' };
  writeStorage(SESSION_KEY, session);
  return session;
}

export async function register(form) {
  if (!USE_MOCK_API) {
    const result = await apiRequest('/api/auth/register', {
      method: 'POST',
      body: form,
      skipAuthRedirect: true,
    });
    const session = { user: result.user, token: result.access_token || result.token };
    writeStorage(SESSION_KEY, session);
    return session;
  }

  await wait(350);
  const users = getDemoUsers();
  if (users.some((user) => user.email.toLowerCase() === form.email.trim().toLowerCase())) {
    throw new Error('An account with this email already exists. Try signing in instead.');
  }
  const user = {
    id: `student-${Date.now()}`,
    name: form.name.trim(),
    email: form.email.trim().toLowerCase(),
    password: form.password,
    role: 'STUDENT',
    studentId: form.studentId.trim() || 'DEMO-STUDENT',
    programme: form.programme.trim() || 'Programme not provided',
    year: form.year || 'Year not provided',
    department: 'Student',
    phone: '',
  };
  writeStorage(USERS_KEY, [...users, user]);
  const session = { user: publicUser(user), token: 'demo-student-session' };
  writeStorage(SESSION_KEY, session);
  return session;
}

export async function updateProfile(user, updates, token) {
  if (!USE_MOCK_API) {
    const result = await apiRequest('/api/users/me', { method: 'PATCH', body: updates, token });
    const session = { user: result.user || result, token };
    writeStorage(SESSION_KEY, session);
    return session.user;
  }

  await wait(250);
  const users = getDemoUsers();
  const nextUsers = users.map((candidate) =>
    candidate.id === user.id ? { ...candidate, ...updates } : candidate,
  );
  writeStorage(USERS_KEY, nextUsers);
  const updated = nextUsers.find((candidate) => candidate.id === user.id);
  const session = { user: publicUser(updated), token };
  writeStorage(SESSION_KEY, session);
  return session.user;
}

export function logout() {
  writeStorage(SESSION_KEY, null);
}
