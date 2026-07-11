#!/usr/bin/env python3

import math
import time
from typing import List, Tuple
from unittest import result

from shapely import transform

import rclpy
from rclpy.duration import Duration
from rclpy.node import Node

import tf2_ros
from geometry_msgs.msg import PointStamped, PoseStamped, Twist
from nav_msgs.msg import Path
from std_srvs.srv import Trigger
from rclpy.action import ActionServer
from cleaning_robot_interfaces.action import GenerateCoverage
from std_msgs.msg import Bool, Float32

from visualization_msgs import msg
from visualization_msgs.msg import Marker, MarkerArray

from nav2_simple_commander.robot_navigator import BasicNavigator, TaskResult


Point2D = Tuple[float, float]


class CoverageNavigationNode(Node):
    def __init__(self):
        super().__init__('coverage_node')

        self.declare_parameter('map_frame', 'map')
        self.declare_parameter('coverage_spacing', 0.35)
        self.declare_parameter('coverage_pattern', 'both')
        self.declare_parameter('first_sweep_direction', 'vertical')
        self.declare_parameter('min_polygon_points', 3)
        self.declare_parameter('waypoint_step', 100.0)
        self.declare_parameter('goal_timeout_sec', 120.0)
        self.declare_parameter('retry_failed_goals', True)
        self.declare_parameter('max_retry_count', 2)
        self.declare_parameter('publish_markers', True)
        self.declare_parameter('return_home_after_coverage', True)
        self.declare_parameter('home_global_frame', 'map')
        self.declare_parameter('home_robot_frame', 'base_footprint')
        self.declare_parameter('cmd_vel_topic', '/cmd_vel')
        self.declare_parameter('clear_markers_after_complete', True)
        self.declare_parameter('stop_cmd_repeat_count', 10)
        self.declare_parameter('stop_cmd_rate_hz', 10.0)

        self.use_sim_time = bool(self.get_parameter('use_sim_time').value)
        self.map_frame = self.get_parameter('map_frame').value
        self.coverage_spacing = float(self.get_parameter('coverage_spacing').value)
        self.coverage_pattern = str(self.get_parameter('coverage_pattern').value).lower()
        self.first_sweep_direction = str(self.get_parameter('first_sweep_direction').value).lower()
        self.min_polygon_points = int(self.get_parameter('min_polygon_points').value)
        self.waypoint_step = float(self.get_parameter('waypoint_step').value)
        self.goal_timeout_sec = float(self.get_parameter('goal_timeout_sec').value)
        self.retry_failed_goals = bool(self.get_parameter('retry_failed_goals').value)
        self.max_retry_count = int(self.get_parameter('max_retry_count').value)
        self.publish_markers = bool(self.get_parameter('publish_markers').value)
        self.return_home_after_coverage = bool(self.get_parameter('return_home_after_coverage').value)
        self.home_global_frame = self.get_parameter('home_global_frame').value
        self.home_robot_frame = self.get_parameter('home_robot_frame').value
        self.cmd_vel_topic = self.get_parameter('cmd_vel_topic').value
        self.clear_markers_after_complete = bool(self.get_parameter('clear_markers_after_complete').value)
        self.stop_cmd_repeat_count = int(self.get_parameter('stop_cmd_repeat_count').value)
        self.stop_cmd_rate_hz = float(self.get_parameter('stop_cmd_rate_hz').value)

        self.polygon_points: List[Point2D] = []
        self.zones: List[List[Point2D]] = []
        self.coverage_waypoints: List[PoseStamped] = []
        self.home_pose: PoseStamped | None = None

        self.navigator = BasicNavigator()
        

        self.tf_buffer = tf2_ros.Buffer()
        self.tf_listener = tf2_ros.TransformListener(self.tf_buffer, self)
        self.saved_pose = None
        self.get_logger().info('Waiting for Nav2 to become active...')
        self.navigator.waitUntilNav2Active()
        self.save_home_pose()
        self.paused = False
        self.dirty_tank_full = False
        self.dirty_water_empty = True
        self.clean_water_empty = False
        self.clean_water_full = True
        self.pause_index = 0
        self.clean_water_empty = False
    

        self.clicked_point_sub = self.create_subscription(
            PointStamped,
            '/clicked_point',
            self.clicked_point_callback,
            10
        )

        self.path_pub = self.create_publisher(Path, '/coverage_path', 10)
        self.marker_pub = self.create_publisher(MarkerArray, '/coverage_markers', 10)
        self.stop_cmd_pub = self.create_publisher(Twist, self.cmd_vel_topic, 10)

        self.coverage_action_server = ActionServer(
            self,
            GenerateCoverage,
            '/coverage/start',
            self.execute_coverage_callback
        )
        self.commit_srv = self.create_service(
            Trigger,
            '/coverage/commit_zone',
            self.commit_zone_callback
        )

        self.clear_srv = self.create_service(
            Trigger,
            '/coverage/clear',
            self.clear_coverage_callback
        )

        self.generate_srv = self.create_service(
            Trigger,
            '/coverage/generate_path',
            self.generate_path_callback
        )

        self.pause_srv = self.create_service(
            Trigger,
            "/coverage/pause",
            self.pause_callback
        )

        self.resume_srv = self.create_service(
            Trigger,
            "/coverage/resume",
            self.resume_callback
        )

        self.create_subscription(
            Bool,
            "/dirty_tank_full",
            self.dirty_water_callback,
            10
        )

        self.create_subscription(
            Bool,
            "/dirty_water_empty",
            self.dirty_water_empty_callback,
            10
        )

        self.create_subscription(
            Bool,
            "/clean_water_empty",
            self.clean_water_empty_callback,
            10
        )

        self.create_subscription(
            Bool,
            "/clean_water_full",
            self.clean_water_full_callback,
            10
        )

        self.controller_pub = self.create_publisher(
            Bool,
            "/coverage_controller_enable",
            10
        )

    

        self.get_logger().info('Coverage Navigation Node started.')
        self.get_logger().info('Use RViz "Publish Point" tool to select area boundary points.')
        self.get_logger().info('Then call: ros2 service call /coverage/commit_zone std_srvs/srv/Trigger {}')
        self.get_logger().info('Then call: ros2 action send_goal --feedback /coverage/start cleaning_robot_interfaces/action/GenerateCoverage "{start: true}"')

    # -------------------------------------------------------
    # RViz clicked points
    # -------------------------------------------------------
    def clicked_point_callback(self, msg: PointStamped):
        if msg.header.frame_id != self.map_frame:
            self.get_logger().warn(
                f'Clicked point frame is {msg.header.frame_id}, expected {self.map_frame}'
            )

        x = msg.point.x
        y = msg.point.y

        self.polygon_points.append((x, y))

        self.get_logger().info(
            f'Added coverage boundary point {len(self.polygon_points)}: x={x:.2f}, y={y:.2f}'
        )

        self.publish_polygon_markers()

    def commit_current_polygon_to_zones(self) -> Tuple[bool, str]:
        if len(self.polygon_points) < self.min_polygon_points:
            msg = (
                f'Need at least {self.min_polygon_points} points to save a zone. '
                f'Currently got {len(self.polygon_points)}.'
            )
            self.get_logger().warn(msg)
            return False, msg

        self.zones.append(self.polygon_points.copy())
        self.polygon_points.clear()
        self.coverage_waypoints.clear()

        self.publish_empty_path()
        self.publish_delete_markers()

        msg = f'Zone {len(self.zones)} saved. Select another area or start coverage.'
        self.get_logger().info(msg)
        return True, msg

    def commit_zone_callback(self, request, response):
        ok, message = self.commit_current_polygon_to_zones()
        response.success = ok
        response.message = message
        return response

    def dirty_water_callback(self, msg):
        if msg.data:
            self.dirty_tank_full = True
            self.update_robot_state()

    def dirty_water_empty_callback(self, msg):

        self.dirty_water_empty = msg.data

        # False means tank has been emptied
        if not msg.data:

            self.get_logger().info("Dirty tank emptied. Resuming cleaning.")

            self.dirty_tank_full = False

        self.update_robot_state()

    def clean_water_empty_callback(self, msg):

        if not msg.data:

            self.get_logger().info("Clean water tank empty.")

            self.clean_water_empty = True
            self.clean_water_full = False

            self.update_robot_state()

    def clean_water_full_callback(self, msg):

        if msg.data:

            self.get_logger().info("Clean water tank refilled.")

            self.clean_water_full = True
            self.clean_water_empty = False

            self.update_robot_state()

        self.update_robot_state()
    
    def update_robot_state(self):

        self.get_logger().info(
            f"dirty_full={self.dirty_tank_full}, "
            f"dirty_empty={self.dirty_water_empty}, "
            f"clean_empty={self.clean_water_empty}, "
            f"clean_full={self.clean_water_full}, "
        
        )

        # Dirty tank full OR clean water empty -> pause immediately
        if self.dirty_tank_full or self.clean_water_empty:

            if not self.paused:
                self.save_current_pose()

            self.paused = True
            return

        # Resume only when all conditions are satisfied
        if (
            not self.dirty_water_empty and
            self.clean_water_full
        ):

            self.paused = False

        else:

            self.paused = True

    def stop_controllers(self):
        msg = Bool()
        msg.data = False
        self.controller_pub.publish(msg)
        self.get_logger().info("Stopping controllers...")
        time.sleep(5)
        self.get_logger().info("Controllers stopped.")

    def start_controllers(self):
        msg = Bool()
        msg.data = True
        self.controller_pub.publish(msg)
        self.get_logger().info("Starting controllers...")
        time.sleep(5)
        self.get_logger().info("Controllers ready.")


    def save_current_pose(self):

        transform = self.tf_buffer.lookup_transform(
            "map",
            "base_footprint",
            rclpy.time.Time()
        )

        self.saved_pose = PoseStamped()
        self.saved_pose.header.frame_id = "map"

        self.saved_pose.pose.position.x = transform.transform.translation.x
        self.saved_pose.pose.position.y = transform.transform.translation.y
        self.saved_pose.pose.position.z = transform.transform.translation.z

        self.saved_pose.pose.orientation = transform.transform.rotation

        self.get_logger().info("Current pose saved.")

    def return_to_saved_pose(self):

        if self.saved_pose is None:
            self.get_logger().warn("No saved pose available.")
            return

        self.saved_pose.header.stamp = self.get_clock().now().to_msg()
        self.stop_controllers()
        self.navigator.goToPose(self.saved_pose)

        while not self.navigator.isTaskComplete():
            time.sleep(0.2)

        result = self.navigator.getResult()

        if result == TaskResult.SUCCEEDED:
            self.get_logger().info("Returned to saved pose.")
        else:
            self.get_logger().warn("Failed to return to saved pose.")

    def go_home(self):

        if self.home_pose is None:
            if not self.save_home_pose():
                return False

        self.home_pose.header.stamp = self.get_clock().now().to_msg()
        self.stop_controllers()
        self.navigator.goToPose(self.home_pose)

        while not self.navigator.isTaskComplete():
            time.sleep(0.2)

        result = self.navigator.getResult()

        if result == TaskResult.SUCCEEDED:
            self.get_logger().info("Reached home.")
            return True

        self.get_logger().warn("Failed to reach home.")
        return False

    # -------------------------------------------------------
    # Services
    # -------------------------------------------------------
    def clear_coverage_callback(self, request, response):
        self.polygon_points.clear()
        self.zones.clear()
        self.coverage_waypoints.clear()

        self.publish_empty_path()
        self.publish_delete_markers()

        response.success = True
        response.message = 'Coverage polygon and path cleared.'
        self.get_logger().info(response.message)
        return response

    def generate_path_callback(self, request, response):
        # For coverage_pattern=both, publish only the first phase preview.
        # The second phase is generated only after the first phase is fully completed.
        pattern = self.coverage_pattern
        if pattern == 'both':
            pattern = self.first_sweep_direction if self.first_sweep_direction in ('vertical', 'horizontal') else 'vertical'

        ok, message = self.generate_coverage_path(pattern)

        response.success = ok
        response.message = message
        return response
    
    def pause_callback(self, request, response):

        self.paused = True

        self.navigator.cancelTask()

        self.stop_robot()

        response.success = True
        response.message = "Coverage paused."

        return response
    
    def resume_callback(self, request, response):

        self.paused = False

        response.success = True
        response.message = "Coverage resumed."

        return response

    def execute_coverage_callback(self, goal_handle):

        result = GenerateCoverage.Result()
        feedback = GenerateCoverage.Feedback()

        if self.return_home_after_coverage and self.home_pose is None:
            self.save_home_pose()

        self.get_logger().info('Starting coverage cleaning...')

        pattern = self.coverage_pattern
        first = self.first_sweep_direction

        if pattern not in ('vertical', 'horizontal', 'both'):
            self.get_logger().warn(
                f'Invalid coverage_pattern={pattern}. Using both.'
            )
            pattern = 'both'

        if first not in ('vertical', 'horizontal'):
            self.get_logger().warn(
                f'Invalid first_sweep_direction={first}. Using vertical.'
            )
            first = 'vertical'

        if pattern == 'both':
            sweep_order = ['vertical', 'horizontal'] if first == 'vertical' else ['horizontal', 'vertical']
        else:
            sweep_order = [pattern]

        zones_to_process = [zone.copy() for zone in self.zones]

        if len(self.polygon_points) >= self.min_polygon_points:
            zones_to_process.append(self.polygon_points.copy())

        if not zones_to_process:
            goal_handle.abort()
            result.success = False
            result.message = "No coverage zones selected."
            return result

        total_failed_goals = []

        for zone_index, zone_points in enumerate(zones_to_process, start=1):

            # Load the current zone
            self.polygon_points = zone_points.copy()
            self.stop_controllers()
            self.get_logger().info(
                f"Cleaning Zone {zone_index}/{len(zones_to_process)}"
            )

            for sweep_index, sweep_direction in enumerate(sweep_order):
                # Cancel request
                if goal_handle.is_cancel_requested:
                    self.navigator.cancelTask()
                    self.stop_robot()

                    goal_handle.canceled()

                    result.success = False
                    result.message = "Coverage cancelled."

                    return result

                self.get_logger().info(
                    f"Generating {sweep_direction} coverage path "
                    f"for Zone {zone_index}/{len(zones_to_process)} "
                    f"({sweep_index + 1}/{len(sweep_order)})"
                )

                ok, message = self.generate_coverage_path(sweep_direction)

                if not ok:
                    goal_handle.abort()

                    result.success = False
                    result.message = message

                    return result

                # Publish feedback
                feedback.current_waypoint = 0
                feedback.total_waypoints = len(self.coverage_waypoints)
                feedback.current_phase = (
                    f"Zone {zone_index}/{len(zones_to_process)} - {sweep_direction}"
                )
                goal_handle.publish_feedback(feedback)

                self.get_logger().info(
                    f"Starting {sweep_direction} coverage path "
                    f"for Zone {zone_index}/{len(zones_to_process)} "
                    f"({sweep_index + 1}/{len(sweep_order)})"
                )

                failed_goals = self.execute_waypoints_with_retries(
                    self.coverage_waypoints,
                    goal_handle,
                    waypoint_label=f'{sweep_direction} coverage waypoint'
                )

                if failed_goals:

                    total_failed_goals.extend(failed_goals)

                    result.success = False

                    result.message = (
                        f"Zone {zone_index}: "
                        f"{sweep_direction.capitalize()} coverage finished but "
                        f"{len(failed_goals)} goals failed."
                    )
                    self.get_logger().warn(result.message)

                    if (
                        pattern == "both"
                        and sweep_direction == sweep_order[0]
                        and len(sweep_order) > 1
                    ):
                        goal_handle.abort()
                        return result

        if total_failed_goals:

            result.success = False

            result.message = (
                f"Coverage finished but "
                f"{len(total_failed_goals)} goals failed."
            )

            self.get_logger().warn(result.message)

        else:

            result.success = True

            if pattern == "both":
                result.message = (
                    "Vertical and horizontal coverage completed successfully."
                )
            else:
                result.message = (
                    f"{pattern.capitalize()} coverage completed successfully."
                )

            self.get_logger().info(result.message)

        if self.return_home_after_coverage:

            self.get_logger().info(
                "Coverage completed. Returning to home position."
            )

            home_success = self.return_to_home(goal_handle)

            if home_success:
                self.clear_coverage_state()

            else:
                result.success = False
                result.message += " Return-to-home failed."

        else:
            self.get_logger().info(
                "Coverage completed. Return-home disabled."
            )

        if result.success:
            goal_handle.succeed()
        else:
            goal_handle.abort()

        return result

    # -------------------------------------------------------
    # Coverage path generation
    # -------------------------------------------------------
    def generate_coverage_path(self, pattern_override: str | None = None):
        if len(self.polygon_points) < self.min_polygon_points:
            msg = (
                f'Need at least {self.min_polygon_points} polygon points. '
                f'Currently got {len(self.polygon_points)}.'
            )
            self.get_logger().error(msg)
            return False, msg

        polygon = self.polygon_points.copy()

        if polygon[0] != polygon[-1]:
            polygon.append(polygon[0])

        sweep_points = self.generate_requested_sweep_points(polygon, pattern_override)

        if not sweep_points:
            msg = 'Failed to generate coverage path. Check selected polygon.'
            self.get_logger().error(msg)
            return False, msg

        self.coverage_waypoints = self.points_to_poses(sweep_points)

        self.publish_coverage_path()
        self.publish_polygon_markers()

        phase_text = f' {pattern_override}' if pattern_override else ''
        msg = f'Generated{phase_text} coverage path with {len(self.coverage_waypoints)} waypoints.'
        self.get_logger().info(msg)
        return True, msg

    def generate_requested_sweep_points(self, polygon: List[Point2D], pattern_override: str | None = None) -> List[Point2D]:
        """Generate coverage points according to configured pattern.

        Supported coverage_pattern values:
          - vertical: only vertical sweep lines
          - horizontal: only horizontal sweep lines
          - both: vertical + horizontal, or horizontal + vertical based on first_sweep_direction
        """
        pattern = (pattern_override or self.coverage_pattern).lower()
        first = self.first_sweep_direction

        if pattern not in ('vertical', 'horizontal', 'both'):
            self.get_logger().warn(
                f'Invalid coverage_pattern={pattern}. Using both.'
            )
            pattern = 'both'

        if first not in ('vertical', 'horizontal'):
            self.get_logger().warn(
                f'Invalid first_sweep_direction={first}. Using vertical.'
            )
            first = 'vertical'

        if pattern == 'vertical':
            self.get_logger().info('Generating vertical-only coverage path.')
            return self.generate_vertical_sweep_points(polygon)

        if pattern == 'horizontal':
            self.get_logger().info('Generating horizontal-only coverage path.')
            return self.generate_horizontal_sweep_points(polygon)

        if first == 'vertical':
            self.get_logger().info('Generating combined coverage path: vertical first, then horizontal.')
            return (
                self.generate_vertical_sweep_points(polygon)
                + self.generate_horizontal_sweep_points(polygon)
            )

        self.get_logger().info('Generating combined coverage path: horizontal first, then vertical.')
        return (
            self.generate_horizontal_sweep_points(polygon)
            + self.generate_vertical_sweep_points(polygon)
        )

    def generate_horizontal_sweep_points(self, polygon: List[Point2D]) -> List[Point2D]:
        """Generate left/right boustrophedon lines using constant Y values."""
        min_y = min(p[1] for p in polygon)
        max_y = max(p[1] for p in polygon)

        sweep_points = []
        y = min_y
        direction_left_to_right = True

        while y <= max_y:
            intersections = self.get_horizontal_line_polygon_intersections(polygon, y)

            if len(intersections) >= 2:
                intersections.sort()

                for i in range(0, len(intersections) - 1, 2):
                    x1 = intersections[i]
                    x2 = intersections[i + 1]

                    if direction_left_to_right:
                        start = (x1, y)
                        end = (x2, y)
                    else:
                        start = (x2, y)
                        end = (x1, y)

                    sweep_points.extend(self.interpolate_segment(start, end, self.waypoint_step))
                    direction_left_to_right = not direction_left_to_right

            y += self.coverage_spacing

        return sweep_points

    def generate_vertical_sweep_points(self, polygon: List[Point2D]) -> List[Point2D]:
        """Generate up/down boustrophedon lines using constant X values."""
        min_x = min(p[0] for p in polygon)
        max_x = max(p[0] for p in polygon)

        sweep_points = []
        x = min_x
        direction_bottom_to_top = True

        while x <= max_x:
            intersections = self.get_vertical_line_polygon_intersections(polygon, x)

            if len(intersections) >= 2:
                intersections.sort()

                for i in range(0, len(intersections) - 1, 2):
                    y1 = intersections[i]
                    y2 = intersections[i + 1]

                    if direction_bottom_to_top:
                        start = (x, y1)
                        end = (x, y2)
                    else:
                        start = (x, y2)
                        end = (x, y1)

                    sweep_points.extend(self.interpolate_segment(start, end, self.waypoint_step))
                    direction_bottom_to_top = not direction_bottom_to_top

            x += self.coverage_spacing

        return sweep_points

    def get_horizontal_line_polygon_intersections(self, polygon: List[Point2D], y: float) -> List[float]:
        intersections = []

        for i in range(len(polygon) - 1):
            x1, y1 = polygon[i]
            x2, y2 = polygon[i + 1]

            if y1 == y2:
                continue

            if (y >= min(y1, y2)) and (y < max(y1, y2)):
                x = x1 + (y - y1) * (x2 - x1) / (y2 - y1)
                intersections.append(x)

        return intersections

    def get_vertical_line_polygon_intersections(self, polygon: List[Point2D], x: float) -> List[float]:
        intersections = []

        for i in range(len(polygon) - 1):
            x1, y1 = polygon[i]
            x2, y2 = polygon[i + 1]

            if x1 == x2:
                continue

            if (x >= min(x1, x2)) and (x < max(x1, x2)):
                y = y1 + (x - x1) * (y2 - y1) / (x2 - x1)
                intersections.append(y)

        return intersections

    def interpolate_segment(self, start: Point2D, end: Point2D, step: float) -> List[Point2D]:
        x1, y1 = start
        x2, y2 = end

        dist = math.hypot(x2 - x1, y2 - y1)

        if dist < 0.001:
            return [start]

        count = max(1, int(dist / step))
        points = []

        for i in range(count + 1):
            t = i / count
            x = x1 + t * (x2 - x1)
            y = y1 + t * (y2 - y1)
            points.append((x, y))

        return points

    def points_to_poses(self, points: List[Point2D]) -> List[PoseStamped]:
        poses = []

        for i, point in enumerate(points):
            pose = PoseStamped()
            pose.header.frame_id = self.map_frame
            pose.header.stamp = self.get_clock().now().to_msg()

            pose.pose.position.x = point[0]
            pose.pose.position.y = point[1]
            pose.pose.position.z = 0.0

            yaw = 0.0

            if i < len(points) - 1:
                dx = points[i + 1][0] - point[0]
                dy = points[i + 1][1] - point[1]
                yaw = math.atan2(dy, dx)
            elif i > 0:
                dx = point[0] - points[i - 1][0]
                dy = point[1] - points[i - 1][1]
                yaw = math.atan2(dy, dx)

            qz = math.sin(yaw / 2.0)
            qw = math.cos(yaw / 2.0)

            pose.pose.orientation.z = qz
            pose.pose.orientation.w = qw

            poses.append(pose)

        return poses

    # -------------------------------------------------------
    # Navigation execution
    # -------------------------------------------------------
    def execute_waypoints_with_retries(
        self,
        waypoints: List[PoseStamped],
        goal_handle,
        waypoint_label: str = 'coverage waypoint',
        start_cleaning=True
    ) -> List[PoseStamped]:
        failed_goals = self.execute_waypoints(waypoints, goal_handle, waypoint_label=waypoint_label, start_cleaning=start_cleaning)

        if self.retry_failed_goals and failed_goals:
            self.get_logger().warn(
                f'{len(failed_goals)} {waypoint_label}s failed. Retrying failed goals...'
            )

            retry_list = failed_goals

            for retry_count in range(self.max_retry_count):
                if not retry_list:
                    break

                self.get_logger().info(
                    f'Retry attempt {retry_count + 1}/{self.max_retry_count} for {waypoint_label}s'
                )

                retry_list = self.execute_waypoints(
                    retry_list,
                    goal_handle,
                    waypoint_label=waypoint_label,
                    start_cleaning=True
                )

            failed_goals = retry_list

        return failed_goals

    def execute_waypoints(
        self,
        waypoints: List[PoseStamped],
        goal_handle,
        waypoint_label: str = 'coverage waypoint',
        start_cleaning=False
    ) -> List[PoseStamped]:
        failed_goals = []

        for index, pose in enumerate(waypoints):
            self.pause_index = index
            # Publish action feedback
            feedback = GenerateCoverage.Feedback()
            feedback.current_waypoint = index + 1
            feedback.total_waypoints = len(waypoints)
            feedback.current_phase = waypoint_label
            goal_handle.publish_feedback(feedback)
        
            self.get_logger().info(
                f'Going to {waypoint_label} {index + 1}/{len(waypoints)} '
                f'x={pose.pose.position.x:.2f}, y={pose.pose.position.y:.2f}'
            )

            pose.header.stamp = self.get_clock().now().to_msg()

            try:
                self.navigator.goToPose(pose)
            except Exception as exc:
                self.get_logger().error(f'Failed to send {waypoint_label} to Nav2: {exc}')
                failed_goals.append(pose)
                continue

            start_time = time.time()

            while not self.navigator.isTaskComplete():
                if self.paused:
                    self.get_logger().info("Dirty tank full. Going home.")
                    self.navigator.cancelTask()

                    self.stop_robot()
                    self.go_home()

                    while self.paused:
                        rclpy.spin_once(self, timeout_sec=0.2)

                    self.get_logger().info("Coverage resumed.")
                    self.return_to_saved_pose()
                    self.start_controllers()

                    pose.header.stamp = self.get_clock().now().to_msg()
                    self.navigator.goToPose(pose)

                    continue

                if goal_handle.is_cancel_requested:

                    self.get_logger().warn("Coverage action cancelled.")

                    self.navigator.cancelTask()
                    self.stop_robot()

                    goal_handle.canceled()

                    return waypoints[index:]

                self.navigator.getFeedback()

                if time.time() - start_time > self.goal_timeout_sec:
                    self.get_logger().warn('Goal timeout. Canceling current goal.')
                    try:
                        self.navigator.cancelTask()
                    except Exception as exc:
                        self.get_logger().warn(f'Failed to cancel goal: {exc}')
                    failed_goals.append(pose)
                    break

                time.sleep(0.2)

            try:
                result = self.navigator.getResult()
            except Exception as exc:
                self.get_logger().error(f'Failed to get result for {waypoint_label}: {exc}')
                failed_goals.append(pose)
                continue

            if result == TaskResult.SUCCEEDED:
                self.get_logger().info('Waypoint reached.')

                if start_cleaning and index == 0:
                    self.start_controllers()

            elif result == TaskResult.CANCELED:
                self.get_logger().warn('Waypoint canceled.')
                failed_goals.append(pose)

            elif result == TaskResult.FAILED:
                self.get_logger().warn('Waypoint failed.')
                failed_goals.append(pose)

            else:
                self.get_logger().warn('Waypoint returned unknown result.')
                failed_goals.append(pose)

        return failed_goals

    def save_home_pose(self) -> bool:
        for attempt in range(3):
            try:
                transform = self.tf_buffer.lookup_transform(
                    self.home_global_frame,
                    self.home_robot_frame,
                    rclpy.time.Time(),
                    timeout=Duration(seconds=2.0)
                )

                pose = PoseStamped()
                pose.header.frame_id = self.home_global_frame
                pose.header.stamp = self.get_clock().now().to_msg()
                pose.pose.position.x = transform.transform.translation.x
                pose.pose.position.y = transform.transform.translation.y
                pose.pose.position.z = transform.transform.translation.z
                pose.pose.orientation.x = transform.transform.rotation.x
                pose.pose.orientation.y = transform.transform.rotation.y
                pose.pose.orientation.z = transform.transform.rotation.z
                pose.pose.orientation.w = transform.transform.rotation.w

                self.home_pose = pose
                self.get_logger().info('Home pose saved successfully.')
                return True
            except Exception as exc:
                self.get_logger().warn(
                    f'Unable to save home pose from {self.home_global_frame} to '
                    f'{self.home_robot_frame} (attempt {attempt + 1}/3): {exc}'
                )
                time.sleep(0.5)

        self.get_logger().error(
            f'Failed to save home pose from {self.home_global_frame} to {self.home_robot_frame}.'
        )
        return False

    def return_to_home(self, goal_handle) -> bool:
        if self.home_pose is None and not self.save_home_pose():
            self.get_logger().error('Home pose is not available. Stopping robot.')
            self.stop_robot()
            return False

        home_goal = PoseStamped()
        home_goal.header.frame_id = self.home_pose.header.frame_id
        home_goal.header.stamp = self.get_clock().now().to_msg()
        home_goal.pose = self.home_pose.pose
        self.stop_controllers()
        self.get_logger().info('Home goal sent.')
        failed_goals = self.execute_waypoints( [home_goal],goal_handle,waypoint_label='home position')

        if failed_goals:
            self.get_logger().warn('Failed to reach home position.')
            self.stop_robot()
            return False

        self.get_logger().info('Robot reached home position.')
        self.stop_robot()
        return True

    def stop_robot(self) -> None:
        self.get_logger().info('Stopping robot.')
        stop_cmd = Twist()
        sleep_time = 1.0 / self.stop_cmd_rate_hz if self.stop_cmd_rate_hz > 0 else 0.1

        for _ in range(self.stop_cmd_repeat_count):
            self.stop_cmd_pub.publish(stop_cmd)
            time.sleep(sleep_time)

    def clear_coverage_state(self) -> None:
        self.get_logger().info('Clearing selected coverage points and path.')
        self.polygon_points.clear()
        self.zones.clear()
        self.coverage_waypoints.clear()
        self.publish_empty_path()

        if self.clear_markers_after_complete:
            self.publish_delete_markers()

        self.get_logger().info('Coverage state cleared successfully.')

    # -------------------------------------------------------
    # Publishers
    # -------------------------------------------------------
    def publish_coverage_path(self):
        path = Path()
        path.header.frame_id = self.map_frame
        path.header.stamp = self.get_clock().now().to_msg()
        path.poses = self.coverage_waypoints

        self.path_pub.publish(path)

    def publish_empty_path(self):
        path = Path()
        path.header.frame_id = self.map_frame
        path.header.stamp = self.get_clock().now().to_msg()
        self.path_pub.publish(path)

    def publish_polygon_markers(self):
        if not self.publish_markers:
            return

        marker_array = MarkerArray()

        points_marker = Marker()
        points_marker.header.frame_id = self.map_frame
        points_marker.header.stamp = self.get_clock().now().to_msg()
        points_marker.ns = 'coverage_points'
        points_marker.id = 1
        points_marker.type = Marker.SPHERE_LIST
        points_marker.action = Marker.ADD
        points_marker.scale.x = 0.15
        points_marker.scale.y = 0.15
        points_marker.scale.z = 0.15
        points_marker.color.r = 1.0
        points_marker.color.g = 0.2
        points_marker.color.b = 0.2
        points_marker.color.a = 1.0

        for x, y in self.polygon_points:
            p = PointStamped()
            p.point.x = x
            p.point.y = y
            p.point.z = 0.05
            points_marker.points.append(p.point)

        line_marker = Marker()
        line_marker.header.frame_id = self.map_frame
        line_marker.header.stamp = self.get_clock().now().to_msg()
        line_marker.ns = 'coverage_polygon'
        line_marker.id = 2
        line_marker.type = Marker.LINE_STRIP
        line_marker.action = Marker.ADD
        line_marker.scale.x = 0.04
        line_marker.color.r = 0.2
        line_marker.color.g = 1.0
        line_marker.color.b = 0.2
        line_marker.color.a = 1.0

        for x, y in self.polygon_points:
            p = PointStamped()
            p.point.x = x
            p.point.y = y
            p.point.z = 0.05
            line_marker.points.append(p.point)

        if len(self.polygon_points) >= 3:
            x, y = self.polygon_points[0]
            p = PointStamped()
            p.point.x = x
            p.point.y = y
            p.point.z = 0.05
            line_marker.points.append(p.point)

        marker_array.markers.append(points_marker)
        marker_array.markers.append(line_marker)

        self.marker_pub.publish(marker_array)

    def publish_delete_markers(self):
        if not self.publish_markers:
            return

        marker_array = MarkerArray()
        marker = Marker()
        marker.header.frame_id = self.map_frame
        marker.header.stamp = self.get_clock().now().to_msg()
        marker.action = Marker.DELETEALL
        marker_array.markers.append(marker)

        self.marker_pub.publish(marker_array)


def main(args=None):
    rclpy.init(args=args)

    node = CoverageNavigationNode()

    try:
        rclpy.spin(node)
    except KeyboardInterrupt:
        node.get_logger().info('Coverage node stopped by user.')
    finally:
        node.destroy_node()
        rclpy.shutdown()


if __name__ == '__main__':
    main()
