const express = require('express');
const router = express.Router();
const { protect } = require('../middlewares/auth.middleware');
const { authorize } = require('../middlewares/role.middleware');
const { uploadVideo } = require('../middlewares/upload.middleware');
const {
  getRecordings, getRecordingById, startRecording, stopRecording,
  deleteRecording, getTranscript, getAINotes, downloadRecording,
} = require('../controllers/recordings/uploadRecording.controller');

router.use(protect);

router.get('/', getRecordings);
router.post('/start/:classId', authorize('faculty'), startRecording);
router.post('/stop/:classId', authorize('faculty'), uploadVideo.single('video'), stopRecording);
router.get('/:id', getRecordingById);
router.delete('/:id', authorize('faculty', 'admin'), deleteRecording);
router.get('/:id/transcript', getTranscript);
router.get('/:id/ai-notes', getAINotes);
router.get('/:id/download', downloadRecording);

module.exports = router;
