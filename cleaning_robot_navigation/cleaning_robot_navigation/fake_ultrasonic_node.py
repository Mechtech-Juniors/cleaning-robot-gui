#!/usr/bin/env python3
import rclpy
from rclpy.node import Node
from sensor_msgs.msg import Range
import serial
import threading

class CleaningRobotUltrasonicNode(Node):
    def __init__(self):
        super().__init__('cleaning_robot_ultrasonic_node')
        
        self.baud_rate = 115200
        self.serial_connections = {}
        self.publishers_dict = {}
        self.threads = []
        self.running = True

        # Exact Robot Placement Mapping (CH0 to CH5)
        # Key: Channel Index, Value: (Port Name, ROS 2 Topic Suffix)
        self.robot_mapping = {
            0: ('/dev/ttyCH9344USB0', 'front_left'),
            1: ('/dev/ttyCH9344USB1', 'front_right'),
            2: ('/dev/ttyCH9344USB2', 'left_front'),
            3: ('/dev/ttyCH9344USB3', 'left_back'),
            4: ('/dev/ttyCH9344USB6', 'right_front'),
            5: ('/dev/ttyCH9344USB7', 'right_back')
        }

        # Initialize publishers and threads based on robot geometry
        for ch_id, (port_name, position) in self.robot_mapping.items():
            topic_name = f'/ultrasonic/{position}'
            
            # Publisher setup (e.g., /ultrasonic/front_left)
            self.publishers_dict[position] = self.create_publisher(Range, topic_name, 10)
            
            try:
                # Low-latency high-speed serial settings
                ser = serial.Serial(
                    port=port_name,
                    baudrate=self.baud_rate,
                    timeout=0.001,
                    write_timeout=0.001,
                    rtscts=False,
                    dsrdtr=False
                )
                self.serial_connections[position] = ser
                self.get_logger().info(f"Connected: CH{ch_id} ({port_name}) Assigned to ---> {topic_name}")
                
                # Independent thread for each specific side/direction
                t = threading.Thread(target=self.read_sensor_loop, args=(position, ser), daemon=True)
                self.threads.append(t)
                t.start()
                
            except serial.SerialException as e:
                self.get_logger().error(f"Failed to open CH{ch_id} ({port_name}) for {position}: {e}")

    def read_sensor_loop(self, position, ser):
        buffer = bytearray()
        
        while rclpy.ok() and self.running:
            try:
                # Send controlled trigger 0x55
                ser.write(b'\x55')
                
                if ser.in_waiting > 0:
                    buffer.extend(ser.read(ser.in_waiting))
                    
                    while len(buffer) >= 4:
                        if buffer[0] == 0xFF:
                            high_byte = buffer[1]
                            low_byte = buffer[2]
                            checksum = buffer[3]
                            
                            # Checksum verify (DYP-A21 Protocol)
                            calculated_checksum = (0xFF + high_byte + low_byte) & 0xFF
                            
                            if calculated_checksum == checksum:
                                distance_mm = (high_byte << 8) + low_byte
                                distance_cm = distance_mm / 10.0
                                
                                # Safety Range check for DYP-A21 (3cm to 500cm)
                                if 3.0 <= distance_cm <= 500.0:
                                    msg = Range()
                                    msg.header.stamp = self.get_clock().now().to_msg()
                                    msg.header.frame_id = f"{position}_ultrasonic"
                                    msg.radiation_type = Range.ULTRASOUND
                                    msg.field_of_view = 0.26
                                    msg.min_range = 0.03
                                    msg.max_range = 5.0
                                    msg.range = distance_cm / 100.0
                                    self.publishers_dict[position].publish(msg)
                                    
                                    # Ha print uncomment karu शकता specific testing sathi:
                                    # self.get_logger().info(f"{position}: {distance_cm:.2f} cm")
                                
                                del buffer[:4]
                                break
                            else:
                                del buffer[0]
                        else:
                            del buffer[0]
            except Exception as e:
                pass

    def destroy_node(self):
        self.running = False
        for position, ser in self.serial_connections.items():
            if ser.is_open:
                ser.close()
                self.get_logger().info(f"Closed serial port for {position} safely.")
        super().destroy_node()

def main(args=None):
    rclpy.init(args=args)
    node = CleaningRobotUltrasonicNode()
    try:
        rclpy.spin(node)
    except KeyboardInterrupt:
        pass
    finally:
        node.destroy_node()
        rclpy.shutdown()

if __name__ == '__main__':
    main()
