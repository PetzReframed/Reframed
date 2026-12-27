# A held toy could pull nearby objects into a portrait

A baby could reach a toy over a loose record. The camera included the whole record in the baby's white portrait even if the record never overlapped the baby. With the room background on, the extra width could leave the baby small in the preview.

The [camera](../../../../web/babyz/camera.mjs) used the combined bounds of the baby and held toy to decide which other objects to include. The [crop calculation](../../../../web/babyz/camera-plan.mjs) now keeps the whole held toy in view and tests nearby objects against the original rectangle around the selected babies. Objects between babies can still join a group photo.

The [camera tests](../../../../tests/babyz/babyz-camera.test.mjs) check both background settings and a group with two held toys. The [installed comparison](../../../../tests/babyz/test_installed_media.py) checks where `BabyPhotos::GetPhotoRectAndList` saves the original edges (VA `0x504e75`) and uses them for overlap (VA `0x505144`).
