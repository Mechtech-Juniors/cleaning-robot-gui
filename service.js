import * as ROSLIB from "roslib";

const ROS_URL = import.meta.env.VITE_ROS_URL || "ws://localhost:9090";

export const ros = new ROSLIB.Ros({ url: ROS_URL });

ros.on("connection", () => console.log("[ROS] connected"));
ros.on("error",     (e) => console.log("[ROS] error", e));
ros.on("close",     () => console.log("[ROS] closed — retrying in 3s") || setTimeout(() => ros.connect(ROS_URL), 3000));

// Reusable helpers
export const subscribe = (name, messageType, cb) => {
  const t = new ROSLIB.Topic({ ros, name, messageType });
  t.subscribe(cb);
  return () => t.unsubscribe();
};

export const publish = (name, messageType, msg) => {
  const t = new ROSLIB.Topic({ ros, name, messageType });
  t.publish(new ROSLIB.Message(msg));
};

export const callService = (name, serviceType, request = {}) =>
  new Promise((resolve, reject) => {
    const s = new ROSLIB.Service({ ros, name, serviceType });
    s.callService(new ROSLIB.ServiceRequest(request), resolve, reject);
  });