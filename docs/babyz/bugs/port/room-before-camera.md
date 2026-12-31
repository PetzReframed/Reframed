# A hanging frame could lose its photo on reload

In the Nursery, take a picture, put it in a new frame and hang it on a wall. Reloading kept the frame in place but showed the stock picture. The saved photo was still in the gallery.

Moving the storage controls below the house also moved the camera setup after the room modules. The room requested its picture before the camera was listening. The [house page](../../../../tools/babyz/house_browser.py) now starts travel, storage and room scripts in that order. Standalone rooms start storage with their own controls.

The [page check](../../../../tests/babyz/test_house_travel.py) verifies startup order. The [built house check](../../../../tests/babyz/check_built_house.py) looks for the displayed photo both before hanging the frame and after reloading.
