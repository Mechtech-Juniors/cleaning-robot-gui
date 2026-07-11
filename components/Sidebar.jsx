import { Link, useLocation } from "react-router-dom";
import {
  FaHome,
  FaMapMarkedAlt,
  FaCalendarAlt,
  FaCog,
  FaLock,
  FaMoon,
  FaSignOutAlt,
  FaRobot,
} from "react-icons/fa";
import "./Sidebar.css";

function Sidebar() {
  const location = useLocation();

  const isActive = (path) => location.pathname === path;

  return (
    <div className="sidebar">
      <div className="sidebar-logo">
        <FaRobot className="logo-icon" />
        <h2>
          CLEANING <br />
          <span>ROBOT</span>
        </h2>
      </div>

      <nav className="sidebar-nav">
        <Link to="/dashboard" className={isActive("/dashboard") ? "active" : ""}>
          <FaHome /> Dashboard
        </Link>
        <Link to="/live-map" className={isActive("/live-map") ? "active" : ""}>
          <FaMapMarkedAlt /> Live Map
        </Link>
        <Link to="/schedule" className={isActive("/schedule") ? "active" : ""}>
          <FaCalendarAlt /> Cleaning Schedule
        </Link>
        <Link to="/settings" className={isActive("/settings") ? "active" : ""}>
          <FaCog /> Settings
        </Link>
      </nav>

      <div className="sidebar-bottom">
        <a href="#"><FaLock /> Lock Screen</a>
        <a href="#"><FaMoon /> Sleep Mode</a>
        <Link to="/" className="logout"><FaSignOutAlt /> Logout</Link>
      </div>
    </div>
  );
}

export default Sidebar;