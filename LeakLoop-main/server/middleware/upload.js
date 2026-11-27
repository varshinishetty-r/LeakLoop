const multer = require('multer');
const path = require('path');
const fs = require('fs');

const uploadsDir = path.join(__dirname, '../uploads');
if (!fs.existsSync(uploadsDir)) {
  fs.mkdirSync(uploadsDir, { recursive: true });
}

const storage = multer.diskStorage({
  destination: function (req, file, cb) {
    cb(null, uploadsDir);
  },
  filename: function (req, file, cb) {
    let ext = path.extname(file.originalname).toLowerCase();
    if (!ext) {
      if (file.mimetype === 'image/png') ext = '.png';
      else if (file.mimetype === 'image/webp') ext = '.webp';
      else ext = '.jpg';
    }
    const uniqueSuffix = Date.now() + '-' + Math.round(Math.random() * 1e9);
    cb(null, 'leak-' + uniqueSuffix + ext);
  }
});

const fileFilter = (req, file, cb) => {
  // Broad image support for phone cameras (including iOS HEIC, Android WEBP, standard JPEG/PNG)
  if (file.mimetype && file.mimetype.startsWith('image/')) {
    return cb(null, true);
  }

  const allowedExts = /\.(jpg|jpeg|png|webp|gif|heic|heif)$/i;
  if (file.originalname && allowedExts.test(file.originalname)) {
    return cb(null, true);
  }

  cb(new Error('Please upload an image file (JPEG, PNG, WEBP, HEIC).'));
};

const upload = multer({
  storage,
  limits: { fileSize: 30 * 1024 * 1024 }, // 30 MB for modern smartphone cameras
  fileFilter
});

/**
 * Middleware wrapper to safely catch Multer errors (e.g. file size limit)
 */
function handlePhotoUpload(fieldName = 'photo') {
  const single = upload.single(fieldName);
  return (req, res, next) => {
    single(req, res, (err) => {
      if (err instanceof multer.MulterError) {
        if (err.code === 'LIMIT_FILE_SIZE') {
          return res.status(400).json({ error: 'Photo is too large. Maximum size is 30MB.' });
        }
        return res.status(400).json({ error: `Upload error: ${err.message}` });
      } else if (err) {
        return res.status(400).json({ error: err.message || 'Invalid photo file.' });
      }
      next();
    });
  };
}

module.exports = {
  upload,
  handlePhotoUpload
};
