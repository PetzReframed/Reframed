use axum::{
    extract::{DefaultBodyLimit, State},
    http::{header, HeaderMap, StatusCode},
    routing::get,
    Json, Router,
};
use reqwest::Url;
use serde::{Deserialize, Serialize};
use std::{io, path::{Path, PathBuf}, sync::Arc};
use tokio::sync::Mutex;

pub const DEFAULT_SERVER: &str = "https://github.com/PetzReframed/Reframed/releases/latest/download";

#[derive(Clone, Serialize, Deserialize, PartialEq, Debug)]
#[serde(rename_all = "camelCase", deny_unknown_fields)]
pub struct Preferences {
    pub auto_update: bool,
    pub server: String,
}

impl Default for Preferences {
    fn default() -> Self {
        Self { auto_update: true, server: DEFAULT_SERVER.to_owned() }
    }
}

impl Preferences {
    fn normalize(mut self) -> io::Result<Self> {
        let server = self.server.trim();
        if server.is_empty() {
            self.server = DEFAULT_SERVER.to_owned();
        } else {
            let url = Url::parse(server).map_err(io::Error::other)?;
            if url.scheme() != "https" || !url.has_host() || !url.username().is_empty() ||
                url.password().is_some() || url.query().is_some() || url.fragment().is_some() {
                return Err(io::Error::other("Use an HTTPS server URL without credentials, query or fragment"));
            }
            self.server = url.as_str().trim_end_matches('/').to_owned();
        }
        Ok(self)
    }
}

pub async fn read(path: &Path) -> io::Result<Preferences> {
    match tokio::fs::read(path).await {
        Ok(bytes) => serde_json::from_slice::<Preferences>(&bytes).map_err(io::Error::other)?.normalize(),
        Err(error) if error.kind() == io::ErrorKind::NotFound => Ok(Preferences::default()),
        Err(error) => Err(error),
    }
}

#[derive(Clone)]
struct SettingsState { path: PathBuf, origin: String, writes: Arc<Mutex<()>> }
type ApiError = (StatusCode, &'static str);

fn authorized(headers: &HeaderMap, origin: &str, write: bool) -> bool {
    let all_origins = headers.get_all(header::ORIGIN);
    let mut origins = all_origins.iter();
    let origin_matches = match origins.next() {
        Some(value) => value.as_bytes() == origin.as_bytes() && origins.next().is_none(),
        None => !write,
    };
    origin_matches && headers.get("x-reframed-update-settings").is_some_and(|value| value.as_bytes() == b"1")
        && headers.get_all("sec-fetch-site").iter().all(|value| value.as_bytes() == b"same-origin")
}

async fn load(State(state): State<SettingsState>, headers: HeaderMap) -> Result<Json<Preferences>, ApiError> {
    if !authorized(&headers, &state.origin, false) { return Err((StatusCode::FORBIDDEN, "Use the game page")); }
    read(&state.path).await.map(Json).map_err(|_| (StatusCode::INTERNAL_SERVER_ERROR, "Cannot read update settings"))
}

async fn save(State(state): State<SettingsState>, headers: HeaderMap, Json(input): Json<Preferences>) -> Result<Json<Preferences>, ApiError> {
    if !authorized(&headers, &state.origin, true) { return Err((StatusCode::FORBIDDEN, "Use the game page")); }
    let value = input.normalize().map_err(|_| (StatusCode::BAD_REQUEST, "Invalid update server URL"))?;
    let _guard = state.writes.lock().await;
    let error = || (StatusCode::INTERNAL_SERVER_ERROR, "Cannot save update settings");
    tokio::fs::create_dir_all(state.path.parent().ok_or_else(error)?).await.map_err(|_| error())?;
    let tmp = state.path.with_extension("tmp");
    tokio::fs::write(&tmp, serde_json::to_vec(&value).map_err(|_| error())?).await.map_err(|_| error())?;
    tokio::fs::rename(tmp, state.path).await.map_err(|_| error())?;
    Ok(Json(value))
}

pub fn serve(routes: Router, path: PathBuf, origin: &str) -> Router {
    let state = SettingsState { path, origin: origin.to_owned(), writes: Arc::new(Mutex::new(())) };
    routes.merge(Router::new().route("/__desktop/update-settings", get(load).put(save))
        .layer(DefaultBodyLimit::max(4096)).with_state(state))
}

#[cfg(test)]
mod tests {
    use super::*;
    #[tokio::test]
    async fn desktop_update_settings_persist_disable_and_empty_server_resets() {
        let dir = tempfile::tempdir().unwrap();
        let path = dir.path().join("settings.json");
        let state = SettingsState { path: path.clone(), origin: "http://127.0.0.1:47551".to_owned(), writes: Arc::new(Mutex::new(())) };
        assert_eq!(read(&path).await.unwrap(), Preferences::default());
        let mut headers = HeaderMap::new();
        headers.insert("x-reframed-update-settings", "1".parse().unwrap());
        assert!(!authorized(&headers, &state.origin, true));
        headers.insert(header::ORIGIN, state.origin.parse().unwrap());
        for (server, expected) in [("https://mirror.example/games/", "https://mirror.example/games"), ("", DEFAULT_SERVER)] {
            let input = Preferences { auto_update: false, server: server.to_owned() };
            save(State(state.clone()), headers.clone(), Json(input)).await.unwrap();
            assert_eq!(read(&path).await.unwrap(), Preferences { auto_update: false, server: expected.to_owned() });
        }
        for server in ["http://mirror.example", "file:///tmp", "https://name:secret@example.org", "https://mirror.example/?token=x"] {
            assert!(Preferences { auto_update: true, server: server.to_owned() }.normalize().is_err());
        }
    }
}
