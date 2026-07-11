from setuptools import setup
from glob import glob
import os

package_name = 'cleaning_robot_mapping'

setup(
    name=package_name,
    version='0.0.0',
    packages=[],
    data_files=[
        ('share/ament_index/resource_index/packages', ['resource/' + package_name]),
        ('share/' + package_name, ['package.xml']),
        (os.path.join('share', package_name, 'launch'), glob(os.path.join('launch', '*.py'))),
        (os.path.join('share', package_name, 'config'), glob(os.path.join('config', '*.yaml'))),
        (os.path.join('share', package_name, 'rviz'), glob(os.path.join('rviz', '*.rviz'))),
        (os.path.join('share', package_name, 'maps'), glob(os.path.join('maps', '*.md'))),
    ],
    install_requires=['setuptools'],
    zip_safe=True,
    maintainer='Tejas',
    maintainer_email='tejas@example.com',
    description='SLAM mapping package for cleaning robot',
    license='Apache License 2.0',
    tests_require=['pytest'],
    entry_points={},
)
