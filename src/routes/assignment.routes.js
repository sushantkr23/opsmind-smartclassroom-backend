const express = require('express');
const router = express.Router();
const { protect } = require('../middlewares/auth.middleware');
const { authorize } = require('../middlewares/role.middleware');
const { validate } = require('../middlewares/validation.middleware');
const { validateAssignment } = require('../utils/validators');
const { uploadDocument, uploadAny } = require('../middlewares/upload.middleware');
const {
  getAssignments, getAssignmentById, createAssignment, updateAssignment, deleteAssignment,
  submitAssignment, getSubmissions, gradeSubmission, checkSubmissionPlagiarism,
} = require('../controllers/assignments/uploadAssignment.controller');

router.use(protect);

router.get('/', getAssignments);
router.post('/', authorize('faculty', 'admin'), uploadAny.array('files', 5), validateAssignment, validate, createAssignment);
router.get('/:id', getAssignmentById);
router.put('/:id', authorize('faculty', 'admin'), updateAssignment);
router.delete('/:id', authorize('faculty', 'admin'), deleteAssignment);
router.post('/:id/submit', authorize('student'), uploadDocument.single('file'), submitAssignment);
router.get('/:id/submissions', authorize('faculty', 'admin'), getSubmissions);
router.put('/:assignmentId/submissions/:submissionId/grade', authorize('faculty', 'admin'), gradeSubmission);
router.post('/submissions/:submissionId/plagiarism', authorize('faculty', 'admin'), checkSubmissionPlagiarism);

module.exports = router;
