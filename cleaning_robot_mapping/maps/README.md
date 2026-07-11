# Saved maps will be stored here

## Saving a Map

After completing mapping, save the map using:

```bash
ros2 run nav2_map_server map_saver_cli -f /home/tejas/cleaning_bot/src/cleaning_robot_mapping/maps/cleaning_map
```

This will create two files:
- `cleaning_map.yaml` - Map metadata and configuration
- `cleaning_map.pgm` - Map image file

## Map Loading

Maps are loaded by the navigation package using the map argument:

```bash
ros2 launch cleaning_robot_navigation navigation.launch.py map:=/home/tejas/cleaning_bot/src/cleaning_robot_mapping/maps/cleaning_map.yaml
```

Note: Provide the full path to the .yaml file, not .pgm
