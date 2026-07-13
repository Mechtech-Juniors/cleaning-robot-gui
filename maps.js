import express from "express";
import fs from "fs";
import path from "path";
import os from "os";

const router = express.Router();
const MAPS_DIR = process.env.MAPS_DIR || "/home/gohar/cleaning_ws/maps";

// GET /api/maps - list all saved maps
router.get("/", (req, res) => {
  try {
    if (!fs.existsSync(MAPS_DIR)) return res.json({ maps: [] });
    
    const files = fs.readdirSync(MAPS_DIR);
    const maps = files
      .filter(f => f.endsWith(".yaml"))
      .map(f => {
        const name = f.replace(".yaml", "");
        const pgmPath = path.join(MAPS_DIR, `${name}.pgm`);
        const stat = fs.statSync(path.join(MAPS_DIR, f));
        return {
          name,
          yamlFile: f,
          pgmFile: `${name}.pgm`,
          exists: fs.existsSync(pgmPath),
          savedAt: stat.mtime,
          size: stat.size,
        };
      });
    res.json({ maps });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

router.delete("/:name", (req, res) => {
  const { name } = req.params;
  ["yaml", "pgm"].forEach(ext => {
    const f = path.join(MAPS_DIR, `${name}.${ext}`);
    if (fs.existsSync(f)) fs.unlinkSync(f);
  });
  res.json({ success: true });
});

// GET /api/maps/:name/image - serve pgm as image
router.get("/:name/image", (req, res) => {
  const pgmPath = path.join(MAPS_DIR, `${req.params.name}.pgm`);
  if (!fs.existsSync(pgmPath)) return res.status(404).send("Not found");
  res.sendFile(pgmPath);
});

export default router;