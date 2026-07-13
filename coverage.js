import express from "express";
import * as ROSLIB from "roslib";
import { ros } from "../rosClient.js";

const router = express.Router();

function callTrigger(serviceName) {
  return new Promise((resolve, reject) => {
    const s = new ROSLIB.Service({ ros, name: serviceName, serviceType: "std_srvs/srv/Trigger" });
    s.callService(new ROSLIB.ServiceRequest({}),
      (r) => r.success ? resolve(r) : reject(new Error(r.message || "Service failed")),
      (err) => reject(new Error(err)));
  });
}

router.post("/commit-zone", async (req, res) => {
  try { const r = await callTrigger("/coverage/commit_zone"); res.json({ success: true, ...r }); }
  catch (e) { res.status(500).json({ success: false, message: e.message }); }
});

router.post("/clear", async (req, res) => {
  try { const r = await callTrigger("/coverage/clear"); res.json({ success: true, ...r }); }
  catch (e) { res.status(500).json({ success: false, message: e.message }); }
});

router.post("/generate-path", async (req, res) => {
  try { const r = await callTrigger("/coverage/generate_path"); res.json({ success: true, ...r }); }
  catch (e) { res.status(500).json({ success: false, message: e.message }); }
});

router.post("/pause", async (req, res) => {
  try { const r = await callTrigger("/coverage/pause"); res.json({ success: true, ...r }); }
  catch (e) { res.status(500).json({ success: false, message: e.message }); }
});

router.post("/resume", async (req, res) => {
  try { const r = await callTrigger("/coverage/resume"); res.json({ success: true, ...r }); }
  catch (e) { res.status(500).json({ success: false, message: e.message }); }
});

// Start coverage ACTION (returns immediately, feedback via ROS topics)
router.post("/start", (req, res) => {
  const client = new ROSLIB.ActionClient({
    ros,
    serverName: "/coverage/start",
    actionName: "cleaning_robot_interfaces/action/GenerateCoverage",
  });
  const goal = new ROSLIB.Goal({ actionClient: client, goalMessage: { start: true } });
  goal.send();
  res.json({ success: true, message: "Coverage action started. Subscribe to /coverage_progress for feedback." });
});

export default router;