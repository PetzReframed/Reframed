"""Original common Area menu icons, transported as verified data."""
from server.petz.native_fixed_resources import native_fixed_resource_packet
from server.petz.native_goto_icon_inventory import INVENTORY

def native_goto_icon_resource_packet(assets):
    return native_fixed_resource_packet(assets, INVENTORY, "goto-icon-resources", "Goto icons")
