import multer from "multer";

const MAX_SIZE = 4 * 1024 * 1024; 
const ALLOWED_TYPES = ["image/jpeg", "image/png"];

const upload = multer({
  storage: multer.memoryStorage(),
  limits: {
    fileSize: MAX_SIZE,
  },
});

export function receiveImage(req, res, next) {
    console.log("[MULTER] Request received");
  upload.single("image")(req, res, (err) => {
    console.log("[MULTER] Processing finished");
    if (err instanceof multer.MulterError) {
      const message =
        err.code === "LIMIT_FILE_SIZE"
          ? "The image is too large. Maximum size is 4 MB."
          : 'Could not read the image. Send one file in the field "image".';

      return res.status(400).json({ error: message });
    }

    if (err) {
      return res.status(400).json({
        error: "Could not read the uploaded file.",
      });
    }

    if (!req.file) {
      return res.status(400).json({
        error: 'Missing image. Send a file in the field "image".',
      });
    }

    if (!ALLOWED_TYPES.includes(req.file.mimetype)) {
      return res.status(400).json({
        error: "Only JPEG and PNG images are supported.",
      });
    }

    next();
  });
}
