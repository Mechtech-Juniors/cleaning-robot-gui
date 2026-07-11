import express from "express";
import cors from "cors";
import dotenv from "dotenv";
import * as ROSLIB from "roslib";
import launchRoutes from "./routes/launch.js";
import mapsRoutes from "./routes/maps.js";
import zonesRoutes from "./routes/zones.js";
import coverageRoutes from "./routes/coverage.js";
import teleopRoutes from "./routes/teleop.js";

dotenv.config();

const app = express();
const PORT = process.env.PORT || 5000;
const ROS_URL = process.env.ROS_URL || "ws://localhost:9090";

app.use(cors());
app.use(express.json());

export const ros = new ROSLIB.Ros({ url: ROS_URL });
let rosConnected = false;

ros.on("connection", () => { rosConnected = true; console.log(`✅ Connected to ROS: ${ROS_URL}`); });
ros.on("error", (e) => { rosConnected = false; console.log("⚠️ ROS error:", e.message || e); });
ros.on("close", () => { rosConnected = false; console.log("❌ ROS closed. Retry in 3s..."); setTimeout(() => ros.connect(ROS_URL), 3000); });

app.get("/api/ros/robot-status", (req, res) => {
  res.json({ backendOnline: true, rosConnected, rosUrl: ROS_URL });
});

app.use("/api/launch", launchRoutes);
app.use("/api/maps", mapsRoutes);
app.use("/api/zones", zonesRoutes);
app.use("/api/coverage", coverageRoutes);
app.use("/api/teleop", teleopRoutes);

app.listen(PORT, "0.0.0.0", () => {
  console.log(`🚀 Backend running at http://0.0.0.0:${PORT}`);
});