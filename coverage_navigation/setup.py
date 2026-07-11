from setuptools import setup
from glob import glob
import os

package_name = 'coverage_navigation'

setup(
    name=package_name,
    version='0.0.1',
    packages=[package_name],
    data_files=[
        ('share/ament_index/resource_index/packages',
         ['resource/' + package_name]),

        ('share/' + package_name,
         ['package.xml']),

        (os.path.join('share', package_name, 'launch'),
         glob('launch/*.launch.py')),

        (os.path.join('share', package_name, 'config'),
         glob('config/*.yaml')),

        (os.path.join('share', package_name, 'behavior_trees'),
         glob('behavior_trees/*.xml')),
    ],
    install_requires=['setuptools'],
    zip_safe=True,
    maintainer='Avantika',
    maintainer_email='tejas@svrrobotics.com',
    description='Coverage navigation for cleaning robot',
    license='MIT',
    entry_points={
        'console_scripts': [
            'coverage_node = coverage_navigation.coverage_node:main',
            'coverage_action = coverage_navigation.coverage_action:main',
        ],
    },
)