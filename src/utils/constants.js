module.exports = {
  ROLES: { STUDENT: 'student', FACULTY: 'faculty', ADMIN: 'admin' },
  CLASS_STATUS: { SCHEDULED: 'scheduled', LIVE: 'live', ENDED: 'ended', CANCELLED: 'cancelled' },
  ASSIGNMENT_STATUS: { PENDING: 'pending', SUBMITTED: 'submitted', GRADED: 'graded', LATE: 'late' },
  USER_STATUS: { ACTIVE: 'active', INACTIVE: 'inactive', SUSPENDED: 'suspended' },
  NOTIFICATION_TYPES: { INFO: 'info', SUCCESS: 'success', WARNING: 'warning', ALERT: 'alert' },
  ATTENDANCE_THRESHOLD: 75,
  PLAGIARISM_THRESHOLD: { LOW: 10, MEDIUM: 20, HIGH: 30 },
  OTP_LENGTH: 6,
  PAGINATION: { DEFAULT_LIMIT: 10, MAX_LIMIT: 100 },
  UPLOAD_LIMITS: { PDF: 10 * 1024 * 1024, VIDEO: 500 * 1024 * 1024, IMAGE: 5 * 1024 * 1024 },
  ALLOWED_TYPES: {
    PDF: ['application/pdf'],
    VIDEO: ['video/mp4', 'video/webm'],
    IMAGE: ['image/jpeg', 'image/png', 'image/webp'],
    DOCUMENT: ['application/pdf', 'application/msword', 'application/vnd.openxmlformats-officedocument.wordprocessingml.document'],
  },
};
