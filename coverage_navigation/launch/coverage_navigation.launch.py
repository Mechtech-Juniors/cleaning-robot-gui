from launch import LaunchDescription
from launch_ros.actions import Node
from launch.substitutions import LaunchConfiguration
from launch.actions import DeclareLaunchArgument
from ament_index_python.packages import get_package_share_directory
import os


def generate_launch_description():
    pkg_share = get_package_share_directory('coverage_navigation')

    params_file = LaunchConfiguration('params_file')

    declare_params_file = DeclareLaunchArgument(
        'params_file',
        default_value=os.path.join(pkg_share, 'config', 'coverage_params.yaml'),
        description='Coverage navigation params file'
    )

    coverage_node = Node(
        package='coverage_navigation',
        executable='coverage_node',
        name='coverage_node',
        output='screen',
        parameters=[params_file]
    )

    return LaunchDescription([
        declare_params_file,
        coverage_node
    ])