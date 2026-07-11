import { useState, useEffect } from "react";
import { Link } from "react-router-dom";
import Sidebar from "../components/Sidebar";
import TopBar from "../components/TopBar";
import {
  FaBatteryThreeQuarters,
  FaTint,
  FaWifi,
  FaMapMarkedAlt,
  FaCalendarAlt,
  FaCheckCircle,
  FaClock,
} from "react-icons/fa";
import rosService, { subscribe } from "../utils/rosService";
import toast from "react-hot-toast";
import "./Dashboard.css";

// Convert "HH:MM" (24hr) -> "hh:mm AM/PM"
function formatTime12hr(time24) {
  if (!time24) return "—";
  const [hourStr, minute] = time24.split(":");
  let hour = parseInt(hourStr, 10);
  const ampm = hour >= 12 ? "PM" : "AM";
  hour = hour % 12;
  if (hour === 0) hour = 12;
  return `${String(hour).padStart(2, "0")}:${minute} ${ampm}`;
}

function Dashboard() {
  const [robotOnline, setRobotOnline] = useState(false);
  const [battery, setBattery] = useState(0);
  const [cleanWater, setCleanWater] = useState(0);
  const [dirtyWater, setDirtyWater] = useState(0);
  const [zone, setZone] = useState("ZONE A");
  const [robotPos] = useState({ x: 45, y: 45 });
  const [currentTime, setCurrentTime] = useState(new Date());
  const [launching, setLaunching] = useState(false);
  const [scheduledTasks, setScheduledTasks] = useState([]);

  const handleMasterLaunch = async () => {
    setLaunching(true);
    try {
      await rosService.masterLaunch();
      alert("🚀 All ROS systems launching! Wait 10 seconds.");
    } catch (e) {
      alert("Failed: " + e.message);
    } finally {
      setLaunching(false);
    }
  };

  // Live clock
  useEffect(() => {
    const timer = setInterval(() => setCurrentTime(new Date()), 1000);
    return () => clearInterval(timer);
  }, []);

  // Load scheduled tasks from Cleaning Schedule page's storage
  useEffect(() => {
    const loadSchedules = () => {
      const stored = localStorage.getItem("cleaningSchedules");
      if (stored) {
        try {
          const parsed = JSON.parse(stored);
          setScheduledTasks(parsed.slice(0, 4));
        } catch (e) {
          console.error("Failed to parse cleaningSchedules:", e);
          setScheduledTasks([]);
        }
      } else {
        setScheduledTasks([]);
      }
    };

    loadSchedules();

    // Keep in sync if schedule is edited in another tab/page
    window.addEventListener("storage", loadSchedules);
    return () => window.removeEventListener("storage", loadSchedules);
  }, []);

  // Initialize ROS connection and subscribe to robot status
  useEffect(() => {
    let subscription = null;

    const initializeROS = async () => {
      try {
        await rosService.connect();
        setRobotOnline(true);

        rosService.subscribeTopic("/battery_percentage", "std_msgs/msg/Float32",
          (msg) => setBattery(Math.round(msg.data)));

        rosService.subscribeTopic("/clean_water_full", "std_msgs/msg/Bool",
          (msg) => setCleanWater(msg.data ? 100 : 20));

        rosService.subscribeTopic("/dirty_tank_full", "std_msgs/msg/Bool",
          (msg) => setDirtyWater(msg.data ? 0 : 80));
      } catch (error) {
        console.error("Failed to initialize ROS:", error);
        setRobotOnline(false);
      }
    };

    initializeROS();

    return () => {
      if (subscription) {
        rosService.unsubscribeTopic("/robot/status", subscription);
      }
    };
  }, []);

  // Live notifications from the robot
  useEffect(() => {
    const off = subscribe("/notifications", "std_msgs/msg/String", (msg) => {
      toast(msg.data);
    });
    return off;
  }, []);

  return (
    <div className="page-layout">
      <Sidebar />
      <div className="page-content">
        <TopBar />



        <div className="dash-body">
          {/* ------- Left column ------- */}
          <div className="dash-main">
            <div className="dash-welcome">
              <h1>Welcome Back 👋</h1>
              <p>Here's what your cleaning robot is up to today.</p>
              <div style={{
                marginTop: "12px",
                padding: "12px 20px",
                background: "rgba(59, 130, 246, 0.1)",
                borderRadius: "10px",
                display: "inline-block",
                border: "1px solid rgba(59, 130, 246, 0.3)",
              }}>
                <span style={{ color: "#94a3b8", fontSize: "13px" }}>Current Time</span>
                <h2 style={{ margin: "4px 0 0", color: "#3b82f6", fontSize: "24px", fontWeight: 600 }}>
                  {currentTime.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit", hour12: true })}
                </h2>
                <span style={{ color: "#94a3b8", fontSize: "12px" }}>
                  {currentTime.toLocaleDateString('en-US', { weekday: 'long', month: 'long', day: 'numeric' })}
                </span>
              </div>
            </div>

            <div className="dash-quick-stats">
              <div className="quick-stat-card">
                <FaBatteryThreeQuarters className="quick-icon green" />
                <div>
                  <p>Battery</p>
                  <h3>{battery}%</h3>
                </div>
              </div>
              <div className="quick-stat-card">
                <FaTint className="quick-icon blue" />
                <div>
                  <p>Clean Water</p>
                  <h3>{cleanWater}%</h3>
                </div>
              </div>
              <div className="quick-stat-card">
                <FaTint className="quick-icon orange" />
                <div>
                  <p>Dirty Water</p>
                  <h3>{dirtyWater}%</h3>
                </div>
              </div>
              <div className="quick-stat-card">
                <FaWifi className="quick-icon cyan" />
                <div>
                  <p>Connection</p>
                  <h3>{robotOnline ? "Online" : "Offline"}</h3>
                </div>
              </div>
            </div>

            <div className="dash-summary-card">
              <h3>Today's Summary</h3>
              <div className="summary-grid">
                <div>
                  <p>Area Cleaned</p>
                  <h4>1250 m²</h4>
                </div>
                <div>
                  <p>Sessions Completed</p>
                  <h4>2</h4>
                </div>
                <div>
                  <p>Avg. Speed</p>
                  <h4>0.35 m/s</h4>
                </div>
                <div>
                  <p>Total Runtime</p>
                  <h4>3h 12m</h4>
                </div>
              </div>
            </div>
          </div>

          {/* ------- Right column ------- */}
          <div className="dash-side">
            {/* Robot Status */}
            <div className="dash-card">
              <div className="dash-card-header">
                <h3>Robot Status</h3>
                <span className={`status-pill ${robotOnline ? "online" : "offline"}`}>
                  <i className="pill-dot" /> {robotOnline ? "Online" : "Offline"}
                </span>
              </div>
              <div className="robot-status-rows">
                <div className="status-row">
                  <span>Current Zone</span>
                  <strong className="blue-text">{zone}</strong>
                </div>
                <div className="status-row">
                  <span>Battery</span>
                  <strong>{battery}%</strong>
                </div>
              </div>
              <div className="mini-bar">
                <div className="mini-bar-fill" style={{ width: `${battery}%` }} />
              </div>
            </div>

            {/* Mini Map preview */}
            <div className="dash-card">
              <div className="dash-card-header">
                <h3>
                  <FaMapMarkedAlt style={{ marginRight: "8px", color: "#3b82f6" }} />
                  Live Map
                </h3>
                <Link to="/live-map" className="dash-link">
                  View Full →
                </Link>
              </div>
              <div className="mini-map-wrap">
                <svg viewBox="0 0 100 100" className="mini-map-svg">
                  <rect x="10" y="10" width="80" height="80" fill="#3b82f6" opacity="0.5" rx="4" />
                  <circle
                    cx={robotPos.x}
                    cy={robotPos.y}
                    r="5"
                    fill="#22d3ee"
                    stroke="#67e8f9"
                    strokeWidth="2"
                  />
                </svg>
              </div>
              <p className="mini-map-caption">Warehouse 1 · {zone}</p>
            </div>

            {/* Scheduled Tasks */}
            <div className="dash-card">
              <div className="dash-card-header">
                <h3>
                  <FaCalendarAlt style={{ marginRight: "8px", color: "#a855f7" }} />
                  Scheduled Tasks
                </h3>
                <Link to="/schedule" className="dash-link">
                  See All →
                </Link>
              </div>
              <div className="task-list">
                {scheduledTasks.length === 0 ? (
                  <p style={{ color: "#94a3b8", fontSize: "13px" }}>
                    No schedules yet. Add one from Cleaning Schedule page.
                  </p>
                ) : (
                  scheduledTasks.map((task) => (
                    <div className="task-row" key={task.id}>
                      <div className="task-info">
                        <p className="task-name">{task.name}</p>
                        <span className="task-time">
                          <FaClock /> {formatTime12hr(task.time)} · {task.day}
                        </span>
                      </div>
                      {task.active ? (
                        <span className="task-badge active">
                          <FaCheckCircle /> Active
                        </span>
                      ) : (
                        <span className="task-badge paused">Paused</span>
                      )}
                    </div>
                  ))
                )}
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

export default Dashboard;