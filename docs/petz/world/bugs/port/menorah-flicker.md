# Unlit Menorah candles flickered

Hiding the two brightest flame colors left stray yellow dots. The animation
also changed which wax pixels were visible even when the candles were out.

[Calendar lighting](../../../../../web/petz/native-menorah-calendar.js) hides all
four flame and halo colors on unlit candles. Each unlit candle uses the first
pose of its resting or held loop, aligned by the frame origin. This keeps the
wax still as the crop around neighboring flames changes. Dropping the Menorah
still plays each pose.

The [sprite comparison](../../../../../tests/petz/browser-frame-motion-menorah.test.mjs)
checks both loops with the candles out, on the first night and on the last night.
