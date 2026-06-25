import express from "express";
import path from "path";
import fs from "fs";
import crypto from "crypto";
import multer from "multer";
import { fileURLToPath } from "url";
import { createServer as createViteServer } from "vite";
import ExifReader from "exifreader";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();
const PORT = 3000;

// Set up directories for local storage persistence
const DATA_DIR = path.join(process.cwd(), "data");
const UPLOADS_DIR = path.join(DATA_DIR, "uploads");
const THUMBNAILS_DIR = path.join(DATA_DIR, "thumbnails");
const DB_FILE = path.join(DATA_DIR, "db.json");

// Create directories if they do not exist
if (!fs.existsSync(DATA_DIR)) fs.mkdirSync(DATA_DIR, { recursive: true });
if (!fs.existsSync(UPLOADS_DIR)) fs.mkdirSync(UPLOADS_DIR, { recursive: true });
if (!fs.existsSync(THUMBNAILS_DIR)) fs.mkdirSync(THUMBNAILS_DIR, { recursive: true });
if (!fs.existsSync(DB_FILE)) {
  fs.writeFileSync(DB_FILE, JSON.stringify({ users: [], photos: [], folders: [], sessions: [] }, null, 2));
}

// Read database
function readDB() {
  try {
    const data = fs.readFileSync(DB_FILE, "utf-8");
    const parsed = JSON.parse(data);
    if (!parsed.users) parsed.users = [];
    if (!parsed.photos) parsed.photos = [];
    if (!parsed.folders) parsed.folders = [];
    if (!parsed.sessions) parsed.sessions = [];
    return parsed;
  } catch (e) {
    return { users: [], photos: [], folders: [], sessions: [] };
  }
}

// Write database
function writeDB(data: any) {
  fs.writeFileSync(DB_FILE, JSON.stringify(data, null, 2));
}

// Helper: Hash password with SHA-256
function hashPassword(password: string): string {
  return crypto.createHash("sha256").update(password).digest("hex");
}

// Helper: Extract complete EXIF metadata
function extractExif(filePath: string) {
  try {
    const buffer = fs.readFileSync(filePath);
    const tags = ExifReader.load(buffer);
    
    const getTag = (name: string): string | null => {
      const tag = tags[name];
      if (!tag) return null;
      if (Array.isArray(tag)) {
        return tag.map((t: any) => t.description).join(", ");
      }
      return tag.description || null;
    };

    // Calculate shutter speed in human-readable fraction if needed
    let exposureTime = getTag("ExposureTime");
    
    return {
      make: getTag("Make"),
      model: getTag("Model"),
      dateTime: getTag("DateTimeOriginal") || getTag("DateTime") || getTag("CreateDate"),
      focalLength: getTag("FocalLength") || getTag("FocalLengthIn35mmFilm"),
      exposureTime: exposureTime,
      fNumber: getTag("FNumber") || getTag("ApertureValue"),
      iso: getTag("ISOSpeedRatings") || getTag("ISO") || getTag("PhotographicSensitivity"),
      lensModel: getTag("LensModel") || getTag("LensInfo"),
      software: getTag("Software"),
      latitude: tags["GPSLatitude"] ? getTag("GPSLatitude") : null,
      longitude: tags["GPSLongitude"] ? getTag("GPSLongitude") : null,
    };
  } catch (err) {
    console.warn("Exif extraction skipped/failed (possibly unsupported image type or no EXIF):", err);
    return null;
  }
}

// Configure multer for file uploads
const storage = multer.diskStorage({
  destination: (req, file, cb) => {
    if (file.fieldname === "original") {
      cb(null, UPLOADS_DIR);
    } else if (file.fieldname === "thumbnail") {
      cb(null, THUMBNAILS_DIR);
    } else {
      cb(new Error("Invalid field name"), "");
    }
  },
  filename: (req, file, cb) => {
    const uniqueSuffix = Date.now() + "-" + Math.round(Math.random() * 1e9);
    const ext = path.extname(file.originalname);
    cb(null, file.fieldname + "-" + uniqueSuffix + ext);
  },
});
const upload = multer({ storage });

// Express parsing middleware
app.use(express.json());

// Authentication Middleware
const requireAuth = (req: any, res: any, next: any) => {
  const token = req.query.token || (req.headers.authorization && req.headers.authorization.split(" ")[1]);
  if (!token) {
    return res.status(401).json({ error: "Unauthorized" });
  }

  const db = readDB();
  const session = db.sessions.find((s: any) => s.token === token);
  if (!session) {
    return res.status(401).json({ error: "Unauthorized" });
  }

  // Session expiry check (30 days)
  if (new Date(session.expiresAt) < new Date()) {
    // Remove expired session
    db.sessions = db.sessions.filter((s: any) => s.token !== token);
    writeDB(db);
    return res.status(401).json({ error: "Session expired" });
  }

  req.user = session.username;
  next();
};

// --- AUTHENTICATION ENDPOINTS ---

app.get("/api/auth/setup-status", (req, res) => {
  const db = readDB();
  const initialized = db.users && db.users.length > 0;
  res.json({ initialized });
});

app.post("/api/auth/register", (req, res) => {
  const { username, password } = req.body;
  if (!username || !password) {
    return res.status(400).json({ error: "Username and password are required" });
  }

  const db = readDB();
  if (db.users && db.users.length > 0) {
    return res.status(400).json({ error: "System already initialized" });
  }

  const newUser = {
    username: username.trim(),
    passwordHash: hashPassword(password),
    createdAt: new Date().toISOString(),
  };

  db.users.push(newUser);
  writeDB(db);

  res.json({ success: true, message: "Administrator account created successfully." });
});

app.post("/api/auth/login", (req, res) => {
  const { username, password } = req.body;
  if (!username || !password) {
    return res.status(400).json({ error: "Username and password are required" });
  }

  const db = readDB();
  const user = db.users.find((u: any) => u.username.toLowerCase() === username.trim().toLowerCase());
  if (!user || user.passwordHash !== hashPassword(password)) {
    return res.status(401).json({ error: "Invalid username or password" });
  }

  const token = crypto.randomBytes(32).toString("hex");
  const expiresAt = new Date();
  expiresAt.setDate(expiresAt.getDate() + 30);

  db.sessions.push({
    token,
    username: user.username,
    expiresAt: expiresAt.toISOString(),
  });
  writeDB(db);

  res.json({ token, username: user.username });
});

app.post("/api/auth/logout", requireAuth, (req: any, res) => {
  const token = req.query.token || (req.headers.authorization && req.headers.authorization.split(" ")[1]);
  const db = readDB();
  db.sessions = db.sessions.filter((s: any) => s.token !== token);
  writeDB(db);
  res.json({ success: true });
});

app.get("/api/auth/me", requireAuth, (req: any, res) => {
  res.json({ username: req.user });
});

// --- FOLDER MANAGEMENT ENDPOINTS ---

// List all folders
app.get("/api/folders", requireAuth, (req, res) => {
  const db = readDB();
  res.json({ folders: db.folders || [] });
});

// Create folder
app.post("/api/folders", requireAuth, (req, res) => {
  const { name } = req.body;
  if (!name || !name.trim()) {
    return res.status(400).json({ error: "Folder name is required" });
  }

  const db = readDB();
  const folderId = crypto.randomUUID();
  const newFolder = {
    id: folderId,
    name: name.trim(),
    createdAt: new Date().toISOString(),
  };

  db.folders.push(newFolder);
  writeDB(db);

  res.json({ success: true, folder: newFolder });
});

// Rename folder
app.put("/api/folders/:id", requireAuth, (req, res) => {
  const { name } = req.body;
  if (!name || !name.trim()) {
    return res.status(400).json({ error: "Folder name is required" });
  }

  const db = readDB();
  const folder = db.folders.find((f: any) => f.id === req.params.id);
  if (!folder) {
    return res.status(404).json({ error: "Folder not found" });
  }

  folder.name = name.trim();
  writeDB(db);

  res.json({ success: true, folder });
});

// Delete folder (Photos within are returned to root folder, i.e., folderId = null)
app.delete("/api/folders/:id", requireAuth, (req, res) => {
  const db = readDB();
  const folderIndex = db.folders.findIndex((f: any) => f.id === req.params.id);
  if (folderIndex === -1) {
    return res.status(404).json({ error: "Folder not found" });
  }

  // Remove the folder metadata
  db.folders.splice(folderIndex, 1);

  // Safely fallback matching photos back to Root (null)
  db.photos = db.photos.map((p: any) => {
    if (p.folderId === req.params.id) {
      return { ...p, folderId: null };
    }
    return p;
  });

  writeDB(db);
  res.json({ success: true, message: "Folder deleted successfully. Contents moved to root." });
});

// Move photos in batch
app.post("/api/photos/move", requireAuth, (req, res) => {
  const { photoIds, folderId } = req.body;
  if (!Array.isArray(photoIds)) {
    return res.status(400).json({ error: "photoIds must be an array" });
  }

  const db = readDB();
  
  // Verify folderId is valid if specified
  if (folderId) {
    const folderExists = db.folders.some((f: any) => f.id === folderId);
    if (!folderExists) {
      return res.status(400).json({ error: "Destination folder does not exist" });
    }
  }

  // Update photo records
  db.photos = db.photos.map((p: any) => {
    if (photoIds.includes(p.id)) {
      return { ...p, folderId: folderId || null };
    }
    return p;
  });

  writeDB(db);
  res.json({ success: true, message: `Successfully moved ${photoIds.length} photos.` });
});


// --- PHOTO MANAGEMENT ENDPOINTS ---

// Get list of all photos
app.get("/api/photos", requireAuth, (req, res) => {
  const db = readDB();
  const photos = [...db.photos].sort((a: any, b: any) => {
    return new Date(b.uploadTime).getTime() - new Date(a.uploadTime).getTime();
  });
  res.json({ photos });
});

// Single Photo Upload (Support direct folder setting)
app.post(
  "/api/photos/upload",
  requireAuth,
  upload.fields([
    { name: "original", maxCount: 1 },
    { name: "thumbnail", maxCount: 1 },
  ]),
  (req: any, res) => {
    try {
      const files = req.files as { [fieldname: string]: Express.Multer.File[] };
      if (!files || !files.original || !files.original[0] || !files.thumbnail || !files.thumbnail[0]) {
        return res.status(400).json({ error: "Missing required files (original or thumbnail)" });
      }

      const originalFile = files.original[0];
      const thumbnailFile = files.thumbnail[0];
      const photoName = req.body.name || originalFile.originalname;
      const folderId = req.body.folderId || null; // Support direct upload into folder

      const originalPath = path.join(UPLOADS_DIR, originalFile.filename);
      
      // Extract EXIF data from original image
      const exifData = extractExif(originalPath);

      const db = readDB();
      const photoId = crypto.randomUUID();

      const newPhoto = {
        id: photoId,
        name: photoName,
        size: originalFile.size,
        type: originalFile.mimetype,
        originalFilename: originalFile.filename,
        thumbnailFilename: thumbnailFile.filename,
        uploadTime: new Date().toISOString(),
        folderId: folderId, // Assign to folder
        exif: exifData, // Inject extracted metadata
      };

      db.photos.push(newPhoto);
      writeDB(db);

      res.json({ success: true, photo: newPhoto });
    } catch (e: any) {
      console.error("Upload error:", e);
      res.status(500).json({ error: e.message });
    }
  }
);

// Serve original image file
app.get("/api/photos/:id/original", (req, res) => {
  const token = req.query.token || (req.headers.authorization && req.headers.authorization.split(" ")[1]);
  if (!token) {
    return res.status(401).send("Unauthorized");
  }

  const db = readDB();
  const session = db.sessions.find((s: any) => s.token === token);
  if (!session || new Date(session.expiresAt) < new Date()) {
    return res.status(401).send("Unauthorized");
  }

  const photo = db.photos.find((p: any) => p.id === req.params.id);
  if (!photo) {
    return res.status(404).send("Photo not found");
  }

  const filePath = path.join(UPLOADS_DIR, photo.originalFilename);
  if (!fs.existsSync(filePath)) {
    return res.status(404).send("File not found on disk");
  }

  if (req.query.download === "true") {
    res.setHeader("Content-Disposition", `attachment; filename="${encodeURIComponent(photo.name)}"`);
  } else {
    res.setHeader("Content-Disposition", `inline; filename="${encodeURIComponent(photo.name)}"`);
  }
  res.setHeader("Content-Type", photo.type || "image/jpeg");
  res.sendFile(filePath);
});

// Serve thumbnail image file
app.get("/api/photos/:id/thumbnail", (req, res) => {
  const token = req.query.token || (req.headers.authorization && req.headers.authorization.split(" ")[1]);
  if (!token) {
    return res.status(401).send("Unauthorized");
  }

  const db = readDB();
  const session = db.sessions.find((s: any) => s.token === token);
  if (!session || new Date(session.expiresAt) < new Date()) {
    return res.status(401).send("Unauthorized");
  }

  const photo = db.photos.find((p: any) => p.id === req.params.id);
  if (!photo) {
    return res.status(404).send("Photo not found");
  }

  const filePath = path.join(THUMBNAILS_DIR, photo.thumbnailFilename);
  if (!fs.existsSync(filePath)) {
    const origFilePath = path.join(UPLOADS_DIR, photo.originalFilename);
    if (fs.existsSync(origFilePath)) {
      res.setHeader("Content-Type", photo.type || "image/jpeg");
      return res.sendFile(origFilePath);
    }
    return res.status(404).send("Thumbnail not found");
  }

  res.setHeader("Content-Type", "image/jpeg");
  res.sendFile(filePath);
});

// Delete single photo
app.delete("/api/photos/:id", requireAuth, (req, res) => {
  const db = readDB();
  const photoIndex = db.photos.findIndex((p: any) => p.id === req.params.id);
  if (photoIndex === -1) {
    return res.status(404).json({ error: "Photo not found" });
  }

  const photo = db.photos[photoIndex];
  const origPath = path.join(UPLOADS_DIR, photo.originalFilename);
  const thumbPath = path.join(THUMBNAILS_DIR, photo.thumbnailFilename);

  try {
    if (fs.existsSync(origPath)) fs.unlinkSync(origPath);
    if (fs.existsSync(thumbPath)) fs.unlinkSync(thumbPath);
  } catch (err) {
    console.error("Error deleting physical files:", err);
  }

  db.photos.splice(photoIndex, 1);
  writeDB(db);

  res.json({ success: true, message: "Photo deleted successfully" });
});

// --- VITE RUNTIME AND FRONTEND MIDDLEWARE ---

async function startServer() {
  if (process.env.NODE_ENV !== "production") {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: "spa",
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.join(process.cwd(), "dist");
    app.use(express.static(distPath));
    app.get("*", (req, res) => {
      res.sendFile(path.join(distPath, "index.html"));
    });
  }

  app.listen(PORT, "0.0.0.0", () => {
    console.log(`Server running on http://0.0.0.0:${PORT} (Production: ${process.env.NODE_ENV === "production"})`);
  });
}

startServer().catch((e) => {
  console.error("Failed to start server:", e);
});
