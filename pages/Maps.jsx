import { useState, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import Sidebar from "../components/Sidebar";
import TopBar from "../components/TopBar";
import {
  FaEye,
  FaTrash,
  FaMapMarkedAlt,
  FaCheckCircle,
} from "react-icons/fa";
import { getSavedMaps, setActiveMap, deleteMap } from "../utils/mapsStore";
import "./Maps.css";

function Maps() {
  const [maps, setMaps] = useState([]);
  const navigate = useNavigate();

  useEffect(() => {
    setMaps(getSavedMaps());
  }, []);

  const handleSetActive = (id) => {
    setMaps(setActiveMap(id));
  };

  const handleDelete = (id, name) => {
    if (window.confirm(`Delete "${name}"? This cannot be undone.`)) {
      setMaps(deleteMap(id));
    }
  };

  return (
    <div className="page-layout">
      <Sidebar />
      <div className="page-content">
        <TopBar />

        <div className="maps-page">
          <div className="maps-header">
            <div>
              <h2>
                <FaMapMarkedAlt style={{ marginRight: "10px", color: "#3b82f6" }} />
                Saved Maps
              </h2>
              <p>Every map you save from Live Map shows up here. Pick one to set it as the active navigation map.</p>
            </div>
            <button className="maps-goto-live-btn" onClick={() => navigate("/livemap")}>
              + Save New Map
            </button>
          </div>

          {maps.length === 0 ? (
            <div className="maps-empty">
              <FaMapMarkedAlt className="maps-empty-icon" />
              <p>No maps saved yet</p>
              <span>Go to Live Map and click "Save Map" to create your first one.</span>
              <button className="maps-goto-live-btn" onClick={() => navigate("/livemap")}>
                Go to Live Map
              </button>
            </div>
          ) : (
            <div className="maps-list">
              {maps.map((m) => (
                <div key={m.id} className={`map-row ${m.active ? "active" : ""}`}>
                  <div className="map-row-left">
                    <input
                      type="radio"
                      name="activeMap"
                      checked={m.active}
                      onChange={() => handleSetActive(m.id)}
                    />
                    <div className="map-thumb">
                      <FaMapMarkedAlt />
                    </div>
                    <div>
                      <p className="map-name">{m.name}</p>
                      <span className="map-date">
                        Saved {new Date(m.createdAt).toLocaleDateString()} ·{" "}
                        {new Date(m.createdAt).toLocaleTimeString([], {
                          hour: "2-digit",
                          minute: "2-digit",
                        })}
                      </span>
                    </div>
                  </div>

                  <div className="map-row-right">
                    {m.active && (
                      <span className="active-badge">
                        <FaCheckCircle /> Active Map
                      </span>
                    )}
                    <button
                      className="icon-btn"
                      title="View on Live Map"
                      onClick={() => navigate("/livemap")}
                    >
                      <FaEye />
                    </button>
                    <button
                      className="icon-btn danger"
                      title="Delete map"
                      onClick={() => handleDelete(m.id, m.name)}
                    >
                      <FaTrash />
                    </button>
                    {!m.active && (
                      <button
                        className="set-active-btn"
                        onClick={() => handleSetActive(m.id)}
                      >
                        Set as Active
                      </button>
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

export default Maps;