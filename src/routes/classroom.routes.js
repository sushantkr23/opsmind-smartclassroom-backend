const express = require('express');
const router  = express.Router();
const { protect }  = require('../middlewares/auth.middleware');
const { authorize } = require('../middlewares/role.middleware');
const { validate }  = require('../middlewares/validation.middleware');
const { validateClassroom } = require('../utils/validators');
const { uploadAny } = require('../middlewares/upload.middleware');
const {
  getClasses, getClassById, createClassroom, updateClassroom, deleteClassroom,
  startClassroom, endClassroom, joinClassroom, leaveClassroom,
  getAttendance, markAttendance, uploadMaterial, getMaterials, getLiveParticipants, getMeta,
} = require('../controllers/classroom/createClassroom.controller');

router.use(protect);

// Meta (semester/section constants for frontend dropdowns)
router.get('/meta', getMeta);

router.get('/classes', getClasses);
// Faculty creates regular class | Admin creates meeting class
router.post('/classes', authorize('faculty', 'admin'), validateClassroom, validate, createClassroom);
router.get('/classes/:id', getClassById);
router.put('/classes/:id', authorize('faculty', 'admin'), updateClassroom);
router.delete('/classes/:id', authorize('faculty', 'admin'), deleteClassroom);

// Start/End - faculty owns their class, admin can start/end any (including meeting)
router.post('/classes/:id/start', authorize('faculty', 'admin'), startClassroom);
router.post('/classes/:id/end',   authorize('faculty', 'admin'), endClassroom);

// Join/Leave - all roles, but strict access control inside controller
router.post('/classes/:id/join',  joinClassroom);
router.post('/classes/:id/leave', leaveClassroom);

router.get('/classes/:id/attendance',  getAttendance);
router.post('/classes/:id/attendance', authorize('faculty', 'admin'), markAttendance);
router.post('/classes/:id/materials',  authorize('faculty', 'admin'), uploadAny.single('file'), uploadMaterial);
router.get('/classes/:id/materials',   getMaterials);
router.get('/classes/:id/participants', getLiveParticipants);

module.exports = router;
