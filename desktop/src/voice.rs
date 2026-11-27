use axum::{
    extract::{Path, Request, State}, http::{header, HeaderMap, StatusCode},
    response::{IntoResponse, Response}, routing::{get, post}, Json, Router,
};
use serde::Deserialize;
use serde_json::json;
use sha2::{Digest, Sha256};
use std::{collections::{BTreeMap, HashMap}, io, path::{Path as FsPath, PathBuf}, sync::Arc, time::Duration};
use tokio::{fs, io::{AsyncReadExt, AsyncWriteExt}, sync::Mutex};
use tower::ServiceExt;
use tower_http::services::ServeFile;

#[derive(Deserialize)]
struct File {
    path: String,
    size: u64,
    sha256: String,
    url: Option<String>,
    bundled: Option<PathBuf>,
}

#[derive(Deserialize)]
struct Catalog { engines: BTreeMap<String, Vec<File>> }

struct Packages {
    catalog: Catalog,
    directory: PathBuf,
    payload: PathBuf,
    origin: String,
    client: reqwest::Client,
    changes: Mutex<()>,
}

type Shared = Arc<Packages>;
type Failure = (StatusCode, Json<serde_json::Value>);

fn failure(status: StatusCode, code: &str, detail: &str) -> Failure {
    (status, Json(json!({"error": code, "detail": detail})))
}

fn storage(error: io::Error) -> Failure {
    eprintln!("Voice package storage: {error}");
    failure(StatusCode::INTERNAL_SERVER_ERROR, "storage", "")
}

impl File {
    async fn verified(&self, directory: &FsPath) -> io::Result<bool> {
        let mut file = match fs::File::open(directory.join(&self.sha256)).await {
            Ok(file) => file,
            Err(error) if error.kind() == io::ErrorKind::NotFound => return Ok(false),
            Err(error) => return Err(error),
        };
        if file.metadata().await?.len() != self.size { return Ok(false); }
        let mut hash = Sha256::new();
        let mut buffer = vec![0; 64 * 1024];
        loop {
            let count = file.read(&mut buffer).await?;
            if count == 0 { break; }
            hash.update(&buffer[..count]);
        }
        Ok(crate::digest_hex(&hash.finalize()) == self.sha256)
    }

    async fn install(&self, packages: &Packages) -> Result<(), Failure> {
        if self.verified(&packages.directory).await.map_err(storage)? { return Ok(()); }
        let destination = packages.directory.join(&self.sha256);
        let temporary = packages.directory.join(format!("{}.part", self.sha256));
        let unavailable = |_| failure(StatusCode::BAD_GATEWAY, "download", &self.path);
        let mismatch = || failure(StatusCode::BAD_GATEWAY, "mismatch", &self.path);
        let result = async {
            let mut out = fs::File::create(&temporary).await.map_err(storage)?;
            let mut hash = Sha256::new();
            let mut received = 0u64;
            if let Some(path) = &self.bundled {
                let mut source = fs::File::open(packages.payload.join(path)).await.map_err(storage)?;
                let mut buffer = vec![0; 64 * 1024];
                loop {
                    let count = source.read(&mut buffer).await.map_err(storage)?;
                    if count == 0 { break; }
                    received += count as u64;
                    if received > self.size { return Err(mismatch()); }
                    hash.update(&buffer[..count]);
                    out.write_all(&buffer[..count]).await.map_err(storage)?;
                }
            } else {
                let mut response = packages.client.get(self.url.as_deref().expect("validated URL"))
                    .send().await.map_err(unavailable)?.error_for_status().map_err(unavailable)?;
                while let Some(chunk) = response.chunk().await.map_err(unavailable)? {
                    received += chunk.len() as u64;
                    if received > self.size { return Err(mismatch()); }
                    hash.update(&chunk);
                    out.write_all(&chunk).await.map_err(storage)?;
                }
            }
            if received != self.size || crate::digest_hex(&hash.finalize()) != self.sha256 {
                return Err(mismatch());
            }
            out.flush().await.map_err(storage)?;
            drop(out);
            fs::rename(&temporary, &destination).await.map_err(storage)?;
            Ok(())
        }.await;
        if result.is_err() { let _ = fs::remove_file(&temporary).await; }
        result
    }
}

fn same_origin(packages: &Packages, headers: &HeaderMap) -> Result<(), Failure> {
    if headers.get(header::ORIGIN).and_then(|v| v.to_str().ok()) != Some(packages.origin.as_str()) {
        return Err(failure(StatusCode::FORBIDDEN, "origin", ""));
    }
    Ok(())
}

async fn install(State(packages): State<Shared>, Path(engine): Path<String>, headers: HeaderMap)
    -> Result<Json<serde_json::Value>, Failure>
{
    same_origin(&packages, &headers)?;
    let files = packages.catalog.engines.get(&engine)
        .ok_or_else(|| failure(StatusCode::NOT_FOUND, "engine", &engine))?;
    let _guard = packages.changes.lock().await;
    fs::create_dir_all(&packages.directory).await.map_err(storage)?;
    for file in files { file.install(&packages).await?; }
    Ok(Json(json!({"installed": true})))
}

async fn status(State(packages): State<Shared>) -> Result<Json<serde_json::Value>, Failure> {
    let _guard = packages.changes.lock().await;
    let mut engines = BTreeMap::new();
    let mut verified = HashMap::new();
    let mut bytes = 0;
    let mut count = 0;
    for (name, files) in &packages.catalog.engines {
        let mut complete = true;
        for file in files {
            let present = if let Some(&known) = verified.get(&file.sha256) { known } else {
                let present = file.verified(&packages.directory).await.map_err(storage)?;
                if present { bytes += file.size; count += 1; }
                verified.insert(&file.sha256, present);
                present
            };
            complete &= present;
        }
        engines.insert(name, json!({"installed":complete}));
    }
    Ok(Json(json!({"engines":engines, "files":count, "bytes":bytes})))
}

async fn remove(State(packages): State<Shared>, headers: HeaderMap) -> Result<StatusCode, Failure> {
    same_origin(&packages, &headers)?;
    let _guard = packages.changes.lock().await;
    match fs::remove_dir_all(&packages.directory).await {
        Ok(()) => Ok(StatusCode::NO_CONTENT),
        Err(error) if error.kind() == io::ErrorKind::NotFound => Ok(StatusCode::NO_CONTENT),
        Err(error) => Err(storage(error)),
    }
}

async fn serve_file(State(packages): State<Shared>, Path(path): Path<String>, request: Request)
    -> Result<Response, Failure>
{
    let file = packages.catalog.engines.values().flatten().find(|f| f.path == path)
        .ok_or_else(|| failure(StatusCode::NOT_FOUND, "file", &path))?;
    if !file.verified(&packages.directory).await.map_err(storage)? {
        return Err(failure(StatusCode::NOT_FOUND, "file", &path));
    }
    let response = ServeFile::new(packages.directory.join(&file.sha256)).oneshot(request).await;
    Ok(response.unwrap_or_else(|never| match never {}).into_response())
}

pub fn serve(router: Router, payload: &FsPath, directory: PathBuf, origin: &str) -> io::Result<Router> {
    let catalog: Catalog = serde_json::from_reader(std::fs::File::open(payload.join("voice-packages.json"))?)
        .map_err(io::Error::other)?;
    for (engine, files) in &catalog.engines {
        if !matches!(engine.as_str(), "vosk" | "moonshine") || files.is_empty() ||
            files.iter().any(|f| f.sha256.len() != 64 || !f.sha256.bytes().all(|c| c.is_ascii_hexdigit() && !c.is_ascii_uppercase()) ||
                f.size == 0 || f.size > 256 * 1024 * 1024 || match (&f.url, &f.bundled) {
                    (Some(url), None) => !url.starts_with("https://"),
                    (None, Some(path)) => path.as_os_str().is_empty() ||
                        !path.components().all(|part| matches!(part, std::path::Component::Normal(_))),
                    _ => true,
                }) {
            return Err(io::Error::new(io::ErrorKind::InvalidData, "Invalid desktop voice package catalog"));
        }
    }
    let state = Arc::new(Packages {
        catalog, directory, payload: payload.to_owned(), origin: origin.to_owned(), changes: Mutex::new(()),
        client: reqwest::Client::builder().https_only(true).timeout(Duration::from_secs(600))
            .build().map_err(io::Error::other)?,
    });
    Ok(router.merge(Router::new()
        .route("/__desktop/voice", get(status).delete(remove))
        .route("/__desktop/voice/{engine}", post(install))
        .route("/voice/{*path}", get(serve_file)).with_state(state)))
}

#[cfg(test)]
mod tests {
    use super::*;
    use axum::body::{to_bytes, Body};

    #[test]
    fn voice_install_rejects_corruption_and_reuses_verified_offline_files() {
        tauri::async_runtime::block_on(async {
            let temp = tempfile::tempdir().unwrap();
            let digest = crate::digest_hex(&Sha256::digest(b"model"));
            let row = json!({"path":"model/test.bin","bundled":"bootstrap","size":5,"sha256":digest});
            std::fs::write(temp.path().join("voice-packages.json"), json!({"engines":{"vosk":[row]}}).to_string()).unwrap();
            let cache = temp.path().join("cache");
            let source = temp.path().join("bootstrap");
            let origin = "http://127.0.0.1:47551";
            let router = serve(Router::new(), temp.path(), cache.clone(), origin).unwrap();
            let call = |method, path, site| {
                let request = axum::http::Request::builder().method(method).uri(path)
                    .header(header::ORIGIN, site).body(Body::empty()).unwrap();
                router.clone().oneshot(request)
            };
            let install = "/__desktop/voice/vosk";
            assert_eq!(call("POST", install, "https://other.example").await.unwrap().status(), StatusCode::FORBIDDEN);
            std::fs::write(&source, b"other").unwrap();
            assert_eq!(call("POST", install, origin).await.unwrap().status(), StatusCode::BAD_GATEWAY);
            assert!(!cache.join(&digest).exists());
            std::fs::write(&source, b"model").unwrap();
            assert_eq!(call("POST", install, origin).await.unwrap().status(), StatusCode::OK);
            std::fs::remove_file(&source).unwrap();
            assert_eq!(call("POST", install, origin).await.unwrap().status(), StatusCode::OK);
            let response = call("GET", "/voice/model/test.bin", origin).await.unwrap();
            assert_eq!(to_bytes(response.into_body(), 5).await.unwrap().as_ref(), b"model");
            std::fs::write(cache.join(&digest), b"other").unwrap();
            assert_eq!(call("GET", "/voice/model/test.bin", origin).await.unwrap().status(), StatusCode::NOT_FOUND);
            assert_eq!(call("DELETE", "/__desktop/voice", origin).await.unwrap().status(), StatusCode::NO_CONTENT);
            assert!(!cache.exists());
        });
    }
}
