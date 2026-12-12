export function normalizeRole(role) {
  return String(role || '').trim().toUpperCase();
}

export function homeForRole(role) {
  switch (normalizeRole(role)) {
    case 'STAFF':
      return '/staff/dashboard';
    case 'ADMIN':
      return '/admin/dashboard';
    case 'STUDENT':
    default:
      return '/app/dashboard';
  }
}
