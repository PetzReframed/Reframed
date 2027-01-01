// Confined MCP work folder for the desktop AI Asset Editor.
// Defaults to `<install_base>/mcp` (creating `exports/` inside it), falling back
// to `<app_local_data_dir>/mcp` only when the game install directory is read-only.
// Only the editor UI can change the folder path; MCP tools operate strictly within it.
use axum::{
    body::{to_bytes, Body},
    extract::{Request, State},
    http::{header, HeaderMap, Method, StatusCode},
    response::{IntoResponse, Response},
    routing::{get, post},
    Json, Router,
};
use rfd::AsyncFileDialog;
use serde::{Deserialize, Serialize};
use serde_json::{json, Value};
use sha2::{Digest, Sha256};
use std::{
    fs::{self, File},
    future::Future,
    io::{self, Read, Write},
    path::{Path, PathBuf},
    pin::Pin,
    sync::{
        atomic::{AtomicU64, Ordering},
        Arc,
    },
    time::{Duration, UNIX_EPOCH},
};
use subtle::ConstantTimeEq;
use tauri::{AppHandle, Manager};
use tokio::{
    sync::{oneshot, Mutex, Semaphore},
    time::timeout,
};

pub const DEFAULT_SUBDIR: &str = "mcp";
pub const EXPORT_SUBDIR: &str = "exports";
const MAX_JSON_BODY: usize = 16 * 1024;
const MAX_WORK_FILE: usize = 64 * 1024 * 1024;
const MAX_LISTED_FILES: usize = 512;
const MAX_PATH_DEPTH: usize = 4;
const TMP_PREFIX: &str = ".reframed-mcp-stage-";
static STAGE_NEXT: AtomicU64 = AtomicU64::new(0);

#[derive(Clone, Default, Serialize, Deserialize, PartialEq, Eq, Debug)]
#[serde(rename_all = "camelCase", deny_unknown_fields)]
struct StoredSettings {
    #[serde(default, skip_serializing_if = "Option::is_none")]
    work_folder: Option<String>,
}

#[derive(Deserialize, Default)]
#[serde(rename_all = "camelCase", deny_unknown_fields)]
struct UpdateRequest {
    #[serde(default)]
    work_folder: Option<String>,
    #[serde(default)]
    reset: bool,
}

#[derive(Deserialize, Default)]
#[serde(rename_all = "camelCase", deny_unknown_fields)]
struct OpenRequest {
    #[serde(default)]
    target: Option<String>,
}

#[derive(Serialize, Clone, Debug, PartialEq, Eq)]
#[serde(rename_all = "camelCase")]
pub struct WorkFolderInfo {
    pub work_folder: String,
    pub export_folder: String,
    pub default_work_folder: String,
    pub is_default: bool,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub warning: Option<String>,
}

#[derive(Serialize, Clone, Debug, PartialEq, Eq)]
#[serde(rename_all = "camelCase")]
pub struct WorkFileEntry {
    pub path: String,
    pub size: u64,
    pub modified_ms: u64,
    pub in_exports: bool,
}

type PickerFn = Arc<
    dyn Fn(PathBuf) -> Pin<Box<dyn Future<Output = Result<Option<PathBuf>, String>> + Send>>
        + Send
        + Sync,
>;
type OpenerFn = Arc<dyn Fn(PathBuf) -> Result<(), String> + Send + Sync>;

#[derive(Clone)]
struct WorkState {
    origin: String,
    authority: String,
    settings_path: PathBuf,
    default_work: PathBuf,
    gate: Arc<Mutex<()>>,
    readers: Arc<Semaphore>,
    picker: PickerFn,
    opener: OpenerFn,
}

struct ApiFailure(StatusCode, String);

impl IntoResponse for ApiFailure {
    fn into_response(self) -> Response {
        (self.0, Json(json!({ "error": self.1 }))).into_response()
    }
}

fn bad_request(msg: impl Into<String>) -> ApiFailure {
    ApiFailure(StatusCode::BAD_REQUEST, msg.into())
}

fn forbidden(msg: impl Into<String>) -> ApiFailure {
    ApiFailure(StatusCode::FORBIDDEN, msg.into())
}

fn io_failure(err: io::Error) -> ApiFailure {
    let code = match err.kind() {
        io::ErrorKind::NotFound => StatusCode::NOT_FOUND,
        io::ErrorKind::AlreadyExists => StatusCode::CONFLICT,
        io::ErrorKind::PermissionDenied => StatusCode::FORBIDDEN,
        _ => StatusCode::INTERNAL_SERVER_ERROR,
    };
    ApiFailure(code, err.to_string())
}

fn matches_header(headers: &HeaderMap, name: &str, expected: &str) -> bool {
    let values = headers.get_all(name);
    let mut iter = values.iter();
    iter.next()
        .is_some_and(|v| bool::from(v.as_bytes().ct_eq(expected.as_bytes())))
        && iter.next().is_none()
}

fn authorized(request: &Request, state: &WorkState, write: bool) -> bool {
    let headers = request.headers();
    let host_ok = matches_header(headers, "host", &state.authority)
        && request
            .uri()
            .authority()
            .is_none_or(|v| v.as_str() == state.authority)
        && headers
            .get_all("sec-fetch-site")
            .iter()
            .all(|v| v == "same-origin");
    if !host_ok || !matches_header(headers, "x-reframed-editor", "1") {
        return false;
    }
    let origins = headers.get_all(header::ORIGIN);
    let mut iter = origins.iter();
    match iter.next() {
        Some(value) => {
            bool::from(value.as_bytes().ct_eq(state.origin.as_bytes())) && iter.next().is_none()
        }
        None => !write,
    }
}

fn is_reparse_or_symlink(meta: &fs::Metadata) -> bool {
    if meta.file_type().is_symlink() {
        return true;
    }
    #[cfg(windows)]
    {
        use std::os::windows::fs::MetadataExt;
        if meta.file_attributes() & 0x400 != 0 {
            return true;
        }
    }
    false
}

fn check_existing_dir_no_symlink(path: &Path) -> io::Result<()> {
    let meta = fs::symlink_metadata(path)?;
    if is_reparse_or_symlink(&meta) {
        return Err(io::Error::new(
            io::ErrorKind::PermissionDenied,
            "Symlinks and junctions are not allowed in the MCP work folder",
        ));
    }
    if !meta.is_dir() {
        return Err(io::Error::new(
            io::ErrorKind::InvalidInput,
            "MCP work folder path is not a directory",
        ));
    }
    Ok(())
}

fn ensure_dir_tree(work_dir: &Path) -> io::Result<PathBuf> {
    if !work_dir.is_absolute() {
        return Err(io::Error::new(
            io::ErrorKind::InvalidInput,
            "Choose an absolute folder path for the MCP work folder",
        ));
    }
    if work_dir.exists() {
        check_existing_dir_no_symlink(work_dir)?;
    } else {
        fs::create_dir_all(work_dir)?;
        check_existing_dir_no_symlink(work_dir)?;
    }
    let exports = work_dir.join(EXPORT_SUBDIR);
    if exports.exists() {
        check_existing_dir_no_symlink(&exports)?;
    } else {
        fs::create_dir(&exports)?;
        check_existing_dir_no_symlink(&exports)?;
    }
    let probe_name = format!(
        "{TMP_PREFIX}probe-{}-{}",
        std::process::id(),
        STAGE_NEXT.fetch_add(1, Ordering::Relaxed)
    );
    let probe_path = exports.join(&probe_name);
    let file = fs::OpenOptions::new()
        .write(true)
        .create_new(true)
        .open(&probe_path)?;
    drop(file);
    let _ = fs::remove_file(&probe_path);
    Ok(exports)
}

pub fn resolve_default_work_folder(install_base: &Path, fallback_base: &Path) -> io::Result<PathBuf> {
    let candidate = install_base.join(DEFAULT_SUBDIR);
    match ensure_dir_tree(&candidate) {
        Ok(_) => Ok(candidate),
        Err(err)
            if err.kind() == io::ErrorKind::PermissionDenied
                || err.kind() == io::ErrorKind::ReadOnlyFilesystem =>
        {
            let fallback = fallback_base.join(DEFAULT_SUBDIR);
            ensure_dir_tree(&fallback)?;
            Ok(fallback)
        }
        Err(err) => Err(err),
    }
}

fn read_stored(settings_path: &Path) -> io::Result<StoredSettings> {
    match fs::read(settings_path) {
        Ok(bytes) => serde_json::from_slice(&bytes)
            .map_err(|_| io::Error::new(io::ErrorKind::InvalidData, "Invalid MCP work folder settings")),
        Err(err) if err.kind() == io::ErrorKind::NotFound => Ok(StoredSettings::default()),
        Err(err) => Err(err),
    }
}

fn write_stored(settings_path: &Path, settings: &StoredSettings) -> io::Result<()> {
    if let Some(parent) = settings_path.parent() {
        fs::create_dir_all(parent)?;
    }
    let tmp = settings_path.with_extension("tmp");
    let payload = serde_json::to_vec(settings).map_err(io::Error::other)?;
    fs::write(&tmp, payload)?;
    fs::rename(&tmp, settings_path)?;
    Ok(())
}

fn path_string(path: &Path) -> String {
    path.to_string_lossy().into_owned()
}

fn active_work_folder(state: &WorkState) -> Result<(PathBuf, PathBuf, WorkFolderInfo), ApiFailure> {
    let stored = read_stored(&state.settings_path).unwrap_or_default();
    let default_str = path_string(&state.default_work);
    if let Some(custom_raw) = stored.work_folder.as_deref().map(str::trim).filter(|s| !s.is_empty()) {
        let custom = PathBuf::from(custom_raw);
        if custom != state.default_work {
            match ensure_dir_tree(&custom) {
                Ok(exports) => {
                    let info = WorkFolderInfo {
                        work_folder: path_string(&custom),
                        export_folder: path_string(&exports),
                        default_work_folder: default_str,
                        is_default: false,
                        warning: None,
                    };
                    return Ok((custom, exports, info));
                }
                Err(err) => {
                    let exports = ensure_dir_tree(&state.default_work).map_err(io_failure)?;
                    let info = WorkFolderInfo {
                        work_folder: path_string(&state.default_work),
                        export_folder: path_string(&exports),
                        default_work_folder: default_str,
                        is_default: true,
                        warning: Some(format!(
                            "Configured MCP work folder could not be opened ({err}); using default folder."
                        )),
                    };
                    return Ok((state.default_work.clone(), exports, info));
                }
            }
        }
    }
    let exports = ensure_dir_tree(&state.default_work).map_err(io_failure)?;
    let info = WorkFolderInfo {
        work_folder: path_string(&state.default_work),
        export_folder: path_string(&exports),
        default_work_folder: default_str,
        is_default: true,
        warning: None,
    };
    Ok((state.default_work.clone(), exports, info))
}

fn apply_work_folder_choice(
    state: &WorkState,
    requested: Option<&str>,
) -> Result<WorkFolderInfo, ApiFailure> {
    let trimmed = requested.map(str::trim).filter(|s| !s.is_empty());
    if let Some(raw) = trimmed {
        if raw.contains('\0') {
            return Err(bad_request("Invalid folder path."));
        }
        let chosen = PathBuf::from(raw);
        if !chosen.is_absolute() {
            return Err(bad_request("Choose an absolute folder path."));
        }
        let exports = ensure_dir_tree(&chosen)
            .map_err(|err| bad_request(format!("Cannot use that MCP work folder: {err}")))?;
        let is_default = chosen == state.default_work;
        let stored = StoredSettings {
            work_folder: (!is_default).then(|| path_string(&chosen)),
        };
        write_stored(&state.settings_path, &stored).map_err(io_failure)?;
        return Ok(WorkFolderInfo {
            work_folder: path_string(&chosen),
            export_folder: path_string(&exports),
            default_work_folder: path_string(&state.default_work),
            is_default,
            warning: None,
        });
    }
    let exports = ensure_dir_tree(&state.default_work).map_err(io_failure)?;
    write_stored(&state.settings_path, &StoredSettings { work_folder: None }).map_err(io_failure)?;
    Ok(WorkFolderInfo {
        work_folder: path_string(&state.default_work),
        export_folder: path_string(&exports),
        default_work_folder: path_string(&state.default_work),
        is_default: true,
        warning: None,
    })
}

fn reserved_windows_device(segment: &str) -> bool {
    let stem = segment.split('.').next().unwrap_or("").trim_end().to_uppercase();
    ["CON", "PRN", "AUX", "NUL", "CLOCK$", "CONIN$", "CONOUT$"].contains(&stem.as_str())
        || (stem.starts_with("COM") || stem.starts_with("LPT"))
            && stem.chars().count() == 4
            && "123456789\u{b9}\u{b2}\u{b3}".contains(stem.chars().last().unwrap())
}

pub fn validate_relative_work_path(raw: &str) -> Result<(String, Vec<String>), &'static str> {
    if raw.is_empty() || raw.len() > 240 {
        return Err("Supply a relative file path inside the MCP work folder.");
    }
    let normalized = raw.replace('\\', "/");
    if normalized.starts_with('/') || normalized.ends_with('/') || normalized.contains(':') {
        return Err("Use a relative path without a leading slash or drive letter.");
    }
    let parts: Vec<&str> = normalized.split('/').collect();
    if parts.is_empty() || parts.len() > MAX_PATH_DEPTH {
        return Err("Use a file path up to 4 folders deep inside the MCP work folder.");
    }
    let mut clean = Vec::with_capacity(parts.len());
    for part in parts {
        if part.is_empty()
            || part.len() > 120
            || part == "."
            || part == ".."
            || part.starts_with('.')
            || part.ends_with(['.', ' '])
            || part.chars().any(|c| c.is_control() || ":*?\"<>|".contains(c))
            || reserved_windows_device(part)
        {
            return Err("Choose a safe relative filename inside the MCP work folder.");
        }
        clean.push(part.to_owned());
    }
    Ok((clean.join("/"), clean))
}

fn resolve_confined_file(
    work_root: &Path,
    segments: &[String],
    create_parents: bool,
) -> Result<PathBuf, ApiFailure> {
    check_existing_dir_no_symlink(work_root).map_err(io_failure)?;
    let mut current = work_root.to_path_buf();
    for dir_name in &segments[..segments.len() - 1] {
        current.push(dir_name);
        match fs::symlink_metadata(&current) {
            Ok(meta) => {
                if is_reparse_or_symlink(&meta) {
                    return Err(forbidden("Symlinks are not allowed in the MCP work folder."));
                }
                if !meta.is_dir() {
                    return Err(bad_request("A parent component in the path is a file."));
                }
            }
            Err(err) if err.kind() == io::ErrorKind::NotFound && create_parents => {
                fs::create_dir(&current).map_err(io_failure)?;
                check_existing_dir_no_symlink(&current).map_err(io_failure)?;
            }
            Err(err) => return Err(io_failure(err)),
        }
    }
    let target = current.join(segments.last().unwrap());
    if let Ok(meta) = fs::symlink_metadata(&target) {
        if is_reparse_or_symlink(&meta) {
            return Err(forbidden("Symlinks are not allowed in the MCP work folder."));
        }
        if meta.is_dir() {
            return Err(bad_request("Expected a file path, not a directory."));
        }
    }
    Ok(target)
}

fn collect_work_files(
    dir: &Path,
    prefix: &str,
    depth: usize,
    out: &mut Vec<WorkFileEntry>,
) -> io::Result<()> {
    if depth > MAX_PATH_DEPTH || out.len() >= MAX_LISTED_FILES {
        return Ok(());
    }
    let entries = match fs::read_dir(dir) {
        Ok(entries) => entries,
        Err(err) if err.kind() == io::ErrorKind::NotFound => return Ok(()),
        Err(err) => return Err(err),
    };
    let mut names = Vec::new();
    for entry in entries {
        let entry = entry?;
        let Ok(name) = entry.file_name().into_string() else {
            continue;
        };
        if name.starts_with('.') || reserved_windows_device(&name) {
            continue;
        }
        names.push((name, entry.path()));
    }
    names.sort_by(|a, b| a.0.to_lowercase().cmp(&b.0.to_lowercase()));
    for (name, full_path) in names {
        if out.len() >= MAX_LISTED_FILES {
            break;
        }
        let Ok(meta) = fs::symlink_metadata(&full_path) else {
            continue;
        };
        if is_reparse_or_symlink(&meta) {
            continue;
        }
        let rel = if prefix.is_empty() {
            name.clone()
        } else {
            format!("{prefix}/{name}")
        };
        if meta.is_dir() {
            if depth < MAX_PATH_DEPTH {
                collect_work_files(&full_path, &rel, depth + 1, out)?;
            }
        } else if meta.is_file() {
            let modified_ms = meta
                .modified()
                .ok()
                .and_then(|t| t.duration_since(UNIX_EPOCH).ok())
                .map_or(0, |d| d.as_millis() as u64);
            let in_exports = rel
                .split('/')
                .next()
                .is_some_and(|first| first.eq_ignore_ascii_case(EXPORT_SUBDIR));
            out.push(WorkFileEntry {
                path: rel,
                size: meta.len(),
                modified_ms,
                in_exports,
            });
        }
    }
    Ok(())
}

fn percent_decode(raw: &str) -> Result<String, &'static str> {
    let mut out = Vec::with_capacity(raw.len());
    let bytes = raw.as_bytes();
    let mut i = 0;
    while i < bytes.len() {
        match bytes[i] {
            b'+' => {
                out.push(b' ');
                i += 1;
            }
            b'%' => {
                if i + 2 >= bytes.len() {
                    return Err("Malformed query parameter.");
                }
                let hi = (bytes[i + 1] as char)
                    .to_digit(16)
                    .ok_or("Malformed query parameter.")?;
                let lo = (bytes[i + 2] as char)
                    .to_digit(16)
                    .ok_or("Malformed query parameter.")?;
                out.push((hi * 16 + lo) as u8);
                i += 3;
            }
            b => {
                out.push(b);
                i += 1;
            }
        }
    }
    String::from_utf8(out).map_err(|_| "Query parameter must be valid UTF-8.")
}

fn query_param(query: Option<&str>, key: &str) -> Result<Option<String>, &'static str> {
    let Some(query) = query else {
        return Ok(None);
    };
    for pair in query.split('&').filter(|s| !s.is_empty()) {
        let (k, v) = pair.split_once('=').unwrap_or((pair, ""));
        if percent_decode(k)? == key {
            return Ok(Some(percent_decode(v)?));
        }
    }
    Ok(None)
}

async fn read_json<T: for<'de> Deserialize<'de>>(
    state: &WorkState,
    request: Request,
) -> Result<T, ApiFailure> {
    let _permit = state
        .readers
        .try_acquire()
        .map_err(|_| ApiFailure(StatusCode::TOO_MANY_REQUESTS, "Busy".into()))?;
    let mime = request
        .headers()
        .get(header::CONTENT_TYPE)
        .and_then(|v| v.to_str().ok())
        .and_then(|v| v.split(';').next())
        .unwrap_or("")
        .trim();
    if !mime.eq_ignore_ascii_case("application/json") {
        return Err(ApiFailure(
            StatusCode::UNSUPPORTED_MEDIA_TYPE,
            "Expected application/json".into(),
        ));
    }
    let bytes = timeout(Duration::from_secs(5), to_bytes(request.into_body(), MAX_JSON_BODY))
        .await
        .map_err(|_| ApiFailure(StatusCode::REQUEST_TIMEOUT, "Timed out".into()))?
        .map_err(|_| ApiFailure(StatusCode::PAYLOAD_TOO_LARGE, "Request body too large".into()))?;
    serde_json::from_slice(&bytes).map_err(|err| bad_request(format!("Invalid JSON: {err}")))
}

async fn handle_work_folder(
    State(state): State<WorkState>,
    request: Request,
) -> Result<Json<WorkFolderInfo>, ApiFailure> {
    let is_put = request.method() == Method::PUT;
    if !authorized(&request, &state, is_put) {
        return Err(forbidden("Use the AI Asset Editor."));
    }
    if !is_put {
        let _guard = state.gate.lock().await;
        let state_clone = state.clone();
        let (_, _, info) = tokio::task::spawn_blocking(move || active_work_folder(&state_clone))
            .await
            .map_err(|err| ApiFailure(StatusCode::INTERNAL_SERVER_ERROR, err.to_string()))??;
        return Ok(Json(info));
    }
    let update: UpdateRequest = read_json(&state, request).await?;
    let _guard = state.gate.lock().await;
    let state_clone = state.clone();
    let requested = if update.reset { None } else { update.work_folder };
    let info = tokio::task::spawn_blocking(move || {
        apply_work_folder_choice(&state_clone, requested.as_deref())
    })
    .await
    .map_err(|err| ApiFailure(StatusCode::INTERNAL_SERVER_ERROR, err.to_string()))??;
    Ok(Json(info))
}

async fn handle_pick_work_folder(
    State(state): State<WorkState>,
    request: Request,
) -> Result<Json<Value>, ApiFailure> {
    if !authorized(&request, &state, true) {
        return Err(forbidden("Use the AI Asset Editor."));
    }
    let start_dir = {
        let _guard = state.gate.lock().await;
        let s = state.clone();
        let (work, _, _) = tokio::task::spawn_blocking(move || active_work_folder(&s))
            .await
            .map_err(|err| ApiFailure(StatusCode::INTERNAL_SERVER_ERROR, err.to_string()))??;
        work
    };
    let chosen = (state.picker)(start_dir)
        .await
        .map_err(|err| ApiFailure(StatusCode::INTERNAL_SERVER_ERROR, err))?;
    let _guard = state.gate.lock().await;
    let s = state.clone();
    let (picked, info) = tokio::task::spawn_blocking(move || match chosen {
        Some(folder) => {
            let folder_str = path_string(&folder);
            apply_work_folder_choice(&s, Some(&folder_str)).map(|info| (true, info))
        }
        None => active_work_folder(&s).map(|(_, _, info)| (false, info)),
    })
    .await
    .map_err(|err| ApiFailure(StatusCode::INTERNAL_SERVER_ERROR, err.to_string()))??;
    Ok(Json(json!({
        "picked": picked,
        "workFolder": info.work_folder,
        "exportFolder": info.export_folder,
        "defaultWorkFolder": info.default_work_folder,
        "isDefault": info.is_default,
        "warning": info.warning,
    })))
}

async fn handle_open_work_folder(
    State(state): State<WorkState>,
    request: Request,
) -> Result<Json<Value>, ApiFailure> {
    if !authorized(&request, &state, true) {
        return Err(forbidden("Use the AI Asset Editor."));
    }
    let body: OpenRequest = read_json(&state, request).await?;
    let (work, exports, info) = {
        let _guard = state.gate.lock().await;
        let s = state.clone();
        tokio::task::spawn_blocking(move || active_work_folder(&s))
            .await
            .map_err(|err| ApiFailure(StatusCode::INTERNAL_SERVER_ERROR, err.to_string()))??
    };
    let target = match body.target.as_deref() {
        None | Some("work") => work,
        Some("exports") => exports,
        Some(_) => return Err(bad_request("Choose target \"work\" or \"exports\".")),
    };
    let opened = path_string(&target);
    (state.opener)(target).map_err(|err| ApiFailure(StatusCode::INTERNAL_SERVER_ERROR, err))?;
    Ok(Json(json!({
        "opened": opened,
        "workFolder": info.work_folder,
        "exportFolder": info.export_folder,
    })))
}

async fn handle_list_work_files(
    State(state): State<WorkState>,
    request: Request,
) -> Result<Json<Value>, ApiFailure> {
    if !authorized(&request, &state, false) {
        return Err(forbidden("Use the AI Asset Editor."));
    }
    let _guard = state.gate.lock().await;
    let s = state.clone();
    let payload = tokio::task::spawn_blocking(move || -> Result<Value, ApiFailure> {
        let (work, _, info) = active_work_folder(&s)?;
        let mut files = Vec::new();
        collect_work_files(&work, "", 1, &mut files).map_err(io_failure)?;
        files.sort_by(|a, b| a.path.to_lowercase().cmp(&b.path.to_lowercase()));
        Ok(json!({
            "workFolder": info.work_folder,
            "exportFolder": info.export_folder,
            "defaultWorkFolder": info.default_work_folder,
            "isDefault": info.is_default,
            "files": files,
        }))
    })
    .await
    .map_err(|err| ApiFailure(StatusCode::INTERNAL_SERVER_ERROR, err.to_string()))??;
    Ok(Json(payload))
}

struct TempWorkFile(PathBuf);
impl Drop for TempWorkFile {
    fn drop(&mut self) {
        let _ = fs::remove_file(&self.0);
    }
}

async fn handle_work_file(
    State(state): State<WorkState>,
    request: Request,
) -> Result<Response, ApiFailure> {
    let is_put = request.method() == Method::PUT;
    if !authorized(&request, &state, is_put) {
        return Err(forbidden("Use the AI Asset Editor."));
    }
    let raw_path = query_param(request.uri().query(), "path")
        .map_err(bad_request)?
        .ok_or_else(|| bad_request("Supply a relative file path."))?;
    let (clean_rel, segments) = validate_relative_work_path(&raw_path).map_err(bad_request)?;
    let overwrite = query_param(request.uri().query(), "overwrite")
        .map_err(bad_request)?
        .as_deref()
        != Some("false");

    if !is_put {
        let _guard = state.gate.lock().await;
        let s = state.clone();
        let bytes = tokio::task::spawn_blocking(move || -> Result<Vec<u8>, ApiFailure> {
            let (work, _, _) = active_work_folder(&s)?;
            let target = resolve_confined_file(&work, &segments, false)?;
            let file = File::open(&target).map_err(io_failure)?;
            let meta = file.metadata().map_err(io_failure)?;
            if !meta.is_file() {
                return Err(bad_request("Expected a regular file."));
            }
            if meta.len() > MAX_WORK_FILE as u64 {
                return Err(ApiFailure(
                    StatusCode::PAYLOAD_TOO_LARGE,
                    "Work file exceeds 64 MiB.".into(),
                ));
            }
            let mut out = Vec::with_capacity(meta.len() as usize);
            file.take(MAX_WORK_FILE as u64 + 1)
                .read_to_end(&mut out)
                .map_err(io_failure)?;
            if out.len() > MAX_WORK_FILE {
                return Err(ApiFailure(
                    StatusCode::PAYLOAD_TOO_LARGE,
                    "Work file exceeds 64 MiB.".into(),
                ));
            }
            Ok(out)
        })
        .await
        .map_err(|err| ApiFailure(StatusCode::INTERNAL_SERVER_ERROR, err.to_string()))??;

        let response = Response::builder()
            .status(StatusCode::OK)
            .header(header::CONTENT_TYPE, "application/octet-stream")
            .header(header::CONTENT_LENGTH, bytes.len())
            .header(header::CACHE_CONTROL, "no-store")
            .body(Body::from(bytes))
            .map_err(|err| ApiFailure(StatusCode::INTERNAL_SERVER_ERROR, err.to_string()))?;
        return Ok(response);
    }

    let _permit = state
        .readers
        .try_acquire()
        .map_err(|_| ApiFailure(StatusCode::TOO_MANY_REQUESTS, "Busy".into()))?;
    let bytes = timeout(
        Duration::from_secs(30),
        to_bytes(request.into_body(), MAX_WORK_FILE),
    )
    .await
    .map_err(|_| ApiFailure(StatusCode::REQUEST_TIMEOUT, "Upload timed out".into()))?
    .map_err(|_| ApiFailure(StatusCode::PAYLOAD_TOO_LARGE, "Work file exceeds 64 MiB.".into()))?;

    let _guard = state.gate.lock().await;
    let s = state.clone();
    let payload = tokio::task::spawn_blocking(move || -> Result<Value, ApiFailure> {
        let (work, _, info) = active_work_folder(&s)?;
        let target = resolve_confined_file(&work, &segments, true)?;
        if !overwrite && target.exists() {
            return Err(ApiFailure(
                StatusCode::CONFLICT,
                format!("{clean_rel} already exists in the MCP work folder."),
            ));
        }
        let parent = target.parent().ok_or_else(|| bad_request("Invalid file path."))?;
        let stage_path = loop {
            let candidate = parent.join(format!(
                "{TMP_PREFIX}{}-{}",
                std::process::id(),
                STAGE_NEXT.fetch_add(1, Ordering::Relaxed)
            ));
            if !candidate.exists() {
                break candidate;
            }
        };
        let guard = TempWorkFile(stage_path.clone());
        let mut out = fs::OpenOptions::new()
            .write(true)
            .create_new(true)
            .open(&stage_path)
            .map_err(io_failure)?;
        out.write_all(&bytes).map_err(io_failure)?;
        out.sync_all().map_err(io_failure)?;
        drop(out);
        if !overwrite && target.exists() {
            return Err(ApiFailure(
                StatusCode::CONFLICT,
                format!("{clean_rel} already exists in the MCP work folder."),
            ));
        }
        fs::rename(&stage_path, &target).map_err(io_failure)?;
        std::mem::forget(guard);
        let sha256 = crate::digest_hex(&Sha256::digest(&bytes));
        Ok(json!({
            "path": clean_rel,
            "fullPath": path_string(&target),
            "workFolder": info.work_folder,
            "exportFolder": info.export_folder,
            "size": bytes.len(),
            "sha256": sha256,
        }))
    })
    .await
    .map_err(|err| ApiFailure(StatusCode::INTERNAL_SERVER_ERROR, err.to_string()))??;
    Ok(Json(payload).into_response())
}

pub fn serve(
    routes: Router,
    app: AppHandle,
    origin: &str,
    settings_path: PathBuf,
    default_work: PathBuf,
) -> Router {
    let picker_app = app.clone();
    let picker: PickerFn = Arc::new(move |start_dir: PathBuf| {
        let handle = picker_app.clone();
        Box::pin(async move {
            let (tx, rx) = oneshot::channel();
            let main_handle = handle.clone();
            handle
                .run_on_main_thread(move || {
                    let mut dialog = AsyncFileDialog::new()
                        .set_title("Choose MCP Work Folder")
                        .set_can_create_directories(true);
                    if start_dir.is_dir() {
                        dialog = dialog.set_directory(&start_dir);
                    }
                    if let Some(window) = main_handle.get_webview_window("main") {
                        dialog = dialog.set_parent(&window);
                    }
                    let fut = dialog.pick_folder();
                    tauri::async_runtime::spawn(async move {
                        let _ = tx.send(fut.await.map(|f| f.path().to_path_buf()));
                    });
                })
                .map_err(|err| err.to_string())?;
            Ok(rx.await.unwrap_or(None))
        })
    });
    let opener: OpenerFn = Arc::new(|dir: PathBuf| {
        open::that_detached(dir).map_err(|err| format!("Could not open folder: {err}"))
    });
    serve_with(routes, origin, settings_path, default_work, picker, opener)
}

fn serve_with(
    routes: Router,
    origin: &str,
    settings_path: PathBuf,
    default_work: PathBuf,
    picker: PickerFn,
    opener: OpenerFn,
) -> Router {
    let state = WorkState {
        origin: origin.to_owned(),
        authority: origin.trim_start_matches("http://").to_owned(),
        settings_path,
        default_work,
        gate: Arc::new(Mutex::new(())),
        readers: Arc::new(Semaphore::new(4)),
        picker,
        opener,
    };
    routes.merge(
        Router::new()
            .route(
                "/__desktop_editor/work-folder",
                get(handle_work_folder).put(handle_work_folder),
            )
            .route(
                "/__desktop_editor/work-folder/pick",
                post(handle_pick_work_folder),
            )
            .route(
                "/__desktop_editor/work-folder/open",
                post(handle_open_work_folder),
            )
            .route("/__desktop_editor/work-files", get(handle_list_work_files))
            .route(
                "/__desktop_editor/work-file",
                get(handle_work_file).put(handle_work_file),
            )
            .with_state(state),
    )
}

#[cfg(test)]
mod tests {
    use super::*;
    use std::sync::Mutex as StdMutex;
    use tower::ServiceExt;

    const LOCAL: &str = "http://127.0.0.1:47551";

    fn build_request(method: Method, uri: &str, body: Body, write: bool) -> Request {
        let mut builder = Request::builder()
            .method(method)
            .uri(uri)
            .header(header::HOST, "127.0.0.1:47551")
            .header("x-reframed-editor", "1")
            .header("sec-fetch-site", "same-origin");
        if write {
            builder = builder.header(header::ORIGIN, LOCAL);
        }
        builder.body(body).unwrap()
    }

    #[tokio::test]
    async fn work_folder_defaults_to_install_mcp_creates_exports_and_persists_overrides() {
        let temp = tempfile::tempdir().unwrap();
        let install_dir = temp.path().join("install");
        let fallback_dir = temp.path().join("local-data");
        fs::create_dir_all(&install_dir).unwrap();
        let default_work = resolve_default_work_folder(&install_dir, &fallback_dir).unwrap();
        assert_eq!(default_work, install_dir.join("mcp"));
        assert!(default_work.join("exports").is_dir());

        let picked_dir = temp.path().join("custom-mcp-work");
        let picked_clone = picked_dir.clone();
        let opened = Arc::new(StdMutex::new(Vec::<PathBuf>::new()));
        let opened_clone = opened.clone();
        let settings_path = temp.path().join("config").join("mcp-settings.json");

        let router = serve_with(
            Router::new(),
            LOCAL,
            settings_path.clone(),
            default_work.clone(),
            Arc::new(move |_start| {
                let next = picked_clone.clone();
                Box::pin(async move { Ok(Some(next)) })
            }),
            Arc::new(move |dir| {
                opened_clone.lock().unwrap().push(dir);
                Ok(())
            }),
        );

        // Unauthorized without x-reframed-editor header.
        let unauth = Request::builder()
            .method(Method::GET)
            .uri("/__desktop_editor/work-folder")
            .header(header::HOST, "127.0.0.1:47551")
            .body(Body::empty())
            .unwrap();
        assert_eq!(
            router.clone().oneshot(unauth).await.unwrap().status(),
            StatusCode::FORBIDDEN
        );

        // Initial GET returns default `<install>/mcp` and `<install>/mcp/exports`.
        let res = router
            .clone()
            .oneshot(build_request(
                Method::GET,
                "/__desktop_editor/work-folder",
                Body::empty(),
                false,
            ))
            .await
            .unwrap();
        assert_eq!(res.status(), StatusCode::OK);
        let initial: Value =
            serde_json::from_slice(&to_bytes(res.into_body(), 4096).await.unwrap()).unwrap();
        assert_eq!(initial["isDefault"], true);
        assert_eq!(initial["workFolder"], path_string(&default_work));
        assert_eq!(
            initial["exportFolder"],
            path_string(&default_work.join("exports"))
        );

        // Pick switches to custom folder and automatically creates `exports/` inside it.
        let pick_res = router
            .clone()
            .oneshot(build_request(
                Method::POST,
                "/__desktop_editor/work-folder/pick",
                Body::empty(),
                true,
            ))
            .await
            .unwrap();
        assert_eq!(pick_res.status(), StatusCode::OK);
        let picked: Value =
            serde_json::from_slice(&to_bytes(pick_res.into_body(), 4096).await.unwrap()).unwrap();
        assert_eq!(picked["picked"], true);
        assert_eq!(picked["isDefault"], false);
        assert_eq!(picked["workFolder"], path_string(&picked_dir));
        assert!(picked_dir.join("exports").is_dir());

        // Write a file into `exports/bundle.zip` and a texture into `coat.png`, then list and read them.
        let put_req = build_request(
            Method::PUT,
            "/__desktop_editor/work-file?path=exports%2FMittens-reframed.zip",
            Body::from(vec![0x50, 0x4b, 0x03, 0x04]),
            true,
        );
        let put_res = router.clone().oneshot(put_req).await.unwrap();
        assert_eq!(put_res.status(), StatusCode::OK);
        assert!(picked_dir.join("exports").join("Mittens-reframed.zip").is_file());

        let list_res = router
            .clone()
            .oneshot(build_request(
                Method::GET,
                "/__desktop_editor/work-files",
                Body::empty(),
                false,
            ))
            .await
            .unwrap();
        assert_eq!(list_res.status(), StatusCode::OK);
        let listed: Value =
            serde_json::from_slice(&to_bytes(list_res.into_body(), 8192).await.unwrap()).unwrap();
        assert_eq!(listed["files"][0]["path"], "exports/Mittens-reframed.zip");
        assert_eq!(listed["files"][0]["inExports"], true);
        assert_eq!(listed["files"][0]["size"], 4);

        let get_res = router
            .clone()
            .oneshot(build_request(
                Method::GET,
                "/__desktop_editor/work-file?path=exports/Mittens-reframed.zip",
                Body::empty(),
                false,
            ))
            .await
            .unwrap();
        assert_eq!(get_res.status(), StatusCode::OK);
        assert_eq!(
            to_bytes(get_res.into_body(), 1024).await.unwrap().as_ref(),
            &[0x50, 0x4b, 0x03, 0x04]
        );

        // Open exports folder.
        let open_req = Request::builder()
            .method(Method::POST)
            .uri("/__desktop_editor/work-folder/open")
            .header(header::HOST, "127.0.0.1:47551")
            .header(header::ORIGIN, LOCAL)
            .header(header::CONTENT_TYPE, "application/json")
            .header("x-reframed-editor", "1")
            .body(Body::from(r#"{"target":"exports"}"#))
            .unwrap();
        assert_eq!(router.clone().oneshot(open_req).await.unwrap().status(), StatusCode::OK);
        assert_eq!(*opened.lock().unwrap(), vec![picked_dir.join("exports")]);

        // Traversal, absolute paths, hidden dotfiles and reserved device names are rejected.
        for bad in [
            "../secret.txt",
            "exports/../../secret.txt",
            "/etc/passwd",
            "C:/Windows/win.ini",
            ".hidden",
            "exports/.env",
            "CON.txt",
            "trailing. ",
        ] {
            let encoded = bad.replace(' ', "%20");
            let req = build_request(
                Method::PUT,
                &format!("/__desktop_editor/work-file?path={encoded}"),
                Body::from("x"),
                true,
            );
            assert_eq!(
                router.clone().oneshot(req).await.unwrap().status(),
                StatusCode::BAD_REQUEST,
                "{bad}"
            );
        }

        // Reset restores the default `<install>/mcp` folder.
        let reset_req = Request::builder()
            .method(Method::PUT)
            .uri("/__desktop_editor/work-folder")
            .header(header::HOST, "127.0.0.1:47551")
            .header(header::ORIGIN, LOCAL)
            .header(header::CONTENT_TYPE, "application/json")
            .header("x-reframed-editor", "1")
            .body(Body::from(r#"{"reset":true}"#))
            .unwrap();
        let reset_res = router.oneshot(reset_req).await.unwrap();
        assert_eq!(reset_res.status(), StatusCode::OK);
        let after_reset: Value =
            serde_json::from_slice(&to_bytes(reset_res.into_body(), 4096).await.unwrap()).unwrap();
        assert_eq!(after_reset["isDefault"], true);
        assert_eq!(after_reset["workFolder"], path_string(&default_work));
    }
}
