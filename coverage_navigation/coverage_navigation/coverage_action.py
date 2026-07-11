#!/usr/bin/env python3

import rclpy

from rclpy.node import Node

from rclpy.action import ActionServer

from cleaning_robot_interfaces.action import GenerateCoverage


class CoverageActionServer(Node):

    def __init__(self):

        super().__init__("coverage_action_server")

        self._action_server = ActionServer(
            self,
            GenerateCoverage,
            "generate_coverage",
            self.execute_callback,
        )

        self.get_logger().info("Coverage Action Server Started")

    async def execute_callback(self, goal_handle):

        self.get_logger().info("Coverage Goal Received")

        feedback = GenerateCoverage.Feedback()

        feedback.current_waypoint = 0
        feedback.total_waypoints = 0
        feedback.robot_state = "STARTING"

        goal_handle.publish_feedback(feedback)

        result = GenerateCoverage.Result()

        result.success = True
        result.message = "Coverage Completed"

        goal_handle.succeed()

        return result


def main(args=None):

    rclpy.init(args=args)

    node = CoverageActionServer()

    rclpy.spin(node)

    node.destroy_node()

    rclpy.shutdown()


if __name__ == "__main__":
    main()