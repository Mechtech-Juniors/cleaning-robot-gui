# Coverage Navigation Package for Cleaning Robot

## 1. Package Purpose

`coverage_navigation` हे ROS2 Humble package cleaning robot साठी बनवले आहे.

या package चा main purpose असा आहे:

- User RViz मधून cleaning area select करेल.
- Package त्या selected area मध्ये coverage path generate करेल.
- Robot lawn-mower / zig-zag pattern मध्ये selected area clean करेल.
- Robot Nav2 वापरून autonomous navigation करेल.
- Obstacle avoidance Nav2 local planner कडून होईल.
- Obstacle मुळे failed झालेले goals शेवटी पुन्हा retry होतील.
- सर्व coverage complete झाल्यावर robot stop होईल.

---

## 2. Current Robot System

Robot मध्ये आधीपासून खालील systems working आहेत:

1. Teleop control working आहे.
2. Robot differential drive आहे.
3. Mapping working आहे.
4. Autonomous navigation working आहे.
5. Obstacle avoidance working आहे.
6. Nav2 वापरून robot goal reach करतो.

`coverage_navigation` package हे existing hardware आणि navigation system वर add-on म्हणून काम करेल.

---

## 3. System Flow

```text
Hardware Launch
      ↓
Navigation Launch
      ↓
Coverage Navigation Launch
      ↓
RViz मधून area select
      ↓
Generate coverage path
      ↓
Start cleaning
      ↓
Nav2 one-by-one goals follow करेल
      ↓
Failed goals शेवटी retry होतील
      ↓
Cleaning complete
      ↓
Return to home and clear coverage data
```

---

## 4. Package Structure

```text
coverage_navigation/
├── coverage_navigation
│   ├── __init__.py
│   └── coverage_node.py
├── launch
│   └── coverage_navigation.launch.py
├── config
│   └── coverage_params.yaml
├── behavior_trees
│   └── coverage_nav.xml
├── resource
│   └── coverage_navigation
├── package.xml
├── setup.py
└── setup.cfg
```

---

## 5. Create Package

```bash
cd ~/cleaning_bot/src

ros2 pkg create coverage_navigation \
  --build-type ament_python \
  --dependencies rclpy geometry_msgs nav_msgs visualization_msgs std_srvs nav2_simple_commander
```

Create extra folders:

```bash
cd ~/cleaning_bot/src/coverage_navigation

mkdir -p launch config behavior_trees
touch behavior_trees/coverage_nav.xml
```

---

## 6. Required Dependency

जर `nav2_simple_commander` error आला तर install करा:

```bash
sudo apt update
sudo apt install ros-humble-nav2-simple-commander
```

---

## 7. Main Files

### 7.1 `coverage_node.py`

हा main node आहे.

तो खालील काम करतो:

- `/clicked_point` topic वरून RViz points घेतो.
- Selected polygon save करतो.
- Polygon मध्ये lawn-mower coverage path generate करतो.
- `/coverage_path` topic publish करतो.
- `/coverage_markers` topic publish करतो.
- Nav2 ला one-by-one goals पाठवतो.
- Failed goals शेवटी retry करतो.

---

### 7.2 `coverage_params.yaml`

Important parameters:

```yaml
coverage_node:
  ros__parameters:
    map_frame: "map"
    coverage_spacing: 0.35
    min_polygon_points: 3
    waypoint_step: 0.50
    goal_timeout_sec: 120.0
    retry_failed_goals: true
    max_retry_count: 2
    publish_markers: true
```

Parameter meaning:

| Parameter | Meaning |
|---|---|
| `map_frame` | Robot map frame |
| `coverage_spacing` | Cleaning lines मधील distance |
| `min_polygon_points` | Area select करण्यासाठी minimum points |
| `waypoint_step` | प्रत्येक waypoint मधील distance |
| `goal_timeout_sec` | एक goal complete होण्यासाठी max time |
| `retry_failed_goals` | Failed goals शेवटी retry करायचे का |
| `max_retry_count` | Failed goals किती वेळा retry करायचे |
| `publish_markers` | RViz marker publish करायचे का |
| `return_home_after_coverage` | Coverage complete झाल्यावर robot home position कडे परत जाईल का |
| `home_global_frame` | Home pose saving साठी global TF frame |
| `home_robot_frame` | Robot base frame जेव्हा home pose save करायचा |
| `cmd_vel_topic` | robot stop करण्यासाठी published /cmd_vel topic |
| `clear_markers_after_complete` | coverage complete नंतर RViz markers delete करायचे का |
| `stop_cmd_repeat_count` | stop command किती वेळा publish करायचे |
| `stop_cmd_rate_hz` | stop commands किती Hz ने publish करायचे |

---

## 8. Build Package

```bash
cd ~/cleaning_bot

colcon build --packages-select coverage_navigation

source install/setup.bash
```

---

## 9. Run Process

### Terminal 1: Hardware Launch

```bash
ros2 launch cleaning_robot cleaning_robot_launch.py
```

---

### Terminal 2: Navigation Launch

Example:

```bash
ros2 launch cleaning_robot_navigation cleaning_robot_navigation.launch.py map:=/home/svr/ROBOMUSE_WS/neww.yaml
```

किंवा तुमचा actual map path वापरा:

```bash
ros2 launch cleaning_robot_navigation cleaning_robot_navigation.launch.py map:=/home/svr/ui_ws/src/delivery_ui/maps/clean2.yaml
```

---

### Terminal 3: Coverage Navigation Launch

```bash
cd ~/cleaning_bot
source install/setup.bash

ros2 launch coverage_navigation coverage_navigation.launch.py
```

---

## 10. RViz Area Selection

RViz मध्ये:

1. Fixed Frame `map` ठेवा.
2. Toolbar मधून **Publish Point** select करा.
3. Cleaning area चे boundary points click करा.
4. Minimum 3 points select करा.
5. Points clockwise किंवा anti-clockwise order मध्ये select करा.

Example square area:

```text
Point 1: bottom-left
Point 2: bottom-right
Point 3: top-right
Point 4: top-left
```

---

## 11. Generate Coverage Path

Area select केल्यानंतर:

```bash
ros2 service call /coverage/generate_path std_srvs/srv/Trigger {}
```

RViz मध्ये path पाहण्यासाठी:

```text
Add -> By topic -> /coverage_path -> Path
```

Markers पाहण्यासाठी:

```text
Add -> By topic -> /coverage_markers -> MarkerArray
```

---

## 12. Start Cleaning

```bash
ros2 service call /coverage/start std_srvs/srv/Trigger {}
```

---

## 13. Clear Selected Area

नवीन area select करायचा असेल तर:

```bash
ros2 service call /coverage/clear std_srvs/srv/Trigger {}
```

---

## 14. Available Services

```bash
ros2 service list | grep coverage
```

Expected output:

```text
/coverage/start
/coverage/clear
/coverage/generate_path
```

Service usage:

| Service | Use |
|---|---|
| `/coverage/generate_path` | Selected area मध्ये coverage path generate करते |
| `/coverage/start` | Cleaning start करते |
| `/coverage/clear` | Selected polygon आणि path clear करते |

---

## 15. Available Topics

```bash
ros2 topic list | grep coverage
```

Expected output:

```text
/coverage_path
/coverage_markers
```

Topic usage:

| Topic | Use |
|---|---|
| `/coverage_path` | Generated coverage path publish करतो |
| `/coverage_markers` | RViz मध्ये selected points आणि polygon show करतो |

---

## 16. Debug Commands

Check RViz clicked points:

```bash
ros2 topic echo /clicked_point
```

Check coverage services:

```bash
ros2 service list | grep coverage
```

Check coverage topics:

```bash
ros2 topic list | grep coverage
```

Check node running आहे का:

```bash
ros2 node list | grep coverage
```

Check params:

```bash
ros2 param list /coverage_node
```

Check specific param:

```bash
ros2 param get /coverage_node coverage_spacing
```

---

## 17. Obstacle Handling Logic

Obstacle avoidance या package मध्ये manually केलेले नाही.

Obstacle handling Nav2 कडून होईल:

```text
coverage_node
   ↓
Nav2 goal
   ↓
Global planner path generate करतो
   ↓
Local planner obstacle avoid करतो
   ↓
Goal reached झाला तर next waypoint
   ↓
Goal failed झाला तर failed list मध्ये save
   ↓
सर्व goals नंतर failed goals retry
```

Temporary obstacle असेल तर robot शेवटी तो area clean करण्याचा पुन्हा try करेल.

Permanent obstacle असेल तर तो point failed राहू शकतो.

---

## 18. Coverage Spacing Tuning

`coverage_spacing` robot brush width / cleaning width नुसार set करा.

Examples:

```text
Brush width 30 cm -> coverage_spacing: 0.30
Brush width 40 cm -> coverage_spacing: 0.40
Brush width 50 cm -> coverage_spacing: 0.50
```

Overlap हवा असेल तर spacing थोडा कमी ठेवा.

Example:

```text
Brush width 40 cm असेल तर coverage_spacing 0.30 किंवा 0.35 ठेवा.
```

---

## 19. Common Issues and Solutions

### Issue 1: `/clicked_point` वर data येत नाही

Check:

```bash
ros2 topic echo /clicked_point
```

Solution:

- RViz Fixed Frame `map` आहे का check करा.
- RViz मध्ये **Publish Point** tool वापरा.

---

### Issue 2: Coverage service दिसत नाही

Check:

```bash
ros2 node list
ros2 service list | grep coverage
```

Solution:

```bash
cd ~/cleaning_bot
source install/setup.bash
ros2 launch coverage_navigation coverage_navigation.launch.py
```

---

### Issue 3: Robot goal follow करत नाही

Check:

```bash
ros2 action list | grep navigate
```

Expected Nav2 action:

```text
/navigate_to_pose
```

Solution:

- Navigation launch properly start आहे का check करा.
- Map load झाला आहे का check करा.
- Robot localized आहे का check करा.
- RViz मध्ये initial pose दिला आहे का check करा.

---

### Issue 4: Path generate होत नाही

Possible reasons:

- Minimum 3 points select केलेले नाहीत.
- Points चुकीच्या order मध्ये select केले आहेत.
- Polygon खूप छोटा आहे.
- `coverage_spacing` खूप मोठा आहे.

Solution:

```bash
ros2 service call /coverage/clear std_srvs/srv/Trigger {}
```

नंतर पुन्हा area select करा.

---

### Issue 5: Some goals failed

Possible reasons:

- Obstacle आहे.
- Goal occupied cell मध्ये आहे.
- Nav2 costmap मध्ये inflation जास्त आहे.
- Robot त्या जागी physically जाऊ शकत नाही.

Solution:

- Failed goals retry होतील.
- Permanent obstacle असेल तर तो area skip होईल.
- `coverage_spacing` आणि `waypoint_step` tune करा.

---

## 20. Final Command Flow

```bash
# Terminal 1
ros2 launch cleaning_robot cleaning_robot_launch.py
```

```bash
# Terminal 2
ros2 launch cleaning_robot_navigation cleaning_robot_navigation.launch.py map:=/home/svr/ROBOMUSE_WS/neww.yaml
```

```bash
# Terminal 3
cd ~/cleaning_bot
source install/setup.bash
ros2 launch coverage_navigation coverage_navigation.launch.py
```

RViz मधून area select करा.

```bash
ros2 service call /coverage/generate_path std_srvs/srv/Trigger {}
```

```bash
ros2 service call /coverage/start std_srvs/srv/Trigger {}
```

---

## 21. Future Improvements

पुढील version मध्ये खालील features add करता येतील:

1. UI मधून polygon area selection.
2. Pause / Resume cleaning.
3. Cleaning motor ON/OFF service integration.
4. Cleaned area tracking.
5. Remaining uncleaned area detection.
6. OccupancyGrid वापरून obstacle-aware coverage path.
7. Return-to-dock after cleaning.
8. Save and load coverage areas.
9. Multiple room cleaning.
10. Web API integration.

---

## 22. Notes

हे package first practical version आहे.

यामध्ये:

- Area RViz मधून select होतो.
- Coverage path generated होतो.
- Nav2 goals one-by-one execute होतात.
- Obstacle avoidance Nav2 कडून होते.
- Failed goals शेवटी retry होतात.

हे package existing cleaning robot hardware आणि navigation setup सोबत integrate करण्यासाठी बनवले आहे.
