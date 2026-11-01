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
          ? "Bilden är för stor. Maxstorlek är 4 MB."
          : 'Kunde inte läsa bilden. Skicka en fil i fältet "image".';

      return res.status(400).json({ error: message });
    }

    if (err) {
      return res.status(400).json({
        error: "Kunde inte läsa den uppladdade filen.",
      });
    }

    if (!req.file) {
      return res.status(400).json({
        error: 'Ingen bild skickad. Skicka en fil i fältet "image".',
      });
    }

    if (!ALLOWED_TYPES.includes(req.file.mimetype)) {
      return res.status(400).json({
        error: "Endast JPEG- och PNG-bilder stöds.",
      });
    }

    next();
  });
}
