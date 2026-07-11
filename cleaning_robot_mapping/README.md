cleaning_robot_mapping
======================

Overview
--------
This package provides a mapping setup using `slam_toolbox` (online async mode) to build a 2D occupancy map of the Gazebo environment produced by `cleaning_robot_description`.

Contents
--------
- `config/mapper_params_online_async.yaml` — slam_toolbox parameters tuned for Gazebo simulation.
- `launch/mapping.launch.py` — starts `slam_toolbox` (async) and RViz for mapping visualization.
- `rviz/mapping.rviz` — RViz configuration to view `map`, `scan`, and robot pose.
- `maps/README.md` — notes on where saved maps are stored.

Build
-----
From the workspace root:

```bash
cd /home/tejas/cleaning_bot
colcon build --packages-select cleaning_robot_mapping
source install/setup.bash
```

Run mapping
-----------
1. Start the simulation (Gazebo + robot):

```bash
cd /home/tejas/cleaning_bot
source install/setup.bash
ros2 launch cleaning_robot_description simulation.launch.py
```

2. Start mapping node and RViz:

```bash
source /opt/ros/humble/setup.bash
source /home/tejas/cleaning_bot/install/setup.bash
ros2 launch cleaning_robot_mapping mapping.launch.py
```

3. Teleoperate the robot to explore the environment (see teleop in `cleaning_robot_description`).

Save a map
----------
After you are satisfied with the map, save it to the `maps` folder:

```bash
ros2 run nav2_map_server map_saver_cli -f /home/tejas/cleaning_bot/src/cleaning_robot_mapping/maps/cleaning_map
```

This will produce `cleaning_map.yaml` and `cleaning_map.pgm` in the `maps` directory.

Tips
----
- Ensure `use_sim_time` is true for `slam_toolbox` (the launch file sets that).
- Move the robot slowly while mapping to improve scan matching quality.
- Increase `resolution` in `mapper_params_online_async.yaml` if you need higher-fidelity maps (at cost of computation).

Contact
-------
Maintainer: Tejas
