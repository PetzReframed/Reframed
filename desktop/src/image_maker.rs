// Native OS menu bar and capability-scoped Batch Pose Folder endpoints for
// the standalone Image Maker desktop application.
use axum::{
    body::Bytes,
    extract::{DefaultBodyLimit, Query, State},
    http::{header, HeaderMap, StatusCode},
    response::{IntoResponse, Response},
    routing::{get, post},
    Json, Router,
};
use rfd::AsyncFileDialog;
use serde::{Deserialize, Serialize};
use serde_json::{json, Value};
use std::{
    collections::BTreeMap,
    fs,
    future::Future,
    io::{self, Write},
    path::{Path, PathBuf},
    pin::Pin,
    sync::{
        atomic::{AtomicBool, AtomicU64, Ordering},
        Arc, Mutex as StdMutex,
    },
};
use subtle::ConstantTimeEq;
use tauri::{
    menu::{Menu, MenuItem, PredefinedMenuItem, Submenu},
    AppHandle, Manager,
};
use tokio::sync::{oneshot, Mutex};

use crate::updates;

pub const HEADER: &str = "x-reframed-image-maker";
pub const MENU_STATE_ROUTE: &str = "/__desktop/image-maker/menu-state";
pub const PICK_FOLDER_ROUTE: &str = "/__desktop/batch-pose/pick-folder";
pub const READ_PET_ROUTE: &str = "/__desktop/batch-pose/pet";
pub const WRITE_IMAGE_ROUTE: &str = "/__desktop/batch-pose/write";
pub const OPEN_OUTPUT_ROUTE: &str = "/__desktop/batch-pose/open-output";

const MAX_JSON_BODY: usize = 64 * 1024;
const MAX_PET_FILE_BYTES: u64 = 16 * 1024 * 1024;
const MAX_OUTPUT_IMAGE_BYTES: usize = 64 * 1024 * 1024;
const MAX_BATCH_FILES: usize = 2000;
const TMP_PREFIX: &str = ".reframed-batch-";
static NEXT_STAGE: AtomicU64 = AtomicU64::new(0);

pub const MENU_OPEN_FILES: &str = "image-maker.open-files";
pub const MENU_IMPORT_SETUPS: &str = "image-maker.import-setups";
pub const MENU_EXPORT_SETUPS: &str = "image-maker.export-setups";
pub const MENU_EXIT: &str = "image-maker.exit";
pub const MENU_BATCH_POSE: &str = "image-maker.batch-pose";
pub const MENU_FILE_MANAGER: &str = "image-maker.file-manager";
pub const MENU_ONLINE_OPTIONS: &str = "image-maker.online-options";
pub const MENU_CHECK_UPDATES: &str = "image-maker.check-updates";
pub const MENU_RESTART_UPDATE: &str = "image-maker.restart-update";

#[derive(Clone, Default)]
pub struct MenuController {
    restart_item: Arc<StdMutex<Option<MenuItem<tauri::Wry>>>>,
}

impl MenuController {
    pub fn set_restart_enabled(&self, enabled: bool) {
        if let Some(item) = self
            .restart_item
            .lock()
            .unwrap_or_else(|e| e.into_inner())
            .as_ref()
        {
            let _ = item.set_enabled(enabled);
        }
    }
}

fn dispatch_page_command(window: &tauri::WebviewWindow, command: &str) {
    if let Ok(quoted) = serde_json::to_string(command) {
        let script = format!(
            "window.dispatchEvent(new CustomEvent('reframed-image-maker-command', {{detail: {{command: {quoted}}}}}));"
        );
        let _ = window.eval(&script);
    }
}

pub fn install_menu(
    app: &AppHandle,
    controller: &MenuController,
    origin: String,
    updates: updates::Controller,
    smoke: bool,
    smoke_exit_ready: Arc<AtomicBool>,
) -> tauri::Result<()> {
    let open_files = MenuItem::with_id(
        app,
        MENU_OPEN_FILES,
        "&Open Character or Toy…",
        true,
        Some("CmdOrCtrl+O"),
    )?;
    let import_setups = MenuItem::with_id(
        app,
        MENU_IMPORT_SETUPS,
        "&Import Animation Setups…",
        true,
        None::<&str>,
    )?;
    let export_setups = MenuItem::with_id(
        app,
        MENU_EXPORT_SETUPS,
        "&Export / Back Up Setups",
        true,
        None::<&str>,
    )?;
    let file_sep = PredefinedMenuItem::separator(app)?;
    let exit_item = MenuItem::with_id(app, MENU_EXIT, "E&xit", true, None::<&str>)?;
    let file_menu = Submenu::with_items(
        app,
        "&File",
        true,
        &[&open_files, &import_setups, &export_setups, &file_sep, &exit_item],
    )?;

    let batch_pose = MenuItem::with_id(
        app,
        MENU_BATCH_POSE,
        "&Batch Pose Folder…",
        true,
        Some("CmdOrCtrl+B"),
    )?;
    let file_manager = MenuItem::with_id(
        app,
        MENU_FILE_MANAGER,
        "Saved Animations &File Manager…",
        true,
        None::<&str>,
    )?;
    let tools_menu = Submenu::with_items(app, "&Tools", true, &[&batch_pose, &file_manager])?;

    let online_options = MenuItem::with_id(
        app,
        MENU_ONLINE_OPTIONS,
        "&Online Options…",
        true,
        None::<&str>,
    )?;
    let check_updates = MenuItem::with_id(
        app,
        MENU_CHECK_UPDATES,
        "&Check for Updates",
        true,
        None::<&str>,
    )?;
    let restart_update = MenuItem::with_id(
        app,
        MENU_RESTART_UPDATE,
        "&Restart to Install Update",
        false,
        None::<&str>,
    )?;
    let options_menu = Submenu::with_items(
        app,
        "&Options",
        true,
        &[&online_options, &check_updates, &restart_update],
    )?;

    #[cfg(target_os = "macos")]
    let menu = {
        let app_name = app
            .config()
            .product_name
            .clone()
            .unwrap_or_else(|| "Image Maker Reframed".to_owned());
        let app_submenu = Submenu::with_items(
            app,
            app_name,
            true,
            &[
                &PredefinedMenuItem::about(app, None, None)?,
                &PredefinedMenuItem::separator(app)?,
                &PredefinedMenuItem::services(app, None)?,
                &PredefinedMenuItem::separator(app)?,
                &PredefinedMenuItem::hide(app, None)?,
                &PredefinedMenuItem::hide_others(app, None)?,
                &PredefinedMenuItem::show_all(app, None)?,
                &PredefinedMenuItem::separator(app)?,
                &PredefinedMenuItem::quit(app, None)?,
            ],
        )?;
        let edit_submenu = Submenu::with_items(
            app,
            "Edit",
            true,
            &[
                &PredefinedMenuItem::undo(app, None)?,
                &PredefinedMenuItem::redo(app, None)?,
                &PredefinedMenuItem::separator(app)?,
                &PredefinedMenuItem::cut(app, None)?,
                &PredefinedMenuItem::copy(app, None)?,
                &PredefinedMenuItem::paste(app, None)?,
                &PredefinedMenuItem::select_all(app, None)?,
            ],
        )?;
        Menu::with_items(
            app,
            &[&app_submenu, &file_menu, &edit_submenu, &tools_menu, &options_menu],
        )?
    };

    #[cfg(not(target_os = "macos"))]
    let menu = Menu::with_items(app, &[&file_menu, &tools_menu, &options_menu])?;

    app.set_menu(menu)?;

    *controller
        .restart_item
        .lock()
        .unwrap_or_else(|e| e.into_inner()) = Some(restart_update);

    let close_script = format!(
        "if (window.dispatchEvent(new Event('reframed-close-request', {{cancelable:true}}))) location.assign('{origin}/__desktop/close');"
    );
    app.on_menu_event(move |handle, event| match event.id().as_ref() {
        MENU_OPEN_FILES => {
            if let Some(window) = handle.get_webview_window("main") {
                dispatch_page_command(&window, "open-files");
            }
        }
        MENU_IMPORT_SETUPS => {
            if let Some(window) = handle.get_webview_window("main") {
                dispatch_page_command(&window, "import-setups");
            }
        }
        MENU_EXPORT_SETUPS => {
            if let Some(window) = handle.get_webview_window("main") {
                dispatch_page_command(&window, "export-setups");
            }
        }
        MENU_BATCH_POSE => {
            if let Some(window) = handle.get_webview_window("main") {
                dispatch_page_command(&window, "batch-pose");
            }
        }
        MENU_FILE_MANAGER => {
            if let Some(window) = handle.get_webview_window("main") {
                dispatch_page_command(&window, "file-manager");
            }
        }
        MENU_ONLINE_OPTIONS => {
            if let Some(window) = handle.get_webview_window("main") {
                dispatch_page_command(&window, "online-options");
            }
        }
        MENU_CHECK_UPDATES => {
            if !smoke {
                updates.check(updates::Trigger::Manual);
            }
        }
        MENU_RESTART_UPDATE => {
            if !smoke {
                updates.restart();
            }
        }
        MENU_EXIT => {
            if let Some(window) = handle.get_webview_window("main") {
                if window.eval(&close_script).is_ok() {
                    return;
                }
            }
            let code = if !smoke {
                0
            } else if smoke_exit_ready.load(Ordering::Acquire) {
                73
            } else {
                1
            };
            handle.exit(code);
        }
        _ => {}
    });

    Ok(())
}

#[derive(Clone, Debug, Serialize, PartialEq, Eq)]
#[serde(rename_all = "camelCase")]
struct BatchPetEntry {
    name: String,
    size: u64,
}

struct BatchFolderSession {
    folder_id: String,
    root: PathBuf,
    files: BTreeMap<String, String>,
}

type FolderPicker =
    Arc<dyn Fn() -> Pin<Box<dyn Future<Output = Option<PathBuf>> + Send>> + Send + Sync>;
type FolderOpener = Arc<dyn Fn(&Path) -> io::Result<()> + Send + Sync>;

#[derive(Clone)]
struct ImageMakerDesktopState {
    origin: String,
    authority: String,
    menu: MenuController,
    picker_gate: Arc<Mutex<()>>,
    session: Arc<StdMutex<Option<BatchFolderSession>>>,
    pick_folder: FolderPicker,
    open_folder: FolderOpener,
}

fn secret_token() -> Result<String, (StatusCode, Json<Value>)> {
    let mut bytes = [0u8; 32];
    getrandom::fill(&mut bytes).map_err(|_| {
        err_reply(
            StatusCode::INTERNAL_SERVER_ERROR,
            "random",
            "Could not allocate folder session token",
        )
    })?;
    Ok(crate::digest_hex(&bytes))
}

fn err_reply(status: StatusCode, code: &'static str, detail: impl Into<String>) -> (StatusCode, Json<Value>) {
    (status, Json(json!({ "error": code, "detail": detail.into() })))
}

fn matches_single_header(headers: &HeaderMap, name: &str, expected: &str) -> bool {
    let all = headers.get_all(name);
    let mut iter = all.iter();
    iter.next()
        .is_some_and(|v| bool::from(v.as_bytes().ct_eq(expected.as_bytes())))
        && iter.next().is_none()
}

fn authorized_read(headers: &HeaderMap, state: &ImageMakerDesktopState) -> bool {
    let host_ok = headers
        .get(header::HOST)
        .is_none_or(|v| v.as_bytes() == state.authority.as_bytes());
    let origin_ok = headers
        .get(header::ORIGIN)
        .is_none_or(|v| v.as_bytes() == state.origin.as_bytes());
    host_ok
        && origin_ok
        && matches_single_header(headers, HEADER, "1")
        && headers
            .get_all("sec-fetch-site")
            .iter()
            .all(|v| v.as_bytes() == b"same-origin")
}

fn authorized_post(headers: &HeaderMap, state: &ImageMakerDesktopState) -> bool {
    authorized_read(headers, state) && matches_single_header(headers, "origin", &state.origin)
}

fn is_reserved_windows_device(stem: &str) -> bool {
    let head = stem.split('.').next().unwrap_or("").trim().to_ascii_uppercase();
    matches!(
        head.as_str(),
        "CON" | "PRN" | "AUX" | "NUL" | "CLOCK$" | "CONIN$" | "CONOUT$"
    ) || ((head.starts_with("COM") || head.starts_with("LPT"))
        && head.chars().count() == 4
        && "123456789¹²³".contains(head.chars().last().unwrap_or('\0')))
}

fn is_pet_filename(name: &str) -> bool {
    if name.is_empty()
        || name.len() > 240
        || name.starts_with('.')
        || name.ends_with(['.', ' '])
        || name.chars().any(|c| c.is_control() || "/\\:*?\"<>|".contains(c))
        || is_reserved_windows_device(name)
    {
        return false;
    }
    let lower = name.to_ascii_lowercase();
    (lower.ends_with(".pet") && name.len() > 4)
        || (lower.ends_with(".pet.json") && name.len() > 9)
}

pub fn validate_subfolder_name(raw: &str) -> Result<String, &'static str> {
    let trimmed = raw.trim();
    if trimmed.is_empty() {
        return Err("Enter a pose subfolder name.");
    }
    if trimmed.len() > 100 {
        return Err("Pose subfolder name must be 100 characters or fewer.");
    }
    if trimmed == "."
        || trimmed == ".."
        || trimmed.starts_with('.')
        || trimmed.ends_with(['.', ' '])
        || trimmed
            .chars()
            .any(|c| c.is_control() || "/\\:*?\"<>|".contains(c))
        || is_reserved_windows_device(trimmed)
    {
        return Err("Pose subfolder name contains unsupported characters.");
    }
    Ok(trimmed.to_owned())
}

pub fn validate_output_filename(raw: &str) -> Result<String, &'static str> {
    let trimmed = raw.trim();
    if trimmed.is_empty() || trimmed.len() > 180 {
        return Err("Invalid output image filename.");
    }
    if trimmed.starts_with('.')
        || trimmed.ends_with(['.', ' '])
        || trimmed
            .chars()
            .any(|c| c.is_control() || "/\\:*?\"<>|".contains(c))
        || is_reserved_windows_device(trimmed)
    {
        return Err("Output image filename contains unsupported characters.");
    }
    let Some((stem, ext)) = trimmed.rsplit_once('.') else {
        return Err("Output image filename requires an extension.");
    };
    if stem.trim().is_empty()
        || !matches!(ext.to_ascii_lowercase().as_str(), "gif" | "png" | "jxl")
    {
        return Err("Output image must be a .gif, .png or .jxl file.");
    }
    Ok(trimmed.to_owned())
}

#[cfg(windows)]
fn is_reparse_or_symlink(meta: &fs::Metadata) -> bool {
    use std::os::windows::fs::MetadataExt;
    const FILE_ATTRIBUTE_REPARSE_POINT: u32 = 0x0400;
    meta.file_type().is_symlink() || (meta.file_attributes() & FILE_ATTRIBUTE_REPARSE_POINT) != 0
}

#[cfg(not(windows))]
fn is_reparse_or_symlink(meta: &fs::Metadata) -> bool {
    meta.file_type().is_symlink()
}

fn scan_pet_folder(folder: &Path) -> io::Result<(PathBuf, Vec<BatchPetEntry>, BTreeMap<String, String>)> {
    let root_meta = fs::symlink_metadata(folder)?;
    if is_reparse_or_symlink(&root_meta) || !root_meta.is_dir() {
        return Err(io::Error::new(
            io::ErrorKind::InvalidInput,
            "Selected path is not a regular folder",
        ));
    }
    let canonical = fs::canonicalize(folder)?;
    let mut entries = Vec::new();
    let mut map = BTreeMap::new();
    for item in fs::read_dir(&canonical)? {
        let item = item?;
        let Ok(name) = item.file_name().into_string() else {
            continue;
        };
        if !is_pet_filename(&name) {
            continue;
        }
        let Ok(meta) = fs::symlink_metadata(item.path()) else {
            continue;
        };
        if is_reparse_or_symlink(&meta) || !meta.is_file() {
            continue;
        }
        let size = meta.len();
        if size == 0 || size > MAX_PET_FILE_BYTES {
            continue;
        }
        let key = name.to_lowercase();
        if map.contains_key(&key) {
            continue;
        }
        map.insert(key, name.clone());
        entries.push(BatchPetEntry { name, size });
        if entries.len() >= MAX_BATCH_FILES {
            break;
        }
    }
    entries.sort_by(|a, b| {
        a.name
            .to_lowercase()
            .cmp(&b.name.to_lowercase())
            .then_with(|| a.name.cmp(&b.name))
    });
    Ok((canonical, entries, map))
}

fn resolve_session_folder(
    state: &ImageMakerDesktopState,
    folder_id: &str,
) -> Result<PathBuf, (StatusCode, Json<Value>)> {
    let guard = state.session.lock().unwrap_or_else(|e| e.into_inner());
    let Some(active) = guard.as_ref() else {
        return Err(err_reply(
            StatusCode::GONE,
            "no-folder",
            "Choose a folder with Petz files first.",
        ));
    };
    if !bool::from(active.folder_id.as_bytes().ct_eq(folder_id.as_bytes())) {
        return Err(err_reply(
            StatusCode::FORBIDDEN,
            "stale-folder",
            "Selected folder session expired. Choose the folder again.",
        ));
    }
    Ok(active.root.clone())
}

fn resolve_session_pet(
    state: &ImageMakerDesktopState,
    folder_id: &str,
    requested_name: &str,
) -> Result<(PathBuf, String), (StatusCode, Json<Value>)> {
    let guard = state.session.lock().unwrap_or_else(|e| e.into_inner());
    let Some(active) = guard.as_ref() else {
        return Err(err_reply(
            StatusCode::GONE,
            "no-folder",
            "Choose a folder with Petz files first.",
        ));
    };
    if !bool::from(active.folder_id.as_bytes().ct_eq(folder_id.as_bytes())) {
        return Err(err_reply(
            StatusCode::FORBIDDEN,
            "stale-folder",
            "Selected folder session expired. Choose the folder again.",
        ));
    }
    let Some(exact_name) = active.files.get(&requested_name.to_lowercase()) else {
        return Err(err_reply(
            StatusCode::NOT_FOUND,
            "not-found",
            "Pet file was not listed in the selected folder.",
        ));
    };
    Ok((active.root.join(exact_name), exact_name.clone()))
}

#[derive(Deserialize)]
#[serde(rename_all = "camelCase", deny_unknown_fields)]
struct MenuStateRequest {
    update_ready: bool,
}

async fn handle_menu_state(
    State(state): State<ImageMakerDesktopState>,
    headers: HeaderMap,
    Json(body): Json<MenuStateRequest>,
) -> Result<Json<Value>, (StatusCode, Json<Value>)> {
    if !authorized_post(&headers, &state) {
        return Err(err_reply(StatusCode::FORBIDDEN, "forbidden", "Use Image Maker"));
    }
    state.menu.set_restart_enabled(body.update_ready);
    Ok(Json(json!({ "ok": true })))
}

async fn handle_pick_folder(
    State(state): State<ImageMakerDesktopState>,
    headers: HeaderMap,
) -> Result<Json<Value>, (StatusCode, Json<Value>)> {
    if !authorized_post(&headers, &state) {
        return Err(err_reply(StatusCode::FORBIDDEN, "forbidden", "Use Image Maker"));
    }
    let _guard = state.picker_gate.lock().await;
    let Some(chosen) = (state.pick_folder)().await else {
        return Ok(Json(json!({ "cancelled": true })));
    };
    let (canonical, files, file_map) = tokio::task::spawn_blocking(move || scan_pet_folder(&chosen))
        .await
        .map_err(|e| err_reply(StatusCode::INTERNAL_SERVER_ERROR, "scan", e.to_string()))?
        .map_err(|e| err_reply(StatusCode::BAD_REQUEST, "invalid-folder", e.to_string()))?;

    let folder_name = canonical
        .file_name()
        .map(|s| s.to_string_lossy().into_owned())
        .filter(|s| !s.is_empty())
        .unwrap_or_else(|| canonical.to_string_lossy().into_owned());
    let display_path = canonical.to_string_lossy().into_owned();
    let display_path = display_path
        .strip_prefix(r"\\?\")
        .unwrap_or(&display_path)
        .to_owned();
    let folder_id = secret_token()?;
    *state.session.lock().unwrap_or_else(|e| e.into_inner()) = Some(BatchFolderSession {
        folder_id: folder_id.clone(),
        root: canonical,
        files: file_map,
    });

    Ok(Json(json!({
        "cancelled": false,
        "folderId": folder_id,
        "folderName": folder_name,
        "folderPath": display_path,
        "files": files,
    })))
}

#[derive(Deserialize)]
#[serde(rename_all = "camelCase", deny_unknown_fields)]
struct ReadPetQuery {
    folder_id: String,
    name: String,
}

async fn handle_read_pet(
    State(state): State<ImageMakerDesktopState>,
    headers: HeaderMap,
    Query(query): Query<ReadPetQuery>,
) -> Result<Response, (StatusCode, Json<Value>)> {
    if !authorized_read(&headers, &state) {
        return Err(err_reply(StatusCode::FORBIDDEN, "forbidden", "Use Image Maker"));
    }
    let (path, exact_name) = resolve_session_pet(&state, &query.folder_id, &query.name)?;
    let bytes = tokio::task::spawn_blocking(move || -> io::Result<Vec<u8>> {
        let meta = fs::symlink_metadata(&path)?;
        if is_reparse_or_symlink(&meta) || !meta.is_file() {
            return Err(io::Error::new(
                io::ErrorKind::InvalidInput,
                "Pet path is not a regular file",
            ));
        }
        if meta.len() == 0 || meta.len() > MAX_PET_FILE_BYTES {
            return Err(io::Error::new(
                io::ErrorKind::InvalidData,
                "Pet file exceeds size bounds",
            ));
        }
        fs::read(&path)
    })
    .await
    .map_err(|e| err_reply(StatusCode::INTERNAL_SERVER_ERROR, "read", e.to_string()))?
    .map_err(|e| {
        let status = if e.kind() == io::ErrorKind::NotFound {
            StatusCode::NOT_FOUND
        } else {
            StatusCode::BAD_REQUEST
        };
        err_reply(status, "read", format!("Could not read {exact_name}: {e}"))
    })?;

    Ok((
        [(header::CONTENT_TYPE, "application/octet-stream")],
        bytes,
    )
        .into_response())
}

#[derive(Deserialize)]
#[serde(rename_all = "camelCase", deny_unknown_fields)]
struct WriteImageQuery {
    folder_id: String,
    subfolder: String,
    filename: String,
}

fn write_output_image_atomic(
    root: &Path,
    subfolder: &str,
    filename: &str,
    bytes: &[u8],
) -> io::Result<()> {
    let root_meta = fs::symlink_metadata(root)?;
    if is_reparse_or_symlink(&root_meta) || !root_meta.is_dir() {
        return Err(io::Error::new(
            io::ErrorKind::InvalidInput,
            "Selected folder is no longer available",
        ));
    }
    let out_dir = root.join(subfolder);
    match fs::create_dir(&out_dir) {
        Ok(()) => {}
        Err(e) if e.kind() == io::ErrorKind::AlreadyExists => {}
        Err(e) => return Err(e),
    }
    let dir_meta = fs::symlink_metadata(&out_dir)?;
    if is_reparse_or_symlink(&dir_meta) || !dir_meta.is_dir() {
        return Err(io::Error::new(
            io::ErrorKind::InvalidInput,
            "Destination subfolder is not a regular folder",
        ));
    }

    let (temp_path, mut stage) = loop {
        let seq = NEXT_STAGE.fetch_add(1, Ordering::Relaxed);
        let temp_name = format!("{TMP_PREFIX}{}-{seq}.part", std::process::id());
        let candidate = out_dir.join(temp_name);
        match fs::OpenOptions::new()
            .write(true)
            .create_new(true)
            .open(&candidate)
        {
            Ok(file) => break (candidate, file),
            Err(e) if e.kind() == io::ErrorKind::AlreadyExists => continue,
            Err(e) => return Err(e),
        }
    };

    let write_res = (|| -> io::Result<()> {
        stage.write_all(bytes)?;
        stage.sync_all()?;
        drop(stage);
        let final_path = out_dir.join(filename);
        if let Ok(existing_meta) = fs::symlink_metadata(&final_path) {
            if is_reparse_or_symlink(&existing_meta) || existing_meta.is_dir() {
                return Err(io::Error::new(
                    io::ErrorKind::InvalidInput,
                    "Cannot overwrite a directory or symbolic link",
                ));
            }
        }
        fs::rename(&temp_path, &final_path)
    })();

    if write_res.is_err() {
        let _ = fs::remove_file(&temp_path);
    }
    write_res
}

async fn handle_write_image(
    State(state): State<ImageMakerDesktopState>,
    headers: HeaderMap,
    Query(query): Query<WriteImageQuery>,
    body: Bytes,
) -> Result<Json<Value>, (StatusCode, Json<Value>)> {
    if !authorized_post(&headers, &state) {
        return Err(err_reply(StatusCode::FORBIDDEN, "forbidden", "Use Image Maker"));
    }
    if body.is_empty() {
        return Err(err_reply(
            StatusCode::BAD_REQUEST,
            "empty",
            "Rendered image bytes cannot be empty.",
        ));
    }
    let root = resolve_session_folder(&state, &query.folder_id)?;
    let clean_subfolder = validate_subfolder_name(&query.subfolder)
        .map_err(|msg| err_reply(StatusCode::BAD_REQUEST, "subfolder", msg))?;
    let clean_filename = validate_output_filename(&query.filename)
        .map_err(|msg| err_reply(StatusCode::BAD_REQUEST, "filename", msg))?;

    let byte_len = body.len();
    let sub_for_task = clean_subfolder.clone();
    let file_for_task = clean_filename.clone();
    tokio::task::spawn_blocking(move || {
        write_output_image_atomic(&root, &sub_for_task, &file_for_task, &body)
    })
    .await
    .map_err(|e| err_reply(StatusCode::INTERNAL_SERVER_ERROR, "write", e.to_string()))?
    .map_err(|e| err_reply(StatusCode::INTERNAL_SERVER_ERROR, "write", e.to_string()))?;

    Ok(Json(json!({
        "ok": true,
        "subfolder": clean_subfolder,
        "filename": clean_filename,
        "bytes": byte_len,
    })))
}

#[derive(Deserialize)]
#[serde(rename_all = "camelCase", deny_unknown_fields)]
struct OpenOutputRequest {
    folder_id: String,
    subfolder: String,
}

async fn handle_open_output(
    State(state): State<ImageMakerDesktopState>,
    headers: HeaderMap,
    Json(request): Json<OpenOutputRequest>,
) -> Result<Json<Value>, (StatusCode, Json<Value>)> {
    if !authorized_post(&headers, &state) {
        return Err(err_reply(StatusCode::FORBIDDEN, "forbidden", "Use Image Maker"));
    }
    let root = resolve_session_folder(&state, &request.folder_id)?;
    let clean_subfolder = validate_subfolder_name(&request.subfolder)
        .map_err(|msg| err_reply(StatusCode::BAD_REQUEST, "subfolder", msg))?;
    let target = root.join(&clean_subfolder);
    let meta = fs::symlink_metadata(&target).map_err(|_| {
        err_reply(
            StatusCode::NOT_FOUND,
            "not-found",
            "Output subfolder does not exist yet.",
        )
    })?;
    if is_reparse_or_symlink(&meta) || !meta.is_dir() {
        return Err(err_reply(
            StatusCode::BAD_REQUEST,
            "invalid-subfolder",
            "Output subfolder is not a regular folder.",
        ));
    }
    (state.open_folder)(&target)
        .map_err(|e| err_reply(StatusCode::INTERNAL_SERVER_ERROR, "open", e.to_string()))?;
    Ok(Json(json!({ "ok": true })))
}

fn serve_with<P, PFut, O>(
    routes: Router,
    origin: &str,
    authority: &str,
    menu: MenuController,
    pick_folder: P,
    open_folder: O,
) -> Router
where
    P: Fn() -> PFut + Send + Sync + 'static,
    PFut: Future<Output = Option<PathBuf>> + Send + 'static,
    O: Fn(&Path) -> io::Result<()> + Send + Sync + 'static,
{
    let state = ImageMakerDesktopState {
        origin: origin.to_owned(),
        authority: authority.to_owned(),
        menu,
        picker_gate: Arc::new(Mutex::new(())),
        session: Arc::new(StdMutex::new(None)),
        pick_folder: Arc::new(move || Box::pin(pick_folder())),
        open_folder: Arc::new(open_folder),
    };
    let json_routes = Router::new()
        .route(MENU_STATE_ROUTE, post(handle_menu_state))
        .route(PICK_FOLDER_ROUTE, post(handle_pick_folder))
        .route(READ_PET_ROUTE, get(handle_read_pet))
        .route(OPEN_OUTPUT_ROUTE, post(handle_open_output))
        .layer(DefaultBodyLimit::max(MAX_JSON_BODY));
    let write_routes = Router::new()
        .route(WRITE_IMAGE_ROUTE, post(handle_write_image))
        .layer(DefaultBodyLimit::max(MAX_OUTPUT_IMAGE_BYTES));
    routes.merge(json_routes.merge(write_routes).with_state(state))
}

pub fn serve(
    routes: Router,
    app: AppHandle,
    origin: &str,
    authority: &str,
    menu: MenuController,
) -> Router {
    serve_with(
        routes,
        origin,
        authority,
        menu,
        move || {
            let app = app.clone();
            async move {
                let (send, receive) = oneshot::channel();
                let handle = app.clone();
                if app
                    .run_on_main_thread(move || {
                        let mut dialog =
                            AsyncFileDialog::new().set_title("Select folder with Petz files");
                        if let Some(window) = handle.get_webview_window("main") {
                            dialog = dialog.set_parent(&window);
                        }
                        let future = dialog.pick_folder();
                        tauri::async_runtime::spawn(async move {
                            let _ = send.send(future.await.map(|picked| picked.path().to_path_buf()));
                        });
                    })
                    .is_err()
                {
                    return None;
                }
                receive.await.ok().flatten()
            }
        },
        |path| open::that_detached(path),
    )
}

#[cfg(test)]
mod tests {
    use super::*;
    use axum::{
        body::{to_bytes, Body},
        extract::Request,
    };
    use tower::ServiceExt;

    const AUTHORITY: &str = "127.0.0.1:47554";
    const ORIGIN: &str = "http://127.0.0.1:47554";

    #[test]
    fn validates_subfolder_and_output_filenames_strictly() {
        assert_eq!(validate_subfolder_name("Show Stack"), Ok("Show Stack".into()));
        assert_eq!(validate_subfolder_name("  Wag-Tail_2  "), Ok("Wag-Tail_2".into()));
        for bad in ["", "   ", ".", "..", ".hidden", "CON", "com1", "a/b", "a\\b", "pose:1", "trail."] {
            assert!(validate_subfolder_name(bad).is_err(), "expected failure for {bad:?}");
        }

        assert_eq!(validate_output_filename("Fluffy.gif"), Ok("Fluffy.gif".into()));
        assert_eq!(validate_output_filename("Spot-1.PNG"), Ok("Spot-1.PNG".into()));
        assert_eq!(validate_output_filename("Mittens.jxl"), Ok("Mittens.jxl".into()));
        for bad in ["", ".gif", "Fluffy.pet", "Fluffy.exe", "../Fluffy.png", "NUL.png", "a/b.gif"] {
            assert!(validate_output_filename(bad).is_err(), "expected failure for {bad:?}");
        }
    }

    #[tokio::test]
    async fn batch_pose_routes_enforce_origin_headers_and_write_posed_outputs() {
        let dir = tempfile::tempdir().unwrap();
        let root_path = dir.path().to_path_buf();
        fs::write(root_path.join("Biscuit.pet"), b"pet-binary-a").unwrap();
        fs::write(root_path.join("calico.PET.JSON"), br#"{"pet":true}"#).unwrap();
        fs::write(root_path.join("desktop.ini"), b"[.ShellClassInfo]").unwrap();
        fs::write(root_path.join("empty.pet"), b"").unwrap();
        fs::create_dir(root_path.join("OldPose")).unwrap();
        fs::write(root_path.join("OldPose").join("Nested.pet"), b"nested").unwrap();

        let opened = Arc::new(StdMutex::new(Vec::<PathBuf>::new()));
        let opened_rec = opened.clone();
        let picked_path = root_path.clone();

        let router = serve_with(
            Router::new(),
            ORIGIN,
            AUTHORITY,
            MenuController::default(),
            move || {
                let p = picked_path.clone();
                async move { Some(p) }
            },
            move |target| {
                opened_rec.lock().unwrap().push(target.to_path_buf());
                Ok(())
            },
        );

        // Missing custom header or wrong origin must be rejected with 403.
        let unauth = Request::post(PICK_FOLDER_ROUTE)
            .header(header::ORIGIN, ORIGIN)
            .body(Body::empty())
            .unwrap();
        assert_eq!(router.clone().oneshot(unauth).await.unwrap().status(), StatusCode::FORBIDDEN);

        let cross_origin = Request::post(PICK_FOLDER_ROUTE)
            .header(header::ORIGIN, "https://evil.example")
            .header(HEADER, "1")
            .body(Body::empty())
            .unwrap();
        assert_eq!(router.clone().oneshot(cross_origin).await.unwrap().status(), StatusCode::FORBIDDEN);

        // Pick folder discovers top-level .pet and .pet.json files only.
        let pick_req = Request::post(PICK_FOLDER_ROUTE)
            .header(header::HOST, AUTHORITY)
            .header(header::ORIGIN, ORIGIN)
            .header(HEADER, "1")
            .header("sec-fetch-site", "same-origin")
            .body(Body::empty())
            .unwrap();
        let pick_resp = router.clone().oneshot(pick_req).await.unwrap();
        assert_eq!(pick_resp.status(), StatusCode::OK);
        let pick_json: Value = serde_json::from_slice(&to_bytes(pick_resp.into_body(), 65536).await.unwrap()).unwrap();
        assert_eq!(pick_json["cancelled"], false);
        let folder_id = pick_json["folderId"].as_str().unwrap().to_owned();
        let names: Vec<&str> = pick_json["files"]
            .as_array()
            .unwrap()
            .iter()
            .map(|row| row["name"].as_str().unwrap())
            .collect();
        assert_eq!(names, vec!["Biscuit.pet", "calico.PET.JSON"]);

        // Read listed pet bytes succeeds; unlisted file is rejected with 404.
        let read_req = Request::get(format!("{READ_PET_ROUTE}?folderId={folder_id}&name=Biscuit.pet"))
            .header(header::HOST, AUTHORITY)
            .header(HEADER, "1")
            .header("sec-fetch-site", "same-origin")
            .body(Body::empty())
            .unwrap();
        let read_resp = router.clone().oneshot(read_req).await.unwrap();
        assert_eq!(read_resp.status(), StatusCode::OK);
        assert_eq!(
            &to_bytes(read_resp.into_body(), 1024).await.unwrap()[..],
            b"pet-binary-a"
        );

        let unlisted_req = Request::get(format!("{READ_PET_ROUTE}?folderId={folder_id}&name=desktop.ini"))
            .header(header::HOST, AUTHORITY)
            .header(HEADER, "1")
            .body(Body::empty())
            .unwrap();
        assert_eq!(router.clone().oneshot(unlisted_req).await.unwrap().status(), StatusCode::NOT_FOUND);

        // Write posed image into <folder>/<pose-name>/<pet>.png atomically.
        let write_req = Request::post(format!(
            "{WRITE_IMAGE_ROUTE}?folderId={folder_id}&subfolder=Show%20Pose&filename=Biscuit.png"
        ))
        .header(header::HOST, AUTHORITY)
        .header(header::ORIGIN, ORIGIN)
        .header(HEADER, "1")
        .header("sec-fetch-site", "same-origin")
        .body(Body::from(&b"\x89PNG\r\n\x1a\ntest"[..]))
        .unwrap();
        let write_resp = router.clone().oneshot(write_req).await.unwrap();
        assert_eq!(write_resp.status(), StatusCode::OK);
        assert_eq!(
            fs::read(root_path.join("Show Pose").join("Biscuit.png")).unwrap(),
            b"\x89PNG\r\n\x1a\ntest"
        );

        //Traversal subfolder must be rejected with 400.
        let bad_sub = Request::post(format!(
            "{WRITE_IMAGE_ROUTE}?folderId={folder_id}&subfolder=..&filename=Biscuit.png"
        ))
        .header(header::HOST, AUTHORITY)
        .header(header::ORIGIN, ORIGIN)
        .header(HEADER, "1")
        .body(Body::from(&b"123"[..]))
        .unwrap();
        assert_eq!(router.clone().oneshot(bad_sub).await.unwrap().status(), StatusCode::BAD_REQUEST);

        // Open output subfolder invokes opener on the validated subfolder path.
        let open_req = Request::post(OPEN_OUTPUT_ROUTE)
            .header(header::HOST, AUTHORITY)
            .header(header::ORIGIN, ORIGIN)
            .header(HEADER, "1")
            .header(header::CONTENT_TYPE, "application/json")
            .body(Body::from(
                serde_json::to_vec(&json!({ "folderId": folder_id, "subfolder": "Show Pose" })).unwrap(),
            ))
            .unwrap();
        assert_eq!(router.clone().oneshot(open_req).await.unwrap().status(), StatusCode::OK);
        assert_eq!(opened.lock().unwrap().len(), 1);
    }
}
