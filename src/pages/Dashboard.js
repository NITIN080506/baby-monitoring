// src/pages/Dashboard.js

import React, { useEffect, useRef, useState } from "react";
import { db } from "../firebase";
import { ref, onValue, set } from "firebase/database";
import { motion } from "framer-motion";
import "../styles/dashboard.css";

function Dashboard() {
  const [events, setEvents] = useState([]);
  const [status, setStatus] = useState("off");

  const [drawing, setDrawing] = useState(false);
  const [rect, setRect] = useState(null);

  const canvasRef = useRef(null);
  const containerRef = useRef(null);

  // 🔥 FETCH DATA
  useEffect(() => {
    onValue(ref(db, "events"), (snap) => {
      const data = snap.val() || {};
      setEvents(Object.values(data).reverse());
    });

    onValue(ref(db, "control/status"), (snap) => {
      setStatus(snap.val() || "off");
    });
  }, []);

  const toggleMonitoring = (val) => {
    set(ref(db, "control/status"), val);
  };

  // 🔥 FIX CANVAS SIZE EXACTLY = CONTAINER
  useEffect(() => {
    const canvas = canvasRef.current;
    const container = containerRef.current;

    if (canvas && container) {
      canvas.width = container.clientWidth;
      canvas.height = container.clientHeight;
    }
  });

  // 🔥 SIMPLE + ACCURATE COORDS (NO SCALING BUGS)
  const getCoords = (e) => {
    const rect = canvasRef.current.getBoundingClientRect();

    return {
      x: e.clientX - rect.left,
      y: e.clientY - rect.top
    };
  };

  // 🖱 START DRAW
  const handleMouseDown = (e) => {
    setDrawing(true);
    const { x, y } = getCoords(e);
    setRect({ x1: x, y1: y, x2: x, y2: y });
  };

  // 🌍 GLOBAL TRACKING (NEVER STOPS)
  useEffect(() => {
    const handleMove = (e) => {
      if (!drawing) return;
      const { x, y } = getCoords(e);
      setRect((prev) => ({ ...prev, x2: x, y2: y }));
    };

    const handleUp = () => setDrawing(false);

    window.addEventListener("mousemove", handleMove);
    window.addEventListener("mouseup", handleUp);

    return () => {
      window.removeEventListener("mousemove", handleMove);
      window.removeEventListener("mouseup", handleUp);
    };
  }, [drawing]);

  // 🎨 DRAW
  useEffect(() => {
    const canvas = canvasRef.current;
    const ctx = canvas.getContext("2d");

    ctx.clearRect(0, 0, canvas.width, canvas.height);

    if (rect) {
      ctx.strokeStyle = "#ff5252";
      ctx.lineWidth = 2;
      ctx.strokeRect(rect.x1, rect.y1, rect.x2 - rect.x1, rect.y2 - rect.y1);
    }
  }, [rect]);

  // 💾 SAVE
  const saveZone = () => {
    if (!rect) return;

    const canvas = canvasRef.current;

    const zone = {
      x1: rect.x1 / canvas.width,
      y1: rect.y1 / canvas.height,
      x2: rect.x2 / canvas.width,
      y2: rect.y2 / canvas.height,
    };

    set(ref(db, "safe_zone"), zone);
  };

  const resetZone = () => {
    setRect(null);
    set(ref(db, "safe_zone"), null);
  };

  // 📊 ANALYTICS
  const total = events.length;
  const moves = events.filter(e => e.type === "baby_moved").length;
  const cries = events.filter(e => e.type === "cry_detected").length;
  const localVideoFeedUrl = "http://10.246.0.74:5000/video";
  const videoFeedUrl =
    process.env.REACT_APP_VIDEO_URL ||
    (window.location.hostname === "localhost" ? localVideoFeedUrl : "");

  return (
    <div className="dashboard">

      <motion.div className="header">
        <div className="title">👶 Smart Baby Monitor</div>
        <div className={`status ${status}`}>{status.toUpperCase()}</div>
      </motion.div>

      <div className="controls">
        <button className="start" onClick={() => toggleMonitoring("on")}>▶ Start</button>
        <button className="stop" onClick={() => toggleMonitoring("off")}>⏹ Stop</button>
      </div>

      {/* ANALYTICS */}
      <div style={{ marginBottom: "20px" }}>
        <h3>📊 Analytics</h3>
        <p>Total Alerts: {total}</p>
        <p>Movements: {moves}</p>
        <p>Cries: {cries}</p>
      </div>

      <div className="main">

        {/* VIDEO */}
        <div className="video-card">
          <h3>📹 Live Feed</h3>

          <div
            ref={containerRef}
            style={{
              position: "relative",
              width: "100%",
              maxWidth: "600px",
              aspectRatio: "4/3"
            }}
          >
            {status === "on" ? (
              <img
                src={videoFeedUrl}
                alt="feed"
                style={{
                  width: "100%",
                  height: "100%",
                  objectFit: "cover"
                }}
              />
            ) : (
              <div className="off-box">Monitoring OFF</div>
            )}

            <canvas
              ref={canvasRef}
              style={{
                position: "absolute",
                top: 0,
                left: 0
              }}
              onMouseDown={handleMouseDown}
            />
          </div>

          <div className="zone-controls">
            <button className="save" onClick={saveZone}>Save Zone</button>
            <button className="reset" onClick={resetZone}>Reset</button>
          </div>
        </div>

        {/* LOGS */}
        <div className="logs-card">
          <h3>🚨 Alerts</h3>

          {events.map((e, i) => (
            <div key={i} className="log-item">
              🕒 {e.time}<br />
              <strong>{e.type}</strong>
            </div>
          ))}
        </div>

      </div>
    </div>
  );
}

export default Dashboard;