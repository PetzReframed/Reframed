// Lines stay long in this module. CodeQL's JavaScript extractor leaves out a file whose average line is longer than 200 characters, and two of CodeQL's default security queries do not finish when this module is analysed (docs setup/ci.md, "Code scanning"). tests/petz/browser-native-application-line-length.test.mjs checks the average.
import {createNativeSandstorm} from './native-sandstorm.js';import {createNativeBackyardAnts} from './native-backyard-ants.js';import {createNativeSceneOptions} from './native-scene-options.js';
import {reserveInactiveRoomObjects} from './native-restored-host-rows.js';
import {createNativeWideRoom} from './native-wide-room.js';
import {prepareLocalPetImportFiles} from './browser-local-pet-upload.js';
import {createNativeEditorSceneName,NATIVE_EDITOR_SCENE_NAME_DIALOG} from './native-editor-scene-name.js';
import {createBrowserPhotoFormatSettings,createBrowserPhotoFormatExtension,browserPhotoDialogLayout} from './browser-photo-format-settings.js';
import {encodePhoto} from '../shared/browser-photo-encoding.js';
import {createMusicBoxJukeboxController} from './browser-music-box-controller.js';
import {createBrowserHostSettings} from './browser-host-options.js';
import {createBrowserBehaviorSettings} from './browser-behavior-options.js';
import {createBrowserHexSettings} from './browser-hex-options.js';
import {createBrowserMutationSettings} from './browser-mutation-options.js';
import {nativeBehaviorVeto} from './native-behavior-options.js';
import {nativeAffinityRules} from './native-affinity-rules.js';
import {createBrowserKeybindSettings} from './browser-keybind-settings.js';
import {createBrowserAdoptionNameExtension,browserAdoptionNameLayout} from './browser-adoption-name.js';
import {createBrowserPetNames,createBrowserKidNames} from './browser-pet-names.js';
import {createBrowserHostAbout} from './browser-host-about.js';
import {nativeRoomHostInfo} from './native-room-hosts.js';
import {nativeRoomHostKey} from './native-room-host-policy.js';
import {createNativeEditorMedia,NATIVE_EDITOR_RGB_DIALOG} from './native-editor-media.js';
import {createNativeEditorSounds,NATIVE_EDITOR_SOUNDS_DIALOG,NATIVE_EDITOR_SOUND_LIST_PROCEDURE} from './native-editor-sounds.js';
import {createNativeEditorBrowseHook,NATIVE_EDITOR_BROWSE_HOOK} from './native-editor-browse-hook.js';
import {createNativeEditorSliders,NATIVE_EDITOR_SLIDER_DIALOG,NATIVE_EDITOR_SLIDER_TRACKBAR,NATIVE_EDITOR_MENU_WINDOW_SEARCH} from './native-editor-sliders.js';
import {createNativeMiniGameResourcesFromPayload} from './native-mini-game-resources.js';
import {createNativeScarabCrunchResourcesFromPayload} from './native-scarab-crunch-resources.js';
import {createNativeMrBonezResourcesFromPayload} from './native-mr-bonez-resources.js';
import {createNativeMrKnightResourcesFromPayload} from './native-mr-knight-resources.js';
import {createNativeObstacleCourseResourcesFromPayload} from './native-obstacle-course-resources.js';
import {initializeNativePrairieDogChildNames} from './native-mini-game-prairie-dog-children.js';
import {initializeNativeMiniGamePrizeNames} from './native-mini-game-initialization.js';
import {createNativeMiniGameSound} from './native-mini-game-sound.js';
import {createBrowserDebugOptions,createBrowserDebugPauseBoundary,runBrowserDebugStep} from './browser-debug-options.js';
import {createBrowserDebugGeometry} from './browser-debug-geometry.js';
import {createBrowserGameSpeedControl} from './browser-game-speed-control.js';import {createBrowserGameSpeed} from '../shared/browser-game-speed.js';import {BROWSER_GAME_TOP} from '../shared/browser-game-area.js';import {createBrowserSoundOutput,createBrowserSoundOptions} from './browser-sound-options.js';import {createBrowserCheatOptions,runBrowserCheatOperation,browserCheatControlKey} from './browser-cheat-options.js';import {createBrowserCheatInventory} from './browser-cheat-inventory.js';import {createBrowserCheatRooms} from './browser-cheat-rooms.js';
import {createBrowserCheatPets} from './browser-cheat-pets.js';
import {createBrowserBreedOptions} from './browser-breed-options.js';
import {createBrowserBreedTool} from './browser-breed-tool.js';
import {createBrowserPetEditorOptions} from './browser-pet-editor-options.js';
import {createBrowserPetEditorTool,createBrowserPetEditorPreview,browserPetEditorKind} from './browser-pet-editor-tool.js';
import {createNativeShellTimer} from './native-shell-timer.js';
import {NATIVE_INDEPENDENCE_DIALOG,initializeNativeIndependenceDialogGlobals,createNativeIndependenceDialog} from './native-independence-dialog.js';
import {NATIVE_FAMILY_TREE_WINDOW,createNativeFamilyTree} from './native-petz-family-tree.js';
import {NATIVE_PETZ_PROFILE_DIALOG,NATIVE_SPAY_DIALOG,NATIVE_SPAY_CONFIRM_DIALOG,NATIVE_RETURN_PET_DIALOG,NATIVE_IMPORT_CONFIRM_DIALOG,initializeNativePetzProfileGlobals,createNativePetzProfile} from './native-petz-profile.js';import {createNativeImportAnyPetz,initializeNativeImportAnyPetzGlobals} from './native-import-any-petz.js';
import {createNativeShellLaunchCommands} from './native-shell-launch-commands.js';
import {NATIVE_BIRTH_DIALOG,initializeNativeBirthDialogGlobals,createNativeBirthDialog} from './native-birth-dialog.js';
import {NATIVE_HAPPY_PET_CERTIFICATE_DIALOG,initializeNativeHappyPetCertificateGlobals,createNativeHappyPetCertificateDialog} from './native-happy-pet-certificate.js';
import {runNativeTask,isNativeTaskContinuation,failNativeTaskContinuation} from './native-runtime-continuation.js';
import {createNativeNurseryResourcesFromPayload} from './native-nursery-resources.js';
import {createNativeKitchenResourcesFromPayload} from './native-kitchen-resources.js';
import {createNativeArabiaResourcesFromPayload} from './native-arabia-resources.js';
import {createNativeBackYardResourcesFromPayload} from './native-back-yard-resources.js';
import {createNativeAsianTempleResourcesFromPayload} from './native-asian-temple-resources.js';
import {createNativeFantasyCastleResourcesFromPayload} from './native-fantasy-castle-resources.js';import {createNativeSalonResourcesFromPayload} from './native-salon-resources.js';import {createNativeGarmentResourcesFromPayload} from './native-garment-resources.js';import {createNativeGarmentFactory} from './native-garment-factory.js';import {NATIVE_GARMENT_RESOURCE_INVENTORY} from './native-garment-resource-inventory.js';import {createNativeBeachResourcesFromPayload} from './native-beach-resources.js';import {createNativeSouthSeasResourcesFromPayload} from './native-south-seas-resources.js';
import {createNativeSnowSceneResourcesFromPayload} from './native-snow-scene-resources.js';import {createNativeCircusResourcesFromPayload} from './native-circus-resources.js';import {createNativeWildWestResourcesFromPayload} from './native-wild-west-resources.js';import {createNativeHauntedMansionResourcesFromPayload} from './native-haunted-mansion-resources.js';
import {createNativeEnchantedBoxResourcesFromPayload} from './native-enchanted-box-resources.js';
import {createNativeEnchantedBoxFactory} from './native-enchanted-box-factory.js';
import {NATIVE_ENCHANTED_BOX_RESOURCE_INVENTORY} from './native-enchanted-box-resource-inventory.js';
import {createBrowserNativeReadFilePlatform} from './browser-native-read-file-platform.js';
import {guardUiCommands,createUiAvailability} from '../shared/ui-availability.js';
import {createBrowserGotoSceneListPolicy} from './browser-goto-scene-list-policy.js';
import {INTRO_PAGES,introPageLayout,introPageLabels,introFilesAccess,introGamesAddress,createIntroWelcomeExtension,createIntroPictureDraw} from './browser-intro-pages.js';
import {createNativeIntroBitmap} from './native-intro-bitmap.js';
import {initializeNativeSoundPoolLifetime} from './native-sound-pool-lifetime.js';
import {createBrowserNativeTaskDriver} from './browser-native-task-driver.js';
import {openBrowserPictureStorage,BROWSER_PICTURE_ROOT} from './browser-picture-storage.js';
import {initializeNativeShellLabelLifetime} from './native-shell-label-lifetime.js';
import {createNativeCaseIconCache} from './native-case-icon-cache.js';
import {runBrowserNativeCloseConfirmation} from './browser-native-close-confirmation.js';
import {createNativeAdoptionPetInsertion} from './native-adoption-pet-insertion.js';
import {createNativeClothingModulePlatform} from './native-clothing-module-platform.js';
import {createNativeAdoptionDialogs,initializeNativeAdoptionDialogGlobals} from './native-adoption-dialogs.js';
import {createNativeWarningMessage,NATIVE_WARNING_DIALOG} from './native-warning-message.js';
import {createNativeGeneralOptions,NATIVE_GENERAL_OPTIONS_DIALOG} from './native-general-options.js';
import {createNativePhotoDialog,NATIVE_PHOTO_DIALOG,NATIVE_POSTCARD_DIALOG} from './native-photo-dialog.js';
import {createNativeAboutDialogs,NATIVE_ABOUT_DIALOG,NATIVE_ABOUT_AREA_DIALOG} from './native-about-dialogs.js';
import {createNativeGotoSceneList,NATIVE_GOTO_SCENE_LIST_DIALOG,initializeNativeGotoSceneListGlobals} from './native-goto-scene-list.js';
import {createBrowserAboutBox,browserAboutTitle,loadBrowserHelpPage} from './browser-help-content.js';
import {createBrowserWindowsShellPlatform} from './browser-windows-shell-platform.js';
import {createBrowserAdoptionDialogGdi} from './browser-adoption-dialog-gdi.js';
import {createNativeApplicationCleanup} from './native-application-cleanup.js';
import {createNativeModuleLoading} from './native-module-loading.js';
import {createBrowserUuidPlatform} from './browser-uuid-platform.js';
import {createNativeAlpoEventSound} from './native-alpo-event-sound.js';
import {createBrowserNativePopupPlatform} from './browser-native-popup-platform.js';
import {createBrowserCaseMenuToggle,createBrowserCaseSearch} from './browser-case-search.js';import {createBrowserPetNameTags} from './browser-pet-name-tags.js';import {createBrowserCameraOptions} from './browser-camera-options.js';import {createBrowserClothesClosetFilter} from './browser-clothes-closet-filter.js';
import {createNativeAdoptionRehome,createNativeRehomingOperations,NATIVE_REHOMING_CONFIRM} from './native-adoption-rehome.js';
import {createNativeVaseSend} from './native-vase-send.js';
import {createNativeCaseSlots,nativeCaseMaxPets} from './native-case-slots.js';
import {createBrowserLanguageSettings} from './browser-language-settings.js';
import {createBrowserI18n} from '../shared/browser-i18n.js';
import {createNativeEditorDelete} from './native-editor-delete.js';
import {createBrowserNativeResourceLabels} from './browser-native-resource-labels.js';
import {createBrowserGeneralOptionsExtension,browserGeneralOptionsLayout} from './browser-general-options-extension.js';
import {createBrowserGameplaySettings,browserGameplayWorldFlags} from './browser-general-options-extension.js';
import {createNativeRoomDownloads} from './native-asset-store.js';
import {createNativeWeatherDormancy} from './native-weather-dormancy.js';
import {createNativeOberonPickArea} from './native-oberon-pick-area.js';
import {initializeNativeErrorMessageGlobals} from './native-error-message.js';
import {createBrowserNativeErrorDialog} from './browser-native-error-dialog.js';
import {showcasePetStore} from './desktop-showcase-storage.js';
import {createBrowserNativePetPersistence} from './browser-native-pet-persistence.js';
import {BROWSER_PET_REOPEN_PATH_BYTES} from './native-pet-save-path.js';
import {createBrowserNativePlayscenePersistence} from './browser-native-playscene-storage.js';
import {createBrowserNativePhotoPersistence,createBrowserPhotoOutputClose} from '../shared/browser-native-photo-storage.js';
import {createBrowserNativeUploadPersistence} from './browser-native-upload-storage.js';
import {createBrowserLiveRoomSet} from './browser-live-room-set.js';
import {createBrowserNativeSaveBoundary} from './browser-native-save-boundary.js';
import {createNativePetSaveCoordinator} from './native-pet-save-coordinator.js';
import {saveBrowserNativePets} from './browser-native-save-pets.js';
import {hasActiveBrowserPets,saveActiveBrowserPets} from './browser-active-pet-save.js';
import {createBrowserPetAutosave} from './browser-pet-autosave.js';
import {createBrowserPetAutosaveSettings} from './browser-pet-autosave-settings.js';
import {nativePetSaveOutputHostServices} from './native-pet-save-output.js';
import {createNativeLnzSaveStreamPlatform} from './native-lnz-save-stream-platform.js';
import {createBrowserPerformanceCounter} from '../shared/browser-system-time.js';
import {createBrowserApplicationClientInput} from './browser-application-client-input.js';
import {createBrowserTouchLongPress} from './browser-touch-long-press.js';
import {createNativeLineScanlines} from './native-line-scanlines.js';
import {constructNativeSpriteReference,bindNativeSpriteReferenceGlobals,createNativeReferenceLink} from './native-reference-link.js';
import {createNativeAreaRegistration} from './native-area-registration.js';
import {createNativeWorldCursor} from './native-world-cursor.js';
import {createBrowserCrtTime,nativeUnixTime,nativeUnixSeconds} from '../shared/browser-system-time.js';
import {createBrowserNativeRuntimeLoop} from './browser-native-runtime-loop.js';
import {createNativeNeglectProtection} from './native-neglect-protection.js';
import {createBrowserDevicePlatform} from './browser-device-platform.js';
import {createNativeAreaSavedState} from './native-area-saved-state.js';
import {createBrowserSystemTime} from '../shared/browser-system-time.js';
import {createNativeGotoIconResourcesFromPayload} from './native-goto-icon-resources.js';
import {createNativeSharedWorldRouting} from './native-shared-world-routing.js';
import {createBrowserIntroDialogPlatform,createBrowserDialogMenuDispatch} from './browser-intro-dialog-platform.js';
import {createNativeEditorDialog,NATIVE_EDITOR_DIALOG} from './native-editor-dialog.js';
import {createNativeIntroDialog,initializeNativeIntroDialogGlobals} from './native-intro-dialog.js';
import {NATIVE_INTRO_DIALOG} from './native-application-intro-sequence.js';
import {createNativeLoadStringA} from './native-load-string.js';
import {initializeNativeTextureCacheGlobals} from './native-texture-cache-globals.js';
import {createNativeBallGroupMaster} from './native-ball-group-master.js';
import {initializeNativeAdoptionReference} from './native-adoption-sprite-construction.js';
import {createNativeFamilyRoomToyResourcesFromPayload} from './native-family-room-toy-resources.js';
import {createNativeFamilyRoomToyFactory} from './native-family-room-toy-factory.js';
import {createNativeToyResourcesFromPayload} from './native-toy-resources.js';
import {createNativeStarterToyFactory} from './native-starter-toy-factory.js';
import {createNativeFamilyRoomToyModulePlatform,createNativeStarterToyModulePlatform} from './native-starter-toy-module-platform.js';
import {initializeNativeApplicationIntroGlobals} from './native-application-intro-sequence.js';
import {initializeNativeApplicationRegistrationGlobals} from './native-application-registration.js';
import {loadOriginalCursorFrames,createBrowserCursorFrameHost} from './native-cursor-frame.js';
import {initializeNativeDirectoryWatcherGlobals,createNativeDirectoryWatchers,NATIVE_DIRECTORY_WATCH_THREAD} from './native-directory-watchers.js';
import {createBrowserDirectoryWatchPlatform} from './browser-directory-watch-platform.js';
import {createNativeBannerCrt} from './native-banner-crt.js';
import {createBrowserOptionCheckpoint} from './browser-option-checkpoint.js';
import {createBrowserWorldCheckpoint} from './browser-world-checkpoint.js';
import {createBrowserOptionFilePlatform} from './browser-option-file-platform.js';
import {createNativeEditorGlobals} from './native-editor-globals.js';
import {createNativeEditorResourcesFromPayload} from './native-editor-resources.js';
import {createBrowserAudioPlatform} from './browser-audio-platform.js';
import {createBrowserSoundRouting} from './browser-sound-routing.js';
import {createNativeSoundBufferPool} from './native-sound-mixer.js';
import {createNativeGotoMenu} from './native-goto-menu.js';
import {createNativeAlpoIdAllocation} from './native-alpo-id-allocation.js';
import {initializeNativeFilmstripCacheLifetime} from './native-filmstrip-cache-destruction.js';

import {installCaseAppearance} from './browser-case-appearance.js';
import {createNativeCaseResourcesFromPayload,mountNativeCaseSkin} from './native-case-resources.js';
import {createNativeBannerGlobals} from './native-banner-globals.js';
import {createNativeApplicationScalarOptions} from './native-application-scalar-options.js';
import {createNativeMouseResourcesFromPayload} from './native-mouse-resources.js';
import {createNativeApplicationMathGlobals} from './native-application-math-initialization.js';
import {createNativeBallStaticGlobals} from './native-adoption-ball-update.js';
import {createNativeScreenSurface} from './native-screen-surface.js';
import {createNativeWorldControllerConstruction} from './native-world-controller-construction.js';
import {initializeNativeBehaviorRegistryLifetime} from './native-behavior-registry.js';
import {createNativeCaseStartup} from './native-case-startup.js';
import {createBrowserAcmPlatform} from './browser-acm-platform.js';
import {createNativeIntroResourcesFromPayload} from './native-intro-resources.js';
import {createNativeIntroModulePlatform} from './native-intro-module-platform.js';
import {createNativeHeapRecordViews} from './native-actor-storage.js';
import {createBrowserApplicationInputPlatform} from './browser-application-input-platform.js';
import {createNativeApplicationIconResources} from './native-application-icon-resources.js';
import {createNativeApplicationUiResources} from './native-application-ui-resources.js';
import {createBrowserApplicationMenuPlatform,browserLocalFilesKeys,browserBreedState,browserPetEditorState} from '../shared/browser-application-menu-platform.js';
import {createBrowserCursorPlatform} from './browser-cursor-platform.js';
import {createBrowserWindowPlatform} from './browser-window-platform.js';
import {createBrowserNativeStage,NATIVE_ROOM_STAGE} from './browser-native-stage.js';
import {createBrowserMessagePlatform} from './browser-message-platform.js';
import {createBrowserApplicationWindowPlatform} from './browser-application-window-platform.js';
import {createNativeApplicationWindowProcedure} from './native-application-window-procedure.js';
import {createNativeApplicationMessages} from './native-application-messages.js';
import {createNativeApplicationCaseMessages} from './native-application-case-messages.js';
import {createNativeRunawayPetCommand,NATIVE_RUNAWAY_PET_DIALOG} from './native-runaway-pet-command.js';
import {createNativeSoundPause} from './native-sound-pause.js';
import {createNativeOberonStorage,bindNativeOberonGlobals,createNativeOberonConstruction} from './native-oberon-construction.js';
import {createNativeApplicationSplashResources,NATIVE_APPLICATION_SPLASH_INVENTORY} from './native-application-splash-resources.js';
import {createBrowserApplicationSplashDialogPlatform} from './browser-application-splash-dialog-platform.js';
import {createNativeApplicationSplashDialog} from './native-application-splash-dialog.js';
import {createBrowserFontPlatform,installBrowserFontPlatform} from './browser-font-platform.js';
import {createNativePaletteGlobals,createNativePaletteState,installNativePaletteServices} from './native-palette-state.js';
import {loadNativePaletteResources} from './native-palette-resources.js';
import {createBrowserPalettePlatform,WINDOWS_SYSTEM_COLORS,installBrowserPalettePlatform} from '../shared/browser-palette-platform.js';
import {createBrowserApplicationUiBitmapPlatform} from './browser-application-ui-bitmap-platform.js';
import {createNativeApplicationResourcePlatform} from './native-application-resource-platform.js';
import {loadNativeStateNameResources} from './native-state-name-resources.js';import {createNativeShellMediaResources} from './native-shell-media-resources.js';import {createBrowserShellBitmapPlatform} from './browser-shell-bitmap-platform.js';import {createNativeShellStartup} from './native-shell-startup.js';import {createNativeOptionStorage} from './native-option-storage.js';import {createBrowserOptionPlatform} from './browser-option-platform.js';import {createNativePetRegistry} from './native-pet-registry.js';import {createNativePetRegistryLoading} from './native-pet-registry-loading.js';
import {nativePetPortraitCoverage,bindNativePetPortraitCoverage} from './native-pet-portrait-coverage.js';
import {createPetPortraitStorageBridge} from './browser-pet-portrait-store.js';
import {createBrowserProcessPlatform} from './browser-process-platform.js';import {createBrowserSurfacePlatform} from './browser-surface-platform.js';import {createNativeShellConstruction,bindNativeShellGlobals} from './native-shell-construction.js';import {createNativeShellResourceInitialization} from './native-shell-resource-initialization.js';import {prepareNativeApplicationSounds} from './native-sound-resources.js';import {createNativeCatSoundFallback} from './native-sound-names.js';import {restoredExclusiveRooms} from './native-restored-area-tables.js';import {createNativeResourceDataModulePlatform} from './native-resource-data-module-platform.js';

import {nativeBunnyLooksPacket,createNativeBunnyLooks} from './native-bunny-looks.js';import {allocateNativeAutomaticBytes,createNativeRuntimeMemory} from '../shared/native-runtime-memory.js';import {createBrowserRuntimeFilesystem,shareNativePublishedResourceSnapshots} from './browser-runtime-filesystem.js';import {takeNativeApplicationBytes,spendNativeApplicationPacket} from './native-application-loader.js';import {nativePigsBunniesFilePath,nativePigsBunniesValue,nativePigsBunniesRoster} from './native-pigs-bunnies.js';import {createNativeRuntimeModulePlatform} from './native-runtime-module-platform.js';import {createNativeAreaModulePlatform} from './native-area-module-platform.js';import {createNativeBreedModulePlatform} from './native-breed-module-platform.js';import {createNativeRuntimeCatalogStorage} from './native-runtime-catalog-storage.js';import {createNativeRuntimeInitialization} from './native-runtime-initialization.js';import {createNativeCaseToyResourcesFromPayload} from './native-case-toy-resources.js';import {createNativeFamilyRoomResourcesFromPayload} from './native-family-room-resources.js';import {createNativeAdoptionResourcesFromPayload} from './native-adoption-resources.js';import {createNativeStartupResourcesFromPayload,createNativeResourceModuleRegistry,nativeSoundFolder,observeNativeResourceReads,registerNativeResourceModules} from './native-texture-resources.js';import {createNativeCaseToyFactory} from './native-case-toy-factory.js';import {createNativeToyModulePlatform} from './native-starter-toy-module-platform.js';import {NATIVE_CASE_TOY_RESOURCE_INVENTORY} from './native-case-toy-resource-inventory.js';import {createNativeResourceLibrary} from './native-resource-library.js';import {createNativeModuleUnloading} from './native-module-unloading.js';import {nativeLoadInfoRows} from './native-breed-load-info.js';

import {NativeRandom} from './goal-selection.js';
import {createBrowserFramePresenter} from './browser-frame-presenter.js';
import {createNativeApplicationConstruction} from './native-application-construction.js';
import {createNativeApplicationInitialization} from './native-application-initialization.js';
import {createNativeShellProgress} from './native-shell-progress.js';
import {createNativeApplicationSplashCrt} from './native-application-splash-crt.js';
import {decodeNativeBase64} from './native-base64.js';
import {installNativeCaseNullWatch} from './native-case-null-watch.js';
// Original402570 owns Shell creation using the admitted payload catalog;
// no Shell/UI/graphics initializer is replaced.
// Production composition of one native Application/Oberon and its browser owners.
// The payload is preloaded data; this module performs no asset network requests.
// stop() stops its timer; close() awaits native confirmation, durable saves and cleanup.
// Port pacing. A zero-delay wake is a MessageChannel task: nested setTimeout
// calls are clamped to at least 4 ms, which every late update would pay
// (https://html.spec.whatwg.org/multipage/timers-and-user-prompts.html#timers).
// The 50 ms world timer is periodic like a USER timer (see
// browser-message-platform.js periodic): a late delivery does not delay the
// following expiries, and expiries missed during a stall collapse into one
// message, so the world never fast-forwards. On the main thread an update does
// not start while the previous update's frame is still unshown: it waits for
// the presenter's next animation frame, so every published frame is presented.
// A hidden page has no animation frames and does not wait (PRESENT_WAIT bounds
// the wait should a visible page's frames stop). The refresh checkpoint runs only when the next message is not due
// within its last measured cost, or after CHECKPOINT_MAX_AGE without one; it
// writes no native state, so this changes only how old a refresh copy can be.
const PRESENT_WAIT=1000,CHECKPOINT_MAX_AGE=1000;
const zeroDelay=(()=>{let channel=null,next=0;const due=new Map();
 const receive=({data})=>{const fn=due.get(data);if(!fn)return;due.delete(data);if(!due.size)channel.port1.unref?.();fn();};
 return{schedule(fn){if(!channel){channel=new MessageChannel();channel.port1.onmessage=receive;}const id=`zero-delay:${++next}`;due.set(id,fn);channel.port1.ref?.();channel.port2.postMessage(id);return id;},
  cancel(id){if(due.delete(id)&&!due.size)channel.port1.unref?.();}};})();
const normalRoomViewport=()=>({left:0,top:0,right:NATIVE_ROOM_STAGE.width,bottom:NATIVE_ROOM_STAGE.height});
export async function createBrowserNativeApplication({payload,payloadOwned=false,assets=null,saveData,container,foregroundWindowIndex,optionStorage,audioContext,filesystem,petStorage,playsceneStorage=null,photoStorage=null,uploadStorage=null,onRuntimeConstruction=null,
 onCloseRequest,onFailure,language=null,photoFormat=null,petAutosave=null,onAutosaveStatus=()=>{},onImportRequest=null,onPlayerFilesRequest=null,onPictureRequest=null,onOpenFileRequest=null,onFileDownload=null,onHelpRequest=null,onOptionsRequest=null,onHelpMenuRequest=null,onJukeboxRequest=null,onRehomeRequest=null,onRehomeConfirm=null,onVaseSendRequest=null,onSceneLoad=null,onRecoveredError=null,helpMenu=null,framePresenter=null,frameRate=null,rateOverlay=null,gpuDrawing=null,voiceFeedback=null,backupReminders=null,pigsBunnies=null,neglectOffline=null,neglectPutAway=null,catsEatMice=null,catsEatFish=null,growWhileAway=null,nameTags=null,skipIntro=null,widescreenPlayrooms=null,gameplay=null,rehome=null,uiConfiguration={},viewport:readViewport=normalRoomViewport,storageNamespace='petz-native.application.v1',
 automaticBytes=allocateNativeAutomaticBytes,unixMilliseconds=()=>Date.now(),monotonicMilliseconds=()=>performance.now(),scheduleTimeout=(fn,ms)=>ms>0?setTimeout(fn,ms):zeroDelay.schedule(fn),cancelTimeout=id=>typeof id==='string'?zeroDelay.cancel(id):clearTimeout(id)}={}){
 let stage=null; // the logical desktop's size in every mode (browser-native-stage.js), made with the game's windows
 const roomViewport=uiConfiguration.desktopSaverMode==='showcase'?normalRoomViewport:readViewport;const viewport=()=>stage?.viewport()??roomViewport(); // Showcase can open the last saved room before its dedicated full-monitor Area. Stock room backdrops and collision maps use the normal game coordinates.
 if(!payload||!container?.ownerDocument||!optionStorage?.getItem||!audioContext||typeof readViewport!=='function')throw Error('Native application requires preloaded resources, DOM container, option storage and caller-owned AudioContext.');
 const optionCheckpoint=createBrowserOptionCheckpoint({storage:optionStorage,namespace:storageNamespace});optionStorage=optionCheckpoint.storage;
 let checkpointWorld=null,petAutosaveController=null;
 language??=createBrowserLanguageSettings({storage:optionStorage});
 photoFormat??=createBrowserPhotoFormatSettings({storage:optionStorage});
 petAutosave??=createBrowserPetAutosaveSettings({storage:optionStorage});
 gameplay??=createBrowserGameplaySettings({storage:optionStorage,uiConfiguration}); //General Options > Gameplay (port addition): without the page's, this browser's choices or their deployment defaults
 // General Options > Game Speed: the native tick clock (GetTickCount, timeGetTime, QueryPerformanceCounter, timers); calendar time stays real.
 const gameSpeed=createBrowserGameSpeed({now:monotonicMilliseconds});
 const document=container.ownerDocument;
/*Local Files' check boxes for the game's content (port addition, native-content-switch.js): a playscene the player switched off is a hidden Go To row for every reader of the deployment's rules made below.*/let contentSwitch=null;uiConfiguration={...uiConfiguration,hiddenNow:key=>contentSwitch!==null&&contentSwitch.hidden(key)};
/*Adoptable pigs and bunnies (port switches, one per animal, read at load; native-pigs-bunnies.js): off is the original.*/const pigsBunniesOn=nativePigsBunniesValue(pigsBunnies?pigsBunnies.enabled:uiConfiguration?.pigsBunnies===true);
/*payloadOwned (the page's and the worker's own start, which hold the payload for nothing else): a packet is let go once its reader has its own copy, and a file's array is handed to the filesystem, so a start does not hold the payload whole beside the copies.*/const retireResourceRows=[];const onOwnedPacketReady=payloadOwned?commit=>retireResourceRows.push(commit):null;const spend=key=>{const packet=payload[key];if(payloadOwned){payload[key]=null;spendNativeApplicationPacket(packet);}return packet;};
const decode=s=>{const bytes=decodeNativeBase64(s);return typeof bytes==='string'?Uint8Array.from(atob(s),c=>c.charCodeAt(0)):bytes;},random=new NativeRandom(1);
const registry=createNativeResourceModuleRegistry(),providers={miniGames:payload.miniGames===undefined?null:await createNativeMiniGameResourcesFromPayload({payload:spend('miniGames'),moduleRegistry:registry}),scarabCrunch:payload.scarabCrunch===undefined?null:await createNativeScarabCrunchResourcesFromPayload({payload:spend('scarabCrunch'),moduleRegistry:registry}),mrBonez:payload.mrBonez===undefined?null:await createNativeMrBonezResourcesFromPayload({payload:spend('mrBonez'),moduleRegistry:registry}),mrKnight:payload.mrKnight===undefined?null:await createNativeMrKnightResourcesFromPayload({payload:spend('mrKnight'),moduleRegistry:registry}),obstacleCourse:payload.obstacleCourse===undefined?null:await createNativeObstacleCourseResourcesFromPayload({payload:spend('obstacleCourse'),moduleRegistry:registry}),case:await createNativeCaseToyResourcesFromPayload({payload:spend('case'),moduleRegistry:registry}),family:await createNativeFamilyRoomResourcesFromPayload({payload:spend('family'),moduleRegistry:registry}),adoption:await createNativeAdoptionResourcesFromPayload({payload:spend('adoption'),moduleRegistry:registry}),nursery:await createNativeNurseryResourcesFromPayload({payload:spend('nursery'),moduleRegistry:registry}),kitchen:payload.kitchen===undefined?null:await createNativeKitchenResourcesFromPayload({payload:spend('kitchen'),moduleRegistry:registry}),arabia:payload.arabia===undefined?null:await createNativeArabiaResourcesFromPayload({payload:spend('arabia'),moduleRegistry:registry}),backYard:payload.backYard===undefined?null:await createNativeBackYardResourcesFromPayload({payload:spend('backYard'),moduleRegistry:registry}),asianTemple:payload.asianTemple===undefined?null:await createNativeAsianTempleResourcesFromPayload({payload:spend('asianTemple'),moduleRegistry:registry}),fantasyCastle:payload.fantasyCastle===undefined?null:await createNativeFantasyCastleResourcesFromPayload({payload:spend('fantasyCastle'),moduleRegistry:registry}),beach:payload.beach===undefined?null:await createNativeBeachResourcesFromPayload({payload:spend('beach'),moduleRegistry:registry}),southSeas:payload.southSeas===undefined?null:await createNativeSouthSeasResourcesFromPayload({payload:spend('southSeas'),moduleRegistry:registry}),snowScene:payload.snowScene===undefined?null:await createNativeSnowSceneResourcesFromPayload({payload:spend('snowScene'),moduleRegistry:registry}),circus:payload.circus===undefined?null:await createNativeCircusResourcesFromPayload({payload:spend('circus'),moduleRegistry:registry}),wildWest:payload.wildWest===undefined?null:await createNativeWildWestResourcesFromPayload({payload:spend('wildWest'),moduleRegistry:registry}),hauntedMansion:payload.hauntedMansion===undefined?null:await createNativeHauntedMansionResourcesFromPayload({payload:spend('hauntedMansion'),moduleRegistry:registry}),salon:payload.salon===undefined?null:await createNativeSalonResourcesFromPayload({payload:spend('salon'),moduleRegistry:registry}),garments:payload.garments===undefined?null:await createNativeGarmentResourcesFromPayload({payload:spend('garments'),moduleRegistry:registry}),enchantedBox:await createNativeEnchantedBoxResourcesFromPayload({payload:spend('enchantedBox'),moduleRegistry:registry})},breeds=[];/*Players' breed files (port addition; native-custom-breeds.js), loaded only when this browser holds some: each is loaded beside the shipped breeds, or in place of the shipped breed it is named like; one that cannot be loaded is left out and the game starts.*/const breedSource={breeds:payload.breeds,bunnyLooks:payload.bunnyLooks};let damagedLocalBreeds=false;let customBreeds=uiConfiguration?.customBreedsActive===true?await import('./native-custom-breeds.js').then(async m=>m.prepareNativeCustomBreeds({payload:breedSource,files:await import('./browser-local-files-store.js').then(store=>store.loadBrowserLocalBreedFiles({off:uiConfiguration.localFilesOff??null,onDamagedBreeds:()=>{damagedLocalBreeds=true;}}))})) /*the files are Local Files' (File > Local Files..., folders Breeds and Palettes)*/.catch(error=>{console.error(error);return null;}):null;const breedProvider=(p,onRollback)=>createNativeStartupResourcesFromPayload({payload:pigsBunniesOn.bunny?nativeBunnyLooksPacket(p,breedSource.bunnyLooks):p,breedId:p.breedId,moduleRegistry:registry,onRollback});const stockBreeds=[];for(const p of payload.breeds){const own=customBreeds?.replacement(p)??null,provider=own?await breedProvider(own.packet).catch(error=>{customBreeds.fail(own,error);return null;}):null;// A replacement has the same module name. Read the original in a private registry.
 const stock=provider?await createNativeStartupResourcesFromPayload({payload:p,breedId:p.breedId}):await breedProvider(p);stockBreeds.push(stock);breeds.push(provider?{provider,custom:own}:{provider:stock});}for(const own of customBreeds?.added()??[]){const provider=await breedProvider(own.packet).catch(error=>{customBreeds.fail(own,error);return null;});if(provider)breeds.push({provider,custom:own});}
 const lastError=filesystem?.lastError??{value:0},heap=createNativeRuntimeMemory({allocateBytes:n=>new Uint8Array(n),lastError}),exits=[],world={...heap.hostServices,nativeCatSoundFallback:createNativeCatSoundFallback(breeds),...createPetPortraitStorageBridge(bindNativePetPortraitCoverage),nativeRuntimeMemory:heap,enablePrimaryActions:true,...createBrowserSystemTime({now:unixMilliseconds}).hostServices,stackCommands:payload.commands,...providers.case.hostServices,registerNativeExitHandler:fn=>exits.push(fn),getNativePetSaveStackBytes:n=>automaticBytes(n),getNativeRuntimeCatalogStackBytes:n=>automaticBytes(n),getNativeLoadInfoStackBytes:n=>automaticBytes(n),stricmp:(a,b)=>{const str=x=>typeof x==='string'?x:String.fromCharCode(...x.subarray(0,x.indexOf(0)));const x=str(a).toLowerCase(),y=str(b).toLowerCase();return x<y?-1:x>y?1:0;}};
 const hexSettings=createBrowserHexSettings({storage:optionStorage,palettes:()=>customBreeds?.snapshot().palettes??[]});world.nativeHexOptions=hexSettings.options;world.nativeHexForPet=hexSettings.forPet;
 if(uiConfiguration?.desktopScreenSaver!==undefined)world.requestDesktopScreenSaver=action=>{if(uiConfiguration.desktopScreenSaver===true)onOptionsRequest?.('screensaver-'+action);};
 if(uiConfiguration.restoredRoomSet){
  const {installRestoredRoomSet}=await import('./native-texture-resources.js');
  await installRestoredRoomSet(registry,uiConfiguration.restoredRoomSet);
  world.restoredRoomSet=uiConfiguration.restoredRoomSet;
  world.restoredRoomModule=registry.restoredRoomModule;
  world.restoredFamilyRoom=true;
 }else if(uiConfiguration.restoredFamilyRoomArt){
  const {installRestoredFamilyRoomArt}=await import('./native-texture-resources.js');
  await installRestoredFamilyRoomArt(registry,providers.family.modules[0],uiConfiguration.restoredFamilyRoomArt);
  world.restoredFamilyRoom=true;
 }
 // Beyond resource preparation the main-thread factory acquires live owners, including page listeners.
 onRuntimeConstruction?.();
 const {originalSkins,setCaseButtonColors}=installCaseAppearance(world,payload.files,uiConfiguration?.caseButtonColors);
 world.nativePigsBunnies=world.nativePigsBunniesPaths=pigsBunniesOn;world.nativeIntroAlways=uiConfiguration?.introAlways===true;world.nativeIntroSkipped=skipIntro?.enabled===true;/*General Options > Skip the intro (port addition, the player's choice; read at the start)*/Object.defineProperty(world,'nativeNeglectOffline',{get:()=>neglectOffline?neglectOffline.enabled===true:uiConfiguration.preventOfflineNeglect===true});Object.defineProperty(world,'nativeNeglectPutAway',{get:()=>neglectPutAway?neglectPutAway.enabled===true:uiConfiguration.preventPutAwayNeglect===true});/*Cats hunt and eat mice (port addition, off by default; native-cat-mouse-food.js): read live, so a change applies at once*/Object.defineProperty(world,'nativeCatsEatMice',{get:()=>catsEatMice?.enabled===true});Object.defineProperty(world,'nativeCatsEatFish',{get:()=>catsEatFish?catsEatFish.enabled===true:uiConfiguration.catsEatFish===true});/*Petz grow up while game is closed (port addition, off by default; native-pet-registry-normalization.js): read at the launch-day growth step*/Object.defineProperty(world,'nativeGrowWhileAway',{get:()=>growWhileAway?growWhileAway.enabled===true:uiConfiguration.growWhileAway===true});/*PETZ_UI_* control keys the native dialogs read (dialog 168 Auto Search)*/world.nativeUiAvailability=createUiAvailability(uiConfiguration);if(pigsBunniesOn.bunny)world.nativeBunnyLooks=createNativeBunnyLooks(payload.breeds,payload.bunnyLooks,{palette:()=>({palette:world.getNativeBitmapDibPalette(),lookup:world.getNativeBitmapPaletteLookup()})});/*Most pets out (port addition, PETZ_MAX_PETS; native-case-slots.js): 2, the original, adds nothing.*/{const most=nativeCaseMaxPets(uiConfiguration?.maxPets,uiConfiguration?.maxPetsCap);if(most>2)world.nativeCaseSlots=createNativeCaseSlots(world,most);}Object.assign(world,createBrowserUuidPlatform().hostServices,createNativeAdoptionPetInsertion(world).hostServices);world.getNativeNullSprite=()=>{if(world.global66acf8===undefined)throw Error('Native Empty sprite singleton is not initialized.');return world.global66acf8;};world.global6656b0=heap.registerStaticStorage(new Uint8Array(16));world.global66a250=heap.registerStaticStorage(new Uint8Array(48));world.global658824=heap.registerStaticStorage(new Uint8Array(1));world.global66a678=0;const interactionReference=()=>constructNativeSpriteReference(createNativeHeapRecordViews(heap,heap.registerStaticStorage(new Uint8Array(16))).record(0,16));bindNativeSpriteReferenceGlobals(world,interactionReference(),interactionReference());const alpoSoundGlobals=heap.registerStaticStorage(new Uint8Array(0x194)),interactionExitGuard=alpoSoundGlobals;Object.defineProperty(world,'global669f30',{configurable:true,get:()=>interactionExitGuard[0],set:value=>{interactionExitGuard[0]=value;}});for(const [flag,name]of[[1,'global66a088'],[2,'global66a098']])world.registerNativeExitHandler(()=>{if(!(world.global669f30&flag)){world.global669f30|=flag;createNativeReferenceLink(world).destroy(world[name],0);}});
 world.nativeGameplay=browserGameplayWorldFlags(gameplay); /*General Options > Gameplay (port addition): what the game reads of its toggles (native-happy-pet-certificate.js)*/
 const fs=filesystem??createBrowserRuntimeFilesystem({files:payload.files.filter(f=>!f.path.startsWith('C:/Petz/Resource/@heads/') /*head-row copies (native-asset-store.js) are not files*/).map(f=>f.encoded===null?{path:nativePigsBunniesFilePath(f.path,pigsBunniesOn),size:f.size,bytes:null,head:f.head} /*a room that is not loaded (load on demand): listed; only its head can be read*/:{path:nativePigsBunniesFilePath(f.path,pigsBunniesOn),bytes:(payloadOwned?takeNativeApplicationBytes(f,'encoded'):null)??decode(f.encoded),owned:true}) /*each array is this record's alone (taken from an owned payload, or freshly decoded): mounted without a second copy*/,directories:['C:\\Petz','C:\\Petz\\Skinz','C:\\Petz\\Adopted Petz','C:\\Petz\\Resource\\Clothes','C:\\Uploads'],currentDirectory:'C:\\Petz',onOutputClose:createBrowserPhotoOutputClose({closed(file){playscenes?.closed(file);return photos?.closed(file,world.browserPhotoPetNames);},onFileDownload,keeping:()=>world.browserPhotoKeeping}) /*Petz Photo files (native-photo-dialog.js): C:\Petz\PetzPix\<name>, stored in this browser and offered as a download; a .jxl one, where this browser stores photos, as the JPEG XL file the store made of the PNG the game wrote (browser-native-photo-storage.js closed), none if that store failed*/,lastError});/*Load on demand (port addition, native-asset-store.js; null with PETZ_ASSET_DELIVERY=all): the store sees the registry's reads and this filesystem's opens.*/if(assets)assets.bindRuntime({registry,observe:observeNativeResourceReads,register:registerNativeResourceModules,filesystem:fs,world,sceneName:scene=>sceneName(scene),freeze:()=>gameSpeed.freeze(),thaw:()=>gameSpeed.thaw()});const persistence=petStorage?await createBrowserNativePetPersistence({store:uiConfiguration?.desktopSaverMode==='showcase'?await showcasePetStore(petStorage):petStorage,filesystem:fs,migrateAppearance:uiConfiguration?.desktopSaverMode==='showcase'?null:hexSettings.migrateAppearance,now:unixMilliseconds,flushPortraitCoverage:world.flushPetPortraitCoverage}):null;const playscenes=playsceneStorage?await createBrowserNativePlayscenePersistence({store:playsceneStorage,filesystem:fs,now:unixMilliseconds,onFailure:error=>applicationFailure(error)}):null;const photos=photoStorage?await createBrowserNativePhotoPersistence({store:photoStorage,filesystem:fs,now:unixMilliseconds,onFailure:error=>applicationFailure(error),room:()=>sceneName(world.global66a820) /*the Picture Gallery lists a photo's room*/}):null;const uploadsKept=uploadStorage?await createBrowserNativeUploadPersistence({store:uploadStorage,filesystem:fs,onFailure:error=>applicationFailure(error)}):null;/*Mods (port addition; browser-mod-runtime.js): the enabled packs' tracks and skins enter Resource\Songz and Skinz under names of their own, never over a file already there; a pack that fails is left out and the game starts. Loaded only when a pack is enabled.*/ /*Local Files (port addition; browser-local-files-runtime.js): the player's own skins and songs enter Skinz and Resource\Songz under their own names, a file named like one of the game's taking its place for this game; a file that fails its checks is left out and the game starts. Loaded only when the browser holds such files or File > Local Files... asks; they enter once the game's own Skinz\Default.bmp is in place (below).*/let localFilesOwner=null;const localFilesRuntime=()=>localFilesOwner??=import('./browser-local-files-runtime.js').then(m=>m.createBrowserLocalFilesRuntime({filesystem:fs,world,storage:optionStorage,playscenes,stockSounds:[...stockBreeds,...sounds].map(nativeSoundFolder),off:uiConfiguration?.localFilesOff??null,breeds:()=>customBreeds?.snapshot()??null,prepare:prepareLocalResource})).catch(error=>{localFilesOwner=null;throw error;});const localFiles=Object.freeze({snapshot:async()=>(await localFilesRuntime()).snapshot(),petSounds:async()=>(await localFilesRuntime()).petSounds(),previewSound:async(id,name)=>(await localFilesRuntime()).previewSound(id,name),setPetSounds:async value=>(await localFilesRuntime()).setPetSounds(value),sync:syncLocalFile}); /*the page picker's files return to C:\Uploads and the Editor's Resource\Playscene Editor (browser-native-upload-storage.js)*/ /*stored Petz Photo files return to C:\Petz\PetzPix (browser-native-photo-storage.js)*/const pictures=onPictureRequest?await openBrowserPictureStorage():null;if(pictures){if(!fs.directoryExists(BROWSER_PICTURE_ROOT)&&!fs.createDirectory(BROWSER_PICTURE_ROOT))throw Error('Cannot create picture directory.');for(const file of await pictures.mountFiles())fs.mountFile(file);} /*a picture kept as its JPEG XL package is rebuilt when the game opens it (browser-picture-storage.js mountFiles)*/world.global659658=heap.registerStaticStorage(new Uint8Array(512));world.getNativePictureSelectionStackBytes=n=>automaticBytes(n);world.getNativeDibFromBitmapStackBytes=n=>automaticBytes(n);world.getNativeMiniGameControllerStackBytes=(_controller,n)=>automaticBytes(n);world.getNativeMiniGameBaseStackBytes=(_actor,n)=>automaticBytes(n);world.getNativeMiniGameSmokeStackBytes=(_actor,n)=>automaticBytes(n);world.getNativeMiniGameInitializationStackBytes=(_actor,n)=>automaticBytes(n);world.getNativeMiniGamePrizeStackBytes=(_actor,n)=>automaticBytes(n);world.getNativePrairieDogStackBytes=(_actor,n)=>automaticBytes(n);world.getNativePrairieDogChildStackBytes=(_actor,n)=>automaticBytes(n);world.getNativePrairieDogChildBehaviorStackBytes=(_actor,n)=>automaticBytes(n);world.getNativePrairieDogRulesStackBytes=(_actor,n)=>automaticBytes(n);world.getNativePrairieDogGameplayStackBytes=(_actor,n)=>automaticBytes(n);world.getNativeScarabCrunchStackBytes=(_actor,n)=>automaticBytes(n);world.getNativeScarabCrunchChildStackBytes=(_actor,n)=>automaticBytes(n);world.getNativeMrBonezStackBytes=(_actor,n)=>automaticBytes(n);world.getNativeMrBonezChildStackBytes=(_actor,n)=>automaticBytes(n);world.getNativeMrKnightStackBytes=(_actor,n)=>automaticBytes(n);world.getNativeMrKnightChildStackBytes=(_actor,n)=>automaticBytes(n);world.getNativeObstacleCourseStackBytes=(_actor,n)=>automaticBytes(n);world.getNativeObstacleCourseChildStackBytes=(_actor,n)=>automaticBytes(n);world.getNativeMiniGameSoundStackBytes=n=>automaticBytes(n);Object.assign(world,fs.hostServices,nativePetSaveOutputHostServices,createNativeLnzSaveStreamPlatform(world).hostServices,createBrowserPerformanceCounter({now:gameSpeed.now}).hostServices,{getNativePetSaveCoordinatorStackBytes:n=>automaticBytes(n),global6587d0:0});const sounds=await prepareNativeApplicationSounds(payload,payloadOwned,registry);const routing=createNativeSharedWorldRouting(world,heap,{moduleRegistry:registry});for(const b of breeds.slice()){if(!b.custom){b.factory=(await routing.registerStartupProvider(b.provider)).factory;continue;}/*a player's breed file enters its folder once its parent's factory is bound*/try{b.factory=(await routing.registerStartupProvider(b.provider)).factory;fs.mountFile({path:b.custom.description.path,bytes:b.custom.bytes});customBreeds.mounted(b.custom);}catch(error){customBreeds.fail(b.custom,error);breeds.splice(breeds.indexOf(b),1);}}let modSkinPicked=null;const modsMounted=uiConfiguration?.mods?.enabled===true&&uiConfiguration.modsActive===true?await import('./browser-mod-runtime.js').then(m=>m.startBrowserModRuntime({filesystem:fs,configuration:uiConfiguration,bindBreeds:async(pack,files)=>{
 // A failed local inventory cannot prove that an independent pack has an unused native identity.
 if(damagedLocalBreeds||!customBreeds&&uiConfiguration.customBreedsActive)throw Error('Local breed inventory unavailable');
 customBreeds??=await import('./native-custom-breeds.js').then(m=>m.prepareNativeCustomBreeds({payload:breedSource}));
 const bound=await customBreeds.addPack(pack,files,async(custom,onRollback)=>{
  const provider=await breedProvider(custom.packet,onRollback);
  const {factory}=await routing.registerStartupProvider(provider,onRollback);
  return {custom,provider,factory};
 });
 breeds.push(...bound);
},references:async report=>{
 const paths=modSkinPicked===null?[]:[modSkinPicked];
 if(report.playscenes.length){
  const {mountedPlaysceneReferences}=await import('./native-playscene-files.js');
  paths.push(...mountedPlaysceneReferences(world,report.playscenes));
 }
 return paths;
}})):null;if(modsMounted?.tracks.length)world.nativeModTrackLabels=new Map(modsMounted.tracks.map(t=>[t.path.slice(t.path.lastIndexOf('\\')+1).toLowerCase(),t.label])); /*the Music Box shows a pack track by its label (native-music-box.js)*/
async function bindPalettes(){world.nativePetPalettes??=(await import('./native-pet-palettes.js')).createNativePetPalettes({world,heap,palette:customBreeds.palette,items:()=>hexSettings.items});for(const b of breeds)world.nativePetPalettes.assign(b.provider.modules[0],b.custom?.palette??null,b.custom?.description.palette);}
if(customBreeds?.snapshot().palettes.length)await bindPalettes();routing.install();
 await createNativeGotoIconResourcesFromPayload({payload:spend('gotoIcons'),moduleRegistry:registry});
 const suitcase=await createNativeCaseResourcesFromPayload({payload:spend('suitcase'),moduleRegistry:registry});await createNativeMouseResourcesFromPayload({payload:spend('mouse'),moduleRegistry:registry});
 const familyToys=await createNativeFamilyRoomToyResourcesFromPayload({payload:spend('familyToys'),moduleRegistry:registry}),adoptionToys=await createNativeToyResourcesFromPayload({payload:spend('adoptionToys'),moduleRegistry:registry});
 const editor=await createNativeEditorResourcesFromPayload({payload:spend('editor'),moduleRegistry:registry});
 Object.assign(world,createNativeEditorGlobals(heap,editor.modules[0]).hostServices);
 const intro=await createNativeIntroResourcesFromPayload({payload:spend('intro'),moduleRegistry:registry});
 const enchantedBoxFactory=createNativeEnchantedBoxFactory(world,heap);
 const clothingModules=await createNativeClothingModulePlatform({packets:payload.clothes??[],moduleRegistry:registry,resourceRoot:'C:\\Petz\\Resource'});
 const breedPlatform=createNativeBreedModulePlatform({moduleRegistry:registry,resourceRoot:'C:\\Petz\\Resource',breeds,world});
 const dataModules=[...new Set([...breeds.map(b=>b.provider),...sounds].flatMap(p=>p.modules))].filter(m=>m.container.endsWith('.dll'));
 const platforms=[createNativeAreaModulePlatform({provider:providers.nursery,world,resourceRoot:'C:\\Petz\\Resource'}),createNativeToyModulePlatform({provider:providers.enchantedBox,factory:enchantedBoxFactory,resourceRoot:'C:\\Petz\\Resource'},NATIVE_ENCHANTED_BOX_RESOURCE_INVENTORY),createNativeFamilyRoomToyModulePlatform({provider:familyToys,factory:createNativeFamilyRoomToyFactory(world,heap),resourceRoot:'C:\\Petz\\Resource'}),createNativeStarterToyModulePlatform({provider:adoptionToys,factory:createNativeStarterToyFactory(world,heap),resourceRoot:'C:\\Petz\\Resource'}),createNativeAreaModulePlatform({provider:editor,world,resourceRoot:'C:\\Petz\\Resource'}),createNativeIntroModulePlatform({provider:intro,resourceRoot:'C:\\Petz\\Resource'}),createNativeResourceDataModulePlatform({provider:breeds[0].provider,modules:dataModules,resourceRoot:'C:\\Petz\\Resource'}),createNativeToyModulePlatform({provider:providers.case,factory:createNativeCaseToyFactory(world,heap),resourceRoot:'C:\\Petz\\Resource'},NATIVE_CASE_TOY_RESOURCE_INVENTORY),createNativeAreaModulePlatform({provider:providers.family,world,resourceRoot:'C:\\Petz\\Resource'}),createNativeAreaModulePlatform({provider:providers.adoption,world,resourceRoot:'C:\\Petz\\Resource'}),...(providers.kitchen?[createNativeAreaModulePlatform({provider:providers.kitchen,world,resourceRoot:'C:\\Petz\\Resource'})]:[]),...(providers.arabia?[createNativeAreaModulePlatform({provider:providers.arabia,world,resourceRoot:'C:\\Petz\\Resource'})]:[]),...(providers.backYard?[createNativeAreaModulePlatform({provider:providers.backYard,world,resourceRoot:'C:\\Petz\\Resource'})]:[]),...(providers.asianTemple?[createNativeAreaModulePlatform({provider:providers.asianTemple,world,resourceRoot:'C:\\Petz\\Resource'})]:[]),...(providers.fantasyCastle?[createNativeAreaModulePlatform({provider:providers.fantasyCastle,world,resourceRoot:'C:\\Petz\\Resource'})]:[]),...(providers.beach?[createNativeAreaModulePlatform({provider:providers.beach,world,resourceRoot:'C:\\Petz\\Resource'})]:[]),...(providers.southSeas?[createNativeAreaModulePlatform({provider:providers.southSeas,world,resourceRoot:'C:\\Petz\\Resource'})]:[]),...(providers.snowScene?[createNativeAreaModulePlatform({provider:providers.snowScene,world,resourceRoot:'C:\\Petz\\Resource'})]:[]),...(providers.wildWest?[createNativeAreaModulePlatform({provider:providers.wildWest,world,resourceRoot:'C:\\Petz\\Resource'})]:[]),...(providers.circus?[createNativeAreaModulePlatform({provider:providers.circus,world,resourceRoot:'C:\\Petz\\Resource'})]:[]),...(providers.hauntedMansion?[createNativeAreaModulePlatform({provider:providers.hauntedMansion,world,resourceRoot:'C:\\Petz\\Resource'})]:[]),...(providers.salon?[createNativeAreaModulePlatform({provider:providers.salon,world,resourceRoot:'C:\\Petz\\Resource'})]:[]),breedPlatform,...(providers.garments?[createNativeToyModulePlatform({provider:providers.garments,factory:createNativeGarmentFactory(world,heap),resourceRoot:'C:\\Petz\\Resource'},NATIVE_GARMENT_RESOURCE_INVENTORY)]:[]),clothingModules];let exclusivePlatform;
 function registerExclusiveModules(){
  world.restoredRoomModule=registry.restoredRoomModule;
  if(exclusivePlatform)return;
  const modules=restoredExclusiveRooms.map(name=>registry.restoredRoomModule(name));
  exclusivePlatform=createNativeResourceDataModulePlatform({provider:breeds[0].provider,modules,resourceRoot:'C:\\Petz\\Resource'});
  platforms.push({...exclusivePlatform,handlesPath:path=>Boolean(world.restoredRoomSet)&&exclusivePlatform.handlesPath(path)});
 }
 if(world.restoredRoomSet)registerExclusiveModules();
 Object.assign(world,createNativeRuntimeModulePlatform(platforms).hostServices);const application=await loadNativeStateNameResources({fetchImpl:async()=>({ok:true,json:async()=>payload.application})}),media=await createNativeShellMediaResources({payload:payload.media,module:application.module});let unsubscribeFrameRate=null;const ownsPresenter=framePresenter==null,presenter=framePresenter??createBrowserFramePresenter(document.defaultView,{interpolation:uiConfiguration.frameInterpolation,gpuDrawing,onRecoveredError}),surface=createBrowserSurfacePlatform(heap,{onDisplayWrite:(canvas,blit)=>{world.nativePetNameTags?.display(canvas,blit) /*port addition: Draw name tags on petz gives the frame its tags*/;world.nativeDebugGeometry?.display(canvas,blit);presenter.invalidate(canvas,blit);},onBitmapDelete:handle=>world.nativeFrameMotion?.retireBitmap?.(handle),lastError,screenWindow:window=>{const shell=world.getShlGlobals?.();if(!shell||window!==shell.field540)return null;const p={x:0,y:0};return world.clientToScreen(window,p)?p:null;}} /*the screen copy (440750) sees the game window's client over the workspace*/),mainModule=application.module,hwnd=container,canvas=document.createElement('canvas');const desktop=viewport();if(!['left','top','right','bottom'].every(k=>Number.isInteger(desktop[k]))||desktop.right<=desktop.left||desktop.bottom<=desktop.top)throw Error('Native application requires a positive integer workspace rectangle.');canvas.width=desktop.right-desktop.left;canvas.height=desktop.bottom-desktop.top;surface.bindWindow(hwnd,canvas);surface.setDesktopWindow(hwnd);if(frameRate){presenter.setFrameRate?.(frameRate.fps);unsubscribeFrameRate=frameRate.subscribe(fps=>presenter.setFrameRate?.(fps));}world.nativeFrameMotion=presenter.motion?.(surface);world.desktopSceneAvailable=uiConfiguration.desktopScene===true;
 world.getNativeIntroWorkArea=()=>{const bounds=viewport();return{...bounds,top:bounds.top+BROWSER_GAME_TOP};};world.getNativeMenorahTime=unixMilliseconds;world.setDesktopSceneViewport=(active,viewportMode='monitor')=>{if(active)wideRoom?.end();stage.setDesktop(active,viewportMode);};world.setNativePlaypenStage=active=>{if(active)wideRoom?.end();stage.setPlaypen(active);};world.applyNativeStage=()=>stage.apply();world.setDesktopSceneWindow=active=>{surface.setDesktopTransparency(active,world.getShlGlobals().field540);onSceneLoad?.({desktopMode:active,desktopBounds:active?stage.desktopViewport():null});};world.hideIntroOrderPage=createUiAvailability(uiConfiguration).hidden('intro.how_to_order');world.nativeWeatherDormancy=createNativeWeatherDormancy(world);world.nativeBallzPoseFrames=presenter.poses?.({world,heap,surface});Object.assign(world,surface.hostServices,createBrowserProcessPlatform({modules:[{module:mainModule,path:'C:\\Petz\\Petz 5.exe'}],mainModule,workArea:viewport,lastError}).hostServices,{createICA:surface.hostServices.createIC,getPettingGoalTime:()=>nativeUnixTime(unixMilliseconds()),nextRandom:()=>random.next(),getNativeShellWorkAreaScratch:()=>new Uint8Array(16)});bindNativeShellGlobals(world,{global668a80:null,global668a84:null,global668a88:null});
const error={code:0,previousCode:0,parameter:''},diagnostics=[];
world.nativeSandstorm=createNativeSandstorm(world,{surface});world.nativeBackyardAnts=createNativeBackyardAnts(world,{surface});world.nativeSceneOptions=createNativeSceneOptions(world,{gameplay,storage:optionStorage}); /*the Scene menu's rows for the room the game is in (port addition, native-scene-options.js)*/
Object.assign(world,fs.hostServices,{loadStringA:application.hostServices.loadStringA},createNativeApplicationResourcePlatform({module:mainModule,sources:[application],fallback:registry.hostServices}).hostServices,createNativeApplicationSplashCrt().hostServices,{getCurrentThreadId:()=>1,getWindowThreadProcessId:hwnd=>world.isWindow(hwnd)||popups.isMenuWindow(hwnd)?1:0 /*every window belongs to the Application thread (XSystem::NonTestingKeyIsPressed 441800)*/,getNativeApplicationInitializationStackBytes:n=>automaticBytes(n),getNativeShellProgressStackBytes:n=>automaticBytes(n),getRawMemoryErrorState:()=>error,reportRawMemoryDiagnostic:(...a)=>diagnostics.push(a),reportNativeDownloadNotFound:(...a)=>diagnostics.push(a) /*DownloadInfo::Load 463641: the not-found message goes to the 4098f0 RET*/,reportNativeLnzTextureLoadFailure:(...a)=>diagnostics.push(a) /*LnZ texture load failure: printf 4098f0 (RET)*/,reportNativeLnzAverageWarning:(...a)=>diagnostics.push(a) /*'#### WARNING' printfs of the LnZ age average (flags 0x40)*/,reportNativeLnzParserWarning:(...a)=>diagnostics.push(a) /*'line in lnz file not inside section' printf*/,nativeApplicationDiagnostic:(...a)=>diagnostics.push(a),reportSoundPlaybackError:(...a)=>diagnostics.push(['sound-playback-error',...a]),getNativeRuntimeMemory:()=>heap});
const libraries=createNativeResourceLibrary(world);world.getRawMemoryLibrary=x=>libraries.clone(x);world.getRawMemoryLibraryHandles=x=>libraries.handles(x);
Object.assign(world,createNativeShellProgress(world).hostServices);
world.global6413d8=-1;
Object.assign(world,createNativeBallStaticGlobals());
world.global641488=heap.registerStaticStorage(new Uint8Array(8).fill(255));
for(const address of [0x668a48,0x668a4c,0x668a50,0x668a54])world[`global${address.toString(16)}`]=0; // Original PE zero-fill.
const keybinds=createBrowserKeybindSettings({storage:optionStorage}),keybindPolicy=createUiAvailability(uiConfiguration);
const keybindOptions={snapshot:keybinds.snapshot,apply:value=>{if(['menu.options','menu.options.keybind_options','command.61206'].some(key=>!keybindPolicy.allowed(key)))throw Error('Keybind Options are disabled.');return keybinds.apply(value);}};
const input=createBrowserApplicationInputPlatform({container,managedGameKeys:true,onVisibilityChange:hidden=>presenter.setPageHidden?.(hidden)});
Object.assign(world,{recordNativeApplicationPointerInput:(app,hwnd,message,lParam)=>{if(hwnd===world.getShlGlobals()?.field540)input.recordApplicationPointer(app,message,lParam);},sampleNativeApplicationPointerInput:(app,advance,active)=>input.sampleApplicationPointer(app,advance,active),cancelNativeApplicationPointerInput:app=>input.cancelApplicationPointer(app)});
const icons=await createNativeApplicationIconResources({module:mainModule,payload:payload.icon}),ui=await createNativeApplicationUiResources({module:mainModule,payload:payload.ui,memory:heap,onOwnedPacketReady,payloadOwned}),cursor=createBrowserCursorPlatform(container),placement=createBrowserWindowPlatform(heap),messages=createBrowserMessagePlatform(heap,{now:gameSpeed.now,schedule:(fn,ms)=>{const due=gameSpeed.now()+ms;return scheduleTimeout(()=>{gameSpeed.reach(due);afterPresentation(()=>{fn();try{idleCheckpoint();}catch(error){applicationFailure(error);}});},gameSpeed.delay(ms));},cancel:cancelTimeout,getCursorPosition:()=>input.cursorPosition()??{x:0,y:0},periodic:true});
let checkpointCost=0,checkpointAt=-Infinity;
// A scene queued while the timer runs (travel) shows the page's "Building ..." line and its turning ring; on the
// main thread the timer that builds the scene first waits for one animation frame, so the line and ring are
// painted (the ring then turns on the compositor) before the build blocks this thread. Like the wait above it moves
// only when the timer task runs, never the native tick clock, the timer's deadline or the update sequence.
let paintScene=false;
function afterPresentation(run){if(!(paintScene||presenter.unshown?.())||document.visibilityState==='hidden')return run();paintScene=false;let done=false;const go=()=>{if(done)return;done=true;scheduleTimeout(run,0);};presenter.afterPresent(go);setTimeout(go,PRESENT_WAIT);}
function idleCheckpoint(){if(state==='initialized')petAutosaveController?.poll();if(state==='initialized'&&!heap.stackDiagnostics().frames)world.nativeNeglectProtection.tick();if(!checkpointWorld)return;const at=monotonicMilliseconds();if(gameSpeed.delay(messages.untilDue())<checkpointCost&&at-checkpointAt<CHECKPOINT_MAX_AGE)return;checkpointAt=at;const started=performance.now(),result=checkpointWorld();if(result?.captured)checkpointCost=performance.now()-started;}
// The alternate clothing-case pointer is in the original zero-filled .data tail.
world.global66ab98=null;
world.global66ab54=null;world.getPettingScene=()=>world.global66ab54;
// Error-report diagnostics: g_Case cleared to null outside Case destruction (native-case-null-watch.js).
const caseNullWatch=installNativeCaseNullWatch(world);
const manager=createNativeOberonStorage(heap,heap.registerStaticStorage(new Uint8Array(0x64)));bindNativeOberonGlobals(world,manager);
// Page loading indicator: a scene change 4ceb10 queues (not the current scene) is reported with the tick it was queued on.
const wideRoom=onSceneLoad&&widescreenPlayrooms&&uiConfiguration.desktopSaverMode!=='showcase'?createNativeWideRoom({world,heap,canvas,
 enabled:()=>widescreenPlayrooms.enabled,
 resizeWindow:active=>windows.setWideRoom(world.getShlGlobals().field540,active),
 notify:(key,revision,transition=false,presented=false)=>{
  const report=()=>onSceneLoad({roomFrame:{key,revision,transition,presented}});
  if(presented&&presenter.afterRoomFrame)presenter.afterRoomFrame(windows.canvas(world.getShlGlobals().field540),report);
  else report();
 }}):null;
if(wideRoom)Object.assign(world,wideRoom.hostServices);
world.nativeSceneRequested=scene=>{world.nativeDebugGeometry?.sceneRequested(scene);if(onSceneLoad&&scene&&scene!==manager.field4?.fieldc){onSceneLoad({scene:sceneName(scene),tick:world.getShlGlobals()?.field368??null});if(loop&&presenter.afterPresent)paintScene=true;}};
createNativeOberonConstruction(world).initialize();
world.global66ab54=null;world.getPettingScene=()=>world.global66ab54;world.global663500=null;world.global662260=null;world.global6626b0=0;world.global6626ac=0;const soundOutput=createBrowserSoundOutput(audioContext,{storage:optionStorage,key:storageNamespace+':sound-output'}),audio=createBrowserAudioPlatform(heap,soundOutput.context),mixerGlobals={field662060:0,field65b390:0,field6620b0:null,field662058:null,field662070:heap.registerStaticStorage(new Uint8Array(24)),field65b4c0:createNativeSoundBufferPool(heap.registerStaticStorage(new Uint8Array(80*0x15c)))},soundFlags={flag668d78:0,flag668d79:0},soundNames={value:''};if(uiConfiguration?.desktopSaverMode==='showcase'&&uiConfiguration.desktopSaverSound===false)soundOutput.setMaster({muted:true});Object.assign(world,audio.hostServices,createBrowserSoundRouting(world,{audio,output:soundOutput}).hostServices,{getNativeSoundMixerGlobals:()=>mixerGlobals,getNativeSoundStartupGlobals:()=>soundFlags,getSoundNameBuffer:()=>soundNames,getNativeSoundMixerCapsScratch:()=>new Uint8Array(96)});initializeNativeSoundPoolLifetime(world,heap);const nativeFiles=createBrowserNativeReadFilePlatform({filesystem:fs,fallback:{...world}});Object.assign(world,nativeFiles.hostServices);
for(const name of ['OberonAreaLoading','CatalogDirectoryRefresh','AreaDirectoryRefresh','ApplicationHelp','ApplicationHelpDialog','AboutDialog','GotoSceneList','AboutAreaDialog','AreaAboutText','IntroDialog','IntroDialogClose','IntroBitmap','ApplicationIntro','ApplicationRegistration','PetRegistryRefresh','DirectoryWatcher','OberonAreaRequest','EditorMenuIcon','EditorAreaDistribute','EditorAreaTemporary','RegionAdd','GotoMenu','OberonMenuBitmap','ThumbnailBitmap','Filmstrip','AreaCaseRecenter','AreaCaseDoor','CaseSkinLoading','CaseSkinFrame','CaseGeometry','CaseOptions','DownloadFilmstrip','CaseHistory','ApplicationCodec','ApplicationMessage','ApplicationCaseMessage','ApplicationMainWindow','ApplicationSplash','ApplicationSplashBitmap','ApplicationSplashDialog','ApplicationStartupOptions','ShellStartupMedia','ShellMenuBitmap'])world['getNative'+name+'StackBytes']=n=>automaticBytes(n);world.getNativeSwatPlanStackBytes=n=>automaticBytes(n);world.getPersonalityLearningScratch=(_personality,n)=>automaticBytes(n);
const hostAbout=createBrowserHostAbout({container,info:()=>{const key=nativeRoomHostKey(manager.field4?.fieldc);if(!key)return null;const room=nativeRoomHostInfo(key,world.nativeHostOptions?.get(key)??'original');return{...room,off:room.original.filter(host=>world.nativeContentSwitch?.has('hostz',host.lnz)===true).map(host=>host.lnz)};}});
if(automaticBytes===allocateNativeAutomaticBytes){
 world.getNativeRegionAddStackBytes=automaticBytes;
}
const gameI18n=createBrowserI18n({locale:language.locale});
world.getNativePetNameTooLongMessage=max=>gameI18n.t('petName.tooLong',{max});
world.browserFullPetLabels=true;
const petReopenPathBuffer=heap.registerStaticStorage(new Uint8Array(BROWSER_PET_REOPEN_PATH_BYTES));
world.getBrowserPetReopenPathBuffer=()=>petReopenPathBuffer;
let windows;const touchLift=createBrowserTouchLongPress(world),clientInput=createBrowserApplicationClientInput({container,keybinds,messagePlatform:messages,inputPlatform:input,sendMessage:(...args)=>windows.sendMessage(...args),longPress:hwnd=>hwnd===world.getShlGlobals().field540&&touchLift() /*port addition: a finger held still on a pet is the right button there*/});Object.assign(world,clientInput.hostServices);const menus=createBrowserApplicationMenuPlatform(ui,{i18n:gameI18n,uiConfiguration,sceneMenu:world.nativeSceneOptions,exitPaused:requestPausedExit,editorFiles:{canDelete:()=>world.canDeleteNativeEditorPlayscene?.(world.global66a800)===true},helpMenu,onHelpMenuRequest,aboutHost:hostAbout,importPet:onImportRequest,playerFiles:onPlayerFilesRequest,...(typeof onOptionsRequest==='function'?{optionsPanels:{debug:()=>onOptionsRequest('debug'),sound:()=>onOptionsRequest('sound'),keybind:()=>onOptionsRequest('keybind'),cheat:()=>onOptionsRequest('cheat'),voice:()=>onOptionsRequest('voice'),hosts:()=>onOptionsRequest('hosts'),behavior:()=>onOptionsRequest('behavior'),mutation:()=>onOptionsRequest('mutation'),hex:()=>onOptionsRequest('hex'),online:()=>onOptionsRequest('online'),breed:()=>onOptionsRequest('breed'),editor:()=>onOptionsRequest('editor'),localFiles:()=>onOptionsRequest('local-files'),pictureGallery:()=>onOptionsRequest('picture-gallery'),...(uiConfiguration?.mods?.enabled===true?{mods:()=>onOptionsRequest('mods')}:{})}}:{}),sendMessage:(...args)=>speedControl.sendMenuMessage(...args)}),wndproc=createNativeApplicationWindowProcedure(world);
windows=createBrowserApplicationWindowPlatform(heap,{uiConfiguration,optionStorage,i18n:gameI18n,container,foregroundWindowIndex,presenter,messagePlatform:messages,windowPlatform:placement,viewport,menuPlatform:menus,surface,clientInput,getSystemColor:index=>world.getSysColor(index),resolveProcedure:p=>{if(p===NATIVE_FAMILY_TREE_WINDOW)return createNativeFamilyTree(world).procedure; /*the Petz Profile's Family Tree window (4137b0)*/if(p.address!==0x402390)throw Error('Wrong original WndProc');return guardUiCommands(wndproc.dispatch,menus,uiConfiguration);}});
stage=createBrowserNativeStage({world,canvas,windows,placement,readViewport,roomViewport,onStage:value=>onSceneLoad?.({stage:value}),onWindowGone:when=>diagnostics.push(['native-stage-window-gone',when])});
world.nativeRoomClientRectangle=rect=>stage.clientRectangle(rect);
Object.assign(world,icons.hostServices,ui.hostServices,cursor.hostServices,placement.hostServices,windows.hostServices,messages.hostServices,createNativeApplicationMessages(world).hostServices,createNativeApplicationCaseMessages(world).hostServices,createNativeSoundPause(world).hostServices);
const popups=createBrowserNativePopupPlatform(world,{resources:ui,container,uiConfiguration,readBitmap:handle=>surface.bitmapRgba(handle),readPetPortraitCoverage:nativePetPortraitCoverage,sendMessage:(hwnd,...args)=>windows.hostServices.isWindow(hwnd)?windows.sendMessage(hwnd,...args):world.sendMessageA(hwnd,...args),sendFinalMessage:(hwnd,...args)=>windows.hostServices.isWindow(hwnd)?windows.sendMessage(hwnd,...args):introDialogs.sendFinalMessageA(hwnd,...args),menuWindow:{bind:rect=>{const hwnd=messages.createWindow(()=>0);placement.bindWindow(hwnd,{element:{style:{},setAttribute(){}},rect,viewport,repaint:()=>{},visible:true});return hwnd;},unbind:hwnd=>{placement.unbindWindow(hwnd);messages.destroyWindow(hwnd);}},observePress:e=>{input.observePointer(e);input.observeButton(e.button,true);}});Object.assign(world,popups.hostServices);/*EnumWindows: the open menu windows only (the Editor's 100158f0 looks for one; it is topmost)*/world.enumWindows=(callback,lParam)=>{if(callback!==NATIVE_EDITOR_MENU_WINDOW_SEARCH)throw Error('Unrecovered EnumWindows callback');const search=createNativeEditorSliders(world).search;for(const hwnd of popups.menuWindows())if(!search(hwnd,lParam))break;return 1;};/*PtInRect: left and top inside, right and bottom outside (the Editor's 10016e2c)*/world.ptInRect=(rect,x,y)=>{const d=new DataView(rect.buffer,rect.byteOffset,16);return x>=d.getInt32(0,true)&&x<d.getInt32(8,true)&&y>=d.getInt32(4,true)&&y<d.getInt32(12,true)?1:0;};/*an owner dialog (the Editor's TrackPopupMenu) is reached through the dialog platform*/
world.nativeCaseMenuToggle=createBrowserCaseMenuToggle(world,{
 client:()=>windows.clientElement(world.getShlGlobals().field540),
 button:()=>windows.caseMenuButton(world.getShlGlobals().field540),
 overlay:record=>presenter.overlay(windows.canvas(world.getShlGlobals().field540),record),
});
createBrowserCaseSearch(world,{uiConfiguration,i18n:gameI18n,client:()=>windows.clientElement(world.getShlGlobals().field540),overlay:record=>presenter.overlay(windows.canvas(world.getShlGlobals().field540),record)}); //port addition: the open Case's name search (case.search)
createBrowserCameraOptions(world,{uiConfiguration,alternatePress:clientInput.alternatePress,gallery:typeof onOptionsRequest==='function'?()=>onOptionsRequest('picture-gallery'):null,client:()=>windows.clientElement(world.getShlGlobals().field540),overlay:record=>presenter.overlay(windows.canvas(world.getShlGlobals().field540),record)}); //port addition: an alternate press on the Case's camera button opens the Picture Gallery
for(const toys of [false,true])createBrowserClothesClosetFilter(world,{toys,uiConfiguration,i18n:gameI18n,client:()=>windows.clientElement(world.getShlGlobals().field540),overlay:record=>presenter.overlay(windows.canvas(world.getShlGlobals().field540),record)}); //port addition: the Salon clothes closet's search field and kind list (closet.search, closet.category)
{const petNameTags=createBrowserPetNameTags(world,{surface,pets:{descriptorRows:()=>pets.descriptorRows()},client:()=>windows.clientElement(world.getShlGlobals().field540),canvas:()=>{const shell=world.getShlGlobals?.();return shell?windows.canvas(shell.field540):null;},overlay:record=>presenter.overlay(windows.canvas(world.getShlGlobals().field540),record)}),useNameTags=()=>petNameTags.use({on:nameTags?nameTags.enabled===true:uiConfiguration.nameTags===true,photos:photoFormat?.nameTags===true});useNameTags();nameTags?.subscribe(useNameTags);photoFormat?.subscribe?.(useNameTags);world.getBrowserPhotoPetNames=petNameTags.photo.names;} //port addition: Draw name tags on petz (General Options, off by default) and the Petz Photo dialog's Name tags box (browser-pet-name-tags.js)
const debugGeometry=createBrowserDebugGeometry(world,{client:()=>windows.clientElement(world.getShlGlobals().field540),canvas:()=>{const shell=world.getShlGlobals?.();return shell?windows.canvas(shell.field540):null;},overlay:record=>{const shell=world.getShlGlobals?.(),backing=shell?windows.canvas(shell.field540):null;if(!backing)return;presenter.overlay(backing,record);if(record.immediate)presenter.invalidate(backing);}});
world.nativeDebugGeometry=debugGeometry;
Object.assign(world,createNativeOberonPickArea(world).hostServices);
const splash=await createNativeApplicationSplashResources({module:mainModule,payload:payload.splash,memory:heap,onOwnedPacketReady}),palette=await loadNativePaletteResources({fetchImpl:async()=>({ok:true,json:async()=>payload.palette})});
Object.assign(world,createNativePaletteGlobals(),palette.hostServices,createBrowserApplicationUiBitmapPlatform(heap,surface,ui).hostServices);
installBrowserPalettePlatform(world,createBrowserPalettePlatform({surface,systemColors:WINDOWS_SYSTEM_COLORS,lastError})); //GetSysColor as Windows returns it: Edge's CSS system colors are not Windows' (index 9 drew white)
Object.assign(world,createNativeApplicationResourcePlatform({module:mainModule,sources:[application,{resources:NATIVE_APPLICATION_SPLASH_INVENTORY.filter(r=>r.kind!=='file'),hostServices:splash.hostServices},ui.resourceSource],fallback:registry.hostServices}).hostServices);
const quoteFiles=['petz','catz','dogz'].map(n=>({path:`C:\\Petz\\Resource\\${n}splash.txt`,bytes:splash.resourceBytes(mainModule,'file',`${n}splash.txt`)}));for(const file of quoteFiles)fs.mountFile(file);mountNativeCaseSkin(fs,suitcase); /*Local Files: every file of the game is now in its folder; the player's enter, before native startup.*/if(uiConfiguration?.localFilesActive===true)await localFilesRuntime().then(runtime=>runtime.start()).catch(error=>console.error(error));
/*What the player switched off as an offer (playscenes in Go To): the list is in place before the game first offers anything; a list that cannot be read switches nothing off.*/if(Array.isArray(uiConfiguration.localFilesOff)&&uiConfiguration.localFilesOff.length)await localContentSwitch(uiConfiguration.localFilesOff).catch(error=>console.error(error));
Object.assign(world,createBrowserOptionFilePlatform({storage:optionStorage,namespace:storageNamespace+'-files',keysDirectory:'C:\\Petz\\Resource\\Keys',fallback:{...world}}).hostServices);
world.global659218=heap.registerStaticStorage(new Uint8Array(256));world.global6658d0=createNativeOptionStorage(world).initialize(heap.registerStaticStorage(new Uint8Array(0x3000)));
const shellBitmaps=createBrowserShellBitmapPlatform(heap,surface,media,world),uiBitmaps=createBrowserApplicationUiBitmapPlatform(heap,surface,ui);Object.assign(world,shellBitmaps.hostServices,{createBitmap:surface.hostServices.createBitmap,loadBitmapA:(m,id)=>id===507||id>=227&&id<=230?uiBitmaps.hostServices.loadBitmapA(m,id):shellBitmaps.hostServices.loadBitmapA(m,id) /*227..230: the Postcards pictures (native-postcard-dialog.js)*/});
world.nativeHostOptions=createBrowserHostSettings({storage:optionStorage,defaultVisits:{mostAtOnce:uiConfiguration?.maxHosts,withManyPets:uiConfiguration?.hostsWithManyPets}});/*Hosts Options' Most hosts at once and Hosts visit even with many pets out, as the rooms (native-room-host-list.js) and CreateHostCharacter read them*/const publishHostVisits=({mostAtOnce,withManyPets})=>{world.nativeHostLimit=mostAtOnce;world.nativeHostsWithManyPets=withManyPets;};publishHostVisits(world.nativeHostOptions.snapshot());world.nativeHostOptions.subscribe(publishHostVisits);/*Behavior Options (port addition): the goals the player cleared for each kind of pet, as GoalManager::SearchGoals reads them (native-goal-manager-candidates.js); null while nothing is cleared*/world.nativeBehaviorOptions=createBrowserBehaviorSettings({storage:optionStorage});const publishBehaviorVeto=({off})=>{world.nativeBehaviorVeto=nativeBehaviorVeto(off);};publishBehaviorVeto(world.nativeBehaviorOptions.snapshot());world.nativeBehaviorOptions.subscribe(publishBehaviorVeto);
/*Behavior Options > Affinity Goals (port addition): the rules in effect, as the courtship, Mate and relationship code reads them (native-affinity-rules.js); null while none is*/const publishAffinityRules=()=>{world.nativeAffinityRules=nativeAffinityRules(world.nativeBehaviorOptions.affinity());};publishAffinityRules();world.nativeBehaviorOptions.subscribe(publishAffinityRules);
/*Mutation Options (port addition): the chance of each mutation, as the litter's genes (native-lnz-appearance-inheritance.js), the eye shade (native-lnz-appearance-selection.js) and odd eyes (native-eye-pair-inheritance.js) read it through mutationRate (native-mutation-rates.js)*/world.nativeMutationOptions=createBrowserMutationSettings({storage:optionStorage});const publishMutationRates=rates=>{world.nativeMutationRates=rates;};publishMutationRates(world.nativeMutationOptions.snapshot());world.nativeMutationOptions.subscribe(publishMutationRates);
Object.assign(world,createBrowserOptionPlatform({storage:optionStorage,namespace:storageNamespace}).hostServices);const fontPlatform=installBrowserFontPlatform(world,createBrowserFontPlatform({surface,payload:payload.fonts}));
const splashProc=createNativeApplicationSplashDialog(world),dialog=createBrowserApplicationSplashDialogPlatform(heap,{container,resources:splash,surface,windowPlatform:placement,messagePlatform:messages,viewport,fallback:{...world},resolveProcedure:p=>{if(p!==0x416a60)throw Error('Wrong splash procedure');return splashProc.dispatch;}});Object.assign(world,dialog.hostServices);
Object.assign(world,input.hostServices);
Object.assign(world,createBrowserAcmPlatform(heap).hostServices);
world.getTickCount=()=>Math.trunc(gameSpeed.now())>>>0;world.isdigit=n=>n>=48&&n<=57?1:0;world.global6587fc=null;world.nextMilliseconds=world.getTickCount;world.nextUnixTime=()=>nativeUnixTime(unixMilliseconds());world.nativeNeglectProtection=createNativeNeglectProtection(world,{storage:optionStorage,key:storageNamespace+':neglect-timing',now:unixMilliseconds});const neglectSubscriptions=[neglectPutAway,neglectOffline].filter(Boolean).map(setting=>setting.subscribe(()=>{if(state==='initialized')world.nativeNeglectProtection.checkpoint();}));Object.assign(world,{getNativeLnzParserLocale:()=> 'C',getNativeLnzTextureLocale:()=> 'C',getNativeLnzSectionTickCount:world.getTickCount,seedNativeLnzSectionRandom:seed=>random.reseed(seed),nextNativeLnzSectionRandom:()=>random.next(),getNativeLnzPaintColorScratch:()=>new Uint8Array(28),getNativeLnzFlatClothingScratch:()=>new Uint8Array(0x14c),getNativeLnzAddedClothingScratch:()=>new Uint8Array(56),getNativeLnzFurMarkingScratch:()=>new Uint8Array(4),compareNativeTexturePaths:(a,b)=>world.stricmp(a,b)});
const queueBytes=heap.registerStaticStorage(new Uint8Array(0x41)),queueViews=createNativeHeapRecordViews(heap,queueBytes);queueViews.pointers.add(0);const queue=queueViews.record(0,12);Object.defineProperty(queue,'shutdownFlags',{get:()=>queueBytes[64],set:v=>{queueBytes[64]=v;}});world.getNativeResourceLibraryModuleQueue=()=>queue;Object.defineProperty(world,'global6656e4',{get:()=>queue.field4,set:value=>{queue.field4=value;}});createNativeModuleUnloading(world).initialize();
createNativeRuntimeCatalogStorage(world,heap.registerStaticStorage(new Uint8Array(0x281))).initialize();
initializeNativeShellLabelLifetime(world,heap);const caseIconGuard=heap.registerStaticStorage(new Uint8Array(1));Object.defineProperty(world,'global66a918',{get:()=>caseIconGuard[0],set:value=>{caseIconGuard[0]=value;}});createNativeCaseIconCache(world).initialize(heap.registerStaticStorage(new Uint8Array(12)));world.global66a968=heap.registerStaticStorage(new Uint8Array(12));world.global66a9a8=heap.registerStaticStorage(new Uint8Array(50));const exitGuard=heap.registerStaticStorage(new Uint8Array(2));for(let i=0;i<2;i++)Object.defineProperty(world,`global${(0x66a990+i).toString(16)}`,{get:()=>exitGuard[i],set:v=>{exitGuard[i]=v;}});
const savedAreas=createNativeAreaSavedState(world,heap.registerStaticStorage(new Uint8Array(0x40)));savedAreas.bind();savedAreas.initializePets();savedAreas.initializeObjects();
const pets=createNativePetRegistry(world,heap.registerStaticStorage(new Uint8Array(0x1c)));pets.bind();pets.initializeDescriptors();pets.initializeInfos();
Object.assign(world,{loadNativeShellString441950:application.hostServices.loadStringA,getSystemMetrics:id=>{if(id===6)return 1;if(id===15)return windows.hostServices.getSystemMetrics(15); /*SM_CXBORDER, SM_CYMENU (the Editor's sliders 100159c0)*/if(id!==71&&id!==72)throw Error('Unrecovered system metric');return 13;},localtime:bytes=>{const seconds=nativeUnixSeconds(new DataView(bytes.buffer,bytes.byteOffset,4).getInt32(0,true),unixMilliseconds()),date=new Date(seconds*1000);return{field1c:Math.floor((Date.UTC(date.getFullYear(),date.getMonth(),date.getDate())-Date.UTC(date.getFullYear(),0,1))/86400000)};}});
Object.assign(world,createNativeApplicationMathGlobals(heap),{getShell:world.getShlGlobals,getGlobalBallGroupMaster:()=>world.global663150,getScriptCallbackGlobals:world.getShlGlobals,getCursorFrameMainWindow:world.getShlGlobals,getCursorSprite:()=>world.global66a338,getPettingCursorManager:()=>world.global663238,timeGetTime:()=>Math.trunc(gameSpeed.now())>>>0,srand:seed=>random.reseed(seed)});world.global66a0c8=createNativeHeapRecordViews(heap,heap.registerStaticStorage(new Uint8Array(20))).record(0,20);world.global662cb0=heap.registerStaticStorage(new Uint8Array(1064));world.global662cd8=heap.bytes(world.global662cb0,0x28,1024); /*XAbstractDraw::theirIdealBitmap 662cb0: the 40-byte header, then the game palette 662cd8 (one memory, so 43d970's 8-bit DIB sections get the palette)*/const modulePathBuffer=heap.registerStaticStorage(new Uint8Array(260));world.getNativeModulePathBuffer=()=>modulePathBuffer;world.resolveNativeShellPath479330=(name,destination)=>createNativeModuleLoading(world).resolve(name,destination);
const {initializeNativeRendererMargin}=await import('./native-renderer-margin-initialization.js');initializeNativeRendererMargin(world);
const rendererTableGuards=heap.registerStaticStorage(new Uint8Array(2));for(let i=0;i<2;i++)Object.defineProperty(world,`global${(0x665608+i).toString(16)}`,{get:()=>rendererTableGuards[i],set:value=>{rendererTableGuards[i]=value;}});createNativeScreenSurface(world).initializeGlobals(heap.registerStaticStorage(new Uint8Array(8*12)));world.global663530=heap.registerStaticStorage(new Uint8Array(8385));world.global66561c=0;world.global6443bc=0x3f800000;createNativeLineScanlines(world).initializeGlobals(heap.registerStaticStorage(new Uint8Array(12)),heap.registerStaticStorage(new Uint8Array(96)));
const app=createNativeApplicationConstruction(world).initialize(heap.registerStaticStorage(new Uint8Array(0x48)));
createNativeWorldControllerConstruction(world).initializeStatic(heap.registerStaticStorage(new Uint8Array(12)));initializeNativeBehaviorRegistryLifetime(world,heap);
initializeNativeTextureCacheGlobals(world,heap);world.global663150=createNativeBallGroupMaster(world).construct(heap.registerStaticStorage(new Uint8Array(0x3c)));
initializeNativeAdoptionReference(heap,heap.registerStaticStorage(new Uint8Array(16)),world);
createNativeAlpoEventSound(world).initialize(alpoSoundGlobals);createNativeMiniGameSound(world).initialize(heap.registerStaticStorage(new Uint8Array(0x144)));initializeNativeMiniGamePrizeNames(world,heap);initializeNativePrairieDogChildNames(world,heap);createNativeBannerGlobals(world,heap).initialize();initializeNativeFilmstripCacheLifetime(world,heap);
installNativePaletteServices(world,createNativePaletteState(world,world));
Object.assign(world,createNativeBannerCrt({locale:'C'}).hostServices,{getNativeBannerLoadScratch:n=>automaticBytes(n),getNativeBannerParseScratch:n=>automaticBytes(n)});
for(const name of ['HostSave','PetCandidateSelection','WorldFrameOutput','AreaWindow','AreaCaseMovement','AreaCaseDoor','AreaCaseRecenter'])world['getNative'+name+'StackBytes']=n=>automaticBytes(n);
world.getNativeWorldSceneOrderScratch=n=>automaticBytes(n);
world.getNativeAreaSystemMetric=windows.hostServices.getSystemMetrics;world.loadNativeAreaSavedRectangle=(...args)=>createNativeOptionStorage(world).read(...args);
for(const name of ['WeatherParticleLoadInfo','Lair','FamilyRoomBackground','PictureFrame','PictureFrameBitmap','ClockProperty','ClockGeometry','AlpoEventSound'])world['getNative'+name+'StackBytes']=(_actor,n)=>automaticBytes(n);
Object.assign(world,createNativeOptionStorage(world).hostServices);reserveInactiveRoomObjects(world);
const hostOptions=createNativeApplicationScalarOptions(world);Object.assign(world,{readNativeHostOption:(_actor,key,cell,size,type,readOnly)=>{if(size!==4||type!==3)throw Error('Unrecovered Host option shape');cell.field0=hostOptions.read(world.global6658d0,key,cell.field0,readOnly);},writeNativeHostOption:(_actor,key,cell,size,type)=>{if(size!==4||type!==3)throw Error('Unrecovered Host option shape');hostOptions.write(world.global6658d0,key,cell.field0);}});
const caseGlobals=heap.registerStaticStorage(new Uint8Array(16));createNativeCaseStartup(world,caseGlobals).initialize();Object.assign(world,{resolveReferenceLinkHead:(actor,offset)=>(actor.execution??actor)[`field${offset.toString(16)}`],comparePetLifecycleSceneNames:(_actor,a,b)=>world.stricmp(a,b),getNativeDoorInitializationScratch:(_actor,n)=>automaticBytes(n),mapNativeLoadInfoId:id=>createNativeAlpoIdAllocation(null,world).getUniqueId(id),getAlpoInitializationRegistry:()=>({get actors(){return world.global66a810.actors;},get count(){return world.global66a810.actorCount;},minimumId:100}),getNativeAreaConstructionScratch:()=>new Uint8Array(0x34),getNativeEditorConstructionStackBytes:(_actor,n)=>automaticBytes(n),getNativeEditorAreaInitializationStackBytes:(_actor,n)=>automaticBytes(n),getNativeEditorStringLoadStackBytes:n=>automaticBytes(n),getNativeMouseIdleStackBytes:(_actor,n)=>automaticBytes(n),getNativeMouseInitializationStackBytes:(_actor,n)=>automaticBytes(n),getNativeStarterToyAssetsScratch:(_actor,n)=>automaticBytes(n),getNativeHostToyInitializationScratch:(_host,n)=>automaticBytes(n),getNativeWeatherMakerInitializationScratch:(_actor,n)=>automaticBytes(n),getNativeAdoptionInitializationScratch:(_actor,n)=>automaticBytes(n),getNativeEdibleInitializationScratch:(_actor,n)=>automaticBytes(n),getNativeAdoptionAreaScratch:(_area,n)=>automaticBytes(n),getNativeAreaSurfaceMapScratch:n=>automaticBytes(n),getNativeDownloadAreaLoadingScratch:(_actor,n)=>automaticBytes(n),getNativeDownloadAreaInitializationScratch:(_actor,n)=>automaticBytes(n),getNativeAreaInitializationScratch:(_actor,n)=>automaticBytes(n),getNativeFamilyRoomInitializationScratch:(_actor,n)=>automaticBytes(n),getNativeHartStackBytes:(_actor,n)=>automaticBytes(n),getNativeCursorInitializationStackBytes:(_actor,n)=>automaticBytes(n),getNativeCaseInitializationStackBytes:n=>automaticBytes(n),getNativeApplicationWorldStackBytes:n=>automaticBytes(n),getNativeCaseStartupGlobalStorage:()=>caseGlobals,getNativeCaseStartupStackBytes:n=>automaticBytes(n),getNativeOberonInitializationStackBytes:n=>automaticBytes(n),getNativeBannerSpriteInitializationStackBytes:(_actor,n)=>automaticBytes(n)});
const cursorUrls=[];let cursorFrames;try{cursorFrames=await loadOriginalCursorFrames({view:document.defaultView,ImageClass:document.defaultView.Image,fetchImpl:async()=>({ok:true,json:async()=>payload.cursor.manifest}),imageUrl:frame=>{const url=URL.createObjectURL(new Blob([decode(payload.cursor.images[frame])],{type:'image/png'}));cursorUrls.push(url);return url;}});}catch(error){for(const url of cursorUrls)URL.revokeObjectURL(url);throw error;} // CSS cursor handles retain these URLs for this Application's lifetime.
// Startup readers have finished; release the transport payload from this shared closure.
if(payloadOwned){for(const retire of retireResourceRows)retire();retireResourceRows.length=0;for(const key of Object.keys(payload))payload[key]=null;}payload=null;await shareNativePublishedResourceSnapshots(fs,registry,'C:\\Petz\\Resource');
Object.assign(world,createBrowserCursorFrameHost({clientElement:main=>windows.clientElement(main.field540),resources:cursorFrames,getMainWindow:world.getShlGlobals,pull:{container,cursorPull:input.cursorPull,watchPull:input.watchPull}})); // the hand is drawn where a SetCursorPos pulled the game's pointer (browser-cursor-pull.js)
initializeNativeApplicationIntroGlobals(world,heap);world.findResourceA=(...args)=>world.findResource(...args);
initializeNativeApplicationRegistrationGlobals(world,heap);
initializeNativeDirectoryWatcherGlobals(world,heap);const watchers=createNativeDirectoryWatchers(world,heap),watchPlatform=createBrowserDirectoryWatchPlatform({filesystem:fs,entry:NATIVE_DIRECTORY_WATCH_THREAD,runThread:owner=>watchers.run(owner),fallbackHostServices:{...world}});Object.assign(world,watchPlatform.hostServices);
world.getBrowserPhotoFormat=()=>photoFormat.format;world.encodeBrowserPhotoDib=encodePhoto;world.getBrowserPhotoOptions=()=>({toys:photoFormat.toys,transparent:photoFormat.transparent,nameTags:photoFormat.nameTags===true});world.getBrowserPhotoKeptText=()=>gameI18n.t('photo.kept'); /*Petz Photo's port boxes and its line for a kept photo (native-photo-dialog.js)*/initializeNativeIntroDialogGlobals(world,heap);initializeNativeGotoSceneListGlobals(world,heap);initializeNativeAdoptionDialogGlobals(world,heap);initializeNativeBirthDialogGlobals(world,heap);initializeNativeHappyPetCertificateGlobals(world,heap);initializeNativeIndependenceDialogGlobals(world);initializeNativePetzProfileGlobals(world);initializeNativeImportAnyPetzGlobals(world);const adoptionDialogs=createNativeAdoptionDialogs(world),adoptionNames=createBrowserPetNames(),/*the animal of the breed dialog 163 names, from that breed's row of the breed catalog (66a598, by the name the dialog shows): a breed with no name list of its own borrows its animal's (browser-pet-names.js)*/adoptionAnimal=breed=>{const rows=nativeLoadInfoRows(world.global66a598);for(let i=0;i<(world.global66a59c|0);i++){const b=rows[i].field330;if(String.fromCharCode(...b.subarray(0,b.indexOf(0)))===breed)return browserPetEditorKind(rows[i]);}return null;},/*the names of the player's pets as the dialog's OK check 40e940 reads them (the roster 66aa00, LoadInfo +2): a roll skips them*/adoptionTaken=()=>{const names=[];for(let i=0;i<(world.global66aa04|0);i++){const b=nativeLoadInfoRows(world.global66aa00)[i].field2;names.push(String.fromCharCode(...b.subarray(0,b.indexOf(0))));}return names;};world.nativeAdoptionDialogGdi=createBrowserAdoptionDialogGdi(world,{surface,document});const genericStrings=createNativeLoadStringA(world);world.loadStringA=(m,...args)=>m===mainModule?application.hostServices.loadStringA(m,...args):genericStrings.loadStringA(m,...args);const nativeIntro=createNativeIntroDialog(world,heap),/*rooms on demand: whether the other rooms are fetched in the background (the deployment's PETZ_ASSET_BACKGROUND, never by itself on a Save-Data connection; a choice kept in this browser wins)*/roomDownloads=createNativeRoomDownloads(assets,{storage:optionStorage,fallback:uiConfiguration?.assetBackground!==false,saveData}),generalOptionsSpeed={state:()=>speedControl.state(),choose:value=>speedControl.choose(value)},generalOptionsExtension=createBrowserGeneralOptionsExtension({uiConfiguration,onOptionsRequest,gameSpeed:generalOptionsSpeed,roomDownloads,frameRate,rateOverlay,gpuDrawing,nameTags,skipIntro,widescreenPlayrooms,gameplay,voiceFeedback,backupReminders,petAutosave,language,i18n:gameI18n}),photoFormatExtension=createBrowserPhotoFormatExtension({photoFormat,keybinds,uiConfiguration,i18n:gameI18n,gallery:typeof onOptionsRequest==='function'?()=>onOptionsRequest('picture-gallery'):null}),aboutPage={text:null} /*help-menu.json's About page (port addition), read before each About Petz 5 dialog*/,introDialogs=createBrowserIntroDialogPlatform(heap,{container,i18n:gameI18n,/*General Options: X and Escape keep the changes (IDOK), only Cancel puts them back*/closeCommand:({entry})=>entry===NATIVE_GENERAL_OPTIONS_DIALOG?1:2,/*the original dialogs a menu opens have the port windows' size grip: General Options, About, About Area, and the Intro pages of Help > How To Order and Startup Screens (which the game also opens at a start); so do Petz Photo and its Postcards, as Oddballz's twins of them have*/resizable:({entry})=>[NATIVE_GENERAL_OPTIONS_DIALOG,NATIVE_ABOUT_DIALOG,NATIVE_ABOUT_AREA_DIALOG,NATIVE_INTRO_DIALOG,NATIVE_PHOTO_DIALOG,NATIVE_POSTCARD_DIALOG].includes(entry),resourceLabel:introPageLabels(createBrowserNativeResourceLabels({mainModule,i18n:gameI18n}),{entry:NATIVE_INTRO_DIALOG,i18n:gameI18n}),selectListFont:(dc,font)=>fontPlatform.selectDialogFont(dc,font),listItemAvailability:createBrowserGotoSceneListPolicy(uiConfiguration),extension:({id,entry,doc,units})=>id===163?createBrowserAdoptionNameExtension(doc,{suggest:request=>adoptionNames.suggest({...request,animal:adoptionAnimal(request.breed),taken:adoptionTaken()}),breed:()=>{const b=heap.bytes(world.global659104);return String.fromCharCode(...b.subarray(0,b.indexOf(0)));}}):entry===NATIVE_GENERAL_OPTIONS_DIALOG?generalOptionsExtension(doc,{units}):entry===NATIVE_PHOTO_DIALOG?photoFormatExtension(doc,{units}):entry===NATIVE_EDITOR_SOUNDS_DIALOG?editorSoundsExtension(doc):entry===NATIVE_INTRO_DIALOG&&id===INTRO_PAGES[1]?createIntroWelcomeExtension(doc,{page:uiConfiguration.introPages?.[id]??null,games:introGamesAddress(uiConfiguration),files:introFilesAccess({availability:createUiAvailability(uiConfiguration),keys:browserLocalFilesKeys(),open:typeof onOptionsRequest==='function'?()=>onOptionsRequest('local-files'):null})}):null,banner:({entry,doc})=>entry===NATIVE_ABOUT_DIALOG&&aboutPage.text!==null?createBrowserAboutBox(doc,aboutPage.text,undefined,{i18n:gameI18n}):null,templateOverride:({id,entry,template})=>id===163?browserAdoptionNameLayout(template):entry===NATIVE_INTRO_DIALOG?introPageLayout(template,createUiAvailability(uiConfiguration),{id,page:uiConfiguration.introPages?.[id]??null}):entry===NATIVE_GENERAL_OPTIONS_DIALOG?browserGeneralOptionsLayout(template,{roomDownloads,uiConfiguration,gameSpeed:true}):entry===NATIVE_PHOTO_DIALOG?browserPhotoDialogLayout(template,gameI18n):entry===NATIVE_ABOUT_DIALOG&&aboutPage.text!==null?{...template,title:browserAboutTitle(aboutPage.text,gameI18n)}:null,resourceServices:{...world},messagePlatform:messages,surface,windowPlatform:placement,viewport,menuPlatform:menus,resolveProcedure:entry=>entry===0x10017010||entry===NATIVE_EDITOR_DIALOG?createNativeEditorDialog(world):entry===NATIVE_EDITOR_SCENE_NAME_DIALOG?createNativeEditorSceneName(world):entry===NATIVE_EDITOR_RGB_DIALOG?{procedure:createNativeEditorMedia(world).rgbProcedure}:entry===NATIVE_EDITOR_SOUNDS_DIALOG?(s=>({procedure:s.procedure,procedureAsync:s.procedureAsync}))(createNativeEditorSounds(world)):entry===NATIVE_EDITOR_SLIDER_DIALOG?{procedure:createNativeEditorSliders(world).procedure}:entry===NATIVE_EDITOR_SLIDER_TRACKBAR?{procedure:createNativeEditorSliders(world).trackbar}:entry===NATIVE_EDITOR_BROWSE_HOOK?{procedure:createNativeEditorBrowseHook(world).procedure}:entry===NATIVE_EDITOR_SOUND_LIST_PROCEDURE?{procedure:createNativeEditorSounds(world).listProcedure}:entry===NATIVE_INTRO_DIALOG?nativeIntro:entry===NATIVE_WARNING_DIALOG?{procedure:createNativeWarningMessage(world).procedure}:entry===NATIVE_GENERAL_OPTIONS_DIALOG?{procedure:createNativeGeneralOptions(world).procedure}:entry===NATIVE_GOTO_SCENE_LIST_DIALOG?{procedure:createNativeGotoSceneList(world).procedure}:entry===NATIVE_INDEPENDENCE_DIALOG?createNativeIndependenceDialog(world):entry===NATIVE_PETZ_PROFILE_DIALOG?(p=>({procedure:p.procedure,procedureAsync:p.procedureAsync}))(createNativePetzProfile(world)):entry===NATIVE_SPAY_DIALOG?{procedure:createNativePetzProfile(world).spayProcedure}:entry===NATIVE_SPAY_CONFIRM_DIALOG?{procedure:createNativePetzProfile(world).confirmProcedure}:entry===NATIVE_RETURN_PET_DIALOG?{procedure:createNativePetzProfile(world).returnProcedure}:entry===NATIVE_IMPORT_CONFIRM_DIALOG?(p=>({procedure:p.importProcedure,procedureAsync:p.importProcedureAsync}))(createNativePetzProfile(world)):entry===NATIVE_BIRTH_DIALOG?createNativeBirthDialog(world):entry===NATIVE_HAPPY_PET_CERTIFICATE_DIALOG?createNativeHappyPetCertificateDialog(world):entry===NATIVE_RUNAWAY_PET_DIALOG?{procedure:createNativeRunawayPetCommand(world).procedure}:createNativeImportAnyPetz(world).resolve(entry)??createNativeShellLaunchCommands(world).resolve(entry)??createNativePhotoDialog(world).resolve(entry)??createNativeAboutDialogs(world).resolve(entry)??adoptionDialogs.resolve(entry),resolveWindowElement:windows.windowElement,fallback:{...world},autoAdvance:()=>uiConfiguration.skipPregame===true&&state==='initializing',textOverride:({id,entry})=>entry===NATIVE_INTRO_DIALOG?uiConfiguration.introPages?.[id]?.texts??null:null,captionOverride:({id,entry})=>entry===NATIVE_INTRO_DIALOG?uiConfiguration.introPages?.[id]?.title??null:null}) /*port addition: web/content/intro-page-<n>.md replace the Intro pages' captions and texts*/;Object.assign(world,introDialogs.hostServices);{const menuParent=world.getParent;world.getParent=hwnd=>introDialogs.ownsWindow(hwnd)?introDialogs.getParent(hwnd):menuParent(hwnd);} /*GetParent: a dialog's control, or the Explorer Open window of the Editor Browse hook's child dialog; otherwise the menu windows*/
if(Object.values(uiConfiguration.introPages??{}).some(page=>page.pictures?.some(Boolean)))world.drawNativeIntroBitmap41a390=createIntroPictureDraw(world,{draw:createNativeIntroBitmap(world,heap).draw,picture:(hwnd,id)=>{const d=introDialogs.dialog(hwnd);return d?.entry===NATIVE_INTRO_DIALOG?uiConfiguration.introPages[d.id]?.pictures?.[id-6000]??null:null;},size:introDialogs.controlSize}); /*port addition: images in web/content/intro-page-<n>.md replace the Intro pages' pictures*/
const devicePlatform=createBrowserDevicePlatform({fallback:{...world},lastError});Object.assign(world,devicePlatform.hostServices);Object.assign(world,createBrowserWindowsShellPlatform({fallback:{...world},onHelp:onHelpRequest}).hostServices);
const gotoMenu=createNativeGotoMenu(world);ui.bindOwnerDrawMenuText(index=>gotoMenu.text(world.global658868,index));
initializeNativeErrorMessageGlobals(world,heap);const errorDialog=createBrowserNativeErrorDialog({world,container:document.body,area:container,i18n:gameI18n,cancelMode:()=>{const captured=clientInput.hostServices.getCapture();if(captured!==null)windows.sendMessage(captured,0x1f,0,0);}});world.resolveNativeMessageBox=intent=>{const exit=messages.enterModal();try{return errorDialog.messageBox(intent).finally(exit);}catch(error){exit();throw error;}}; /*a MessageBox's modal loop keeps delivering WM_TIMER (browser-message-platform.js)*/
let state='prepared',loop=null;
// Original initialization can already run Family Room phases; prepare their
// exact automatic storage before entering402570. Callees initialize the bytes.
Object.assign(world,createNativeWorldCursor(world).hostServices,createBrowserCrtTime(heap,{now:unixMilliseconds}).hostServices);
world.getNativeEnchantedBoxBehaviorStackBytes=n=>automaticBytes(n);world.getNativeSnowSceneBehaviorStackBytes=n=>automaticBytes(n);world.getNativeSnowballGoalStackBytes=n=>automaticBytes(n);world.getNativeSledBehaviorStackBytes=n=>automaticBytes(n);world.getNativeStoolStackBytes=(_actor,n)=>automaticBytes(n);world.getNativeCarpetStackBytes=(_actor,n)=>automaticBytes(n);world.getNativeBugBarnStackBytes=(_actor,n)=>automaticBytes(n);world.getNativeCatnipPlantStackBytes=(_actor,n)=>automaticBytes(n);world.getNativeMarbleVaseStackBytes=(_actor,n)=>automaticBytes(n);world.getNativeFleaCircusStackBytes=(_actor,n)=>automaticBytes(n);world.getNativeJackOLanternStackBytes=(_actor,n)=>automaticBytes(n);world.getNativeLegacyVacuumStackBytes=(_actor,n)=>automaticBytes(n);world.getNativeLegacySnowGlobeStackBytes=(_actor,n)=>automaticBytes(n);world.getNativeLegacySnowflakeStackBytes=(_actor,n)=>automaticBytes(n);world.getNativePaintModuleStackBytes=(_actor,n)=>automaticBytes(n);world.getNativeBallzColorStackBytes=(_actor,n)=>automaticBytes(n);world.getNativeSpriteColorRemapStackBytes=n=>automaticBytes(n);world.getNativePaintCanStackBytes=(_actor,n)=>automaticBytes(n);world.getNativePaintBrushStackBytes=(_actor,n)=>automaticBytes(n);world.getNativePaintLifecycleStackBytes=(_actor,n)=>automaticBytes(n);world.getNativeLegacyFeederStackBytes=(_actor,n)=>automaticBytes(n);world.getNativeFishFoodStackBytes=(_actor,n)=>automaticBytes(n);world.getNativeGoldfishBowlStackBytes=(_actor,n)=>automaticBytes(n);world.getNativeGoldfishStackBytes=(_actor,n)=>automaticBytes(n);world.getNativeMedicineBottleStackBytes=(_actor,n)=>automaticBytes(n);world.getNativeXmasTreeStackBytes=(_actor,n)=>automaticBytes(n);world.getNativeXmasDecorationStackBytes=(_actor,n)=>automaticBytes(n);world.getNativeXmasBoxStackBytes=(_actor,n)=>automaticBytes(n);world.getNativeDogbedStackBytes=(_actor,n)=>automaticBytes(n);world.getNativeLegacyDogbedBehaviorStackBytes=n=>automaticBytes(n);world.getNativeSkateboardStackBytes=(_actor,n)=>automaticBytes(n);world.getNativeLegacySkateboardBehaviorStackBytes=n=>automaticBytes(n);world.getNativeCircusPropsStackBytes=(_actor,n)=>automaticBytes(n);world.getNativeWildWestPropsStackBytes=(_actor,n)=>automaticBytes(n);world.getNativeWildWestPosterStackBytes=(_actor,n)=>automaticBytes(n);world.getNativeWildWestHummingBirdStackBytes=(_actor,n)=>automaticBytes(n);world.getNativeWildWestGopherStackBytes=(_actor,n)=>automaticBytes(n);world.getNativeWildWestLifecycleStackBytes=(_actor,n)=>automaticBytes(n);world.getNativeWildWestHostStackBytes=(_actor,n)=>automaticBytes(n);world.getNativeWildWestPumpStackBytes=(_actor,n)=>automaticBytes(n);world.getNativeWildWestInitializationStackBytes=(_actor,n)=>automaticBytes(n);world.getNativeWildWestContentsStackBytes=(_actor,n)=>automaticBytes(n);world.getNativeWildWestFindStackBytes=(_actor,n)=>automaticBytes(n);world.getNativeTumbleweedStackBytes=(_actor,n)=>automaticBytes(n);world.getNativeDesertTortoiseStackBytes=(_actor,n)=>automaticBytes(n);world.getNativeBirdFeederStackBytes=(_actor,n)=>automaticBytes(n);world.getNativeMenorahStackBytes=(_actor,n)=>automaticBytes(n);world.getNativeEasterBasketStackBytes=(_actor,n)=>automaticBytes(n);world.getNativeEasterEggStackBytes=(_actor,n)=>automaticBytes(n);world.getNativePropellerPlaneStackBytes=(_actor,n)=>automaticBytes(n);world.getNativeSurpriseStackBytes=(_actor,n)=>automaticBytes(n);world.getNativeRedToyCarStackBytes=(_actor,n)=>automaticBytes(n);world.getNativeSimpleClockStackBytes=(_actor,n)=>automaticBytes(n);world.getNativeCircusInitializationStackBytes=(_area,n)=>automaticBytes(n);world.getNativeAreaLedgeStackBytes=n=>automaticBytes(n);world.getNativeCircusLifecycleStackBytes=(_area,n)=>automaticBytes(n);world.getNativeCircusHostStackBytes=(_area,n)=>automaticBytes(n);world.getNativeCircusContentsStackBytes=(_area,n)=>automaticBytes(n);world.getNativeCannonStackBytes=(_actor,n)=>automaticBytes(n);world.getNativeCircusWagonStackBytes=(_actor,n)=>automaticBytes(n);world.getNativeConfettiStackBytes=(_actor,n)=>automaticBytes(n);world.getNativeBalloonStackBytes=(_actor,n)=>automaticBytes(n);world.getNativeCircusPumpStackBytes=(_actor,n)=>automaticBytes(n);world.getNativePetCaseKickStackBytes=n=>automaticBytes(n);world.getNativeDownloadedScriptsStackBytes=(_actor,n)=>automaticBytes(n);world.getNativeSoundFilePlaybackStackBytes=n=>automaticBytes(n);
for(const name of ['PetDelivery','PetUpdate','HauntedBox','TreasureChest','HauntedBoxGhost','EnchantedBoxDrawing','WaveFileLoading','SoundNamedPlayback','EnchantedBoxPhase','EnchantedBoxProperties','EnchantedBoxConstruction','EnchantedBoxInitialization','EnchantedBoxDestruction','NurseryInitialization','NurseryLifecycle','NurseryPetTransfer','NurseryProps','KitchenCabinet','KitchenProps','KitchenInitialization','KitchenLifecycle','ArabiaInitialization','BackYardInitialization','BackYardLifecycle','BackYardProps','AsianTempleInitialization','AsianTempleLifecycle','AsianTempleProps','FantasyCastleInitialization','FantasyCastleLifecycle','FantasyCastleProps','SalonProps','ClothesCloset','SalonInitialization','SalonLifecycle','ClotGarment','BeachInitialization','BeachLifecycle','BeachProps','SouthSeasInitialization','SouthSeasLifecycle','SouthSeasProps','SnowSceneInitialization','SnowSceneLifecycle','SnowSceneProps','SnowSprite','Snowball','Sled','SnowActCold','WatchSnowman','SnowRunAndSlide','CarrotSeed','Coal','CoalBag','HauntedMansionInitialization','HauntedMansionLifecycle','HauntedMansionProps','ArabiaLifecycle','GenieLamp','Flute','ToyBoomerang','SpriteCrab','NightLight','SpriteBask','ArabiaVaseLid','HostCharacter','PetMating','PetMatePoint','HartMating','MateState','PreStalkingState','RelationshipPredicate','PetPeerRelationshipUpdate','PetChildRestoration','PetChildFactory','TurningToAngle','PetSleepTogetherGeometry','PetViewportReturn','BallzBitmap','MouseContact','MouseInteraction','MouseNavigationState','MouseNavigation','MouseActive','MouseObjectCollision','MousePetProximity','MouseProximity','MouseTargetSelection','MouseActivity','PictureFrameDestruction','ClockDestruction','CaseDestruction','MousePhysics','MouseUpdate','Footprint','Hole','PetOppositeCorner','EnterBasketState','InBasketState','PetBasketHelpers', 'PetSwattingSelection','GroomOther','PetSocialPair','MaltoScriptState','TripAndSkidState','CatFightResponse','CatFightInitiatorState','CatFightEndState','WrestleTransition','WrestlingState','State21','CatStalkingState','State13','EnterDoorState','ExitDoorState','InactiveState','AlpoPhysics','AlpoPhysicsOrder','AlpoPhysicsArea','PictureFrameDraw','CaseDrawing','FamilyRoomToySound','FamilyRoomPhase','ClockUpdate','ClockHands','FamilyRoomToyDrawing','LairPhase','DoorDrawing','DoorUpdate','BannerUpdate','BannerDrawing','FamilyRoomDestruction','AdoptionThumbnail','AdoptionAreaUpdate','AdoptionSpriteInput','AdoptionSpriteDrawing','AdoptionBackgroundDrawing','BackgroundLoadInfo','BackgroundLostPets'])world['getNative'+name+'StackBytes']=(_actor,n)=>automaticBytes(n);
for(const name of ['SurfaceDibExport','PetPicture','FilmstripCacheDestruction','ApplicationCommand','MouseSliderDestruction','AdoptionPetInsertion','AdoptionPetMenu','AdoptionAdoptNow','Genome','WorldControllerRetirement','AreaVectorRetirement','ApplicationClose','PetSavePreparation','PetHistorySnapshot','ApplicationSceneRetirement','ApplicationSettingsSave','State11','State11Actions','TugGoal','SocialApproach','IndependenceCommand','IndependenceDialog','PetzProfileDialog','SpayDialog','SpayConfirmDialog','BirthCommand','BirthDialog','RunawayPetCommand','RunawayPetDialog','CasePetPopup','CasePetAdmission','GoToPlan','ErrorMessage','WeatherSpawn','SurfaceBrightness','BallzDrawing','BallzLineDrawing','BallzPen','BallzPaint','BallzWhiskers','WhiskerLine','BallzIris','BallzDrawOrder','SurfaceLine','ClippedCircle','FilledCircle','ThinCircle','ThickCircle','CircleTexture','HighlightCircle','WorldAdmissionPrelude','CaseInput','CaseScroll','CaseHistory','SurfaceText','FrameDrawing','FrameActorDrawing','FramePublication','SurfaceFill','SurfaceBlit','DownloadAreaSound','ThumbnailBitmap','DoorChildren','AdoptionIconBounds','PickArea','GotoMenuEnable','GotoAreaSelection'])world['getNative'+name+'StackBytes']=n=>automaticBytes(n);
// The generic registration above accommodates injected stack providers.
// Preserve the ordinary allocator identity for private drawing scratch.
if(automaticBytes===allocateNativeAutomaticBytes){
 world.getNativeBallzLineDrawingStackBytes=automaticBytes;
 world.getNativeBallzPenStackBytes=automaticBytes;
 world.getNativeSurfaceLineStackBytes=automaticBytes;
 world.getNativeBallzDrawOrderStackBytes=automaticBytes;
 world.getNativeFilledCircleStackBytes=automaticBytes;
 world.getNativeThinCircleStackBytes=automaticBytes;
 world.getNativeThickCircleStackBytes=automaticBytes;
}
world.assignWorldSceneReference=(reference,scene)=>createNativeAreaRegistration(world).assign(reference,scene);

 world.getNativeApplicationInputScratch=()=>automaticBytes(32);world.getNativeTimerMessageScratch=()=>automaticBytes(28);

for(const name of ['MatePlan', 'GoalManagerRequest', 'PetGoalNotification', 'PetLocomotion', 'PetSocial', 'SocialRectangle', 'PersonalityTraitScoring', 'SpriteAttitudes', 'PersonalityGoalScoring', 'GoalCatnapFilter', 'GoalDefendToyFilter', 'GoalDigUpFilter', 'GoalEatFilter', 'GoalFollowFilter', 'GoalGiftFilter', 'GoalGravityFilter', 'GoalGroomFilter', 'GoalGroomCapturedFilter', 'GoalHoardFilter', 'GoalHairballFilter', 'GoalIdleFilter', 'GoalBasketFilter', 'GoalHoopFilter', 'GoalMotheringFilter', 'GoalNaughtyFilter', 'GoalNestingFilter', 'GoalNewbornFilter', 'GoalNurseFilter', 'GoalPlayFetchFilter', 'GoalPlaySpriteFilter', 'GoalPropUsedFilter', 'GoalSharpenFilter', 'GoalSinkDrinkFilter', 'GoalSleepFilter', 'GoalSniffFilter', 'GoalSnubFilter', 'GoalSprayFilter', 'GoalStealFilter', 'GoalSuckleFilter', 'GoalSunFilter', 'GoalSwitchFilter', 'GoalTossFilter', 'GoalTugFilter', 'GoalWatchCloudsFilter', 'GoalWatchFilter', 'PetBiorhythmGoals', 'PetEventDispatch', 'CatMomentState', 'GoalStalkFilter', 'GoalRunawayFilter', 'PetNoseTarget', 'GoalRollFilter', 'GoalRideFilter', 'GoalRunAroundFilter', 'GoalPutToBedFilter', 'PetFetchPartner', 'GoalPushWithNoseFilter', 'PetPlaySelection', 'PetPlayTargets', 'PetChewSelection', 'PersonalityPreferredTarget', 'SpriteHolderQuery', 'PetTargetGate', 'PetCaseOpen', 'GoalLureMouseFilter', 'GoalMarkTerritoryFilter', 'PetCaseZSort', 'PetFoodPreference', 'GoalFierceInfantFilter', 'PetGoalTargetConfig', 'PetGoalTargetInfo', 'PetGoalTargetReadiness', 'PersonalityAffinity', 'GoalChewFilter', 'GoalChaseFilter', 'GoalClimbFilter', 'GoalCursorAffection', 'GoalBuryFilter', 'GoalLedgeFilter', 'GoalCandidateFilter', 'GoalManagerCandidates', 'PersonalityWillingness', 'GoalManagerSelection', 'PetGoalPause', 'ScriptSpriteAttachment', 'PetVocalization', 'SoundWave', 'WaveConversion', 'PetPeerReaction', 'PetBurstReaction', 'PetPaintReaction', 'PetTargetReaction', 'PetCursorReaction', 'PetGoalSocialFilter', 'WorldAdmission', 'BallzClip', 'DoorOpening', 'CaseIconCache', 'FamilyRoomWatchFire', 'PickUpPlan', 'InvestigatePlan', 'LonelyPlan', 'EmotionalGoal', 'NaughtyMessPlan', 'BasketPlan', 'CursorAffectionPlan', 'BatEyesPlan', 'CursorMove', 'State62', 'State63', 'State8', 'PersonalityPairWrite', 'EnterPetDoorPlan', 'DoorSelection', 'PetRegistryIdentity', 'PetReinforcement', 'PersonalityReinforcement', 'StalkAttackPlan', 'GivingGiftsPlan', 'DropSpriteState', 'PushWithNosePlan', 'PersonalityPeerDeparture', 'AdoptionKitFaceoffPlan', 'AmbushPlan', 'RunawayFlirtPlan', 'ChaseFlirtPlan', 'LookAtLoverPlan', 'SleepTogetherPlan', 'SleepOnSpritePlan', 'CatNapPlan', 'SleepGoal', 'CatNapGoal', 'CircleTogetherPlan', 'SleepwalkGoal', 'DropZonePlan', 'GenomeGamete', 'LnzAppearanceInheritance', 'LnzAppearanceSelection', 'LnzAppearanceRawLoad', 'LnzAppearanceDescriptor', 'LnzOffspringAppearance', 'LnzMaterializedWriting', 'LnzMaterializedMetadata', 'LnzMaterializedSections', 'LnzFurWriting', 'LnzClothingWriting', 'PhenotypeKitten', 'LnzMate', 'PhenotypeMixReset', 'PhenotypeMixTongue', 'PhenotypeBaseOffset', 'PhenotypeExtraOffset', 'PhenotypeClothingAdjustment', 'PhenotypeBallAppearance', 'PhenotypeCopyLinez', 'PhenotypeTextureLookup', 'PhenotypeCopyBall', 'PhenotypeFurMark', 'PhenotypeMixGeometry', 'PhenotypeMixWhiskers', 'PhenotypeMixFur', 'PhenotypeMixPaint', 'PhenotypeMixTraits', 'PhenotypeColorArea', 'PhenotypeMixSpot', 'CaptureSpritePlan', 'AdoptedFileMove', 'BreedFrame', 'BreedInitialization', 'DibFromBitmap', 'FilmstripFrame', 'FilmstripPlayback'])world['getNative'+name+'StackBytes']=n=>automaticBytes(n);

for(const name of ['BrushUpdate', 'PetPickupApproach', 'BounceDock', 'PickupState', 'PickupAttachment', 'Pouncing', 'SnagPouncing', 'SnagHanging', 'State65', 'EditorOutline', 'EditorObjectState', 'EditorAreaExit', 'EditorAreaState', 'EditorPage','EditorTimer','SalonToyHold','TowelUpdate','EditorControlInvalidation','EditorUpdate','EditorBackdrop','EditorBitmap','EditorDialog','EditorDialogDispatch','EditorDialogPaint','EditorPageInitialization', 'EditorCustomScene', 'EditorSave', 'EditorStream', 'EditorOpen', 'EditorObjects', 'EditorMedia', 'EditorSounds', 'EditorSliders', 'EditorBrowseHook', 'SmartMessageBox', 'PetLocomotionAdjustment', 'MusicBoxAction'])world['getNative'+name+'StackBytes']=(_actor,n)=>automaticBytes(n);
world.getNativePetColorRestoreStackBytes=n=>automaticBytes(n);world.getNativeHostLoadStackBytes=n=>automaticBytes(n);
world.getNativeSoundPlaybackFxScratch=(_actor,n)=>automaticBytes(n);
let finishRoomInitialization;
const roomInitialization=new Promise(resolve=>{finishRoomInitialization=resolve;});
function setWideRoom(key,wings,revision,windowPixels){
 const install=()=>state==='initialized'&&Boolean(wideRoom?.install(key,wings,revision,windowPixels));
 return state==='initializing'?roomInitialization.then(install):install();
}
async function initialize(){
 if(state!=='prepared')throw Error('Native application initialization requires its prepared owner.');state='initializing';
 try{if(assets)await assets.beforeInitialize();let result=await createNativeApplicationInitialization(world).initializeAsync(app,mainModule,null,uiConfiguration?.desktopSaverMode==='showcase'?new TextEncoder().encode('/sn0\0'):Uint8Array.of(0),1);
 if(isNativeTaskContinuation(result)){const request=result;try{if(!nativeTasks.queue(request))throw Error('Native startup continuation requires exclusive task ownership.');}catch(error){failNativeTaskContinuation(request,error);}result=await nativeTasks.completion(request);}
 if(result!==true){state='failed';return result;}
 state='initialized';world.nativeNeglectProtection.checkpoint();return true;
 }catch(error){state='failed';throw error;}finally{finishRoomInitialization();}
}
function start(){if(state!=='initialized')throw Error('Native application timer requires successful initialization.');loop??=createBrowserNativeRuntimeLoop({world,application:app,shell:world.getShlGlobals(),messagePlatform:messages});loop.start();presenter.setPaused?.(false);if(roomDownloads)void assets.startBackground(); /*rooms on demand: the other rooms' files, into the loader's cache*/}
function stop(){if(state==='initialized')input.setTouchArrow(null);if(loop?.diagnostics().running)loop.stop();presenter.setPaused?.(true);}
world.postQuitMessage=messages.hostServices.postQuitMessage;
const saveBoundary=createBrowserNativeSaveBoundary({container,messages,input:clientInput,isRunning:()=>Boolean(loop?.diagnostics().running),start:()=>{if(state==='initialized')start();},stop});
if(persistence)Object.assign(world,persistence.hostServices);
let failureReported=false,pausedExitRequested=false;
function applicationFailure(error){
 if(failureReported||state==='closed')return;failureReported=true;
 state='failed';pausedExitRequested=false;try{stop();}catch(stopError){diagnostics.push(['native-task-stop-failure',stopError]);}try{if(!messages.diagnostics().faulted)messages.suspend();}catch(suspendError){diagnostics.push(['native-task-suspend-failure',suspendError]);} /*a failure inside a save boundary finds the messages already suspended; the failure itself is still reported*/
 try{if(typeof onFailure==='function')onFailure(error);else document.defaultView.reportError(error);}catch(reportError){diagnostics.push(['native-failure-report-error',reportError,error]);}
}
let galleryAnswer=null; //the Picture Gallery's answer to the next Select a Picture (browser-picture-gallery-runtime.js)
async function resolvePicture(intent){try{const given=galleryAnswer;galleryAnswer=null;if(given){given.taken=true;if(given.path)return given.path;if(!pictures)throw Error('Picture storage is unavailable.');const {stored,...file}=await pictures.commit(given.bytes);stored.catch(error=>console.error('A picture put into a frame could not be stored in this browser.',error));fs.mountFile(file);return file.path;}
 if(!pictures||!onPictureRequest)throw Error('Picture picker is unavailable.');const bytes=await onPictureRequest(intent);if(bytes===null)return null;const {stored,...file}=await pictures.commit(bytes);stored.catch(error=>console.error('A picture chosen for a frame could not be stored in this browser.',error)) /*packed, then written: until then only in the game's memory*/;fs.mountFile(file);return file.path;}catch(error){const ansi=s=>Uint8Array.from(s+'\0',c=>c.charCodeAt(0));await errorDialog.messageBox({kind:'message-box',title:gameI18n.t('picturePicker.openFailed'),message:ansi(String(error?.message??error)),flags:0x30});return null;}}
// Import From's GetOpenFileNameA (native-import-any-petz.js): the page's file picker answers {name,bytes,mtime} or null (Cancel).
// The file becomes C:\Uploads\<name>, kept in this browser (browser-native-upload-storage.js), and, without
// OFN_NOCHANGEDIR (8; the Postcards Browse For Picture, 416d20, sets it), the current directory becomes C:\Uploads.
const uploads='C:\\Uploads';
const mountUpload=file=>{const path=uploads+'\\'+file.name,seconds=Math.trunc(file.mtime/1000)|0,stat={mtime:seconds,ctime:seconds};fs.mountFile({path,bytes:file.bytes,stat});uploadsKept?.added(path,file.bytes,stat);return path;}; //kept in this browser (browser-native-upload-storage.js)
async function resolveOpenFile(intent){if(typeof onOpenFileRequest!=='function')throw Error('Native file selection requires the page file picker.');if(intent.hook)return resolveExplorerOpenFile(intent);/*Local Files' Petz folder (port addition, localFilePets below) raised this request of Import From itself: it is answered with the chosen files, kept as a picked file is, and no picker is shown.*/if(localPetAnswer&&!localPetAnswer.taken&&!/\\Skinz\\$/i.test(intent.initialDirectory??'')){const answer=localPetAnswer;answer.taken=true;const paths=intent.multiple?answer.files.map(mountUpload):mountUpload(answer.files[0]);if(!(intent.flags&8))world.setCurrentDirectoryA(uploads);return paths;}/*Local Files' Use for the Case (port addition, localFileSkin below) raised this request of Select Skinz itself: it is answered with the chosen skin's path in Skinz and no picker is shown.*/if(localSkinAnswer&&/\\Skinz\\$/i.test(intent.initialDirectory??'')){const answer=localSkinAnswer;localSkinAnswer=null;answer.taken=true;modSkinPicked=answer.mod?answer.path:null;if(!(intent.flags&8))world.setCurrentDirectoryA('C:\\Petz\\Skinz');return answer.path;}// Select Skinz returns the mounted path for installed skins and accepts ordinary uploads.
 const skinzPicker=/\\Skinz\\$/i.test(intent.initialDirectory??''),ownSkins=skinzPicker&&localFilesOwner?await localFilesOwner.then(runtime=>runtime.skins(),()=>[]):[] /*and the player's own skins (Local Files, port addition), by their path in Skinz*/,packSkins=skinzPicker?modsMounted?.skins??[]:[];
 const skinChoices=skinzPicker?[...originalSkins.filter(original=>!ownSkins.some(skin=>skin.path.toLowerCase()===original.path.toLowerCase())),...ownSkins,...packSkins]:null;
 const chosen=await onOpenFileRequest(skinChoices?{...intent,choices:skinChoices.map(s=>({label:s.label,value:s.path})),choicesLabel:'local'}:intent);if(chosen===null)return null;if(skinChoices&&typeof chosen.choice==='string'){const skin=skinChoices.find(s=>s.path===chosen.choice);if(!skin)return null;modSkinPicked=packSkins.includes(skin)?skin.path:null;if(!(intent.flags&8))world.setCurrentDirectoryA('C:\\Petz\\Skinz');return skin.path;}if(skinChoices)modSkinPicked=null;
 const paths=intent.multiple?(Array.isArray(chosen)?chosen:[chosen]).map(mountUpload):mountUpload(chosen);if(!(intent.flags&8))world.setCurrentDirectoryA(uploads);return paths;}
// The Editor's Browse (OFN_ENABLEHOOK, hook 100170c0, template 250): the dialog platform's Explorer Open window on
// C:\Uploads, whose hook runs while it is open. The current directory is C:\Uploads while it is open, so the hook's
// GetCurrentDirectoryA + "\" + the file name edit names the chosen file, and is restored afterwards (OFN_NOCHANGEDIR).
// Its Add Files... asks the page file picker (the one-shot picker above) and mounts the chosen files there.
function uploadNames(patterns){const names=[],out=new Uint8Array(320),d=new DataView(out.buffer);for(const pattern of patterns){const handle=fs.hostServices.findFirstFileA(uploads+'\\'+pattern,out);if(handle===-1)continue;do{if(!(d.getUint32(0,true)&16)){const name=String.fromCharCode(...out.subarray(44,44+out.subarray(44,304).indexOf(0)));if(!names.some(n=>n.toLowerCase()===name.toLowerCase()))names.push(name);}}while(fs.hostServices.findNextFileA(handle,out));fs.hostServices.findClose(handle);}return names;}
async function resolveExplorerOpenFile(intent){const directory=new Uint8Array(0x104);fs.hostServices.getCurrentDirectoryA(0x104,directory);const previous=String.fromCharCode(...directory.subarray(0,directory.indexOf(0)));world.setCurrentDirectoryA(uploads);
 try{
  const names=await introDialogs.openFileName(intent,{listFiles:uploadNames,addFiles:async()=>{const chosen=await onOpenFileRequest({kind:'open-file',owner:'editor-browse',title:'Add Files',filter:intent.filter,initialDirectory:'',initialFile:'',defaultExtension:null,flags:intent.flags,maxFile:intent.maxFile,multiple:intent.multiple});if(chosen===null)return[];return(Array.isArray(chosen)?chosen:[chosen]).map(file=>{mountUpload(file);return file.name;});}});
  if(names===null)return null;const paths=names.map(name=>uploads+'\\'+name);return intent.multiple?paths:paths[0];
 }finally{if(intent.flags&8)world.setCurrentDirectoryA(previous);}}
world.resolveNativeDialog=intent=>introDialogs.hostServices.dialogBoxParamA(intent.module,intent.id,intent.parent,intent.procedure,intent.param); //the Editor dialog's Specify... (dialog 0xdd, native-editor-media.js)
// Port addition, the Editor's Add / Remove Sounds (dialog 208): the original lists the .wav files in
// <root>\resource\playscene editor (100112f0), where a player copies sounds. The panel below the dialog lets the page
// file picker add .wav files to that folder, kept in this browser (a shipped file is never replaced); the list is then
// filled again as WM_INITDIALOG fills it. A saved playscene embeds the files it uses (1000d452). Its button, the
// picker's title and filter name and its result line are the game catalog's (editorSounds.*); the pattern stays *.wav.
function editorSoundsExtension(doc){const node=doc.createElement('div'),button=doc.createElement('button'),status=doc.createElement('span');
 node.dataset.portEditorSounds='true';node.className='nd-window nd-frame3';Object.assign(node.style,{position:'absolute',left:'0',right:'0',top:'100%',padding:'6px 8px',display:'flex',alignItems:'center',gap:'8px'});
 button.type='button';button.className='nd-push';button.textContent=gameI18n.t('editorSounds.add');status.setAttribute('role','status');node.append(button,status);
 let busy=false;button.addEventListener('click',()=>{if(busy||typeof onOpenFileRequest!=='function')return;busy=true;void (async()=>{try{
  const chosen=await onOpenFileRequest({kind:'open-file',owner:'editor-sounds',title:gameI18n.t('editorSounds.pickerTitle'),filter:gameI18n.t('editorSounds.filter')+'\0*.wav\0\0',initialDirectory:'',initialFile:'',defaultExtension:null,flags:0x80a04,maxFile:0x200,multiple:true});if(chosen===null)return;
  const shell=world.getShlGlobals(),root=heap.bytes(shell.field38),folder=String.fromCharCode(...root.subarray(0,root.indexOf(0)))+'\\Resource\\Playscene Editor';let added=0;
  const wave=b=>b.length>=12&&String.fromCharCode(...b.subarray(0,4))==='RIFF'&&String.fromCharCode(...b.subarray(8,12))==='WAVE'; //CWave::QuickCheckValid 43c180's test, made before the file joins the folder
  for(const file of Array.isArray(chosen)?chosen:[chosen]){const path=folder+'\\'+file.name;if(fs.fileExists(path)||!wave(file.bytes))continue;const seconds=Math.trunc(file.mtime/1000)|0,stat={mtime:seconds,ctime:seconds};fs.mountFile({path,bytes:file.bytes,stat});uploadsKept?.added(path,file.bytes,stat);added++;}
  status.textContent=added?gameI18n.t(uploadsKept?'editorSounds.added':'editorSounds.addedSession',{count:added}):gameI18n.t('editorSounds.none');const area=world.global66a800;if(area)createNativeEditorSounds(world).refill(area,heap.readPointer(area,0xf00));
 }catch(error){applicationFailure(error);}finally{busy=false;}})();});
 return node;}
world.resolveNativeOpenFile=intent=>resolveOpenFile(intent); //the Editor dialog's Browse 10013cb0 (native-editor-dialog.js procedureAsync); intent.multiple (OFN_ALLOWMULTISELECT) answers every chosen file as a list of paths
const editorDelete=createNativeEditorDelete(world,{owns:name=>playscenes?.owns(name)===true,translate:(key,args)=>createBrowserI18n({locale:language.locale}).t(key,args)});world.commitNativeEditorDeletion=()=>optionCheckpoint.commit();world.canDeleteNativeEditorPlayscene=editorDelete.canDelete;world.deleteNativeEditorPlaysceneTask=editorDelete.removeTask;world.resolveNativeEditorPlaysceneDelete=intent=>{const remove=async()=>{try{await playscenes.remove(intent.name,{returnFile:false});return{ok:true};}catch(error){return{ok:false,error:String(error?.message??error)};}};return saveBoundary.saving?remove():saveBoundary.run(remove,{keepTimer:true});};
async function resolveApplicationAssets(intent){if(world.nativeBackyardAnts.ownsAssetWait(intent)){gameSpeed.freeze();try{return await world.nativeBackyardAnts.resolveAssetWait(intent);}finally{gameSpeed.thaw();}}if(!assets)throw Error('Native asset wait requires its asset store.');return assets.resolve(intent);}
const applicationIntents={resolveAssets:resolveApplicationAssets,resolveEditorPlaysceneDelete:intent=>world.resolveNativeEditorPlaysceneDelete(intent),resolvePicture,resolveOpenFile,resolveRetry:errorDialog.resolveRetry,resolveMessageBox:playscenes||photos?async intent=>{await playscenes?.settled();await photos?.settled();return errorDialog.messageBox(intent);}:errorDialog.messageBox /*a closed playscene is stored before the next message (Playscene Saved)*/,resolveDialog:async intent=>{if(intent.procedure===NATIVE_REHOMING_CONFIRM)return(await onRehomeConfirm?.())===true?1:0; /*a visitor's adoption: the page asks the server (native-adoption-rehome.js)*/const holdTimers=intent.procedure===NATIVE_GENERAL_OPTIONS_DIALOG&&debugPause.paused?messages.holdModal():null,inert=container.inert;container.inert=false;try{if(intent.procedure===NATIVE_ABOUT_DIALOG&&helpMenu?.aboutPage)aboutPage.text=await loadBrowserHelpPage(helpMenu.aboutPage).catch(error=>error);return await introDialogs.hostServices.dialogBoxParamA(intent.module,intent.id,intent.parent,intent.procedure,intent.param);}finally{container.inert=inert;aboutPage.text=null;holdTimers?.();}}, //the save boundary keeps input and timers suspended; only the modal dialog is interactive
};
const nativeTasks=createBrowserNativeTaskDriver({messages,boundary:saveBoundary,persistence,...applicationIntents,handleError:error=>wndproc.handleError(error),onFailure:applicationFailure});world.queueNativeApplicationTask=nativeTasks.queue;
// 402570 awaits Shell startup (4795c0) here when adopted-pet loading saves a re-ID'd duplicate (4d93d0 -> 4d9d20).
world.completeNativeApplicationTask=request=>{try{if(!nativeTasks.queue(request))throw Error('Native startup continuation requires exclusive task ownership.');}catch(error){failNativeTaskContinuation(request,error);}return nativeTasks.completion(request);};
// A dialog procedure's own file intents (Petz Profile Rename/Return) and their retry dialog, inside the task that opened the dialog.
// Copy's GetSaveFileNameA has no browser folder chooser: the destination is the browser's downloads (C:\\Downloads\\<file>), and
// CopyFileA there hands the exact stored bytes to the page as a download.
const downloads='C:\\Downloads\\';
async function copyToDownloads({source,target}){if(!target.toLowerCase().startsWith(downloads.toLowerCase())||target.slice(downloads.length).includes('\\'))throw Error('Native file copy requires the browser downloads destination.');const bytes=fs.fileBytes(source);if(!bytes){fs.setLastError(2);return 0;}if(typeof onFileDownload!=='function')throw Error('Native file copy requires the page download owner.');await onFileDownload({name:target.slice(downloads.length),bytes});return 1;}
if(persistence)world.runNativeDialogPersistence=(iterator,{resolveDialog,resolveMessageBox})=>persistence.save(iterator,{resolveRetry:errorDialog.resolveRetry,resolveDialog,resolveMessageBox,resolveOpenFile /*the Postcards Browse For Picture (416d20)*/,resolveSaveFile:intent=>intent.owner==='photo'?intent.initialDirectory.replace(/\\\.$/,'')+'\\'+intent.initialFile:downloads+intent.initialFile /*Petz Photo Save (417b30): no folder chooser, so the suggested PetzPix name*/,resolveFileCopy:copyToDownloads});

function afterAutosave(operation){return petAutosaveController?.pending?petAutosaveController.pending.then(()=>afterAutosave(operation)):nativeTasks.runWhenIdle(operation);}
const readyToSwitchRooms=()=>state==='initialized'&&closingOperation===null;
const switchRoomSet=createBrowserLiveRoomSet({world,heap,registry,uiConfiguration,registerExclusiveModules,onFatal:applicationFailure,ready:readyToSwitchRooms,
 runTask:iterator=>persistence?persistence.save(iterator,applicationIntents):runNativeTask(iterator),
 atCheckpoint:operation=>afterAutosave(()=>readyToSwitchRooms()&&!saveBoundary.saving&&checkpointWorld()?.captured?debugPause.run(()=>saveBoundary.run(operation,{keepTimer:true})):false)});
function savePet(actor,options){return afterAutosave(()=>debugPause.run(()=>savePetReady(actor,options)));}
async function savePetReady(actor,{resolveRetry=errorDialog.resolveRetry}={}){
 if(state!=='initialized'||!persistence)throw Error('Native pet saving requires initialized durable storage.');
 if(typeof resolveRetry!=='function')throw Error('Native pet saving requires an owned retry dialog.');
 if(!manager.actors.slice(0,manager.actorCount).includes(actor)||actor.execution.field39a8&0x200)throw Error('Native pet saving requires a live writable pet.');
 const shell=world.getShlGlobals();if(!shell.flag2c||!shell.field30)throw Error('Native pet saving requires the active native synchronization gate.');
 const id=actor.execution.field3694&65535,descriptor=pets.descriptorRows().find(row=>(row.field0&65535)===id);
 if(id<3000||id>3999||!descriptor||!actor.execution.field4b64)throw Error('Native pet saving requires its registered descriptor and PetzInfo.');
 // SaveAll4da0f0 and pet deletion4d0220 keep dependent newborns inside their mother.
 if(heap.bytes(actor.execution.field4b64,0x5bbb2,1)[0])throw Error('Dependent newborns are saved with their mother.');
 world.nativeNeglectProtection.checkpoint();
 try{return await saveBoundary.run(()=>persistence.save(createNativePetSaveCoordinator(world).save(descriptor,actor.execution.field4b64,1),{resolveRetry}));}catch(error){if(heap.stackDiagnostics().frames){state='failed';try{stop();}catch(stopError){diagnostics.push(['save-stop-failure',stopError]);}if(!messages.diagnostics().faulted)messages.suspend();}throw error;}
}
function savePets(){return afterAutosave(()=>debugPause.run(savePetsReady));}
// SaveAdoptedPets 4da0f0: every non-dependent registry pet, including pets in the Case.
async function savePetsReady(){
 if(state!=='initialized'||!persistence)throw Error('Native pet saving requires initialized durable storage.');
 world.nativeNeglectProtection.checkpoint();
 try{const result=await saveBoundary.run(()=>saveBrowserNativePets(world,persistence,{resolveRetry:errorDialog.resolveRetry}));petAutosaveController?.manualSaved(result);return result;}catch(error){if(heap.stackDiagnostics().frames){state='failed';try{stop();}catch(stopError){diagnostics.push(['save-stop-failure',stopError]);}if(!messages.diagnostics().faulted)messages.suspend();}throw error;}
}
let closingOperation=null,closingRequest=null;
// reuse: unchanged Hosts are not saved again while the journal is clean and
// the checkpoint saw no option write since its last accepted capture (it
// counts the world's registry/option-file writes, so a commit by the inventory
// cheat cannot hide one); see browser-world-checkpoint.js.
const worldCheckpoint=createBrowserWorldCheckpoint(world,{buttonDown:id=>input.buttonDown(id),reuse:true});
checkpointWorld=()=>{
 if(state!=='initialized'||app.fieldc!==2||heap.stackDiagnostics().frames||saveBoundary.saving||closingOperation||messages.pendingCloseContinuation()||(world.getShlGlobals()?.field550??0)!==0)return;
 const unchangedStorage=!optionCheckpoint.dirty;
 const result=optionCheckpoint.transaction(()=>{const result=worldCheckpoint.capture({unchangedStorage});if(result.captured)optionCheckpoint.commit();return result;});
 if(result.captured)worldCheckpoint.accept();
 return result;
};
if(typeof onCloseRequest==='function')world.queueNativeApplicationClose=request=>messages.deferCloseContinuation(request,value=>{void onCloseRequest(value);});
// Public File Exit while Debug-paused uses the existing direct Close boundary;
// the original WM_CLOSE notice otherwise waits for a stopped simulation tick.
function requestPausedExit(hwnd){
 if(hwnd!==world.getShlGlobals().field540||!debugPause.paused||typeof onCloseRequest!=='function')return false;
 if(pausedExitRequested||state!=='initialized'||debugBusy())return true;
 pausedExitRequested=true;
 try{const result=onCloseRequest(null);if(result?.then)result.then(()=>{pausedExitRequested=false;},error=>{pausedExitRequested=false;applicationFailure(error);});}
 catch(error){pausedExitRequested=false;throw error;}
 return true;
}
function close(request=null){try{return afterAutosave(()=>debugPause.run(()=>closeReady(request))).finally(()=>{pausedExitRequested=false;});}catch(error){pausedExitRequested=false;throw error;}}
function closeReady(request=null){
 request??=messages.pendingCloseContinuation();
 if(closingOperation){if(request&&request!==closingRequest)throw Error('Native application close requires its active command continuation.');return closingOperation;}
 if(state!=='initialized'||!persistence)throw Error('Native application close requires initialized durable storage.');
 if(request)messages.claimCloseContinuation(request);closingRequest=request;
 const operation=saveBoundary.run(async()=>{
  state='closing';
  try{
   const confirmed=await runBrowserNativeCloseConfirmation({world,application:app,request,resolveMessageBox:errorDialog.messageBox,runContinuation:callback=>messages.runCloseContinuation(request,callback)});
   if(!confirmed){state='initialized';return false;}
   world.nativeSandstorm.dispose();world.nativeBackyardAnts.dispose();
   wideRoom?.dispose();
   petAutosaveController?.dispose();world.nativeNeglectProtection.close();for(const unsubscribe of neglectSubscriptions)unsubscribe();
   await optionCheckpoint.transactionAsync(async()=>{
   const threads=['global6597e4','global6597e8','global6597ec','global6597f0','global6597f4','global6597f8'].map(name=>world[name]?.field18).filter(h=>h!==null&&h!==undefined&&h!==0);
   const joined=Promise.all(threads.map(handle=>watchPlatform.joinThread(handle)));joined.catch(()=>{});
   await worldCheckpoint.duringConfirmedClose(()=>persistence.save(createNativeApplicationCleanup(world).cleanup(app),{resolveRetry:errorDialog.resolveRetry,resolveMessageBox:errorDialog.messageBox}));
   await joined;watchPlatform.dispose();
   while(exits.length){const result=exits.pop()();if(result?.then)throw Error('Native CRT exit callback must be synchronous.');}
   optionCheckpoint.commit();
   });
   await Promise.allSettled([pictures?.settled(),photos?.settled(),uploadsKept?.settled(),world.flushPetPortraitCoverage?.()]); //pictures being packed are written before their stores close
   hostAbout.dispose();clientInput.dispose();input.dispose();loop?.dispose();messages.dispose();soundOutput.dispose();
   debugGeometry.dispose();jukebox.dispose();pictures?.close();icons.dispose();for(const url of cursorUrls)URL.revokeObjectURL(url);surface.unbindWindow(hwnd);unsubscribeFrameRate?.();unsubscribeFrameRate=null;if(ownsPresenter)presenter.dispose?.();container.replaceChildren();assets?.dispose();world.nativeBallzPoseFrames=null;world.nativeFrameMotion=null;state='closed';return true;
  }catch(error){state='failed';messages.dispose();soundOutput.dispose();try{clientInput.dispose();input.dispose();}catch(disposeError){diagnostics.push(['close-input-dispose-failure',disposeError]);}throw error;}
 });
 closingOperation=operation.finally(()=>{if(request)messages.retireCloseContinuation(request);closingRequest=null;closingOperation=null;});return closingOperation;
}
// The requested (else current) scene name lets the page say what the first update builds.
const sceneName=scene=>{const v=scene?.field32a;return typeof v==='string'?v.split(' ',1)[0]:v instanceof Uint8Array?String.fromCharCode(...v.subarray(0,v.indexOf(0)<0?v.length:v.indexOf(0))):null;};
// True while a Red Toy Car is in the current area (taken out of the Case, in the player's hand or not): the page then offers
// the touch arrow keys that drive it (browser-mobile-controls.js).
const redToyCarOut=()=>{
 const area=world.global66a820;
 if(!area)return false;
 const count=manager.actorCount;
 if(!count)return false;
 const actors=manager.actors;
 for(let i=0;i<count;i++){
  const s=actors[i]?.execution;
  if(s?.field0?.module?.container==='Toyz/Red Toy Car.toy'&&s.field3b64===area)return true;
 }
 return false;
};
const collectSnapshot=reportOnly=>['closed','closing','failed'].includes(state)?({state,...(state==='failed'?{loop:loop?.diagnostics()??null}:{}),stack:heap.stackDiagnostics(),heap:heap.diagnostics(),audio:audio.diagnostics(),mixers:mixerGlobals.field662060,watchers:watchPlatform.diagnostics(),windows:windows.diagnostics(),display:surface.displayDiagnostics(),graphics:surface.diagnostics(),messages:messages.diagnostics(),input:clientInput.diagnostics()}):({state,autosave:reportOnly?undefined:petAutosaveController?.snapshot()??null,phase:app.fieldc,tick:world.getShlGlobals()?.field368??null,scenes:manager.field38,scene:sceneName(manager.field14?.fieldc)??sceneName(manager.field4?.fieldc),actors:manager.actorCount,redToyCar:reportOnly?undefined:redToyCarOut(),caseNull:caseNullWatch.last,mixers:mixerGlobals.field662060,audio:audio.diagnostics(),watchers:watchPlatform.diagnostics(),intro:reportOnly?undefined:introDialogs.diagnostics(),stack:heap.stackDiagnostics(),display:surface.displayDiagnostics(),messages:messages.diagnostics(),input:clientInput.diagnostics(),loop:loop?.diagnostics()??null});
const snapshot=()=>collectSnapshot(false),reportSnapshot=()=>collectSnapshot(true);
const debugPause=createBrowserDebugPauseBoundary({messages,input:clientInput,start,stop,canHold:()=>state==='initialized'&&!saveBoundary.saving&&!messages.pendingCloseContinuation()&&!messages.diagnostics().faulted});
const debugBusy=()=>saveBoundary.saving||debugPause.active||closingOperation!==null||messages.pendingCloseContinuation()!==null||((world.getShlGlobals()?.field550??0)!==0);
const debugOptions=createBrowserDebugOptions({snapshot,isBusy:debugBusy,geometry:{shown:debugGeometry.shown,set:value=>nativeTasks.runWhenIdle(()=>debugGeometry.set(value))},start:()=>nativeTasks.runWhenIdle(()=>debugPause.resume()),stop:()=>nativeTasks.runWhenIdle(()=>debugPause.pause()),step:()=>nativeTasks.runWhenIdle(()=>debugPause.run(async()=>{
 const shell=world.getShlGlobals();if(shell.flagb)throw Error('Single-step is unavailable while native fast mode is enabled.');
 const result=runBrowserDebugStep(()=>runNativeTask(createNativeShellTimer(world).dispatchTask(app)),{handleError:error=>wndproc.handleError(error),onFailure:applicationFailure});
 if(isNativeTaskContinuation(result)){try{if(!nativeTasks.queue(result))throw Error('Debug step requires exclusive native task ownership.');}catch(error){failNativeTaskContinuation(result,error);}await nativeTasks.completion(result);}
}))});
const speedControl=createBrowserGameSpeedControl({gameSpeed,debugOptions,debugPause,runWhenIdle:nativeTasks.runWhenIdle,onFailure:applicationFailure,diagnostics,onRecoveredError,
 dispatchMenu:createBrowserDialogMenuDispatch({windows,world,dialogs:introDialogs})});
gameSpeed.subscribe(rate=>{messages.retime();presenter.setGameSpeed?.(rate);});
const soundOptions=createBrowserSoundOptions(world,soundOutput);
const jukebox=createMusicBoxJukeboxController({onOpen:data=>onJukeboxRequest?.(data),run:operation=>afterAutosave(()=>{
 if(state!=='initialized'||closingOperation!==null)return{available:false};
 if(saveBoundary.saving)return Promise.reject(Error(gameI18n.t('jukebox.busySaving'))); //the Jukebox window's error line shows it
 try{return operation();}catch(error){applicationFailure(error);throw error;}
})});
if(typeof onJukeboxRequest==='function')world.openNativeMusicBoxJukebox=jukebox.open;
world.canResumeNativeJukebox=()=>!debugOptions.status().paused;

const browserHostOptions=Object.freeze({snapshot:()=>world.nativeHostOptions.snapshot(),apply:value=>{world.nativeHostOptions.apply(value);return world.nativeHostOptions.snapshot();}});
// Behavior Options (browser-behavior-panel.js): the cleared goals and the Reframed switches, each switch its own
// service (null when this game was started without it); a value sets both at once.
const behaviorSwitches={catsEatMice,catsEatFish,neglectPutAway,neglectOffline,growWhileAway};
const behaviorSnapshot=()=>({...world.nativeBehaviorOptions.snapshot(),affinity:world.nativeBehaviorOptions.affinity(),switches:Object.fromEntries(Object.entries(behaviorSwitches).map(([name,service])=>[name,service?service.enabled===true:null]))});
const browserBehaviorOptions=Object.freeze({snapshot:behaviorSnapshot,apply:value=>{world.nativeBehaviorOptions.apply(value);for(const [name,service] of Object.entries(behaviorSwitches))if(service&&typeof value.switches?.[name]==='boolean')service.set(value.switches[name]);return behaviorSnapshot();}});
/*Mutation Options (browser-mutation-panel.js): the chance of each mutation, {12:10, ..., heterochromia:1}*/const browserMutationOptions=Object.freeze({snapshot:()=>world.nativeMutationOptions.snapshot(),apply:value=>{world.nativeMutationOptions.apply(value);return world.nativeMutationOptions.snapshot();}});
const cheatPolicy=createUiAvailability(uiConfiguration);
const cheatDrive=persistence?iterator=>persistence.save(iterator,{resolveRetry:errorDialog.resolveRetry,resolveMessageBox:errorDialog.messageBox,resolveDialog:async intent=>{const inert=container.inert;container.inert=false;try{return await introDialogs.hostServices.dialogBoxParamA(intent.module,intent.id,intent.parent,intent.procedure,intent.param);}finally{container.inert=inert;}}}):null,cheatPets=createBrowserCheatPets(world,{pets,manager,drive:cheatDrive}); //Cheat Options' pet cheats, and File > Local Files' Petz folder's Delete (localFilePets)
const cheatOptions=createBrowserCheatOptions({runtimeSnapshot:snapshot,isBusy:debugBusy,allowed:()=>cheatPolicy.allowed('menu.options.cheat_options')&&cheatPolicy.allowed('command.61202'),actionAllowed:action=>cheatPolicy.allowed(browserCheatControlKey(action)),run:operation=>nativeTasks.runWhenIdle(()=>debugPause.run(()=>saveBoundary.run(()=>runBrowserCheatOperation(operation,{stackDiagnostics:()=>heap.stackDiagnostics(),onFailure:applicationFailure})))),inventory:createBrowserCheatInventory(world),rooms:createBrowserCheatRooms(world,{storage:optionStorage}),pets:cheatPets,commit:()=>optionCheckpoint.commit()});
// Tools > Breed (port addition, browser-breed-tool.js): the pets out are the cheats' list, and it runs at the same boundary and through the same pet storage.
const breedOptions=createBrowserBreedOptions({runtimeSnapshot:snapshot,isBusy:debugBusy,allowed:()=>browserBreedState(cheatPolicy,uiConfiguration).allowed,run:operation=>nativeTasks.runWhenIdle(()=>debugPause.run(()=>saveBoundary.run(()=>runBrowserCheatOperation(operation,{stackDiagnostics:()=>heap.stackDiagnostics(),onFailure:applicationFailure})))),tool:createBrowserBreedTool(world,{live:cheatPets.live,drive:cheatDrive,kidNames:createBrowserKidNames()})});
// Tools > Editor (port addition, browser-pet-editor-tool.js): a template pet is made at the same boundary and through the same pet
// storage as Breed's kids; the pets offered are File > Local Files' Petz folder's (localFilePets). The editor's preview
// reads copies of the breeds' resources from the providers above (createBrowserPetEditorPreview).
const petEditorOptions=createBrowserPetEditorOptions({runtimeSnapshot:snapshot,isBusy:debugBusy,allowed:()=>browserPetEditorState(cheatPolicy).allowed,run:operation=>nativeTasks.runWhenIdle(()=>debugPause.run(()=>saveBoundary.run(()=>runBrowserCheatOperation(operation,{stackDiagnostics:()=>heap.stackDiagnostics(),onFailure:applicationFailure})))),tool:createBrowserPetEditorTool(world,{drive:cheatDrive}),pets:()=>localFilePets('list'),preview:createBrowserPetEditorPreview({breeds,registry})});
// Port addition: Rehome a Pet at the Adoption Center (native-adoption-rehome.js; the page's dialogs, browser-rehoming.js).
{const adoptionRehome=createNativeAdoptionRehome(world,{policy:world.nativeUiAvailability,playerEnabled:()=>rehome?.enabled!==false,shared:()=>uiConfiguration?.rehoming?.enabled===true||rehome?.usesCustomServer===true,visitSeconds:uiConfiguration?.rehoming?.visitSeconds,open:kind=>onRehomeRequest?.(kind)});if(adoptionRehome)world.nativeAdoptionRehome=adoptionRehome;}
const rehoming=createNativeRehomingOperations(world,{manager,filesystem:fs,run:task=>afterAutosave(()=>debugPause.run(()=>saveBoundary.run(()=>runBrowserCheatOperation(()=>{
 if(state!=='initialized'||!persistence)throw Error('Rehoming requires a running game with durable storage.');
 return persistence.save(task(),{resolveRetry:errorDialog.resolveRetry,resolveMessageBox:errorDialog.messageBox,resolveDialog:async intent=>{const inert=container.inert;container.inert=false;try{return await introDialogs.hostServices.dialogBoxParamA(intent.module,intent.id,intent.parent,intent.procedure,intent.param);}finally{container.inert=inert;}}});
},{stackDiagnostics:()=>heap.stackDiagnostics(),onFailure:applicationFailure}))))});
// Port addition: send a Marble Vase with flowers to another room (native-vase-send.js; the page's room list, browser-vase-send.js).
// A right press on the Vase is noted during the update; the page is asked once that update has ended.
const vaseSendGame=typeof onVaseSendRequest==='function'?createNativeVaseSend(world,{policy:world.nativeUiAvailability,request:token=>void Promise.resolve().then(()=>afterAutosave(()=>{
 if(state!=='initialized'||closingOperation!==null||saveBoundary.saving)return;
 let offer;try{offer=vaseSendGame.offer(token);}catch(error){applicationFailure(error);throw error;}
 if(offer)onVaseSendRequest(offer);
})).catch(()=>{})}):null;
if(vaseSendGame)world.nativeSpriteRightClicked=vaseSendGame.clicked;
const vaseSend=Object.freeze({move:async(token,name)=>afterAutosave(()=>{
 if(!vaseSendGame||state!=='initialized'||closingOperation!==null||saveBoundary.saving)return{sent:false,reason:'busy'};
 try{return vaseSendGame.send(token,name);}catch(error){applicationFailure(error);throw error;}
})});
// Local Files' Playscenes folder (port addition, native-playscene-files.js): the window's changes to the stored
// playscenes are made here, at a moment the game is idle and with the game held while the store is written. An added
// playscene's pictures and sounds also go where the Editor looks for them, kept by the uploads store.
let localPlaysceneFiles=null;
function localFilePlayscene(action,request){
 if(!playscenes||!['read','add','remove','rename'].includes(action))return Promise.resolve({ok:false,code:'game-unavailable',detail:''});
 localPlaysceneFiles??=import('./native-playscene-files.js').then(m=>m.createNativePlaysceneFiles({world,filesystem:fs,persistence:playscenes,uploads:uploadsKept,now:unixMilliseconds,commit:()=>optionCheckpoint.commit(),run:work=>afterAutosave(()=>state!=='initialized'||closingOperation!==null||saveBoundary.saving?null:saveBoundary.run(work))}));
 return localPlaysceneFiles.then(files=>files[action](request)).catch(error=>{applicationFailure(error);throw error;});
}
// Local Files' Skinz folder (port addition): "Use for the Case" is File > Select Skinz... with its file request
// already answered. The main window receives the original's own command (WM_COMMAND 20114, through the same guarded
// window procedure as the menu row, so a deployment's restriction of Select Skinz holds); DoImportSkin 40a2a0 asks
// for a file and resolveOpenFile answers with the chosen file of C:\Petz\Skinz instead of showing the page's picker.
// Everything after that is the original's: Case::LoadSkin, its warning for a bitmap it refuses, the path the Case
// saves with its options. The answer is given once the command's task has ended. skins: what the Case uses now and
// the enabled packs' skins, for the window's list.
let localSkinAnswer=null;
// Local Files' check boxes that switch off an offer (port addition, native-content-switch.js): the window sends the
// whole list with the one box that was unticked; that box is refused with its reason while the game uses the content
// (asked at a moment the game is idle), otherwise the list is the game's from now on.
function localContentSwitch(off){return import('./native-content-switch.js').then(m=>{if(contentSwitch===null)world.nativeContentSwitch=contentSwitch=m.createNativeContentSwitch(world,{off});else contentSwitch.set(off);return contentSwitch;});}
async function updateLocalBreed(folder,name,file){
 const {detachNativeBreedModule}=await import('./native-texture-resources.js');
 const {createNativeCatalogDirectoryRefresh}=await import('./native-catalog-directory-refresh.js');
 const directory=folder==='catz'?'Catz':'Dogz',container=directory+'/'+name,path='C:\\Petz\\Resource\\'+directory+'\\'+name;
 const matches=module=>module.container.toLowerCase()===container.toLowerCase();
 const index=breeds.findIndex(b=>matches(b.provider.modules[0])),prior=breeds[index];
 const stock=breedSource.breeds.find(packet=>matches(packet.modules[0]));
 if(!file&&!prior?.custom)return;
 await customBreeds.replace(name,file,async custom=>{
  const undo=[],packet=custom?.packet??stock;
  let next=null;
  try{
   if(prior)undo.push(detachNativeBreedModule(registry,prior.provider.modules[0]));
   if(packet){
    const provider=await breedProvider(packet,fn=>undo.push(fn));
    const {factory}=await routing.registerStartupProvider(provider,fn=>undo.push(fn));
    next={provider,factory,custom};
   }
   breedPlatform.replace(path,next);
  }catch(error){for(const fn of undo.reverse())fn();throw error;}
  if(prior)breeds.splice(index,1);
  if(next){
   breeds.splice(index<0?breeds.length:index,0,next);
   fs.mountFile({path,bytes:next.provider.breedModuleBytes});
   world.nativePetPalettes?.assign(next.provider.modules[0],custom?.palette??null,custom?.description.palette);
  }else fs.removeFile(path);
  const dir=Uint8Array.from('\\Resource\\'+directory+'\0',c=>c.charCodeAt(0));
  createNativeCatalogDirectoryRefresh(world).breeds(null,dir,folder==='catz'?0:1,prior&&next?name:null);
 });
}
async function prepareLocalResource(folder,name,file){
 customBreeds??=await import('./native-custom-breeds.js').then(m=>m.prepareNativeCustomBreeds({payload:breedSource}));
 if(folder==='palettes'){
  customBreeds.setPalette(name,file);
  await bindPalettes();
  return;
 }
 await updateLocalBreed(folder,name,file);
}
function localFileSwitch(request){
 const off=Array.isArray(request?.off)?request.off:[],untick=request?.untick??null,ask=request?.ask===true; //ask: only whether the box could be unticked (the window's delete question for a breed)
 if(!ask&&request?.folder==='petz')return (contentSwitch===null?localContentSwitch([]):Promise.resolve()).then(()=>localFilePets('switchPets',off));
 if(!ask&&!request?.animal&&!request?.disableFolder&&contentSwitch===null&&off.length===0)return Promise.resolve({ok:true});
 return(contentSwitch===null?localContentSwitch([]):Promise.resolve(contentSwitch)).then(owner=>afterAutosave(()=>{
  if(state!=='initialized'||closingOperation!==null||saveBoundary.saving)return{ok:false,code:'busy'};
  if(request?.animal==='pig'||request?.animal==='bunny'){
   const {animal,enabled}=request;
   if(!enabled&&nativePigsBunniesRoster(world)[animal])return{ok:false,code:'off-'+animal+'-pet'};
   return import('./native-area-directory-refresh.js').then(({createNativeAreaDirectoryRefresh})=>{
    world.nativePigsBunnies=nativePigsBunniesValue({...world.nativePigsBunnies,[animal]:enabled});
    createNativeAreaDirectoryRefresh(world).sort();
    owner.set(owner.off);
    return{ok:true};
   });
  }
  if(!ask&&['songz','textures','palettes'].includes(request?.folder)){
   return debugPause.run(()=>saveBoundary.run(async()=>{
    await (await localFilesRuntime()).switchFiles(request.folder,off);
    owner.set(off);
    return{ok:true};
   }));
  }
  try{if(request?.disableFolder)return owner.disableFolder(request.disableFolder);if(untick!==null){const code=owner.refusal(untick);if(code!==null)return{ok:false,code};}if(!ask)owner.set(off);return{ok:true};}catch(error){console.error(error);return{ok:false,code:'other'};} //a courtesy check that fails switches nothing off
 }));
}
const caseSkinPath=()=>{const actor=world.global66ab54;if(actor===null||actor===undefined||actor===0)return null;const text=heap.bytes(actor,0x3e48,260),end=text.indexOf(0);return end<0?null:String.fromCharCode(...text.subarray(0,end));};
const localFileSkins=()=>({current:caseSkinPath(),mods:(modsMounted?.skins??[]).map(skin=>({label:skin.label,path:skin.path,pack:skin.pack}))});
// The Picture Gallery's side (port addition; browser-picture-gallery-runtime.js, imported when the window first asks): the
// frames of the room for Put in a frame..., the pictures the game names, and deletions the game must know of: a frame
// picture this room's frames show is first replaced in them by the game's own picture (their own Select a Picture), and
// leaves the game's folder; a photo leaves the folder and the photo persistence's record, so its number is free again.
let galleryOwner=null;
const galleryOptions=()=>{try{const record=JSON.parse(optionStorage.getItem(storageNamespace+':80000002:SOFTWARE\\STUDIOMYTHOS\\PETZ 5\\4.00.00')??'null');return Array.isArray(record?.values)?record.values:[];}catch{return[];}};
const galleryRuntime=()=>galleryOwner??=import('./browser-picture-gallery-runtime.js').then(m=>m.createBrowserPictureGalleryRuntime({world,heap,afterAutosave,answerPicture:answer=>{galleryAnswer=answer;},options:galleryOptions,
 busy:()=>state!=='initialized'||closingOperation!==null||saveBoundary.saving||debugBusy()||heap.stackDiagnostics().frames||messages.diagnostics().faulted||world.getShlGlobals()?.field550?'busy':null})).catch(error=>{galleryOwner=null;throw error;});
const pictureGallery=Object.freeze({frames:async()=>(await galleryRuntime()).frames(),references:async()=>(await galleryRuntime()).references(),put:async request=>(await galleryRuntime()).put(request),
 async removePicture({id}={}){try{if(!pictures||!/^[0-9a-f]{64}$/.test(String(id)))return{ok:false,code:'gone'};if(await pictures.isFavorite(id))return{ok:false,code:'favorite'};const emptied=await(await galleryRuntime()).empty(id,async()=>({ok:await pictures.remove(id),code:'gone'}));if(!emptied.ok)return emptied;const path=BROWSER_PICTURE_ROOT+'\\'+id+'.bmp';if(fs.fileExists(path))fs.removeFile(path);return{ok:true,emptied:emptied.emptied};}catch(error){if(error?.code==='favorite')return{ok:false,code:'favorite'};throw error;}},
 async removePhoto({key,expectedId}={}){try{if(!photoStorage||!photos)return{ok:false,code:'gone'};if(!await photoStorage.remove({key,expectedId}))return{ok:false,code:'gone'};photos.forget(key);return{ok:true};}catch(error){if(error?.code==='favorite')return{ok:false,code:'favorite'};throw error;}}});
async function syncLocalFile(entry){
 const result=await afterAutosave(()=>state!=='initialized'||closingOperation!==null||saveBoundary.saving||debugBusy()?{applied:false}:debugPause.run(()=>saveBoundary.run(async()=>(await localFilesRuntime()).sync(entry))));
 if(result.applied&&entry.folder==='skinz'){
  const path='C:\\Petz\\Skinz\\'+entry.name;
  // The Case caches its frames. Select the updated skin after leaving the save boundary.
  const current=caseSkinPath()?.toLowerCase().replace(/^c:\\petz(?=\\)/,'');
  if(current==='\\skinz\\'+entry.name.toLowerCase())await localFileSkin({path:fs.fileExists(path)?path:'C:\\Petz\\Skinz\\Default.bmp'});
 }
 return result;
}
function localFileSkin(request){
 return afterAutosave(()=>{
  const main=world.getShlGlobals()?.field540,path=typeof request?.path==='string'?request.path:'';
  if(!/^C:\\Petz\\Skinz\\[^\\\/:*?"<>|]+\.bmp$/i.test(path)||!fs.fileExists(path))return{ok:false,code:'missing'};
  if(state!=='initialized'||closingOperation!==null||saveBoundary.saving||debugBusy()||heap.stackDiagnostics().frames||messages.diagnostics().faulted||world.getShlGlobals()?.field550)return{ok:false,code:'busy'}; //no native task or modal dialog is open; the window that asks has the keyboard focus, so the foreground window is not asked for
  if(!menus.allowsCommand(main,20114))return{ok:false,code:'skin-not-allowed'};
  const answer=localSkinAnswer={path,mod:(modsMounted?.skins??[]).some(skin=>skin.path.toLowerCase()===path.toLowerCase()),taken:false};
  try{windows.sendMessage(main,0x111,20114,0);}catch(error){if(localSkinAnswer===answer)localSkinAnswer=null;applicationFailure(error);throw error;}
  return afterAutosave(()=>{if(localSkinAnswer===answer)localSkinAnswer=null;const now=caseSkinPath();return!answer.taken?{ok:false,code:'busy'}:now!==null&&now.toLowerCase()===path.toLowerCase()?{ok:true,path:now}:{ok:false,code:'skin-refused'};});
 });
}
// Local Files' Petz folder (port addition): the player's pets. list, read and remove are browser-local-files-pets.js's;
// remove is Cheat Options' former Delete pet..., run at the cheats' own boundary. import is File > Import From's own
// command for the pet's game (WM_COMMAND through the guarded window procedure, so a deployment's restriction of that
// row holds). With files given, its file question is already answered: the import runs forced (native-import-any-
// petz.js) and resolveOpenFile answers with those files, kept as a picked file is (C:\Uploads); without, it is that
// row's own flow, its dialog 168 and the page's picker included. Every dialog on the way is the original's. Answers
// {ok, imported}: the number of pets the roster gained.
let localPetAnswer=null,localPetsOwner=null;world.nativeImportFileChosen=()=>localPetAnswer!==null;
const LOCAL_PET_COMMANDS=Object.freeze({dogz1:0x4e44,catz1:0x4e45,petz2:0x4e46,petz3:0x4e47,petz4:61101});
function localFilePets(action,request){
 if(action==='import'){
  const command=LOCAL_PET_COMMANDS[request?.version],files=prepareLocalPetImportFiles(request?.files);
  if(command===undefined||files===undefined)return Promise.resolve({ok:false,code:'other'});
  return afterAutosave(()=>{
   const main=world.getShlGlobals()?.field540;
   if(state!=='initialized'||closingOperation!==null||saveBoundary.saving||debugBusy()||heap.stackDiagnostics().frames||messages.diagnostics().faulted||world.getShlGlobals()?.field550)return{ok:false,code:'busy'};
   if(!menus.allowsCommand(main,command))return{ok:false,code:'import-not-allowed'};
   const answer=files?localPetAnswer={files,taken:false}:null,before=world.global66aa04|0;
   try{windows.sendMessage(main,0x111,command,0);}catch(error){if(answer&&localPetAnswer===answer)localPetAnswer=null;applicationFailure(error);throw error;}
   return afterAutosave(()=>{if(answer&&localPetAnswer===answer)localPetAnswer=null;return{ok:true,imported:Math.max(0,(world.global66aa04|0)-before)};});
  });
 }
 if(!['list','read','remove','switchPets','import5'].includes(action))return Promise.resolve({ok:false,code:'other'});
 localPetsOwner??=import('./browser-local-files-pets.js').then(m=>m.createBrowserLocalFilesPets({world,filesystem:fs,cheatPets,persistence}));
 if(action==='read'||action==='list')return localPetsOwner.then(owner=>owner[action](request));
 return localPetsOwner.then(owner=>afterAutosave(()=>state!=='initialized'||closingOperation!==null||saveBoundary.saving||debugBusy()||!cheatDrive||world.getShlGlobals()?.field550?{ok:false,code:'busy'}:debugPause.run(()=>saveBoundary.run(()=>runBrowserCheatOperation(()=>owner[action](request),{stackDiagnostics:()=>heap.stackDiagnostics(),onFailure:applicationFailure})))));
}
// Port addition: Options > Voice Commands (off until the player enables it;
// its modules load on the first enable).
let voiceGame=null;const voiceModule=()=>voiceGame??=import('./browser-voice-game.js').then(m=>m.createBrowserVoiceGame(world,{pets}));
const voiceOptions=Object.freeze({enable:value=>voiceModule().then(v=>v.enable(value)),disable:()=>voiceGame?voiceModule().then(v=>v.disable()):{enabled:false,words:[],names:[]},words:value=>voiceGame?voiceModule().then(v=>v.words(value)):false,snapshot:()=>voiceGame?voiceModule().then(v=>v.snapshot()):{enabled:false,words:[],names:[]}});
function canAutosave(){
 const shell=world.getShlGlobals(),nil=x=>x===null||x===0;
 if(state!=='initialized'||app.fieldc!==2||!persistence||!loop?.diagnostics().running||debugPause.paused||debugBusy()||heap.stackDiagnostics().frames||messages.diagnostics().faulted)return false;
 if(!shell?.flag2c||!shell.field30||world.getNativeShellGlobalStorage().global668a84.flag10)return false;
 const pending=manager.field14.fieldc;if(!nil(pending)&&pending!==manager.field4.fieldc)return false;
 const held=world.global66a088===undefined?world.global66a094:world.global66a088.fieldc,cursor=world.global66a338?.execution;
 if(input.buttonDown(1)||input.buttonDown(2)||!nil(held)||(cursor&&cursor.field3430.field114>0))return false;
 return hasActiveBrowserPets(world);
}
petAutosaveController=createBrowserPetAutosave({settings:petAutosave,now:monotonicMilliseconds,tick:()=>world.getShlGlobals()?.field368??null,canSave:canAutosave,runWhenIdle:nativeTasks.runWhenIdle,onStatus:onAutosaveStatus,
 save:()=>debugPause.run(async()=>{
  world.nativeNeglectProtection.checkpoint();
  try{return await saveBoundary.run(()=>saveActiveBrowserPets(world,persistence));}
  catch(error){if(heap.stackDiagnostics().frames)applicationFailure(error);throw error;}
 })});
// Leave save (port addition): the page was hidden (true) or is shown again (false). A hidden page may be frozen or
// discarded without another event, so the pet autosave becomes due at once (browser-pet-autosave.js requestNow) and
// the room checkpoint with it; both still run only at their own safe boundaries.
function saveOnLeave(hidden=true){
 if(state!=='initialized'||!petAutosaveController?.requestNow(hidden))return false;
 checkpointAt=-Infinity;try{idleCheckpoint();}catch(error){applicationFailure(error);}
 return true;
}
function setTouchArrow(code,held){if(state!=='initialized')return false;if(held&&(!loop?.diagnostics().running||debugBusy()||heap.stackDiagnostics().frames||messages.diagnostics().faulted||windows.hostServices.getForegroundWindow()!==world.getShlGlobals()?.field540))return false;input.setTouchArrow(code,held);return true;}
return Object.freeze({fail:applicationFailure,setWideRoom,setTouchArrow,switchRoomSet,stageChanged:()=>stage.changed(),initialize,start,stop,savePet,savePets,saveOnLeave,close,currentTick:()=>state==='initialized'?(world.getShlGlobals()?.field368??null):null,redToyCarOut:()=>state==='initialized'&&redToyCarOut(),snapshot,reportSnapshot,diagnostics,presentation:diagnostics=>presenter.stats?.(diagnostics)??null,rateCounters:()=>({frames:presenter.frames?.()??null,ticks:world.getShlGlobals()?.field368??null,drawing:presenter.drawing?.()??null}),debugOptions,gameSpeed:Object.freeze({get rate(){return gameSpeed.rate;},choose:speedControl.choose,subscribe:gameSpeed.subscribe}),soundOptions,keybindOptions,jukebox,hostOptions:browserHostOptions,behaviorOptions:browserBehaviorOptions,mutationOptions:browserMutationOptions,hexOptions:hexSettings.service,cheatOptions,breedOptions,petEditor:petEditorOptions,voiceOptions,rehoming,vaseSend,pictureGallery,localFiles:Object.freeze({...localFiles,snapshot:async()=>{
 const files=await localFiles.snapshot(),rows=await localFilePets('list').catch(error=>{console.error(error);return null;});return {...files,skins:localFileSkins(),breeds:customBreeds?.snapshot()??null,pigsBunnies:nativePigsBunniesRoster(world),adoptable:world.nativePigsBunnies,pets:rows,hex:hexSettings.petSnapshot(rows??[])};},skin:localFileSkin,buttonColors:setCaseButtonColors,playscene:localFilePlayscene,switch:localFileSwitch,pets:localFilePets,itemPalette:hexSettings.itemApply,hexApply:async(name,value,key)=>hexSettings.petApply(await localFilePets('list'),name,value,key)}),owners:Object.freeze({world,heap,application:app,manager,assets,filesystem:fs,messages,windows,surface,input,clientInput,audio,soundOutput,mixerGlobals,desktopWindow:hwnd,desktopCanvas:canvas})});
}
