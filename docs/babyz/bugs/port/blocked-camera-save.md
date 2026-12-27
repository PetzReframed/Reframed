# A camera photo could be lost when the gallery was unavailable

When the Picture Gallery filled up, the camera could show a photo but had no way to save it. If Auto Save hit a storage error, the player could lose even the preview.

The original `BabyPhotos::MyGetSaveFileName` (VA `0x503da9`) asks for a Windows bitmap name even when `GetUniquePhotoName` finds no free number. The [house camera](../../../../web/babyz/camera.mjs) keeps **Save** for the gallery and offers **Save Bitmap...** for a direct download. A failed Auto Save opens the preview. The [hosted house](../../../../web/babyz/storage-page.mjs) can also offer the download when the browser blocks IndexedDB.

The [camera tests](../../../../tests/babyz/babyz-camera.test.mjs) check that a late gallery response cannot overwrite a typed name. The browser receives the download request and controls where the file goes. The page cannot tell whether the player completed the browser's save prompt.
