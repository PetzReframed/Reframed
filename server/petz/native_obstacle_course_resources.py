"""Obstacle course monkey, obstacle, selector and button artwork transport (MG_ObstacleCourse)."""
from server.petz.assets import AssetStore
from server.petz.native_obstacle_course_inventory import INVENTORY
from server.petz.native_fixed_resources import native_fixed_resource_packet


def native_obstacle_course_resource_packet(assets: AssetStore) -> dict:
    return native_fixed_resource_packet(assets, INVENTORY, 'obstacle-course-resources',
                                       'Obstacle course', max_resource_bytes=5412881,
                                       max_total_bytes=5554824)
