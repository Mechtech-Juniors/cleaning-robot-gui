# Autonomous Navigation for Cleaning Robot

## Quick Start

This package provides autonomous navigation using Nav2 with AMCL localization.

### Prerequisites

1. **Simulation running** (terminal 1):
# Autonomous Navigation for Cleaning Robot

This package runs Nav2 (Humble) to provide autonomous navigation and obstacle avoidance for the cleaning robot using a saved map and AMCL localization.

Location of important files
---------------------------
- `launch/navigation.launch.py` — Nav2 bringup wrapper that accepts a `map` argument.
- `config/nav2_params.yaml` — Nav2 configuration (AMCL, map server, planners, controllers, costmaps).
- `rviz/navigation.rviz` — RViz config with map, costmaps, global/local plans and navigation tools.

Prerequisites
-------------
1. A built workspace and sourced install:

```bash
cd /home/tejas/cleaning_bot
colcon build
source install/setup.bash
```

2. A running simulation that publishes `/scan`, `/odom`, and TF (from `cleaning_robot_description`):

```bash
ros2 launch cleaning_robot_description simulation.launch.py
```

3. A saved map produced by `cleaning_robot_mapping` (example path):

```
/home/tejas/cleaning_bot/src/cleaning_robot_mapping/maps/cleaning_map.yaml
```

Start Navigation
----------------
Run Nav2 with your saved map (absolute path):

```bash
source /opt/ros/humble/setup.bash
source /home/tejas/cleaning_bot/install/setup.bash
ros2 launch cleaning_robot_navigation navigation.launch.py map:=/home/tejas/cleaning_bot/src/cleaning_robot_mapping/maps/cleaning_map.yaml
```

RViz Workflow
-------------
1. Use the `2D Pose Estimate` tool to give AMCL an initial pose for the robot.
2. Wait until AMCL converges (particle cloud stabilizes and `/amcl_pose` looks reasonable).
3. Use the `Nav2 Goal` tool to click a navigation goal on the map. The planner will compute a global path and the controller will execute it while avoiding obstacles detected via `/scan`.

Common Troubleshooting
----------------------
- "No map loaded": Ensure `map` argument points to a valid `.yaml` file and the corresponding `.pgm` image is in the same folder.
- "No transform from base_footprint to map": Set initial pose in RViz; confirm `/tf` is being published.
- "Robot does not move": Confirm `/cmd_vel` is being published by the controller and that Gazebo's diff drive plugin accepts `/cmd_vel`.
- "Robot hits obstacles": Reduce `inflation_radius` or increase `robot_radius` in `nav2_params.yaml` to increase clearance.

Tuning notes
------------
- Controller `desired_linear_vel` and `lookahead_dist` determine responsiveness vs. smoothness. For a small differential-drive robot, start with `desired_linear_vel: 0.25` and `lookahead_dist: 0.6`.
- Costmap `inflation_radius` of `0.55` provides a safe buffer; reduce if the robot is too conservative.

Contact
-------
Maintainer: Tejas
```
