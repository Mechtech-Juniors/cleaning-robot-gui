import express from "express";
import { spawn } from "child_process";
import path from "path";

const router = express.Router();
const processes = new Map(); // Track running ROS processes

const ROS_DISTRO = process.env.ROS_DISTRO || "humble";
const WS = process.env.WORKSPACE_PATH || "/home/gohar/cleaning_ws";
const MAPS_DIR = process.env.MAPS_DIR || `${WS}/maps`;

// Helper: run a ROS command in a new shell with ROS sourced
function runROSCommand(id, command) {
  if (processes.has(id)) {
    return { success: false, message: `${id} is already running` };
  }

  const fullCmd = `source /opt/ros/${ROS_DISTRO}/setup.bash && source ${WS}/install/setup.bash && ${command}`;
  const child = spawn("bash", ["-lc", fullCmd], { detached: false });

  child.stdout.on("data", (d) => console.log(`[${id}] ${d.toString().trim()}`));
  child.stderr.on("data", (d) => console.log(`[${id}!] ${d.toString().trim()}`));
  child.on("close", (code) => {
    console.log(`[${id}] exited with code ${code}`);
    processes.delete(id);
  });

  processes.set(id, child);
  return { success: true, pid: child.pid, id };
}

// ---- MASTER LAUNCH (one click starts everything) ----
router.post("/master", (req, res) => {
  const results = [];

  // 1. Simulation (Gazebo + RViz + robot)
  results.push(runROSCommand("simulation",
    "ros2 launch cleaning_robot_description simulation.launch.py"));

  res.json({ success: true, message: "Master launch initiated", results });
});

// ---- NAVIGATION (Live Map page) ----
router.post("/navigation", (req, res) => {
  const { mapName = "warehouse_map" } = req.body;
  const mapPath = path.join(MAPS_DIR, `${mapName}.yaml`);
  const result = runROSCommand("navigation",
    `ros2 launch cleaning_robot_navigation navigation.launch.py map:=${mapPath}`);
  res.json(result);
});

// ---- MAPPING (Settings page - opens RViz) ----
router.post("/mapping", (req, res) => {
  const result = runROSCommand("mapping",
    "ros2 launch slam_toolbox online_async_launch.py use_sim_time:=true");
  res.json(result);
});

// ---- COVERAGE NAVIGATION ----
router.post("/coverage", (req, res) => {
  const result = runROSCommand("coverage",
    "ros2 launch coverage_navigation coverage_navigation.launch.py");
  res.json(result);
});

// ---- RViz standalone ----
router.post("/rviz", (req, res) => {
  const result = runROSCommand("rviz", "rviz2");
  res.json(result);
});

// ---- Save current SLAM map ----
router.post("/save-map", (req, res) => {
  const { name = "warehouse_map" } = req.body;
  const savePath = path.join(MAPS_DIR, name);
  const cmd = `mkdir -p ${MAPS_DIR} && ros2 run nav2_map_server map_saver_cli -f ${savePath}`;

  const child = spawn("bash", ["-lc",
    `source /opt/ros/${ROS_DISTRO}/setup.bash && source ${WS}/install/setup.bash && ${cmd}`]);

  let output = "";
  child.stdout.on("data", (d) => output += d.toString());
  child.stderr.on("data", (d) => output += d.toString());
  child.on("close", (code) => {
    if (code === 0) res.json({ success: true, message: `Map "${name}" saved`, path: `${savePath}.yaml` });
    else res.status(500).json({ success: false, message: "Map save failed", output });
  });
});

// ---- STOP a specific process ----
router.post("/stop", (req, res) => {
  const { id } = req.body;
  const proc = processes.get(id);
  if (!proc) return res.status(404).json({ success: false, message: `${id} not running` });
  proc.kill("SIGINT");
  processes.delete(id);
  res.json({ success: true, message: `${id} stopped` });
});

// ---- STOP ALL ----
router.post("/stop-all", (req, res) => {
  const stopped = [];
  for (const [id, proc] of processes) {
    proc.kill("SIGINT");
    stopped.push(id);
  }
  processes.clear();
  res.json({ success: true, stopped });
});

// ---- STATUS: which processes are running ----
router.get("/status", (req, res) => {
  const running = Array.from(processes.keys());
  res.json({ running });
});

export default router;
