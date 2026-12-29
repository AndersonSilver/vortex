import { Router } from "express";
import multer from "multer";
import path from "path";
import { requireAuth, requireRole } from "../../middleware/auth";
import { asyncHandler, HttpError } from "../../utils/async-handler";
import { uploadPersonalizationFont, uploadProductImage, uploadProductVideo } from "../../config/storage";

export const mediaRouter = Router();
mediaRouter.use(requireAuth, requireRole("admin"));

const imageUpload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 10 * 1024 * 1024 },
  fileFilter: (_req, file, cb) => {
    if (!file.mimetype.startsWith("image/")) {
      cb(new HttpError(400, "Envie um arquivo de imagem válido."));
      return;
    }
    cb(null, true);
  },
});

const videoUpload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 100 * 1024 * 1024 },
  fileFilter: (_req, file, cb) => {
    if (!file.mimetype.startsWith("video/")) {
      cb(new HttpError(400, "Envie um arquivo de vídeo válido."));
      return;
    }
    cb(null, true);
  },
});

mediaRouter.post(
  "/products/image",
  imageUpload.single("file"),
  asyncHandler(async (req, res) => {
    if (!req.file) throw new HttpError(400, "Envie um arquivo de imagem.");
    const url = await uploadProductImage(req.file.buffer, req.file.originalname, req.file.mimetype);
    res.status(201).json({ url });
  }),
);

mediaRouter.post(
  "/products/video",
  videoUpload.single("file"),
  asyncHandler(async (req, res) => {
    if (!req.file) throw new HttpError(400, "Envie um arquivo de vídeo.");
    const url = await uploadProductVideo(req.file.buffer, req.file.originalname, req.file.mimetype);
    res.status(201).json({ url });
  }),
);

// Fonte do personalizador. Só TTF e OTF: é o que a prévia 3D do site sabe ler.
const FONT_EXTENSIONS = new Set([".ttf", ".otf"]);

const fontUpload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 3 * 1024 * 1024 },
  fileFilter: (_req, file, cb) => {
    if (!FONT_EXTENSIONS.has(path.extname(file.originalname).toLowerCase())) {
      cb(new HttpError(400, "Envie a fonte em TTF ou OTF."));
      return;
    }
    cb(null, true);
  },
});

mediaRouter.post(
  "/personalization/font",
  fontUpload.single("file"),
  asyncHandler(async (req, res) => {
    if (!req.file) throw new HttpError(400, "Envie o arquivo da fonte.");
    const url = await uploadPersonalizationFont(req.file.buffer, req.file.originalname);
    res.status(201).json({ url });
  }),
);
