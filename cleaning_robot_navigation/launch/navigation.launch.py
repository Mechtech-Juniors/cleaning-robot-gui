from launch import LaunchDescription
from launch.actions import DeclareLaunchArgument, IncludeLaunchDescription
from launch.launch_description_sources import PythonLaunchDescriptionSource
from launch.substitutions import LaunchConfiguration
from launch_ros.actions import Node
import os

from ament_index_python.packages import get_package_share_directory


def generate_launch_description():

    namespace = LaunchConfiguration('namespace')
    map_yaml_file = LaunchConfiguration('map')
    use_sim_time = LaunchConfiguration('use_sim_time')
    autostart = LaunchConfiguration('autostart')

    nav2_bringup_dir = get_package_share_directory('nav2_bringup')
    nav2_launch_dir = os.path.join(nav2_bringup_dir, 'launch')

    nav_pkg_dir = get_package_share_directory('cleaning_robot_navigation')
    params_file = os.path.join(nav_pkg_dir, 'config', 'nav2_params.yaml')

    declare_namespace_cmd = DeclareLaunchArgument(
        'namespace',
        default_value='',
        description='Top-level namespace'
    )

    declare_map_yaml_cmd = DeclareLaunchArgument(
        'map',
        description='Full path to map yaml file'
    )

    declare_use_sim_time_cmd = DeclareLaunchArgument(
        'use_sim_time',
        default_value='true',
        description='Use simulation time'
    )

    declare_autostart_cmd = DeclareLaunchArgument(
        'autostart',
        default_value='true',
        description='Automatically startup Nav2 stack'
    )

    nav2_bringup_cmd = IncludeLaunchDescription(
        PythonLaunchDescriptionSource(
            os.path.join(nav2_launch_dir, 'bringup_launch.py')
        ),
        launch_arguments={
            'namespace': namespace,
            'use_namespace': 'False',
            'slam': 'False',
            'map': map_yaml_file,
            'use_sim_time': use_sim_time,
            'params_file': params_file,
            'autostart': autostart,
            'use_composition': 'False',
            'use_respawn': 'False'
        }.items()
    )

    fake_ultrasonic_node = Node(
        package='cleaning_robot_navigation',
        executable='fake_ultrasonic_node.py',
        name='fake_ultrasonic',
        output='screen',
        parameters=[
            {"use_sim_time": False}
        ]
    )

    collision_monitor_node = Node(
    package='cleaning_robot_navigation',
    executable='collision_monitor_node.py',
    name='collision_monitor',
    output='screen',
    parameters=[
        {"use_sim_time": False},
        os.path.join(
            nav_pkg_dir,
            "config",
            "collision_monitor.yaml"
        )
    ]
)

    ld = LaunchDescription()

    ld.add_action(declare_namespace_cmd)
    ld.add_action(declare_map_yaml_cmd)
    ld.add_action(declare_use_sim_time_cmd)
    ld.add_action(declare_autostart_cmd)

    ld.add_action(nav2_bringup_cmd)
    ld.add_action(fake_ultrasonic_node)
    ld.add_action(collision_monitor_node)

    return ld
