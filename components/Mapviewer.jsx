import React, { useEffect, useRef } from "react";
import ROSLIB from "roslib";
import rosService from "../utils/rosService";
import "./MapViewer.css";

const MapViewer = () => {
  const viewerRef = useRef(null);

  useEffect(() => {
    let viewer;
    let gridClient;
    let interval;

    const initMap = () => {
      if (!window.ROS2D || !window.NAV2D) {
        console.log("Waiting for ROS2D...");
        return;
      }

      if (!rosService.ros) {
        console.log("Waiting for ROS connection...");
        return;
      }

      if (viewerRef.current.children.length > 0) return;

      viewer = new window.ROS2D.Viewer({
        divID: "map",
        width: viewerRef.current.clientWidth,
        height: viewerRef.current.clientHeight,
      });

      gridClient = new window.NAV2D.OccupancyGridClientNav({
        ros: rosService.ros,
        rootObject: viewer.scene,
        viewer: viewer,
        serverName: "/navigate_to_pose",
        withOrientation: true,
      });

      gridClient.on("change", () => {
        viewer.scaleToDimensions(
          gridClient.currentGrid.width,
          gridClient.currentGrid.height
        );

        viewer.shift(
          gridClient.currentGrid.pose.position.x,
          gridClient.currentGrid.pose.position.y
        );
      });

      console.log("Map Loaded Successfully");
    };

    rosService.connect().then(() => {
      interval = setInterval(() => {
        if (viewerRef.current) {
          initMap();

          if (viewerRef.current.children.length > 0) {
            clearInterval(interval);
          }
        }
      }, 500);
    });

    return () => {
      clearInterval(interval);

      if (viewerRef.current) {
        viewerRef.current.innerHTML = "";
      }
    };
  }, []);

  return (
    <div className="map-container">
      <div id="map" ref={viewerRef}></div>
    </div>
  );
};

export default MapViewer;