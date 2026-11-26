#![cfg_attr(all(not(debug_assertions), target_os = "windows"), windows_subsystem = "windows")]

use axum::{
    body::Body,
    extract::Request,
    http::{header, HeaderValue, StatusCode},
    middleware::{self, Next},
    response::{IntoResponse, Redirect, Response},
    routing::get,
    Router,
};
use std::{io, net::{Ipv4Addr, TcpListener}, time::Duration};
use tauri::{Manager, WebviewUrl, WebviewWindowBuilder};
use tower_http::services::ServeDir;

fn server_headers(response: &mut Response, path: &str) {
    let headers = response.headers_mut();
    headers.insert("cross-origin-opener-policy", HeaderValue::from_static("same-origin"));
    headers.insert("cross-origin-embedder-policy", HeaderValue::from_static("require-corp"));
    headers.insert("cross-origin-resource-policy", HeaderValue::from_static("same-origin"));
    headers.insert("x-content-type-options", HeaderValue::from_static("nosniff"));
    headers.insert(header::CACHE_CONTROL, HeaderValue::from_static("no-cache"));
    let content_type = match path {
        "/api/health" | "/api/runtime-config" | "/api/native-help" |
        "/api/voice-engine" | "/api/voice-vocabulary" | "/api/rehoming/pets" => "application/json",
        p if p.ends_with(".wasm") => "application/wasm",
        p if p.ends_with(".js") || p.ends_with(".mjs") => "text/javascript",
        p if p.ends_with(".jxl") => "image/jxl",
        _ => return,
    };
    headers.insert(header::CONTENT_TYPE, HeaderValue::from_static(content_type));
}

fn main() {
    let smoke = std::env::args().any(|arg| arg == "--smoke-test");
    tauri::Builder::default().setup(move |app| {
        let (port, entry) = match app.config().identifier.as_str() {
            "org.reframed.petz" => (47551, "/petz/"),
            "org.reframed.oddballz" => (47552, "/oddballz/"),
            other => return Err(io::Error::other(format!("Unknown game identifier {other}")).into()),
        };
        let root = app.path().resource_dir()?.join("payload");
        if !root.join(entry.trim_matches('/')).join("index.html").is_file() {
            return Err(io::Error::new(io::ErrorKind::NotFound, format!("Missing bundled page {entry}")).into());
        }
        // The port is part of the IndexedDB origin. Bind it before opening the webview.
        let listener = TcpListener::bind((Ipv4Addr::LOCALHOST, port))?;
        listener.set_nonblocking(true)?;
        let authority = listener.local_addr()?.to_string();
        let origin = format!("http://{authority}");
        let redirect = move || async move { Redirect::temporary(entry) };
        let service = Router::new()
            .route("/", get(redirect))
            .route("/games/", get(redirect))
            .fallback_service(ServeDir::new(root))
            .layer(middleware::from_fn(move |request: Request<Body>, next: Next| {
                let valid_host = request.headers().get(header::HOST)
                    .and_then(|value| value.to_str().ok()) == Some(authority.as_str());
                async move {
                    if !valid_host { return StatusCode::BAD_REQUEST.into_response(); }
                    let path = request.uri().path().to_owned();
                    let mut response = next.run(request).await;
                    server_headers(&mut response, &path);
                    response
                }
            }));
        let server_app = app.handle().clone();
        tauri::async_runtime::spawn(async move {
            let result = match tokio::net::TcpListener::from_std(listener) {
                Ok(listener) => axum::serve(listener, service).await,
                Err(error) => Err(error),
            };
            if let Err(error) = result {
                eprintln!("Game files could not be served: {error}");
                server_app.exit(1);
            }
        });
        let nav_app = app.handle().clone();
        let url = origin.parse()?;
        let mut window = WebviewWindowBuilder::new(app, "main", WebviewUrl::External(url))
            .title(app.config().product_name.as_deref().unwrap_or("Reframed"))
            .inner_size(1280.0, 800.0)
            .incognito(smoke)
            .on_navigation(move |url| {
                if url.scheme() != "http" || url.host_str() != Some("127.0.0.1") || url.port() != Some(port) {
                    return false;
                }
                if smoke && url.path() == "/__desktop_smoke" {
                    let success = url.query() == Some("pass");
                    if !success { eprintln!("Packaged game smoke check failed: {}", url.query().unwrap_or_default()); }
                    nav_app.exit(if success { 0 } else { 1 });
                    return false;
                }
                true
            });
        if smoke {
            window = window.initialization_script(include_str!("smoke.js"));
            let timeout_app = app.handle().clone();
            tauri::async_runtime::spawn(async move {
                tokio::time::sleep(Duration::from_secs(120)).await;
                eprintln!("Packaged game smoke check timed out");
                timeout_app.exit(1);
            });
        }
        window.build()?;
        Ok(())
    }).run(tauri::generate_context!()).expect("Unable to start game");
}
