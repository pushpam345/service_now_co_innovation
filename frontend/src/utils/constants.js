export const CONCERN_CATEGORIES = [
  'Academic',
  'Financial',
  'Wellbeing',
  'Housing',
  'Physical health',
  'Accessibility',
  'Grievance',
  'Career',
  'International student support',
  'Peer support',
  'General',
];

export const TICKET_STATUSES = [
  'OPEN',
  'ASSIGNED',
  'IN_PROGRESS',
  'WAITING_FOR_STUDENT',
  'RESOLVED',
  'CLOSED',
  'REOPENED',
];

export const PRIORITIES = ['LOW', 'MEDIUM', 'HIGH', 'URGENT'];

export const STATUS_LABELS = {
  OPEN: 'Open',
  ASSIGNED: 'Assigned',
  IN_PROGRESS: 'In progress',
  WAITING_FOR_STUDENT: 'Awaiting your response',
  RESOLVED: 'Resolved',
  CLOSED: 'Closed',
  REOPENED: 'Reopened',
};

export const CATEGORY_META = {
  Academic: { icon: 'book', color: 'sage' },
  Financial: { icon: 'wallet', color: 'gold' },
  Wellbeing: { icon: 'heart', color: 'rose' },
  Housing: { icon: 'home', color: 'blue' },
  'Physical health': { icon: 'activity', color: 'rose' },
  Accessibility: { icon: 'accessibility', color: 'blue' },
  Grievance: { icon: 'message', color: 'gold' },
  Career: { icon: 'briefcase', color: 'sage' },
  'International student support': { icon: 'globe', color: 'blue' },
  'Peer support': { icon: 'users', color: 'sage' },
  General: { icon: 'circle-help', color: 'slate' },
};

export const DEMO_CREDENTIALS = {
  email: 'student@unicare.edu',
  password: 'Student@123',
};

export const DEMO_STAFF_CREDENTIALS = {
  email: 'staff@unicare.edu',
  password: 'Staff@123',
};

export const DEMO_ADMIN_CREDENTIALS = {
  email: 'admin@unicare.edu',
  password: 'Admin@123',
};
