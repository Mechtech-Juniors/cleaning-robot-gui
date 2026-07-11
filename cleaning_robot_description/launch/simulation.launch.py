from launch import LaunchDescription
from launch.actions import DeclareLaunchArgument, ExecuteProcess, TimerAction
from launch.substitutions import LaunchConfiguration
from launch_ros.actions import Node
from launch_ros.parameter_descriptions import ParameterValue
import os
from ament_index_python.packages import get_package_share_directory
from xacro import process_file


def generate_launch_description():
    # Declare arguments
    use_sim_time_arg = DeclareLaunchArgument(
        'use_sim_time',
        default_value='true',
        description='Use simulation time'
    )

    # Get package path
    pkg_share = get_package_share_directory('cleaning_robot_description')

    # File paths
    urdf_file = os.path.join(pkg_share, 'urdf', 'cleaning_robot.urdf.xacro')
    world_file = os.path.join(pkg_share, 'worlds', 'cleaning_world.world')
    rviz_config = os.path.join(pkg_share, 'rviz', 'nav.rviz')

    # Process xacro file
    doc = process_file(urdf_file)
    robot_description_raw = doc.toxml()

    # IMPORTANT: wrap as ParameterValue(..., value_type=str) so ROS2
    # doesn't try to auto-infer the type of this large XML string,
    # which is what was causing "Invalid robot_description" downstream.
    robot_description = ParameterValue(robot_description_raw, value_type=str)

    # Start Gazebo server manually
    gzserver_cmd = ExecuteProcess(
        cmd=[
            'gzserver',
            '--verbose',
            world_file,
            '-s',
            'libgazebo_ros_factory.so'
        ],
        output='screen'
    )

    # Start Gazebo GUI manually
    gzclient_cmd = ExecuteProcess(
        cmd=[
            'gzclient'
        ],
        output='screen'
    )

    # Robot State Publisher
    robot_state_publisher_cmd = Node(
        package='robot_state_publisher',
        executable='robot_state_publisher',
        name='robot_state_publisher',
        output='screen',
        parameters=[
            {'robot_description': robot_description},
            {'use_sim_time': LaunchConfiguration('use_sim_time')}
        ]
    )

    # Joint State Publisher
    joint_state_publisher_cmd = Node(
        package='joint_state_publisher',
        executable='joint_state_publisher',
        name='joint_state_publisher',
        output='screen',
        parameters=[
            {'robot_description': robot_description},
            {'use_sim_time': LaunchConfiguration('use_sim_time')}
        ]
    )

    # Spawn robot in Gazebo
    spawn_robot_cmd = Node(
        package='gazebo_ros',
        executable='spawn_entity.py',
        name='spawn_cleaning_robot',
        output='screen',
        arguments=[
            '-entity', 'cleaning_robot',
            '-topic', 'robot_description',
            '-x', '0.0',
            '-y', '0.0',
            '-z', '0.0',
            '-timeout', '120'
        ]
    )

    # Delay the spawn slightly so robot_state_publisher and Gazebo
    # are fully up and /robot_description is actually available first.
    delayed_spawn_robot_cmd = TimerAction(
        period=5.0,
        actions=[spawn_robot_cmd]
    )

    # RViz
    rviz_cmd = Node(
        package='rviz2',
        executable='rviz2',
        name='rviz2',
        output='screen',
        arguments=['-d', rviz_config],
        parameters=[
            {'use_sim_time': LaunchConfiguration('use_sim_time')}
        ]
    )

    ld = LaunchDescription()
    ld.add_action(use_sim_time_arg)
    ld.add_action(gzserver_cmd)
    ld.add_action(gzclient_cmd)
    ld.add_action(robot_state_publisher_cmd)
    ld.add_action(joint_state_publisher_cmd)
    ld.add_action(delayed_spawn_robot_cmd)
    ld.add_action(rviz_cmd)
    return ld
