use reqwest::{Client, Url};
use crate::update_settings::{self, DEFAULT_SERVER};
use std::{error::Error, time::Duration};
use serde_json::Value;
use sha2::{Digest, Sha256};
use std::sync::{Arc, Mutex};
use tauri::{AppHandle, Manager};
use tokio::sync::oneshot;
use tauri_plugin_dialog::{DialogExt, MessageDialogButtons};
use tauri_plugin_updater::UpdaterExt;

const RELEASES: &str = "https://github.com/PetzReframed/Reframed/releases";
pub const PUBLIC_KEY: &str = match option_env!("REFRAMED_UPDATER_PUBLIC_KEY") {
    Some(value) => value,
    None => "",
};

type Result<T> = std::result::Result<T, Box<dyn Error + Send + Sync>>;

// The installer smoke test supplies the public key used by this package build.
// The smoke build has the artifact's own version, so this check admits only that version.
pub fn verify_smoke_package(app: &AppHandle, package: &std::path::Path, public_key: &str) -> Result<()> {
    #[cfg(target_os = "linux")]
    if !matches!(tauri::utils::platform::bundle_type(), Some(tauri::utils::config::BundleType::Deb)) {
        return Err("The installed binary does not identify itself as a Debian package".into());
    }
    if !PUBLIC_KEY.trim().is_empty() && PUBLIC_KEY.trim() != public_key.trim() {
        return Err("Packaged updater key differs from the installed game's signing key".into());
    }
    let mut signature = package.as_os_str().to_owned();
    signature.push(".sig");
    let feed = serde_json::json!({
        "version": app.package_info().version.to_string(),
        "signature": std::fs::read_to_string(signature)?.trim(),
        "url": RELEASES,
    });
    let updater = app.updater_builder().pubkey(public_key)
        .endpoints(vec![Url::parse(RELEASES)?])?
        .version_comparator(|current, release| current == release.version).build()?;
    let update = updater.restore_update(feed)?.ok_or("Signed smoke version mismatch")?;
    update.verify(&std::fs::read(package)?)?;
    Ok(())
}

fn package_matches(server: &str, url: &Url, tag: &str, file: &str) -> Result<bool> {
    if url.as_str() == format!("{RELEASES}/download/{tag}/{file}") { return Ok(true); }
    let base = Url::parse(server)?;
    Ok(server != DEFAULT_SERVER && url.scheme() == "https" && url.origin() == base.origin()
        && url.username().is_empty() && url.password().is_none() && url.fragment().is_none()
        && url.path_segments().and_then(|mut segments| segments.next_back()) == Some(file))
}

async fn confirm(app: &AppHandle, message: String, accept: &'static str) -> Result<bool> {
    let app = app.clone();
    Ok(tauri::async_runtime::spawn_blocking(move || {
        app.dialog().message(message)
            .title("Game update")
            .buttons(MessageDialogButtons::OkCancelCustom(accept.into(), "Later".into()))
            .blocking_show()
    }).await?)
}

enum SaveReply { Ready, Deferred, Cancelled }

#[derive(Clone, Default)]
pub struct SaveRequest(Arc<Mutex<Option<oneshot::Sender<SaveReply>>>>);

impl SaveRequest {
    pub fn handle_navigation(&self, path: &str) -> bool {
        let reply = match path {
            "/__desktop/update-ready" => SaveReply::Ready,
            "/__desktop/update-deferred" => SaveReply::Deferred,
            "/__desktop/update-cancelled" => SaveReply::Cancelled,
            _ => return false,
        };
        self.finish(reply);
        true
    }

    fn finish(&self, saved: SaveReply) {
        if let Some(reply) = self.0.lock().unwrap_or_else(|e| e.into_inner()).take() {
            let _ = reply.send(saved);
        }
    }

    async fn prepare(&self, window: &tauri::WebviewWindow) -> Result<()> {
        loop {
            let (send, receive) = oneshot::channel();
            *self.0.lock().unwrap_or_else(|e| e.into_inner()) = Some(send);
            if let Err(error) = window.eval(include_str!("prepare-update.js")) {
                self.finish(SaveReply::Cancelled);
                return Err(error.into());
            }
            match receive.await? {
                SaveReply::Ready => return Ok(()),
                SaveReply::Deferred => tokio::time::sleep(Duration::from_secs(1)).await,
                SaveReply::Cancelled => return Err("The game could not finish saving. The update was cancelled.".into()),
            }
        }
    }
}

async fn read_metadata(response: reqwest::Response, limit: usize) -> Result<Vec<u8>> {
    let mut response = response.error_for_status()?;
    let mut bytes = Vec::new();
    while let Some(chunk) = response.chunk().await? {
        if chunk.len() > limit - bytes.len() { return Err("Update metadata is too large".into()); }
        bytes.extend_from_slice(&chunk);
    }
    Ok(bytes)
}

// Official builds without a permanent signing key trust the feed published as an
// asset of this repository. A mirror may only use the key embedded in the app.
fn verify_release_feed(release: &Value, tag: &str, file: &str, bytes: &[u8]) -> Result<()> {
    let expected_url = format!("{RELEASES}/download/{tag}/{file}");
    let expected_digest = format!("sha256:{}", crate::digest_hex(&Sha256::digest(bytes)));
    if release["tag_name"].as_str() == Some(tag) && release["draft"].as_bool() == Some(false)
        && release["assets"].as_array().is_some_and(|assets| assets.iter().any(|asset|
            asset["name"].as_str() == Some(file) && asset["state"] == "uploaded"
            && asset["browser_download_url"] == expected_url && asset["digest"] == expected_digest)) {
        return Ok(());
    }
    Err("The update feed did not match the published GitHub release".into())
}

#[derive(Clone, Copy, PartialEq)]
pub enum Trigger { Startup, Manual }

impl Trigger {
    fn enabled(self, prefs: &update_settings::Preferences) -> bool {
        self == Self::Manual || prefs.auto_update
    }

    fn notify(self, app: &AppHandle, message: String) {
        if self == Self::Manual {
            app.dialog().message(message).title("Game update").show(|_| {});
        }
    }
}

async fn check(app: &AppHandle, game: &str, label: &str, server: &mut tauri::async_runtime::JoinHandle<()>,
               path: &std::path::Path, save: &SaveRequest, trigger: Trigger) -> Result<()> {
    let prefs = update_settings::read(path).await?;
    if !trigger.enabled(&prefs) { return Ok(()); }
    let client = Client::builder().user_agent("Reframed-Desktop-Updater").https_only(true)
        .timeout(Duration::from_secs(15)).build()?;
    let feed_name = format!("{game}-update.json");
    let public_feed = Url::parse(&format!("{}/{feed_name}", prefs.server))?;
    let response = client.get(public_feed.clone()).send().await?;
    if response.status() == reqwest::StatusCode::NOT_FOUND { return Err("The update server has no feed for this game.".into()); }
    let bytes = read_metadata(response, 64 * 1024).await?;
    let feed: Value = serde_json::from_slice(&bytes)?;
    if feed["game"].as_str() != Some(game) { return Err("Mismatched game update feed".into()); }
    let tag = feed["tag"].as_str().ok_or("Update tag missing")?;
    if tag.is_empty() || tag.len() > 128 || !tag.bytes().all(|c| c.is_ascii_alphanumeric() || b".-".contains(&c)) || tag == "." || tag == ".." {
        return Err("Invalid update release tag".into());
    }
    let version = semver::Version::parse(feed["version"].as_str().ok_or("Update version missing")?)?;
    if version <= app.package_info().version {
        trigger.notify(app, format!("Your game is up to date. Installed version {}", app.package_info().version));
        return Ok(());
    }
    let target = tauri_plugin_updater::target().ok_or("Unsupported update target")?;
    let key = if !PUBLIC_KEY.trim().is_empty() {
        PUBLIC_KEY.trim()
    } else {
        if prefs.server != DEFAULT_SERVER { return Err("Custom update servers require a signing key embedded in the game".into()); }
        let api = format!("https://api.github.com/repos/PetzReframed/Reframed/releases/tags/{tag}");
        let release = read_metadata(client.get(api).send().await?, 1024 * 1024).await?;
        verify_release_feed(&serde_json::from_slice(&release)?, tag, &feed_name, &bytes)?;
        feed["platforms"][&target]["publicKey"].as_str().filter(|k| !k.trim().is_empty())
            .ok_or("Release has no verification key for this platform")?
    };
    let tag = tag.to_owned();
    let updater = app.updater_builder().target(target).pubkey(key).endpoints(vec![public_feed])?
        .configure_client(|builder| builder.https_only(true)).build()?;
    let mut update = updater.restore_update(feed)?.ok_or("No compatible update for this platform.")?;
    let platform = if cfg!(target_os = "windows") { "windows-x64.exe" }
        else if cfg!(target_os = "macos") { "macos-universal.app.tar.gz" }
        else { "linux-x64.deb" };
    if !package_matches(&prefs.server, &update.download_url, &tag, &format!("{label}-{platform}"))? {
        return Err("Updater package does not match this game and platform".into());
    }
    let name = app.config().product_name.as_deref().unwrap_or(label);
    if !confirm(app,format!("{name} {version} is available. The game will download the update, save your session and restart."),"Update").await? {
        return Ok(());
    }
    let window = app.get_webview_window("main").ok_or("Game window closed")?;
    let title = window.title()?;
    let mut saved = false;
    let result: Result<()> = async {
        window.set_title(&format!("{name} — Downloading update"))?;
        update.timeout = Some(Duration::from_secs(600));
        let (mut received, mut last) = (0_u64, 0);
        let package = update.download(|chunk, total| {
            received += chunk as u64;
            if let Some(size) = total.filter(|size| *size > 0) {
                let percent = (received.saturating_mul(100) / size).min(100);
                if percent >= last + 5 {
                    last = percent;
                    let _ = window.set_title(&format!("{name} — Downloading update {percent}%"));
                }
            }
        }, || {}).await?;
        if update_settings::read(path).await? != prefs { return Err("Update settings changed. The update was cancelled.".into()); }
        window.set_title(&format!("{name} — Update downloaded, waiting for game to save"))?;
        save.prepare(&window).await?;
        saved = true;
        if update_settings::read(path).await? != prefs { return Err("Update settings changed. The update was cancelled.".into()); }
        window.set_title(&format!("{name} — Installing update"))?;
        tauri::async_runtime::spawn_blocking(move || update.install(package)).await??;
        Ok(())
    }.await;
    if let Err(error) = result {
        let _ = window.set_title(&title);
        app.dialog().message(format!("The update could not be installed. {error}"))
            .title("Game update").show(move |_| { if saved { let _ = window.reload(); } });
        eprintln!("Desktop update installation: {error}");
        return Ok(());
    }
    // Windows restarts through NSIS. On macOS and Linux release the save origin first.
    server.abort();
    let _ = server.await;
    app.restart();
}

// Both entry points share the server handle. Hold it through the prompt and save
// so a second click cannot start a competing installation or replace a save request.
pub fn checker(app: AppHandle, game: &'static str, label: &'static str, server: tauri::async_runtime::JoinHandle<()>,
               path: std::path::PathBuf, save: SaveRequest) -> impl Fn(Trigger) + Clone {
    let server = Arc::new(tokio::sync::Mutex::new(server));
    move |trigger: Trigger| {
        let Ok(mut running) = server.clone().try_lock_owned() else {
            trigger.notify(&app, "An update check is already in progress.".into());
            return;
        };
        let (app, path, save) = (app.clone(), path.clone(), save.clone());
        tauri::async_runtime::spawn(async move {
            if let Err(error) = check(&app, game, label, &mut running, &path, &save, trigger).await {
                eprintln!("Desktop update check: {error}");
                trigger.notify(&app, format!("Could not check for updates. {error}"));
            }
        });
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn desktop_update_manual_check_ignores_only_the_automatic_preference() {
        let mut prefs = update_settings::Preferences::default();
        assert!(Trigger::Startup.enabled(&prefs));
        assert!(Trigger::Manual.enabled(&prefs));
        prefs.auto_update = false;
        assert!(!Trigger::Startup.enabled(&prefs));
        assert!(Trigger::Manual.enabled(&prefs));
        assert!(!prefs.auto_update);
    }

    #[test]
    fn desktop_update_deferred_navigation_leaves_the_next_save_request_available() {
        let request = SaveRequest::default();
        let (send, mut reply) = oneshot::channel();
        *request.0.lock().unwrap() = Some(send);
        assert!(!request.handle_navigation("/petz/"));
        assert!(request.handle_navigation("/__desktop/update-deferred"));
        assert!(matches!(reply.try_recv(), Ok(SaveReply::Deferred)));

        let (send, mut reply) = oneshot::channel();
        *request.0.lock().unwrap() = Some(send);
        assert!(request.handle_navigation("/__desktop/update-ready"));
        assert!(matches!(reply.try_recv(), Ok(SaveReply::Ready)));
    }

    #[test]
    fn desktop_update_temporary_key_requires_the_exact_published_game_feed() {
        let tag = "v1.2.3";
        let name = "petz-update.json";
        let data = b"example release feed";
        let release = serde_json::json!({
            "tag_name": tag, "draft": false,
            "assets": [{"name": name, "state": "uploaded",
                "browser_download_url": format!("{RELEASES}/download/{tag}/{name}"),
                "digest": format!("sha256:{}", crate::digest_hex(&Sha256::digest(data)))}]
        });
        assert!(verify_release_feed(&release, tag, name, data).is_ok());
        assert!(verify_release_feed(&release, tag, name, b"changed key").is_err());
        assert!(verify_release_feed(&release, tag, "oddballz-update.json", data).is_err());
        assert!(verify_release_feed(&release, "other-tag", name, data).is_err());
        for (path, value) in [
            ("/draft", Value::Bool(true)), ("/assets/0/digest", Value::Null),
            ("/assets/0/state", Value::from("new")),
            ("/assets/0/browser_download_url", Value::from("https://example.org/petz-update.json")),
        ] {
            let mut invalid = release.clone();
            *invalid.pointer_mut(path).unwrap() = value;
            assert!(verify_release_feed(&invalid, tag, name, data).is_err(), "{path}");
        }
    }

    #[test]
    fn desktop_update_custom_feeds_pin_game_filename() {
        let mirror = "https://mirror.example/releases";
        let file = "Petz-Reframed-linux-x64.deb";
        let tag = "v1.2.3";
        let package = |url| package_matches(mirror, &Url::parse(url).unwrap(), tag, file).unwrap();
        assert!(package("https://mirror.example/releases/1.2.3/Petz-Reframed-linux-x64.deb"));
        assert!(!package("https://other.example/releases/Petz-Reframed-linux-x64.deb"));
        assert!(!package("https://mirror.example/releases/1.2.3/Petz-5-Reframed-linux-x64.deb"));
        assert!(!package("https://mirror.example/releases/Oddballz-Reframed-linux-x64.deb"));
        assert!(!package("https://user@mirror.example/releases/Petz-Reframed-linux-x64.deb"));
        assert!(package_matches(DEFAULT_SERVER,&Url::parse(&format!("{RELEASES}/download/{tag}/{file}")).unwrap(),tag,file).unwrap());
    }
}
