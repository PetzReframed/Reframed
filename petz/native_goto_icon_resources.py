"""Original common Area menu icons, transported as verified data."""
from petz.native_fixed_resources import native_fixed_resource_packet
from petz.native_goto_icon_inventory import INVENTORY

def native_goto_icon_resource_packet(assets):
    return native_fixed_resource_packet(assets, INVENTORY, "goto-icon-resources", "Goto icons")
