use reqwest::{header::ACCEPT, Client, Url};
use serde::Deserialize;
use std::{error::Error, time::Duration};
use tauri::AppHandle;
use tauri_plugin_dialog::{DialogExt, MessageDialogButtons};
use tauri_plugin_updater::UpdaterExt;

const RELEASES: &str = "https://github.com/PetzReframed/Reframed/releases";
const API: &str = "https://api.github.com/repos/PetzReframed/Reframed/releases";
pub const PUBLIC_KEY: &str = match option_env!("REFRAMED_UPDATER_PUBLIC_KEY") {
    Some(value) => value,
    None => "",
};

#[derive(Deserialize)]
struct Asset {
    id: u64,
    name: String,
    browser_download_url: String,
}

#[derive(Deserialize)]
struct Release {
    tag_name: String,
    assets: Vec<Asset>,
}

type Result<T> = std::result::Result<T, Box<dyn Error + Send + Sync>>;

// Check the exact bundled updater artifact with the installed app's embedded trust key.
// The smoke build has the artifact's own version, so this check admits only that version.
pub fn verify_smoke_package(app: &AppHandle, package: &std::path::Path) -> Result<()> {
    #[cfg(target_os = "linux")]
    if !matches!(tauri::utils::platform::bundle_type(), Some(tauri::utils::config::BundleType::Deb)) {
        return Err("The installed binary does not identify itself as a Debian package".into());
    }
    let mut signature = package.as_os_str().to_owned();
    signature.push(".sig");
    let feed = serde_json::json!({
        "version": app.package_info().version.to_string(),
        "signature": std::fs::read_to_string(signature)?.trim(),
        "url": RELEASES,
    });
    let updater = app.updater_builder().endpoints(vec![Url::parse(RELEASES)?])?
        .version_comparator(|current, release| current == release.version).build()?;
    let update = updater.restore_update(feed)?.ok_or("Signed smoke version mismatch")?;
    update.verify(&std::fs::read(package)?)?;
    Ok(())
}

fn asset_url(asset: &Asset) -> Result<Url> {
    Ok(Url::parse(&format!("{API}/assets/{}", asset.id))?)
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

async fn check(app: &AppHandle, game: &str, label: &str, server: tauri::async_runtime::JoinHandle<()>) -> Result<()> {
    let client = Client::builder().user_agent("Reframed-Desktop-Updater")
        .timeout(Duration::from_secs(15)).build()?;
    let token = std::env::var("REFRAMED_GITHUB_TOKEN").ok().filter(|t| !t.trim().is_empty());
    let feed_name = format!("{game}-update.json");
    let public_feed = Url::parse(&format!("{RELEASES}/latest/download/{feed_name}"))?;
    // Private release assets are read by ID. Credentials go only to the fixed repository API.
    let mut private_release = None;
    let request = if let Some(token) = &token {
        let release: Release = client.get(format!("{API}/latest")).bearer_auth(token)
            .send().await?.error_for_status()?.json().await?;
        let Some(asset) = release.assets.iter().find(|a| a.name == feed_name) else { return Ok(()); };
        let request = client.get(asset_url(asset)?).bearer_auth(token).header(ACCEPT, "application/octet-stream");
        private_release = Some(release);
        request
    } else {
        client.get(public_feed.clone())
    };
    let response = request.send().await?;
    if response.status() == reqwest::StatusCode::NOT_FOUND { return Ok(()); }
    let feed: serde_json::Value = response.error_for_status()?.json().await?;
    if feed["game"].as_str() != Some(game) { return Err("Mismatched game update feed".into()); }
    let tag = feed["tag"].as_str().ok_or("Update tag missing")?;
    if tag.is_empty() || tag.len() > 128 || !tag.bytes().all(|c| c.is_ascii_alphanumeric() || b".-".contains(&c))
        || private_release.as_ref().is_some_and(|r| r.tag_name != tag) {
        return Err("Invalid update release tag".into());
    }
    let version = semver::Version::parse(feed["version"].as_str().ok_or("Update version missing")?)?;
    if version <= app.package_info().version { return Ok(()); }
    let name = app.config().product_name.as_deref().unwrap_or(label);
    let platforms = feed["platforms"].as_object().ok_or("Missing updater platforms")?;
    if PUBLIC_KEY.trim().is_empty() || platforms.is_empty() {
        if confirm(app,format!("{name} {version} is available. Open its GitHub release to download the installer?"),"Open release").await? {
            open::that_detached(format!("{RELEASES}/tag/{tag}"))?;
        }
        return Ok(());
    }
    let updater = app.updater_builder().endpoints(vec![public_feed])?.build()?;
    let release_page = format!("{RELEASES}/download/{tag}");
    let Some(mut update) = updater.restore_update(feed)? else { return Ok(()); };
    let platform = if cfg!(target_os = "windows") { "windows-x64.exe" }
        else if cfg!(target_os = "macos") { "macos-universal.app.tar.gz" }
        else { "linux-x64.deb" };
    let file = format!("{label}-{platform}");
    if update.download_url.as_str() != format!("{release_page}/{file}") {
        return Err("Updater package does not match this game and platform".into());
    }
    if let (Some(release), Some(token)) = (private_release, token) {
        let asset = release.assets.iter().find(|a| a.name == file && a.browser_download_url == update.download_url.as_str())
            .ok_or("Private update asset missing")?;
        update.download_url = asset_url(asset)?;
        let mut auth = reqwest::header::HeaderValue::from_str(&format!("Bearer {token}"))?;
        auth.set_sensitive(true);
        update.headers.insert(reqwest::header::AUTHORIZATION, auth);
    }
    if !confirm(app,format!("{name} {version} is available. Save any game in progress before installing. The game will restart."),"Install and restart").await? {
        return Ok(());
    }
    update.timeout = Some(Duration::from_secs(600));
    if let Err(error) = update.download_and_install(|_, _| {}, || {}).await {
        app.dialog().message(format!("The update could not be installed. {error}"))
            .title("Game update").show(|_| {});
        return Err(error.into());
    }
    // Tauri starts the replacement before exiting. Let it bind the same saved-game origin.
    server.abort();
    let _ = server.await;
    app.restart();
}

pub fn start(app: AppHandle, game: &'static str, label: &'static str, server: tauri::async_runtime::JoinHandle<()>) {
    tauri::async_runtime::spawn(async move {
        if let Err(error) = check(&app, game, label, server).await {
            eprintln!("Desktop update check: {error}");
        }
    });
}
