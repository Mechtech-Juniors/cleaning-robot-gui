#!/usr/bin/env python3
import rclpy
from functools import partial
from rclpy.node import Node
from geometry_msgs.msg import Twist
from sensor_msgs.msg import Range

class CollisionMonitor(Node):
    def __init__(self):
        super().__init__("collision_monitor")

        self.declare_parameter("stop_distance", 0.30)
        self.stop_distance = self.get_parameter(
            "stop_distance").value
        self.robot_stopped = False
        self.sensor_ranges = {
            "front_left": 10.0,
            "front_right": 10.0,
            "left_front": 10.0,
            "left_back": 10.0,
            "right_front": 10.0,
            "right_back": 10.0
        }

        self.cmd_vel_pub = self.create_publisher(
            Twist,
            "/cmd_vel_safe",
            10
        )

        self.cmd_vel_sub = self.create_subscription(
            Twist,
            "/cmd_vel",
            self.cmd_vel_callback,
            10
        )

        sensor_topics = {
            "front_left": "/ultrasonic/front_left",
            "front_right": "/ultrasonic/front_right",
            "left_front": "/ultrasonic/left_front", 
            "left_back": "/ultrasonic/left_back",
            "right_front": "/ultrasonic/right_front",
            "right_back": "/ultrasonic/right_back"
        }

        self.ultrasonic_subscribers = []
        for name, topic in sensor_topics.items():

            sub = self.create_subscription(
                Range,
                topic,
                partial(self.ultrasonic_callback, sensor_name=name),
                10
            )
            self.ultrasonic_subscribers.append(sub)

        self.get_logger().info("Collision Monitor Started")

    def ultrasonic_callback(self, msg, sensor_name):
        self.sensor_ranges[sensor_name] = msg.range
    
    def obstacle_detected(self):

        for distance in self.sensor_ranges.values():
            if distance <= self.stop_distance:
                return True
        return False
    
    def cmd_vel_callback(self, msg):

        if self.obstacle_detected():
            if not self.robot_stopped:
                self.get_logger().warn("Obstacle detected! Robot stopped.")
                self.robot_stopped = True

            stop_msg = Twist()
            self.cmd_vel_pub.publish(stop_msg)
        else:
            if self.robot_stopped:
                self.get_logger().info("Obstacle cleared. Robot resumed.")
                self.robot_stopped = False
            self.cmd_vel_pub.publish(msg)

def main(args=None):
    rclpy.init(args=args)
    node = CollisionMonitor()
    rclpy.spin(node)
    node.destroy_node()
    rclpy.shutdown()


if __name__ == "__main__":
   main()