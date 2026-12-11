import multer from 'multer';
import { env } from '../config/env.js';
import { HttpError } from '../utils/httpError.js';

/** Multipart field "image": kept in memory, then streamed to cloud storage (never written to disk). */
export const uploadMenuImage = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: env.upload.maxBytes, files: 1 },
  fileFilter: (req, file, cb) => {
    if (env.upload.mimeTypes.includes(file.mimetype)) return cb(null, true);
    cb(new HttpError(400, `${file.originalname} is not supported. Choose a PNG or JPG image up to 10 MB.`));
  },
}).single('image');

/** Magic-byte check, so a renamed file can't masquerade as an image. */
export function verifyImageFile(req, res, next) {
  const buf = req.file?.buffer;
  if (!buf) return next(new HttpError(400, 'Choose a PNG or JPG image to upload.'));
  const png = buf[0] === 0x89 && buf[1] === 0x50 && buf[2] === 0x4e && buf[3] === 0x47;
  const jpg = buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff;
  const webp = buf.toString('ascii', 0, 4) === 'RIFF' && buf.toString('ascii', 8, 12) === 'WEBP';
  if (buf.length < 12 || !(png || jpg || webp)) {
    return next(new HttpError(400, `${req.file.originalname} is not a valid image. Choose a PNG or JPG image up to 10 MB.`));
  }
  next();
}
