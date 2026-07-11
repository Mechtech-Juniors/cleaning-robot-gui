import * as ROSLIB_NS from "roslib";

const ROSLIB = ROSLIB_NS.default || ROSLIB_NS;

const ROS_URL = import.meta.env.VITE_ROS_URL || "ws://localhost:9090";
const API_URL = import.meta.env.VITE_API_URL || "http://localhost:5000";

class ROSService {
  constructor() {
    this.ros = null;
    this.connected = false;
    this.topics = {};
  }

  // ----------------------------
  // Connection
  // ----------------------------
  connect() {
    return new Promise((resolve, reject) => {
      if (this.connected && this.ros) {
        resolve();
        return;
      }

      this.ros = new ROSLIB.Ros({
        url: ROS_URL,
      });

      this.ros.on("connection", () => {
        this.connected = true;
        console.log("✅ ROS connected:", ROS_URL);
        resolve();
      });

      this.ros.on("error", (err) => {
        console.error("❌ ROS error:", err);
        reject(err);
      });

      this.ros.on("close", () => {
        this.connected = false;
        console.log("🔌 ROS closed. Reconnecting in 3 seconds...");

        setTimeout(() => {
          this.connect().catch(() => {});
        }, 3000);
      });
    });
  }

  disconnect() {
    if (this.ros) {
      this.ros.close();
    }

    this.connected = false;
  }

  // ----------------------------
  // Topics
  // ----------------------------
  subscribeTopic(topicName, messageType, callback) {
    if (!this.connected || !this.ros || typeof callback !== "function") {
      return () => {};
    }

    const topic = new ROSLIB.Topic({
      ros: this.ros,
      name: topicName,
      messageType,
    });

    topic.subscribe(callback);

    this.topics[topicName] = topic;

    return () => {
      try {
        topic.unsubscribe();
      } catch (err) {
        console.error(err);
      }

      delete this.topics[topicName];
    };
  }

  publishTopic(topicName, messageType, message) {
    if (!this.connected || !this.ros) return;

    const topic = new ROSLIB.Topic({
      ros: this.ros,
      name: topicName,
      messageType,
    });

    topic.publish(new ROSLIB.Message(message));
  }

  publishVelocity(linearX = 0, angularZ = 0) {
    this.publishTopic("/cmd_vel", "geometry_msgs/Twist", {
      linear: {
        x: linearX,
        y: 0,
        z: 0,
      },
      angular: {
        x: 0,
        y: 0,
        z: angularZ,
      },
    });
  }

  // ----------------------------
  // REST Helper
  // ----------------------------
  async _api(endpoint, body) {
    const response = await fetch(`${API_URL}${endpoint}`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
      },
      body: body ? JSON.stringify(body) : undefined,
    });

    let data = {};

    try {
      data = await response.json();
    } catch {}

    if (!response.ok || data.success === false) {
      throw new Error(data.message || "API failed");
    }

    return data;
  }

  async _apiRaw(endpoint, method = "GET", body) {
    const response = await fetch(`${API_URL}${endpoint}`, {
      method,
      headers: {
        "Content-Type": "application/json",
      },
      body: body ? JSON.stringify(body) : undefined,
    });

    let data = {};

    try {
      data = await response.json();
    } catch {}

    if (!response.ok || data.success === false) {
      throw new Error(data.message || "API failed");
    }

    return data;
  }

  // ----------------------------
  // Launch
  // ----------------------------
  masterLaunch() {
    return this._api("/api/launch/master");
  }

  launchNavigation(mapName) {
    return this._api("/api/launch/navigation", {
      mapName,
    });
  }

  launchMapping() {
    return this._api("/api/launch/mapping");
  }

  launchCoverage() {
    return this._api("/api/launch/coverage");
  }

  launchRviz() {
    return this._api("/api/launch/rviz");
  }

  stopProcess(id) {
    return this._api("/api/launch/stop", {
      id,
    });
  }

  stopAll() {
    return this._api("/api/launch/stop-all");
  }

  saveMap(name) {
    return this._api("/api/launch/save-map", {
      name,
    });
  }

  // ----------------------------
  // Coverage
  // ----------------------------
  startCleaning() {
    return this._api("/api/coverage/start");
  }

  pauseCleaning() {
    return this._api("/api/coverage/pause");
  }

  resumeCleaning() {
    return this._api("/api/coverage/resume");
  }

  stopCleaning() {
    return this._api("/api/coverage/stop");
  }

  commitZone() {
    return this._api("/api/coverage/commit-zone");
  }

  clearCoverage() {
    return this._api("/api/coverage/clear");
  }

  generatePath() {
    return this._api("/api/coverage/generate-path");
  }

  returnToDock() {
    this.publishVelocity(0, 0);

    return Promise.resolve({
      success: true,
    });
  }

  // ----------------------------
  // Zones
  // ----------------------------
  saveZone(name, points, mapName) {
    return this._apiRaw("/api/zones", "POST", {
      name,
      points,
      mapName,
    });
  }

  getZones() {
    return this._apiRaw("/api/zones", "GET");
  }

  deleteZone(name) {
    return this._apiRaw(
      `/api/zones/${encodeURIComponent(name)}`,
      "DELETE"
    );
  }

  clearAllZones() {
    return this._apiRaw("/api/zones", "DELETE");
  }

  // ----------------------------
  // Teleop
  // ----------------------------
  teleopMove(key) {
    return this._api("/api/teleop/move", {
      key,
    });
  }

  teleopStop() {
    return this._api("/api/teleop/stop");
  }
}

const rosService = new ROSService();

export const subscribe = (topicName, messageType, callback) =>
  rosService.subscribeTopic(topicName, messageType, callback);

export const publish = (topicName, messageType, message) =>
  rosService.publishTopic(topicName, messageType, message);

export default rosService;