import * as ROSLIB from "roslib";

const ROS_URL = process.env.ROS_URL || "ws://localhost:9090";

export const ros = new ROSLIB.Ros({ url: ROS_URL });
export let rosConnected = false;

ros.on("connection", () => {
  rosConnected = true;
  console.log(`✅ Connected to ROS: ${ROS_URL}`);
});
ros.on("error", (e) => {
  rosConnected = false;
  console.log("⚠️ ROS error:", e.message || e);
});
ros.on("close", () => {
  rosConnected = false;
  console.log("❌ ROS closed. Retry in 3s...");
  setTimeout(() => ros.connect(ROS_URL), 3000);
});

export function isRosConnected() { return rosConnected; }