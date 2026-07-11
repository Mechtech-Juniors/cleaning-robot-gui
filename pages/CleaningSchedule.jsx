import { useState, useEffect } from "react";
import Sidebar from "../components/Sidebar";
import TopBar from "../components/TopBar";
import { FaPlus, FaEdit, FaTrash, FaMapMarkedAlt } from "react-icons/fa";
import "./CleaningSchedule.css";

function CleaningSchedule() {
  const [schedules, setSchedules] = useState([]);
  const [savedMaps, setSavedMaps] = useState([]);
  const [showAddModal, setShowAddModal] = useState(false);
  const [editingId, setEditingId] = useState(null);

  const [formName, setFormName] = useState("");
  const [formDate, setFormDate] = useState("");
  const [formDay, setFormDay] = useState("");
  const [formTime, setFormTime] = useState("");
  const [formRepeat, setFormRepeat] = useState("Weekly");
  const [formMap, setFormMap] = useState("");

  // Load data
  useEffect(() => {
    const storedSchedules = localStorage.getItem("cleaningSchedules");
    if (storedSchedules) {
      setSchedules(JSON.parse(storedSchedules));
    } else {
      const defaults = [
        { id: 1, name: "Morning Cleaning", date: "2024-05-24", day: "Mon, Tue, Wed, Thu, Fri", time: "08:00", repeat: "Weekly", active: true, mapName: "" },
        { id: 2, name: "Evening Cleaning", date: "2024-05-24", day: "Mon, Tue, Wed, Thu, Fri", time: "18:00", repeat: "Weekly", active: true, mapName: "" },
        { id: 3, name: "Night Cleaning", date: "2024-05-25", day: "Saturday", time: "22:00", repeat: "Weekly", active: false, mapName: "" },
        { id: 4, name: "Full Cleaning", date: "2024-05-26", day: "Sunday", time: "09:00", repeat: "Weekly", active: true, mapName: "" },
      ];
      setSchedules(defaults);
      localStorage.setItem("cleaningSchedules", JSON.stringify(defaults));
    }

    const storedMaps = localStorage.getItem("savedMaps");
    if (storedMaps) {
      setSavedMaps(JSON.parse(storedMaps));
    }
  }, []);

  // Auto-save schedules
  useEffect(() => {
    localStorage.setItem("cleaningSchedules", JSON.stringify(schedules));
  }, [schedules]);

  const deleteMap = (id) => {
    const updated = savedMaps.filter((m) => m.id !== id);
    setSavedMaps(updated);
    localStorage.setItem("savedMaps", JSON.stringify(updated));
  };

  const toggleActive = (id) => {
    setSchedules((prev) =>
      prev.map((s) => (s.id === id ? { ...s, active: !s.active } : s))
    );
  };

  const deleteSchedule = (id) => {
    if (window.confirm("Delete this schedule?")) {
      setSchedules((prev) => prev.filter((s) => s.id !== id));
    }
  };

  const openEdit = (schedule) => {
    setEditingId(schedule.id);
    setFormName(schedule.name);
    setFormDate(schedule.date);
    setFormDay(schedule.day);
    setFormTime(schedule.time);
    setFormRepeat(schedule.repeat);
    setFormMap(schedule.mapName || "");
    setShowAddModal(true);
  };

  const resetForm = () => {
    setFormName("");
    setFormDate("");
    setFormDay("");
    setFormTime("");
    setFormRepeat("Weekly");
    setFormMap("");
    setEditingId(null);
  };

  const handleSaveSchedule = () => {
    if (!formName.trim() || !formDate || !formTime) {
      alert("Schedule Name, Date, and Time are required!");
      return;
    }

    const newSchedule = {
      id: editingId || Date.now(),
      name: formName.trim(),
      date: formDate,
      day: formDay || "—",
      time: formTime,
      repeat: formRepeat,
      active: true,
      mapName: formMap,
    };

    if (editingId) {
      setSchedules((prev) =>
        prev.map((s) => (s.id === editingId ? newSchedule : s))
      );
    } else {
      setSchedules((prev) => [...prev, newSchedule]);
    }

    resetForm();
    setShowAddModal(false);
  };

  const upcoming = [...schedules]
    .filter((s) => s.active)
    .sort((a, b) => new Date(a.date) - new Date(b.date))[0];

  return (
    <div className="page-layout">
      <Sidebar />

      <div className="page-content">
        <TopBar />

        <div className="dashboard-body">
          {/* Cleaning Schedule Section */}
          <div className="schedule-card">
            <div className="schedule-header">
              <h2 style={{ color: "#ffffff" }}>Cleaning Schedule</h2>
              <button className="add-btn" onClick={() => setShowAddModal(true)}>
                <FaPlus /> Add Schedule
              </button>
            </div>

            <table className="schedule-table">
              <thead>
                <tr>
                  <th>Schedule Name</th>
                  <th>Date</th>
                  <th>Day</th>
                  <th>Time</th>
                  <th>Repeat</th>
                  <th>Map</th>
                  <th>Status</th>
                  <th>Action</th>
                </tr>
              </thead>
              <tbody>
                {schedules.length === 0 ? (
                  <tr>
                    <td colSpan="8" className="no-schedule-text" style={{ color: "#e2e8f0" }}>
                      No schedules yet. Click "Add Schedule" to create one.
                    </td>
                  </tr>
                ) : (
                  schedules.map((s) => (
                    <tr key={s.id}>
                      <td>{s.name}</td>
                      <td>{s.date}</td>
                      <td>{s.day}</td>
                      <td>{s.time}</td>
                      <td>{s.repeat}</td>
                      <td>{s.mapName || "—"}</td>
                      <td>
                        <label className="switch">
                          <input
                            type="checkbox"
                            checked={s.active}
                            onChange={() => toggleActive(s.id)}
                          />
                          <span className="slider"></span>
                        </label>
                      </td>
                      <td className="action-icons">
                        <FaEdit className="edit-icon" onClick={() => openEdit(s)} />
                        <FaTrash className="delete-icon" onClick={() => deleteSchedule(s.id)} />
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>

          {/* Upcoming */}
          <div className="upcoming-card">
            <h3 style={{ color: "#ffffff" }}>Upcoming Schedule</h3>
            {upcoming ? (
              <div className="upcoming-item">
                <div>
                  <h4>{upcoming.name}</h4>
                  <p>{upcoming.date} ({upcoming.day})</p>
                </div>
                <div className="upcoming-time">
                  <p>Starts at</p>
                  <h4>{upcoming.time}</h4>
                </div>
                <span className="active-badge">Active</span>
              </div>
            ) : (
              <p style={{ color: "#e2e8f0" }}>No upcoming active schedules.</p>
            )}
          </div>

          {/* Saved Maps */}
          <div className="upcoming-card">
            <h3 style={{ color: "#ffffff" }}>
              <FaMapMarkedAlt style={{ marginRight: "8px" }} />
              Saved Maps
            </h3>
            {savedMaps.length === 0 ? (
              <p className="no-maps-text" style={{ color: "#e2e8f0" }}>
                No saved maps yet. Complete a cleaning from Dashboard to save maps.
              </p>
            ) : (
              <div className="saved-maps-grid">
                {savedMaps.map((m) => (
                  <div className="saved-map-card" key={m.id}>
                    <div>
                      <h4>{m.name}</h4>
                      <p>{m.date}</p>
                      <p className="map-progress-tag">{m.progress || 0}% cleaned</p>
                    </div>
                    <FaTrash className="delete-icon" onClick={() => deleteMap(m.id)} />
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Add/Edit Modal */}
      {showAddModal && (
        <div className="modal-overlay">
          <div className="modal-box">
            <h3 style={{ color: "#ffffff" }}>{editingId ? "Edit Schedule" : "Add New Schedule"}</h3>
            <p className="modal-sub">
              {editingId ? "Update schedule details" : "Create a new cleaning schedule"}
            </p>

            <label className="form-label">Schedule Name</label>
            <input
              type="text"
              className="modal-input"
              value={formName}
              onChange={(e) => setFormName(e.target.value)}
              placeholder="e.g. Weekend Deep Clean"
            />

            <label className="form-label">Date</label>
            <input
              type="date"
              className="modal-input"
              value={formDate}
              onChange={(e) => setFormDate(e.target.value)}
            />

            <label className="form-label">Day</label>
            <input
              type="text"
              className="modal-input"
              value={formDay}
              onChange={(e) => setFormDay(e.target.value)}
              placeholder="e.g. Monday / Weekdays"
            />

            <label className="form-label">Time</label>
            <input
              type="time"
              className="modal-input"
              value={formTime}
              onChange={(e) => setFormTime(e.target.value)}
            />

            <label className="form-label">Repeat</label>
            <select className="modal-input" value={formRepeat} onChange={(e) => setFormRepeat(e.target.value)}>
              <option value="Once">Once</option>
              <option value="Daily">Daily</option>
              <option value="Weekly">Weekly</option>
              <option value="Monthly">Monthly</option>
            </select>

            <label className="form-label">Select Map (optional)</label>
            <select className="modal-input" value={formMap} onChange={(e) => setFormMap(e.target.value)}>
              <option value="">-- No map --</option>
              {savedMaps.map((m) => (
                <option key={m.id} value={m.name}>{m.name}</option>
              ))}
            </select>

            <div className="modal-buttons">
              <button className="modal-btn cancel" onClick={() => { setShowAddModal(false); resetForm(); }}>
                Cancel
              </button>
              <button className="modal-btn save" onClick={handleSaveSchedule}>
                {editingId ? "Update Schedule" : "Add Schedule"}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

export default CleaningSchedule;