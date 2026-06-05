const multer = require('multer');
const path = require('path');
const AppError = require('../utils/errorHandler');
const { UPLOAD_LIMITS, ALLOWED_TYPES } = require('../utils/constants');

const storage = multer.diskStorage({
  destination: (req, file, cb) => cb(null, 'src/uploads/temp/'),
  filename: (req, file, cb) => {
    const unique = `${Date.now()}-${Math.round(Math.random() * 1e9)}`;
    cb(null, `${unique}${path.extname(file.originalname)}`);
  },
});

const fileFilter = (allowedMimes) => (req, file, cb) => {
  if (allowedMimes.includes(file.mimetype)) cb(null, true);
  else cb(new AppError(`File type ${file.mimetype} not allowed`, 400), false);
};

const uploadImage = multer({
  storage,
  limits: { fileSize: UPLOAD_LIMITS.IMAGE },
  fileFilter: fileFilter(ALLOWED_TYPES.IMAGE),
});

const uploadPDF = multer({
  storage,
  limits: { fileSize: UPLOAD_LIMITS.PDF },
  fileFilter: fileFilter(ALLOWED_TYPES.PDF),
});

const uploadVideo = multer({
  storage,
  limits: { fileSize: UPLOAD_LIMITS.VIDEO },
  fileFilter: fileFilter(ALLOWED_TYPES.VIDEO),
});

const uploadDocument = multer({
  storage,
  limits: { fileSize: UPLOAD_LIMITS.PDF },
  fileFilter: fileFilter(ALLOWED_TYPES.DOCUMENT),
});

const uploadAny = multer({ storage, limits: { fileSize: UPLOAD_LIMITS.VIDEO } });

module.exports = { uploadImage, uploadPDF, uploadVideo, uploadDocument, uploadAny };
