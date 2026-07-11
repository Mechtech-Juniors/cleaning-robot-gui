import Sidebar from "../components/Sidebar";
import TopBar from "../components/TopBar";
import { useEffect, useRef, useState } from "react";
import rosService from "../utils/rosService";
import { saveMap as persistMap } from "../utils/mapsStore";

import {
  FaPlay,
  FaPause,
  FaStop,
  FaHome,
  FaSave,
  FaMapMarkedAlt,
  FaExclamationTriangle,
} from "react-icons/fa";
import "./LiveMap.css";

// Convert real-world ROS pose (meters) into the 0-100 SVG viewBox range.
// TODO: tune SCALE / OFFSET to match your actual map's dimensions/origin.
const SCALE = 10; // 1 meter = 10 svg units
const OFFSET = { x: 50, y: 50 }; // svg coords of ROS (0,0)

function worldToSvg(x, y) {
  return {
    x: Math.max(15, Math.min(85, OFFSET.x + x * SCALE)),
    y: Math.max(15, Math.min(85, OFFSET.y - y * SCALE)), // flip y for screen coords
  };
}

function LiveMap() {
  const canvasRef = useRef(null);

  const [isCleaning, setIsCleaning] = useState(false);
  const [progress, setProgress] = useState(68);
  const [robotPos, setRobotPos] = useState({ x: 45, y: 45 });
  const [speed, setSpeed] = useState(0.35);
  const [loading, setLoading] = useState(false);

  // Saved maps dropdown state
  const [savedMaps, setSavedMaps] = useState([]);
  const [selectedMap, setSelectedMap] = useState(null);

  // Static obstacle positions (matches reference layout)
  const obstacles = [
    { x: 72, y: 38 },
    { x: 80, y: 68 },
  ];

  const homePos = { x: 18, y: 78 };

  // Simple path points from home to robot (dashed guide line)
  const pathPoints = [
    { x: homePos.x, y: homePos.y },
    { x: 30, y: 62 },
    { x: 38, y: 50 },
    { x: robotPos.x, y: robotPos.y },
  ];
  const pathD = pathPoints
    .map((p, i) => `${i === 0 ? "M" : "L"} ${p.x} ${p.y}`)
    .join(" ");

  // Fetch saved maps list on mount
  useEffect(() => {
    fetch(`${import.meta.env.VITE_API_URL}/api/maps`)
      .then((r) => r.json())
      .then((data) => {
        setSavedMaps(data.maps);
        if (data.maps.length > 0) setSelectedMap(data.maps[0].name);
      })
      .catch((err) => console.error("Failed to fetch saved maps:", err));
  }, []);

  const handleStartCleaning = async () => {
    setLoading(true);
    try {
      await rosService.startCleaning();
      setIsCleaning(true);
      const interval = setInterval(() => {
        setProgress((p) => (p >= 100 ? 100 : p + 4));
      }, 700);
      return () => clearInterval(interval);
    } catch (error) {
      console.error("Error starting cleaning:", error);
      alert("Failed to start cleaning: " + error.message);
    } finally {
      setLoading(false);
    }
  };

  const handlePauseCleaning = async () => {
    setLoading(true);
    try {
      await rosService.pauseCleaning();
      setIsCleaning(false);
    } catch (error) {
      console.error("Error pausing cleaning:", error);
      alert("Failed to pause cleaning: " + error.message);
    } finally {
      setLoading(false);
    }
  };

  const handleStopCleaning = async () => {
    setLoading(true);
    try {
      await rosService.stopCleaning();
      setIsCleaning(false);
      setProgress(68);
      setRobotPos({ x: 45, y: 45 });
    } catch (error) {
      console.error("Error stopping cleaning:", error);
      alert("Failed to stop cleaning: " + error.message);
    } finally {
      setLoading(false);
    }
  };

  const handleReturnToDock = async () => {
    setLoading(true);
    try {
      await rosService.returnToDock();
      setRobotPos({ x: homePos.x, y: homePos.y });
      setIsCleaning(false);
    } catch (error) {
      console.error("Error returning to dock:", error);
      alert("Failed to return to dock: " + error.message);
    } finally {
      setLoading(false);
    }
  };

  const moveRobot = async (dx, dy) => {
    if (!isCleaning) return;
    try {
      setRobotPos((prev) => ({
        x: Math.max(15, Math.min(85, prev.x + dx)),
        y: Math.max(15, Math.min(85, prev.y + dy)),
      }));
      setSpeed((Math.random() * 0.2 + 0.3).toFixed(2));

      const linearX = dy * 0.1;
      const angularZ = dx * 0.1;
      await rosService.publishVelocity(linearX, angularZ);
    } catch (error) {
      console.error("Error moving robot:", error);
    }
  };

  const saveMap = async () => {
    const name = window.prompt("Name this map:", "Warehouse 1");
    if (!name) return;

    try {
      await rosService.saveMap(name);
      persistMap(name);
      alert(`✅ "${name}" Saved Successfully!`);
    } catch (error) {
      console.error("Error saving map:", error);
      alert("Failed to save map: " + error.message);
    }
  };

  return (
    <div className="page-layout">
      <Sidebar />
      <div className="page-content">
        <TopBar />

        <div className="livemap-body">
          {/* Left - Big Map */}
          <div className="map-card-full">
            <div className="map-header">
              <div className="map-header-title">
                <FaMapMarkedAlt className="map-header-icon" />
                <div>
                  <h2>Live Map</h2>
                  <span className="map-header-sub">Map: Warehouse 1</span>
                </div>
              </div>

              <select
                value={selectedMap || ""}
                onChange={(e) => setSelectedMap(e.target.value)}
                className="map-select"
              >
                <option value="">Select a map</option>
                {savedMaps.map((m) => (
                  <option key={m.name} value={m.name}>
                    {m.name} ({new Date(m.savedAt).toLocaleDateString()})
                  </option>
                ))}
              </select>

              <button className="map-view-btn" onClick={saveMap} disabled={loading}>
                <FaSave /> Save Map
              </button>
            </div>

            <div className="map-area-full">
              {/* Hidden canvas receiving live occupancy grid data from /map */}
              <canvas ref={canvasRef} style={{ display: "none" }} />

              <svg viewBox="0 0 100 100" className="map-svg">
                <rect
                  x="6"
                  y="6"
                  width="88"
                  height="88"
                  fill="none"
                  stroke="#334155"
                  strokeWidth="1"
                  rx="4"
                />

                <rect
                  x="10"
                  y="10"
                  width="80"
                  height="80"
                  fill="#3b82f6"
                  opacity="0.55"
                  rx="4"
                />

                <text x="50" y="52" className="zone-label" fill="#e0f2fe">
                  ZONE A
                </text>

                <path
                  d={pathD}
                  fill="none"
                  stroke="#22c55e"
                  strokeWidth="1.2"
                  strokeDasharray="2,2"
                  opacity="0.85"
                />

                {obstacles.map((o, i) => (
                  <g key={i} transform={`translate(${o.x}, ${o.y})`}>
                    <polygon
                      points="0,-4 4,4 -4,4"
                      fill="#f97316"
                      stroke="#fdba74"
                      strokeWidth="0.4"
                    />

                    <text
                      x="0"
                      y="2.2"
                      fill="#1e293b"
                      fontSize="4"
                      fontWeight="bold"
                      textAnchor="middle"
                    >
                      !
                    </text>
                  </g>
                ))}

                <g transform={`translate(${homePos.x}, ${homePos.y})`}>
                  <circle r="5.5" fill="#0f172a" stroke="#22c55e" strokeWidth="1" />
                  <path
                    d="M-2.4,0.5 L0,-2.2 L2.4,0.5 L1.6,0.5 L1.6,2.4 L-1.6,2.4 L-1.6,0.5 Z"
                    fill="#22c55e"
                  />

                  <text
                    x="0"
                    y="8.5"
                    fill="#86efac"
                    fontSize="3.2"
                    fontWeight="bold"
                    textAnchor="middle"
                  >
                    HOME
                  </text>
                </g>

                <g transform={`translate(${robotPos.x}, ${robotPos.y})`}>
                  <circle
                    r="5.5"
                    fill="#0f172a"
                    stroke="#22d3ee"
                    strokeWidth="1.2"
                    className={isCleaning ? "robot-pulse" : ""}
                  />

                  <circle r="2" fill="#22d3ee" />
                  <text
                    x="0"
                    y="9.5"
                    fill="#67e8f9"
                    fontSize="3.2"
                    fontWeight="bold"
                    textAnchor="middle"
                  >
                    ROBOT
                  </text>
                </g>
              </svg>

              <div className="map-legend">
                <span>
                  <i className="dot" style={{ background: "#22d3ee" }} /> Robot
                </span>
                <span>
                  <i className="dot" style={{ background: "#22c55e" }} /> Home
                </span>
                <span>
                  <i className="dot" style={{ background: "#3b82f6" }} /> Cleaned Area
                </span>
                <span>
                  <i className="dot" style={{ background: "#64748b" }} /> Remaining Area
                </span>
                <span>
                  <i className="line" /> Path
                </span>
                <span>
                  <FaExclamationTriangle style={{ color: "#f97316", fontSize: "11px" }} /> Obstacle
                </span>
              </div>
            </div>
          </div>

          {/* Right Panel - Controls + Joystick */}
          <div className="map-side-panel">
            <div className="side-block">
              <p>Current Status</p>
              <h3 className={isCleaning ? "green-text" : "idle-text"}>
                {isCleaning ? "CLEANING" : "IDLE"}
              </h3>
            </div>

            <div className="side-block">
              <p>Current Zone</p>
              <h3 className="blue-text">ZONE A</h3>
            </div>

            <div className="side-block">
              <p>Cleaning Progress</p>
              <h3>{progress}%</h3>
              <div className="bar">
                <div className="fill" style={{ width: `${progress}%` }}></div>
              </div>
            </div>

            <div className="stat-grid">
              <div>
                <p>Area Cleaned</p>
                <h4>1250 m²</h4>
              </div>
              <div>
                <p>Remaining Area</p>
                <h4>580 m²</h4>
              </div>
              <div>
                <p>Robot Speed</p>
                <h4>{speed} m/s</h4>
              </div>
              <div>
                <p>Est. Time Left</p>
                <h4>{Math.round((100 - progress) * 0.3)} min</h4>
              </div>
            </div>

            <div className="action-buttons">
              {!isCleaning ? (
                <button
                  className="btn start"
                  onClick={handleStartCleaning}
                  disabled={loading}
                >
                  <FaPlay /> {loading ? "Starting..." : "Start Cleaning"}
                </button>
              ) : (
                <button
                  className="btn pause"
                  onClick={handlePauseCleaning}
                  disabled={loading}
                >
                  <FaPause /> {loading ? "Pausing..." : "Pause Cleaning"}
                </button>
              )}
              <button
                className="btn stop"
                onClick={handleStopCleaning}
                disabled={loading}
              >
                <FaStop /> {loading ? "Stopping..." : "Stop Robot"}
              </button>
              <button
                className="btn dock"
                onClick={handleReturnToDock}
                disabled={loading}
              >
                <FaHome /> {loading ? "Docking..." : "Return to Dock"}
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

export default LiveMap;