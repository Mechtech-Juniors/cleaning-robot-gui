import { useState } from "react";
import { useNavigate } from "react-router-dom";
import "./Login.css";
import robot from "./assets/robots.png";

import {
  FaUser,
  FaLock,
  FaEye,
  FaBatteryThreeQuarters,
  FaWifi,
  FaTint,
  FaClock,
  FaServer,
  FaRobot,
} from "react-icons/fa";
function Login() {
  const navigate = useNavigate();
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");

  const handleLogin = () => {
    console.log("Username entered:", JSON.stringify(username));
    console.log("Password entered:", JSON.stringify(password));

    if (username === "svr" && password === "svr123") {
      setError("");
      navigate("/dashboard");
    } else {
      setError("Invalid username or password");
    }
  };

  return (
    <div className="login-container">

      {/* LEFT PANEL */}
      <div className="left-panel">
        <div>
          <h2 className="logo">
            CLEANING <br />
            <span>ROBOT</span>
          </h2>

          <p className="robot-type">
            AUTONOMOUS INDUSTRIAL
            <br />
            CLEANING ROBOT
          </p>

          <div className="robot-name">
            <p>ROBOT NAME</p>
            <h1>CR-01</h1>
          </div>
        </div>

        <img src={robot} alt="Cleaning Robot" className="robot-image" />

        <p className="copyright">© 2026 Cleaning Robot System</p>
      </div>

      {/* LOGIN CARD */}
      <div className="login-card">
        <h1 className="login-title">Welcome Back</h1>
        <p className="login-subtitle">Login to control your cleaning robot</p>

        <label className="input-label">Username</label>
        <div className="input-box">
          <FaUser className="input-icon" />
          <input
            type="text"
            placeholder="Enter Username"
            className="login-input"
            value={username}
            onChange={(e) => setUsername(e.target.value)}
          />
        </div>

        <label className="input-label">Password</label>
        <div className="input-box">
          <FaLock className="input-icon" />
          <input
            type="password"
            placeholder="Enter Password"
            className="login-input"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
          />
          <FaEye className="eye" />
        </div>

        {error && (
          <p style={{ color: "#ff5c5c", fontSize: "13px", marginBottom: "10px" }}>
            {error}
          </p>
        )}


        <button className="login-button" onClick={handleLogin}>
          LOGIN
        </button>
      </div>

      {/* RIGHT PANEL */}
      <div className="right-panel">
        <h2 className="status-title">
          <FaRobot />
          Robot Status
        </h2>

        <div className="status-item">
          <FaWifi className="status-icon" />
          <div>
            <p>Connection</p>
            <h4>Connected</h4>
          </div>
        </div>

        <div className="status-item">
          <FaBatteryThreeQuarters className="status-icon" />
          <div className="status-content">
            <p>Battery</p>
            <h4>85%</h4>
            <div className="bar">
              <div className="fill battery" style={{ width: "85%" }}></div>
            </div>
          </div>
        </div>

        <div className="status-item">
          <FaTint className="status-icon blue" />
          <div className="status-content">
            <p>Clean Water</p>
            <h4>78%</h4>
            <div className="bar">
              <div className="fill water" style={{ width: "78%" }}></div>
            </div>
          </div>
        </div>

        <div className="status-item">
          <FaTint className="status-icon orange" />
          <div className="status-content">
            <p>Dirty Water</p>
            <h4>32%</h4>
            <div className="bar">
              <div className="fill dirty" style={{ width: "32%" }}></div>
            </div>
          </div>
        </div>

        <div className="status-item">
          <FaClock className="status-icon" />
          <div>
            <p>Current Time</p>
            <h4>10:30 AM</h4>
          </div>
        </div>

        <div className="status-item">
          <FaServer className="status-icon" />
          <div>
            <p>Robot IP</p>
            <h4>192.168.1.108</h4>
          </div>
        </div>
      </div>
    </div>
  );
}

export default Login;