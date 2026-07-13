import express from "express";
import * as ROSLIB from "roslib";
import { ros } from "../rosClient.js";

const router = express.Router();

const cmdVel = new ROSLIB.Topic({ ros, name: "/cmd_vel", messageType: "geometry_msgs/msg/Twist" });

// POST /api/teleop/move  { key: 'w'|'a'|'s'|'d'|'x' }
router.post("/move", (req, res) => {
  const { key, linearSpeed = 0.3, angularSpeed = 0.5 } = req.body;
  let linear = 0, angular = 0;

  switch (key?.toLowerCase()) {
    case "w": case "arrowup":    linear =  linearSpeed;  break;
    case "s": case "arrowdown":  linear = -linearSpeed;  break;
    case "a": case "arrowleft":  angular =  angularSpeed; break;
    case "d": case "arrowright": angular = -angularSpeed; break;
    case "x": case " ":          linear = 0; angular = 0; break; // stop
    default: return res.status(400).json({ error: "Unknown key" });
  }

  cmdVel.publish(new ROSLIB.Message({
    linear:  { x: linear,  y: 0, z: 0 },
    angular: { x: 0, y: 0, z: angular },
  }));

  res.json({ success: true, linear, angular });
});

router.post("/stop", (req, res) => {
  cmdVel.publish(new ROSLIB.Message({ linear: {x:0,y:0,z:0}, angular: {x:0,y:0,z:0} }));
  res.json({ success: true });
});

export default router;