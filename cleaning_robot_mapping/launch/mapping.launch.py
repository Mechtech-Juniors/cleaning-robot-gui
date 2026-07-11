from launch import LaunchDescription
from launch.actions import DeclareLaunchArgument
from launch.substitutions import LaunchConfiguration, PathJoinSubstitution
from launch_ros.actions import Node
from launch_ros.substitutions import FindPackageShare


def generate_launch_description():
    # Declare arguments
    use_sim_time_arg = DeclareLaunchArgument(
        'use_sim_time',
        default_value='true',
        description='Use simulation time'
    )

    # Get package share path
    pkg_share = FindPackageShare('cleaning_robot_mapping')
    
    # Path to config and RViz config
    config_path = PathJoinSubstitution([pkg_share, 'config', 'mapper_params_online_async.yaml'])
    rviz_config_path = PathJoinSubstitution([pkg_share, 'rviz', 'mapping.rviz'])

    # Slam Toolbox Node (online async)
    slam_toolbox_cmd = Node(
        package='slam_toolbox',
        executable='async_slam_toolbox_node',
        name='slam_toolbox',
        output='screen',
        parameters=[config_path, {'use_sim_time': LaunchConfiguration('use_sim_time')}],
        remappings=[
            ('/scan', '/scan'),
            ('/tf', '/tf'),
            ('/tf_static', '/tf_static'),
            ('/odom', '/odom')
        ]
    )

    # RViz Node
    rviz_cmd = Node(
        package='rviz2',
        executable='rviz2',
        arguments=['-d', rviz_config_path],
        parameters=[{'use_sim_time': LaunchConfiguration('use_sim_time')}]
    )

    ld = LaunchDescription()
    ld.add_action(use_sim_time_arg)
    ld.add_action(slam_toolbox_cmd)
    ld.add_action(rviz_cmd)

    return ld
