const express = require('express');
const router = express.Router();
const { protect } = require('../middlewares/auth.middleware');
const { authorize } = require('../middlewares/role.middleware');
const {
  getStudentAnalytics, getFacultyAnalytics, getUniversityAnalytics,
  getDepartmentAnalytics, getAttendanceReport, getEngagementReport,
  getPerformanceReport, exportReport,
} = require('../controllers/analytics/attendanceAnalytics.controller');

router.use(protect);

router.get('/student/:studentId', getStudentAnalytics);
router.get('/faculty/:facultyId', authorize('faculty', 'admin'), getFacultyAnalytics);
router.get('/university', authorize('admin'), getUniversityAnalytics);
router.get('/department/:deptId', authorize('admin', 'faculty'), getDepartmentAnalytics);
router.get('/attendance', getAttendanceReport);
router.get('/engagement/:classId', getEngagementReport);
router.get('/performance', getPerformanceReport);
router.get('/export/:type', authorize('admin', 'faculty'), exportReport);

module.exports = router;
