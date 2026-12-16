import {isNativePaintFilmTable} from './native-paint-module.js';
import {isNativeGoldfishFilmTable} from './native-goldfish.js';
import {isNativeXmasDecorationFilmTable} from './native-xmas-decoration.js';
import {isNativeLegacyEasterEggFilmTable} from './native-legacy-easter-tables.js';
import {isNativePropellerPlaneFilmTable} from './native-propeller-plane.js';
import {isNativeSurpriseFilmTable} from './native-surprise.js';
import {isNativeTumbleweedFilmTable} from './native-tumbleweed.js';
import {isNativeDesertTortoiseFilmTable} from './native-desert-tortoise.js';
import {isNativeCircusCannonFilmTable} from './native-circus-cannon.js';
import {isNativeConfettiFilmstripTable} from './native-confetti-ball.js';
import {isNativeKitchenFilmTable} from './native-kitchen-prop-tables.js';
import {isNativeNurseryFilmTable} from './native-nursery-prop-construction.js';
import {isNativeEnchantedBoxFilmTable} from './native-enchanted-box-construction.js';
import {isNativePillowFilmstripTable} from './native-toy-resource-initialization.js';
import {isNativeTreatFilmstripTable} from './native-sprite-treat-box.js';
import {isNativeCrumbFilmstripTable} from './native-sprite-food.js';
import {isNativeMistFilmstripTable} from './native-sprite-spray.js';
import {isNativePomPomFilmstripTable} from './native-yellow-cat-dancer.js';
import {isNativeSnowballFilmstripTable} from './native-snowball.js';
import {isNativePirateFlagFilmstripTable} from './native-pirate-flag.js';
import {isNativeRagdollFilmstripTable} from './native-toy-ragdoll.js';
import {isNativeEditorIconsTable} from './native-editor-area-construction.js';
import {isNativeAdoptionBackgroundFilmTable} from './native-adoption-background-initialization.js';
import {isNativeFamilyRoomFireFilmTable} from './native-family-room-background.js';
import {createNativeTextureBitmapBase} from './native-texture-bitmap-base.js';
export {createNativeTextureBitmapStorage, NATIVE_TEXTURE_BITMAP_VTABLE, NATIVE_TEXTURE_BITMAP_SURFACE_VTABLE} from './native-texture-bitmap-base.js';

function isFilmstrip(bitmap) {
  return isNativeNurseryFilmTable(bitmap.field0) ||
    isNativeKitchenFilmTable(bitmap.field0) ||
    isNativeEnchantedBoxFilmTable(bitmap.field0) ||
    isNativeFamilyRoomFireFilmTable(bitmap.field0) ||
    isNativePillowFilmstripTable(bitmap.field0) ||
    isNativeTreatFilmstripTable(bitmap.field0) ||
    isNativeCrumbFilmstripTable(bitmap.field0) ||
    isNativeMistFilmstripTable(bitmap.field0) ||
    isNativePomPomFilmstripTable(bitmap.field0) ||
    isNativeRagdollFilmstripTable(bitmap.field0) ||
    isNativeSnowballFilmstripTable(bitmap.field0) ||
    isNativeLegacyEasterEggFilmTable(bitmap.field0) ||
    isNativeCircusCannonFilmTable(bitmap.field0) ||
    isNativeConfettiFilmstripTable(bitmap.field0) ||
    isNativeTumbleweedFilmTable(bitmap.field0) ||
    isNativeDesertTortoiseFilmTable(bitmap.field0) ||
    isNativePaintFilmTable(bitmap.field0) ||
    isNativeGoldfishFilmTable(bitmap.field0) ||
    isNativeXmasDecorationFilmTable(bitmap.field0) ||
    isNativePropellerPlaneFilmTable(bitmap.field0) ||
    isNativeSurpriseFilmTable(bitmap.field0) ||
    isNativePirateFlagFilmstripTable(bitmap.field0) ||
    isNativeEditorIconsTable(bitmap.field0) ||
    isNativeAdoptionBackgroundFilmTable(bitmap.field0);
}

export function createNativeTextureBitmap(world) {
  return createNativeTextureBitmapBase(world, isFilmstrip);
}
