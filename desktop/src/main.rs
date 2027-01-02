#![cfg_attr(all(not(debug_assertions), target_os = "windows"), windows_subsystem = "windows")]
mod updates;
mod asset_editor;
mod image_maker;
mod mcp_work_folder;
mod dialog;
mod update_settings;
mod resources;
mod rehoming;
mod reports;
mod voice;
#[cfg(windows)]
mod background;
mod desktop_fullscreen;
#[cfg(target_os = "macos")]
mod macos_overlay_smoke;
#[cfg(any(target_os = "macos", target_os = "linux", windows))]
mod desktop_input;
#[cfg(windows)]
mod screensaver;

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

fn digest_hex(digest: &[u8]) -> String {
    use std::fmt::Write;
    let mut text = String::with_capacity(digest.len() * 2);
    for byte in digest {
        write!(text, "{byte:02x}").expect("writing to String cannot fail");
    }
    text
}

fn game_identity(identifier: &str) -> Option<(u16, &'static str, &'static str, &'static str)> {
    match identifier {
        "org.reframed.petz" => Some((47551, "/petz/", "petz", "Petz-Reframed")),
        "org.reframed.oddballz" => Some((47552, "/oddballz/", "oddballz", "Oddballz-Reframed")),
        "org.reframed.babyz" => Some((47553, "/babyz/", "babyz", "Babyz-Reframed")),
        "org.reframed.image-maker" => Some((47554, "/tools/image-maker/", "image-maker", "Image-Maker-Reframed")),
        _ => None,
    }
}

#[test]
fn digest_hex_preserves_leading_zeroes_and_lowercase() {
    assert_eq!(digest_hex(&[0, 10, 16, 255]), "000a10ff");
}

#[test]
fn game_identity_maps_each_desktop_bundle_to_its_origin_port_and_label() {
    assert_eq!(game_identity("org.reframed.petz"), Some((47551, "/petz/", "petz", "Petz-Reframed")));
    assert_eq!(game_identity("org.reframed.oddballz"), Some((47552, "/oddballz/", "oddballz", "Oddballz-Reframed")));
    assert_eq!(game_identity("org.reframed.babyz"), Some((47553, "/babyz/", "babyz", "Babyz-Reframed")));
    assert_eq!(game_identity("org.reframed.image-maker"), Some((47554, "/tools/image-maker/", "image-maker", "Image-Maker-Reframed")));
    assert_eq!(game_identity("org.reframed.other"), None);
}

#[test]
fn server_headers_set_json_module_and_flac_content_types() {
    for (path, expected) in [
        ("/content/ui-en.json", "application/json"),
        ("/babyz/assets/song.flac", "audio/flac"),
        ("/shared/browser-babyz-desktop.js", "text/javascript"),
        ("/babyz/assets/storage.mjs", "text/javascript"),
    ] {
        let mut response = Response::new(Body::empty());
        server_headers(&mut response, path);
        assert_eq!(response.headers().get(header::CONTENT_TYPE).unwrap(), expected, "{path}");
    }
}

fn same_origin_blob_url(uri: &str, origin: &str) -> bool {
    uri.strip_prefix("blob:")
        .and_then(|rest| rest.strip_prefix(origin))
        .is_some_and(|tail| tail.starts_with('/'))
}

fn allow_webview_download(uri: &str, origin: &str) -> bool {
    same_origin_blob_url(uri, origin)
        || uri
            .strip_prefix(origin)
            .is_some_and(|tail| tail.starts_with('/'))
}

#[test]
fn webview_download_filter_allows_same_origin_http_and_blob_urls_only() {
    let origin = "http://127.0.0.1:47551";
    assert!(same_origin_blob_url("blob:http://127.0.0.1:47551/3f2a-99", origin));
    assert!(!same_origin_blob_url("blob:http://127.0.0.1:475510/3f2a-99", origin));
    assert!(!same_origin_blob_url("blob:https://example.org/3f2a-99", origin));
    assert!(allow_webview_download("blob:http://127.0.0.1:47551/3f2a-99", origin));
    assert!(allow_webview_download("http://127.0.0.1:47551/export.zip", origin));
    assert!(!allow_webview_download("http://127.0.0.1:47552/export.zip", origin));
    assert!(!allow_webview_download("https://example.org/export.zip", origin));
}

fn server_headers(response: &mut Response, path: &str) {
    let headers = response.headers_mut();
    headers.insert("cross-origin-opener-policy", HeaderValue::from_static("same-origin"));
    headers.insert("cross-origin-embedder-policy", HeaderValue::from_static("require-corp"));
    headers.insert("cross-origin-resource-policy", HeaderValue::from_static("same-origin"));
    headers.insert("x-content-type-options", HeaderValue::from_static("nosniff"));
    let private = path.starts_with("/__desktop_editor/") || path.starts_with("/__desktop/batch-pose/")
        || path.starts_with("/__desktop/image-maker/") || path.starts_with("/api/rehoming/")
        || path == "/__desktop/rehoming/origin" || path == "/api/crash-reports"
        || path == "/__desktop/reports/origin" || path == "/__desktop/dialog";
    headers.insert(header::CACHE_CONTROL, HeaderValue::from_static(if private { "no-store" } else { "no-cache" }));
    let content_type = match path {
        "/api/health" | "/api/runtime-config" | "/api/native-help" |
        "/api/voice-engine" | "/api/voice-vocabulary" | "/api/rehoming/pets" => "application/json",
        p if p.ends_with(".json") => "application/json",
        p if p.ends_with(".wasm") => "application/wasm",
        p if p.ends_with(".js") || p.ends_with(".mjs") => "text/javascript",
        p if p.ends_with(".jxl") => "image/jxl",
        p if p.ends_with(".flac") => "audio/flac",
        _ => return,
    };
    headers.insert(header::CONTENT_TYPE, HeaderValue::from_static(content_type));
}

fn report_smoke_failure(message: &str) {
    eprintln!("{message}");
    // GUI-subsystem builds can start without usable standard handles on Windows.
    if let Some(path) = std::env::var_os("REFRAMED_INSTALLER_SMOKE_REPORT") {
        let _ = std::fs::write(path, message);
    }
}

fn main() {
    let overlay_smoke = cfg!(any(windows, target_os = "macos")) && std::env::args().any(|arg| arg == "--desktop-overlay-smoke");
    let saver_probe = cfg!(windows) && std::env::args().any(|arg| arg == "--desktop-saver-activation-test");
    let smoke = overlay_smoke || saver_probe || std::env::args().any(|arg| arg == "--smoke-test");
    let builder = tauri::Builder::default()
        .plugin(tauri_plugin_updater::Builder::new().build());
    builder.setup(move |app| {
        if smoke {
            if let Some(path) = std::env::args_os().skip_while(|arg| arg != "--verify-update-package").nth(1) {
                let key = std::env::args().skip_while(|arg| arg != "--verify-update-public-key").nth(1)
                    .ok_or_else(|| io::Error::other("Missing installer smoke verification key"))?;
                updates::verify_smoke_package(app.handle(), std::path::Path::new(&path), &key)
                    .map_err(|error| io::Error::other(error.to_string()))?;
            }
        }
        let (port, entry, game, label) = game_identity(app.config().identifier.as_str())
            .ok_or_else(|| io::Error::other(format!("Unknown game identifier {}", app.config().identifier)))?;
        let probe_profile = if saver_probe || (cfg!(windows) && overlay_smoke) {
            let path = std::env::var_os("WEBVIEW2_USER_DATA_FOLDER").map(std::path::PathBuf::from)
                .filter(|path| path.is_absolute());
            if game != "petz" || path.is_none() {
                return Err(io::Error::other("Saver activation test requires Petz and a temporary absolute WEBVIEW2_USER_DATA_FOLDER").into());
            }
            path
        } else { None };
        let root = app.path().resource_dir()?.join("payload");
        if !root.join(entry.trim_matches('/')).join("index.html").is_file() {
            return Err(io::Error::new(io::ErrorKind::NotFound, format!("Missing bundled page {entry}")).into());
        }
        // The port is part of the IndexedDB origin. Bind it before opening the webview.
        #[cfg(windows)]
        let saver = if game == "petz" { screensaver::mode()? } else { None };
        let listener = match TcpListener::bind((Ipv4Addr::LOCALHOST, if overlay_smoke || saver_probe { 0 } else { port })) {
            Ok(listener) => listener,
            #[cfg(windows)]
            Err(error) if game == "petz" && !smoke && error.kind() == io::ErrorKind::AddrInUse => {
                if let Some(mode) = saver {
                    screensaver::forward(app.handle(), mode)?;
                    app.handle().exit(0);
                    return Ok(());
                }
                screensaver::take_over_listener(app.handle(), port)?
            }
            Err(error) => return Err(error.into()),
        };
        listener.set_nonblocking(true)?;
        let port = listener.local_addr()?.port();
        let authority = listener.local_addr()?.to_string();
        let origin = format!("http://{authority}");
        let redirect = move || async move { Redirect::temporary(entry) };
        let smoke_exit_ready = std::sync::Arc::new(std::sync::atomic::AtomicBool::new(false));
        let mut routes = Router::new();
        if overlay_smoke {
            routes = routes.route("/__desktop_overlay/browser-desktop-scene.js", get(|| async {
                ([(header::CONTENT_TYPE, "text/javascript")], include_str!("../../web/petz/browser-desktop-scene.js"))
            })).route("/__desktop_overlay/browser-desktop-input-region.js", get(|| async {
                ([(header::CONTENT_TYPE, "text/javascript")], include_str!("../../web/petz/browser-desktop-input-region.js"))
            })).route("/__desktop_overlay/browser-desktop-pixels.js", get(|| async {
                ([(header::CONTENT_TYPE, "text/javascript")], include_str!("../../web/petz/browser-desktop-pixels.js"))
            })).route("/__desktop_overlay/browser-name-tags.js", get(|| async {
                ([(header::CONTENT_TYPE, "text/javascript")], include_str!("../../web/shared/browser-name-tags.js"))
            })).route("/__desktop_overlay_smoke", get(|| async {
                axum::response::Html(include_str!("overlay-smoke.html"))
            }));
        } else if smoke && !saver_probe {
            let ready = smoke_exit_ready.clone();
            #[cfg(windows)]
            let smoke_app = app.handle().clone();
            routes = routes.route("/__desktop_smoke/ready", axum::routing::post(move || async move {
                #[cfg(windows)]
                if game == "petz" {
                    // Exercise the second controller while the installed game is open.
                    if let Err(error) = screensaver::show(&smoke_app, screensaver::Mode::Settings, true).await
                        .and_then(|window| window.close().map_err(io::Error::other)) {
                        return (StatusCode::INTERNAL_SERVER_ERROR, format!("Screen saver WebView2 check failed: {error}"));
                    }
                }
                ready.store(true, std::sync::atomic::Ordering::Release);
                (StatusCode::NO_CONTENT, String::new())
            }));
        }
        let scratch = if let Some(profile) = &probe_profile { Some(profile.join("test-resources")) }
            else if smoke { Some(app.path().app_cache_dir()?.join("installer-smoke")) } else { None };
        let routes = if game == "babyz" {
            routes
        } else {
            resources::serve(routes, app.handle(), game, &origin, scratch.as_deref())?
        };
        let update_path = app.path().app_config_dir()?.join("update-settings.json");
        let routes = if smoke { routes } else { update_settings::serve(routes, update_path.clone(), &origin) };
        let editor_enabled = game == "petz" && !overlay_smoke && !saver_probe;
        #[cfg(windows)]
        let editor_enabled = editor_enabled && saver.is_none();
        let routes = if editor_enabled {
            let (mcp_settings_path, default_mcp_work) = if let Some(scratch_dir) = &scratch {
                let default_work = mcp_work_folder::resolve_default_work_folder(scratch_dir, scratch_dir)?;
                (scratch_dir.join("mcp-settings.json"), default_work)
            } else {
                let install_dir = resources::install_base(app.handle())?;
                let fallback_dir = app.path().app_local_data_dir()?;
                let default_work = mcp_work_folder::resolve_default_work_folder(&install_dir, &fallback_dir)?;
                (app.path().app_config_dir()?.join("mcp-settings.json"), default_work)
            };
            let routes = asset_editor::serve(routes, &origin);
            mcp_work_folder::serve(routes, app.handle().clone(), &origin, mcp_settings_path, default_mcp_work)
        } else { routes };
        let image_maker_menu = image_maker::MenuController::default();
        let routes = if game == "image-maker" && !overlay_smoke && !saver_probe {
            image_maker::serve(routes, app.handle().clone(), &origin, &authority, image_maker_menu.clone())
        } else {
            routes
        };
        let routes = if game == "petz" && !smoke { rehoming::serve(routes, &origin) } else { routes };
        // Send report goes to the server chosen in Online Options in Petz and Oddballz.
        let routes = if !smoke && !matches!(game, "babyz" | "image-maker") { reports::serve(routes, &origin) } else { routes };
        let routes = if matches!(game, "petz" | "babyz") {
            let cache = probe_profile.clone().unwrap_or(app.path().app_cache_dir()?);
            voice::serve(routes, &root, cache.join("voice-packages"), &origin)?
        } else { routes };
        let handoff = std::sync::Arc::new(tokio::sync::Notify::new());
        #[cfg(windows)]
        let routes = if game == "petz" && !smoke { screensaver::serve(routes, app.handle().clone(), saver.map(|_| handoff.clone()))? } else { routes };
        #[cfg(any(target_os = "macos", target_os = "linux", windows))]
        let input = desktop_input::DesktopInput::default();
        #[cfg(any(target_os = "macos", target_os = "linux", windows))]
        let routes = if game == "petz" { input.serve(routes, app.handle().clone(), origin.clone()) } else { routes };
        #[cfg(target_os = "macos")]
        let routes = dialog::serve(routes, app.handle().clone(), &origin);
        let service = routes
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
        let server = tauri::async_runtime::spawn(async move {
            let result = match tokio::net::TcpListener::from_std(listener) {
                Ok(listener) => axum::serve(listener, service).with_graceful_shutdown(async move { handoff.notified().await }).await,
                Err(error) => Err(error),
            };
            if let Err(error) = result {
                eprintln!("Game files could not be served: {error}");
                server_app.exit(1);
            }
        });
        #[cfg(windows)]
        if let Some(mode) = saver {
            screensaver::build_window(app.handle(), mode, None, false)?;
            return Ok(());
        }
        let update_save = updates::SaveRequest::default();
        let navigation_save = update_save.clone();
        let updates = updates::Controller::new(app.handle().clone(), game, label, server, update_path, update_save);
        let nav_updates = updates.clone();
        let page_load_updates = updates.clone();
        let nav_app = app.handle().clone();
        let menu_size = std::sync::Arc::new(std::sync::Mutex::new(desktop_fullscreen::RoomMenuSize::default()));
        let navigation_menu_size = menu_size.clone();
        let navigation_playpen = std::sync::Mutex::new(None::<Option<tauri::PhysicalSize<u32>>>);
        let previous_fullscreen = std::sync::Arc::new(std::sync::Mutex::new(None));
        #[cfg(target_os = "macos")]
        let mac_overlay = previous_fullscreen.clone();
        let nav_origin = origin.clone();
        let download_origin = origin.clone();
        let menu_smoke_ready = smoke_exit_ready.clone();
        let url = if overlay_smoke { format!("{origin}/__desktop_overlay_smoke") } else { origin.clone() }.parse()?;
        let mut window = WebviewWindowBuilder::new(app, "main", WebviewUrl::External(url))
            .title(app.config().product_name.as_deref().unwrap_or("Reframed"))
            .initialization_script("window.__REFRAMED_DESKTOP__ = true; window.addEventListener('contextmenu', event => event.preventDefault(), true);")
            .incognito(smoke && probe_profile.is_none())
            .on_download(move |_webview, event| match event {
                tauri::webview::DownloadEvent::Requested { url, .. } => {
                    allow_webview_download(url.as_str(), &download_origin)
                }
                _ => true,
            })
            .on_navigation(move |url| {
                // External project links shown in the Web menus and Babyz on the Web.
                if matches!(url.as_str(),
                    "https://reframed.petzonline.party/" |
                    "https://github.com/PetzReframed/Reframed" |
                    "https://github.com/PetzReframed/Reframed/tree/main/docs/babyz" |
                    "https://discord.com/invite/6YS8SAqZsV"
                ) {
                    if let Err(error) = open::that_detached(url.as_str()) {
                        eprintln!("Could not open the Web link in the system browser: {error}");
                    }
                    return false;
                }
                if same_origin_blob_url(url.as_str(), &nav_origin) {
                    return true;
                }
                if url.scheme() != "http" || url.host_str() != Some("127.0.0.1") || url.port() != Some(port) {
                    return false;
                }
                #[cfg(target_os = "macos")]
                if overlay_smoke && url.path() == "/__desktop/overlay-probe" {
                    if let Some(window) = nav_app.get_webview_window("main") {
                        macos_overlay_smoke::start(window);
                    }
                    return false;
                }
                if url.path() == "/__desktop/check-for-updates" {
                    if !smoke { nav_updates.check(updates::Trigger::Manual); }
                    return false;
                }
                if url.path() == "/__desktop/restart-for-update" {
                    if !smoke { nav_updates.restart(); }
                    return false;
                }
                if navigation_save.handle_navigation(url.path()) {
                    return false;
                }
                if url.path() == "/__desktop/close" {
                    // The installer recognizes 73 only after the checks and the real File > Exit.
                    let code = if !smoke { 0 }
                        else if smoke_exit_ready.load(std::sync::atomic::Ordering::Acquire) { 73 }
                        else { 1 };
                    nav_app.exit(code);
                    return false;
                }
                if game == "petz" && matches!(url.path(), "/__desktop/background/enter" | "/__desktop/background/leave") {
                    let active = url.path().ends_with("/enter");
                    if let Some(window) = nav_app.get_webview_window("main") {
                        #[cfg(target_os = "macos")]
                        let result = desktop_fullscreen::macos(&window, &previous_fullscreen, active)
                            .and_then(|()| input.macos_input(&window, active));
                        #[cfg(not(any(target_os = "macos", target_os = "linux", windows)))]
                        let result = desktop_fullscreen::transition(
                            &mut previous_fullscreen.lock().unwrap_or_else(|e| e.into_inner()),
                            active, || window.is_fullscreen(), |value| window.set_fullscreen(value),
                        );
                        #[cfg(any(target_os = "linux", windows))]
                        let result = input.set_scene(&window, &previous_fullscreen, active);
                        if let Err(error) = result {
                            eprintln!("Desktop scene window: {error}");
                        }
                    }
                    return false;
                }
                if game == "petz" && matches!(url.path(), "/__desktop/menu/hidden" | "/__desktop/menu/visible" | "/__desktop/room-layout/wide" | "/__desktop/room-layout/classic") {
                    if let Some(window) = nav_app.get_webview_window("main") {
                        let mut state = navigation_menu_size.lock().unwrap_or_else(|e| e.into_inner());
                        if url.path().starts_with("/__desktop/menu/") {
                            state.hidden = url.path().ends_with("/hidden");
                        } else {
                            state.wide = url.path().ends_with("/wide");
                        }
                        if let Err(error) = state.apply(&window) {
                            eprintln!("Petz menu window size: {error}");
                        }
                    }
                    return false;
                }
                // The Playpen (web/shared/browser-mobile-layout.js setPlaypen): its page fills the window, which keeps the
                // Playpen's smallest size while the game is there and gets its room size back as the game leaves. Leaving
                // says how the menu bar is then, which the room's window takes as the menu bar switch gives it.
                if game == "petz" && matches!(url.path(), "/__desktop/playpen/enter" | "/__desktop/playpen/leave") {
                    if let Some(window) = nav_app.get_webview_window("main") {
                        let active = url.path().ends_with("/enter");
                        let free = || -> tauri::Result<bool> { Ok(!(window.is_maximized()? || window.is_fullscreen()? || window.is_minimized()?)) };
                        let (width, height) = desktop_fullscreen::PLAYPEN_MIN_INNER_SIZE;
                        let result = desktop_fullscreen::playpen_window(
                            &mut *navigation_playpen.lock().unwrap_or_else(|e| e.into_inner()), active,
                            || -> tauri::Result<Option<tauri::PhysicalSize<u32>>> { Ok(if free()? { Some(window.inner_size()?) } else { None }) },
                            |on| window.set_min_size(on.then(|| tauri::LogicalSize::new(width, height))),
                            |size| -> tauri::Result<()> { if free()? { window.set_size(size) } else { Ok(()) } },
                        ).and_then(|()| {
                            if active { return Ok(()); }
                            let mut state = navigation_menu_size.lock().unwrap_or_else(|e| e.into_inner());
                            state.hidden = url.query_pairs().any(|(key, value)| key == "menu" && value == "hidden");
                            state.apply(&window)
                        });
                        if let Err(error) = result {
                            eprintln!("Petz Playpen window: {error}");
                        }
                    }
                    return false;
                }
                #[cfg(windows)]
                if (!smoke || (saver_probe && matches!(url.path(), "/__desktop/screensaver/activate" | "/__desktop/screensaver/dismiss"))) && game == "petz" && screensaver::menu(nav_app.clone(), url.path()) { return false; }
                if smoke && url.path() == "/__desktop_smoke" {
                    let reason = url.query_pairs().find(|(key, _)| key == "error").map(|(_, text)| text);
                    report_smoke_failure(&format!("Packaged game smoke check failed: {}", reason.as_deref().unwrap_or("Unknown error")));
                    nav_app.exit(1);
                    return false;
                }
                true
            })
            .on_page_load(move |window, payload| {
                if !smoke && matches!(payload.event(), tauri::webview::PageLoadEvent::Finished) {
                    let url = payload.url();
                    if url.scheme() == "http" && url.host_str() == Some("127.0.0.1") && url.port() == Some(port) {
                        page_load_updates.sync_window(&window);
                    }
                }
            });
        if game != "babyz" {
            window = window.initialization_script("window.__REFRAMED_DESKTOP_RESOURCES__ = true;");
        }
        #[cfg(target_os = "macos")]
        { window = window.initialization_script(dialog::webview_script(&origin)); }
        if game == "petz" {
            window = window.transparent(true);
            if editor_enabled {
                window = window.initialization_script("if (window === window.top) window.__REFRAMED_DESKTOP_ASSET_EDITOR__ = true;");
            }
            #[cfg(windows)]
            { window = window.initialization_script("window.__REFRAMED_WIN32_WINDOW_REGION__=true;"); }
            #[cfg(any(target_os = "macos", target_os = "linux", windows))]
            { window = window.initialization_script("window.__REFRAMED_DESKTOP_INPUT_REGION__=true;"); }
            window = window.initialization_script("window.__REFRAMED_PETZ_DESKTOP_SCENE__=true;");
            #[cfg(windows)]
            if !smoke || saver_probe { window = window.initialization_script("window.__REFRAMED_WINDOWS_PETZ_SAVER__=true;window.__REFRAMED_INLINE_PETZ_SAVER__=true;"); }
            // Native 1024 x 768 frame with the original 26-pixel caption cropped.
            window = window.inner_size(1024.0, 742.0)
                .initialization_script("window.__REFRAMED_DESKTOP_PETZ__ = true; window.__REFRAMED_PETZ_MENU_RESIZE__ = true; window.__REFRAMED_PETZ_ROOM_RESIZE__ = true; window.__REFRAMED_PETZ_PLAYPEN_WINDOW__ = true;");
        } else if game == "babyz" {
            // Native 1024 x 768 room beneath the 22-pixel house menu bar.
            window = window.inner_size(1024.0, 790.0).initialization_script(
                "if (window === window.top && location.pathname.startsWith('/babyz/')) {\
                 if (document.documentElement) document.documentElement.dataset.reframedDesktop = 'true';\
                 const bindDesktop = () => {\
                 document.documentElement.dataset.reframedDesktop = 'true';\
                 void import(location.origin + '/shared/browser-babyz-desktop.js')\
                 .then(({bindBabyzDesktop}) => bindBabyzDesktop(document, {win: window}))\
                 .catch(error => console.error('Babyz desktop controls could not be bound:', error));\
                 };\
                 if (document.readyState === 'loading') window.addEventListener('DOMContentLoaded', bindDesktop, {once: true});\
                 else bindDesktop();\
                 }",
            );
        } else if game == "image-maker" {
            window = window.inner_size(1280.0, 840.0).initialization_script(
                "window.__REFRAMED_DESKTOP_IMAGE_MAKER__ = true;\
                 if (window === window.top && location.pathname.startsWith('/tools/image-maker/')) {\
                 if (document.documentElement) document.documentElement.dataset.reframedDesktop = 'true';\
                 const bindDesktop = () => {\
                 document.documentElement.dataset.reframedDesktop = 'true';\
                 void import(location.origin + '/shared/browser-image-maker-desktop.js')\
                 .then(({bindImageMakerDesktop}) => bindImageMakerDesktop(document, {win: window}))\
                 .catch(error => console.error('Image Maker desktop controls could not be bound:', error));\
                 };\
                 if (document.readyState === 'loading') window.addEventListener('DOMContentLoaded', bindDesktop, {once: true});\
                 else bindDesktop();\
                 }",
            );
        } else {
            window = window.inner_size(1280.0, 800.0);
        }
        if smoke && !overlay_smoke && !saver_probe {
            window = window.initialization_script(include_str!("smoke.js"));
            let timeout_app = app.handle().clone();
            tauri::async_runtime::spawn(async move {
                tokio::time::sleep(Duration::from_secs(300)).await;
                report_smoke_failure("Packaged game smoke check timed out");
                timeout_app.exit(1);
            });
        }
        let main_window = window.build()?;
        if game == "image-maker" && !overlay_smoke && !saver_probe {
            image_maker::install_menu(
                app.handle(),
                &image_maker_menu,
                origin.clone(),
                updates.clone(),
                smoke,
                menu_smoke_ready,
            )?;
        }
        if game == "petz" {
            let window = main_window.clone();
            main_window.on_window_event(move |event| {
                if matches!(event, tauri::WindowEvent::Resized(_)) {
                    // Apply a preference changed while maximized after the normal bounds return.
                    // A synchronous resize can reenter this callback.
                    if let Ok(mut state) = menu_size.try_lock() {
                        if let Err(error) = state.apply(&window) {
                            eprintln!("Petz menu window size: {error}");
                        }
                    }
                }
            });
        }
        #[cfg(target_os = "macos")]
        if game == "petz" { desktop_fullscreen::watch_space_transition(&main_window, mac_overlay); }
        if matches!(game, "oddballz" | "babyz" | "image-maker") && !smoke {
            let game_app = app.handle().clone();
            let close_request = format!("if (window.dispatchEvent(new Event('reframed-close-request', {{cancelable:true}}))) location.assign('{origin}/__desktop/close')");
            main_window.on_window_event(move |event| {
                if let tauri::WindowEvent::CloseRequested { api, .. } = event {
                    if let Some(window) = game_app.get_webview_window("main") {
                        // Before the page binds there is no active visit to save.
                        api.prevent_close();
                        if let Err(error) = window.eval(&close_request) {
                            eprintln!("Could not request the final {game} checkpoint: {error}");
                        }
                    }
                }
            });
        }
        if !smoke {
            // Check once per desktop launch, even when the game skips its intro.
            updates.check(updates::Trigger::Startup);
        }
        Ok(())
    }).run(tauri::generate_context!()).unwrap_or_else(|error| {
        if smoke { report_smoke_failure(&format!("Unable to start game: {error}")); }
        panic!("Unable to start game: {error}");
    });
}
