import { useState, useEffect, useRef } from "react";
import Sidebar from "../components/Sidebar";
import rosService from "../utils/rosService";
import "./Settings.css";

export default function Settings() {
  const canvasRef = useRef(null);
  const mapRef = useRef(null);
  const scanRef = useRef([]);
  const poseRef = useRef({ x: 0, y: 0, yaw: 0 });

  const [mapping, setMapping] = useState(false);
  const [starting, setStarting] = useState(false);
  const [connected, setConnected] = useState(false);
  const [battery, setBattery] = useState(0);
  const [speed, setSpeed] = useState(0.2);
  const [angularSpeed, setAngularSpeed] = useState(0.5);
  const [mapInfo, setMapInfo] = useState(null);
  const [robotPose, setRobotPose] = useState({ x: 0, y: 0 });
  const [savedMaps, setSavedMaps] = useState([]);
  const [mapNameInput, setMapNameInput] = useState("New_Warehouse_Map");

  const [activeMap, setActiveMap] = useState(
    typeof window !== "undefined" ? (localStorage.getItem("activeMap") || "") : ""
  );
  const [selectedMap, setSelectedMap] = useState(activeMap);

  const loadMaps = async () => {
    try {
      const apiUrl = import.meta.env.VITE_API_URL || "http://localhost:5000";
      const res = await fetch(`${apiUrl}/api/maps`);
      const data = await res.json();
      setSavedMaps(data.maps || []);
    } catch (err) {
      console.warn("Maps load failed:", err);
      setSavedMaps([]);
    }
  };

  useEffect(() => { loadMaps(); }, []);

  useEffect(() => {
    let unsubs = [];
    (async () => {
      try {
        await rosService.connect();
        setConnected(true);
        console.log("✅ ROS connected in Settings");

        const s1 = rosService.subscribeTopic(
          "/battery_percentage", "std_msgs/msg/Float32",
          (m) => setBattery(Math.round(m.data))
        );
        if (s1) unsubs.push(s1);

        const s2 = rosService.subscribeTopic(
          "/map", "nav_msgs/msg/OccupancyGrid",
          (m) => { mapRef.current = m; setMapInfo(m.info); }
        );
        if (s2) unsubs.push(s2);

        const s3 = rosService.subscribeTopic(
          "/odom", "nav_msgs/msg/Odometry",
          (m) => {
            const q = m.pose.pose.orientation;
            const yaw = Math.atan2(2*(q.w*q.z+q.x*q.y), 1-2*(q.y*q.y+q.z*q.z));
            poseRef.current = { x: m.pose.pose.position.x, y: m.pose.pose.position.y, yaw };
            setRobotPose({ x: poseRef.current.x, y: poseRef.current.y });
          }
        );
        if (s3) unsubs.push(s3);

        const s4 = rosService.subscribeTopic(
          "/scan", "sensor_msgs/msg/LaserScan",
          (msg) => {
            const pts = [];
            for (let i = 0; i < msg.ranges.length; i++) {
              const r = msg.ranges[i];
              if (r < msg.range_min || r > msg.range_max || !isFinite(r)) continue;
              const a = msg.angle_min + i * msg.angle_increment;
              pts.push({ x: r * Math.cos(a), y: r * Math.sin(a) });
            }
            scanRef.current = pts;
          }
        );
        if (s4) unsubs.push(s4);
      } catch (e) {
        console.error("Settings ROS init failed:", e);
        setConnected(false);
      }
    })();
    return () => unsubs.forEach((fn) => { try { fn && fn(); } catch (e) {} });
  }, []);

  useEffect(() => {
    let id;
    const render = () => {
      const canvas = canvasRef.current;
      const map = mapRef.current;
      if (canvas && map && mapping) {
        const { width, height, resolution, origin } = map.info;
        if (canvas.width !== width) canvas.width = width;
        if (canvas.height !== height) canvas.height = height;
        const ctx = canvas.getContext("2d");
        const img = ctx.createImageData(width, height);
        for (let y = 0; y < height; y++) {
          for (let x = 0; x < width; x++) {
            const v = map.data[(height - 1 - y) * width + x];
            const c = v === -1 ? 205 : v === 0 ? 245 : 20;
            const i = (y * width + x) * 4;
            img.data[i] = c; img.data[i+1] = c; img.data[i+2] = c; img.data[i+3] = 255;
          }
        }
        ctx.putImageData(img, 0, 0);
        const wx = (x) => (x - origin.position.x) / resolution;
        const wy = (y) => height - (y - origin.position.y) / resolution;
        ctx.fillStyle = "#ef4444";
        scanRef.current.forEach((p) => {
          const rx = poseRef.current.x + p.x * Math.cos(poseRef.current.yaw) - p.y * Math.sin(poseRef.current.yaw);
          const ry = poseRef.current.y + p.x * Math.sin(poseRef.current.yaw) + p.y * Math.cos(poseRef.current.yaw);
          ctx.fillRect(wx(rx), wy(ry), 2, 2);
        });
        const px = wx(poseRef.current.x);
        const py = wy(poseRef.current.y);
        ctx.fillStyle = "#22c55e";
        ctx.strokeStyle = "#fff";
        ctx.lineWidth = 2;
        ctx.beginPath(); ctx.arc(px, py, 8, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
        ctx.beginPath(); ctx.moveTo(px, py);
        ctx.lineTo(px + 14*Math.cos(-poseRef.current.yaw), py + 14*Math.sin(-poseRef.current.yaw));
        ctx.stroke();
      } else if (canvas && !mapping) {
        const ctx = canvas.getContext("2d");
        ctx.clearRect(0, 0, canvas.width, canvas.height);
      }
      id = requestAnimationFrame(render);
    };
    render();
    return () => cancelAnimationFrame(id);
  }, [mapping]);

  const drive = (l, a) => {
    if (rosService.publishVelocity) rosService.publishVelocity(l * speed, a * angularSpeed);
  };

  const startMapping = async () => {
    if (mapping || starting) return;
    setStarting(true);
    try {
      await rosService.launchMapping();
      setMapping(true);
    } catch (e) {
      alert("Failed to start mapping: " + e.message);
    } finally {
      setStarting(false);
    }
  };

  const stopMapping = async () => {
    if (!mapping) return;
    try {
      await rosService.stopProcess("mapping");
      setMapping(false);
      mapRef.current = null;
      setMapInfo(null);
      scanRef.current = [];
    } catch (e) {
      alert(e.message);
    }
  };

  const saveMap = async () => {
    if (!mapping) { alert("Start mapping first!"); return; }
    const name = (mapNameInput || "").trim();
    if (!name) { alert("Please enter a map name"); return; }
    try {
      await rosService.saveMap(name);
      alert(`✅ "${name}" saved!`);
      loadMaps();
      setActiveMap(name);
      setSelectedMap(name);
      localStorage.setItem("activeMap", name);
    } catch (e) {
      alert(e.message);
    }
  };

  const deleteMap = async (name) => {
    if (!window.confirm(`Delete map "${name}"?`)) return;
    try {
      const apiUrl = import.meta.env.VITE_API_URL || "http://localhost:5000";
      await fetch(`${apiUrl}/api/maps/${encodeURIComponent(name)}`, { method: "DELETE" });
      loadMaps();
    } catch (e) {
      console.warn("Delete map failed:", e);
    }
  };

  const confirmActiveMap = () => {
    if (!selectedMap) return;
    setActiveMap(selectedMap);
    localStorage.setItem("activeMap", selectedMap);
  };

  return (
    <div className="settings-layout">
      <Sidebar />
      <div className="settings-main">
        <div className="settings-topline">
          <h1>Settings</h1>
          <div className="settings-chips">
            <div className="stat-chip">
              <span>BATTERY</span>
              <b>{battery}%</b>
            </div>
            <div className={`conn-chip ${connected ? "on" : "off"}`}>
              ● {connected ? "CONNECTED" : "OFFLINE"}
            </div>
          </div>
        </div>

        <div className="settings-grid">
          {/* Mapping Card */}
          <div className="settings-card">
            <div className="card-header-row">
              <h2>1. Mapping</h2>
              <span className={`mode-badge ${mapping ? "active" : ""}`}>
                <i className="dot" /> {mapping ? "Mapping Mode" : "Idle"}
              </span>
            </div>

            <label className="field-label">Map Name</label>
            <input
              type="text"
              className="settings-input"
              value={mapNameInput}
              onChange={(e) => setMapNameInput(e.target.value)}
              placeholder="e.g. New_Warehouse_Map"
            />

            <div className="mapping-btn-row">
              <button className="btn-green" onClick={startMapping} disabled={mapping || starting}>
                {starting ? "⏳ Starting..." : mapping ? "✓ Running" : "▶ Start Mapping"}
              </button>
              <button className="btn-red" onClick={stopMapping} disabled={!mapping}>
                ■ Stop Mapping
              </button>
              <button className="btn-blue" onClick={saveMap} disabled={!mapping}>
                💾 Save Map
              </button>
            </div>

            <div className="mapping-lower-grid">
              {/* Joystick */}
              <div className="control-col">
                <div className="dpad">
                  <button className="dp up" onMouseDown={() => drive(1, 0)} onMouseUp={() => drive(0, 0)}>▲</button>
                  <button className="dp lt" onMouseDown={() => drive(0, 1)} onMouseUp={() => drive(0, 0)}>◀</button>
                  <button className="dp stp" onClick={() => drive(0, 0)}>■</button>
                  <button className="dp rt" onMouseDown={() => drive(0, -1)} onMouseUp={() => drive(0, 0)}>▶</button>
                  <button className="dp dn" onMouseDown={() => drive(-1, 0)} onMouseUp={() => drive(0, 0)}>▼</button>
                </div>

                <div className="speed">
                  <label>Linear Speed <span>{speed.toFixed(2)} m/s</span></label>
                  <input type="range" min="0.05" max="1.0" step="0.05"
                    value={speed} onChange={(e) => setSpeed(+e.target.value)} />
                </div>

                <div className="speed">
                  <label>Angular Speed <span>{angularSpeed.toFixed(2)} rad/s</span></label>
                  <input type="range" min="0.1" max="2.0" step="0.1"
                    value={angularSpeed} onChange={(e) => setAngularSpeed(+e.target.value)} />
                </div>
              </div>

              {/* Live map */}
              <div className="live-preview-col">
                <div className="live-preview-frame">
                  <canvas ref={canvasRef} className="map-canvas" />
                  {!mapping && (
                    <div className="canvas-empty">
                      <div style={{ fontSize: "42px", marginBottom: "10px" }}>🗺️</div>
                      <div style={{ fontWeight: 600, color: "#94a3b8", fontSize: "13px" }}>
                        Click "Start Mapping" to begin
                      </div>
                      <div style={{ fontSize: "11px", color: "#64748b", marginTop: "4px" }}>
                        Map will appear here
                      </div>
                    </div>
                  )}
                  {mapping && !mapInfo && (
                    <div className="canvas-empty">
                      <div className="spinner" />
                      <div style={{ fontWeight: 600, color: "#22c55e", fontSize: "13px" }}>
                        Mapping Active
                      </div>
                      <div style={{ fontSize: "11px", color: "#94a3b8", marginTop: "4px" }}>
                        Drive robot to build map...
                      </div>
                    </div>
                  )}
                </div>
                <div className="robot-coords">
                  Robot: {robotPose.x.toFixed(2)}, {robotPose.y.toFixed(2)} m
                  {mapInfo ? ` · ${mapInfo.width}x${mapInfo.height}` : ""}
                </div>
              </div>
            </div>
          </div>

          {/* Set Map Card */}
          <div className="settings-card">
            <h2>2. Set Map</h2>
            <p className="card-subtitle">Select map to use for navigation</p>

            <div className="set-map-list">
              {savedMaps.length === 0 && <p className="empty">No saved maps</p>}
              {savedMaps.map((m) => (
                <label key={m.name}
                  className={`set-map-row ${selectedMap === m.name ? "selected" : ""}`}>
                  <input type="radio" name="activeMap"
                    checked={selectedMap === m.name}
                    onChange={() => setSelectedMap(m.name)} />
                  <span className="map-name">{m.name}</span>
                  {activeMap === m.name && <span className="tag">Active Map</span>}
                  <span className="row-icons">
                    <button type="button" className="icon-btn" title="Preview"
                      onClick={(e) => { e.preventDefault(); alert(`Preview for "${m.name}" coming soon.`); }}>
                      👁
                    </button>
                    <button type="button" className="icon-btn danger" title="Delete"
                      onClick={(e) => { e.preventDefault(); deleteMap(m.name); }}>
                      🗑
                    </button>
                  </span>
                </label>
              ))}
            </div>

            <button className="btn-set-active" onClick={confirmActiveMap}
              disabled={!selectedMap || selectedMap === activeMap}>
              Set as Active
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}