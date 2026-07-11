cleaning_robot_description
=========================

Overview
--------
This package contains the robot description (URDF/xacro), Gazebo world, RViz configuration and example launch files to run the cleaning robot simulation.

Contents
--------
- `urdf/cleaning_robot.urdf.xacro` — robot model with base, wheels, casters, lidar and IMU, and Gazebo plugins.
- `urdf/gazebo_macros.xacro` — placeholder macros file.
- `worlds/cleaning_world.world` — simple Gazebo world with walls and static obstacles.
- `launch/simulation.launch.py` — launches Gazebo, spawns the robot, starts `robot_state_publisher` and RViz.
- `launch/display.launch.py` — starts `robot_state_publisher` and RViz only (no Gazebo).
- `rviz/robot_view.rviz` — RViz config showing RobotModel, TF, LaserScan and Odometry.
- `config/teleop_note.txt` — teleop instructions.

Build
-----
From the workspace root:

```bash
cd /home/tejas/cleaning_bot
colcon build --packages-select cleaning_robot_description
source install/setup.bash
```

Run simulation
--------------
Start the full simulation (Gazebo + robot + RViz):

```bash
cd /home/tejas/cleaning_bot
source install/setup.bash
ros2 launch cleaning_robot_description simulation.launch.py
```

Show only robot in RViz (no Gazebo):

```bash
cd /home/tejas/cleaning_bot
source install/setup.bash
ros2 launch cleaning_robot_description display.launch.py
```

Teleop (keyboard)
------------------
In another terminal:

```bash
source /opt/ros/humble/setup.bash
source /home/tejas/cleaning_bot/install/setup.bash
ros2 run teleop_twist_keyboard teleop_twist_keyboard
```

Notes & Troubleshooting
-----------------------
- All launch files use `use_sim_time` — ensure you start the simulation launch with simulation time enabled (default true).
- If the robot does not appear in Gazebo, check `spawn_entity.py` output and ensure the URDF path resolves (the launch has been updated to use absolute paths).
- If `/scan` or `/odom` don't appear, verify Gazebo plugins loaded and `libgazebo_ros_diff_drive.so` is available in your Gazebo installation.
- To inspect TF frames: `ros2 run tf2_tools view_frames` then open `frames.pdf`.

Contact
-------
Maintainer: Tejas
