import express from "express";
import fs from "fs";

const router = express.Router();
const ZONES_FILE = process.env.ZONES_FILE || "/home/gohar/cleaning_ws/zones.json";

function readZones() {
  if (!fs.existsSync(ZONES_FILE)) return [];
  return JSON.parse(fs.readFileSync(ZONES_FILE, "utf-8"));
}
function writeZones(zones) {
  fs.writeFileSync(ZONES_FILE, JSON.stringify(zones, null, 2));
}

router.get("/", (req, res) => res.json({ zones: readZones() }));

router.post("/", (req, res) => {
  const { name, points, mapName } = req.body; // points = [{x,y}, ...]
  if (!name || !points) return res.status(400).json({ error: "name and points required" });

  const zones = readZones();
  const idx = zones.findIndex(z => z.name === name);
  const entry = { name, points, mapName, savedAt: new Date().toISOString() };
  if (idx >= 0) zones[idx] = entry; else zones.push(entry);
  writeZones(zones);
  res.json({ success: true, zone: entry });
});

router.delete("/:name", (req, res) => {
  const zones = readZones().filter(z => z.name !== req.params.name);
  writeZones(zones);
  res.json({ success: true });
});

router.delete("/", (req, res) => {
  writeZones([]);
  res.json({ success: true, message: "All zones cleared" });
});

export default router;