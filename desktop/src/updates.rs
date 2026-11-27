use reqwest::{header::{ACCEPT, LOCATION}, Client, Url};
use crate::update_settings::{self, Preferences, DEFAULT_SERVER};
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

fn private_token(server: &str, token: impl FnOnce() -> Option<String>) -> Option<String> {
    if server == DEFAULT_SERVER { token().filter(|s| !s.trim().is_empty()) } else { None }
}

// GitHub can return a temporary asset URL. Fetch that URL with the public client.
// The authenticated request itself never follows a redirect.
async fn private_asset(public: &Client, url: Url, token: &str, timeout: Duration) -> Result<reqwest::Response> {
    let private = Client::builder().user_agent("Reframed-Desktop-Updater").https_only(true)
        .redirect(reqwest::redirect::Policy::none()).timeout(timeout).build()?;
    let response = private.get(url).bearer_auth(token).header(ACCEPT, "application/octet-stream").send().await?;
    if response.status().is_redirection() {
        let target = Url::parse(response.headers().get(LOCATION).ok_or("Missing asset redirect")?.to_str()?)?;
        if target.scheme() != "https" || !target.username().is_empty() || target.password().is_some() {
            return Err("Invalid release asset redirect".into());
        }
        // Temporary asset URLs can carry a signed query. Keep it out of diagnostics.
        return Ok(public.get(target).timeout(timeout).send().await.and_then(|r| r.error_for_status())
            .map_err(reqwest::Error::without_url)?);
    }
    Ok(response.error_for_status()?)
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

async fn check(app: &AppHandle, game: &str, label: &str, server: tauri::async_runtime::JoinHandle<()>, prefs: Preferences) -> Result<()> {
    if !prefs.auto_update { return Ok(()); }
    let client = Client::builder().user_agent("Reframed-Desktop-Updater").https_only(true)
        .timeout(Duration::from_secs(15)).build()?;
    let token = private_token(&prefs.server, || std::env::var("REFRAMED_GITHUB_TOKEN").ok());
    let feed_name = format!("{game}-update.json");
    let public_feed = Url::parse(&format!("{}/{feed_name}", prefs.server))?;
    // Private release assets are read by ID. Credentials go only to the fixed repository API.
    let mut private_release = None;
    let response = if let Some(token) = &token {
        let api = Client::builder().user_agent("Reframed-Desktop-Updater").https_only(true)
            .redirect(reqwest::redirect::Policy::none()).timeout(Duration::from_secs(15)).build()?;
        let response = api.get(format!("{API}/latest")).bearer_auth(token).send().await?;
        if response.status().is_redirection() { return Err("Unexpected release API redirect".into()); }
        let release: Release = response.error_for_status()?.json().await?;
        let Some(asset) = release.assets.iter().find(|a| a.name == feed_name) else { return Ok(()); };
        let response = private_asset(&client, asset_url(asset)?, token, Duration::from_secs(15)).await?;
        private_release = Some(release);
        response
    } else {
        client.get(public_feed.clone()).send().await?
    };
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
        if confirm(app,format!("{name} {version} is available. Open the download page for the installer?"),"Open release").await? {
            let page = if prefs.server == DEFAULT_SERVER { format!("{RELEASES}/tag/{tag}") } else { prefs.server.clone() };
            open::that_detached(page)?;
        }
        return Ok(());
    }
    let tag = tag.to_owned();
    let updater = app.updater_builder().endpoints(vec![public_feed])?
        .configure_client(|builder| builder.https_only(true)).build()?;
    let Some(mut update) = updater.restore_update(feed)? else { return Ok(()); };
    let platform = if cfg!(target_os = "windows") { "windows-x64.exe" }
        else if cfg!(target_os = "macos") { "macos-universal.app.tar.gz" }
        else { "linux-x64.deb" };
    let file = format!("{label}-{platform}");
    if !package_matches(&prefs.server, &update.download_url, &tag, &file)? {
        return Err("Updater package does not match this game and platform".into());
    }
    if !confirm(app,format!("{name} {version} is available. Save any game in progress before installing. The game will restart."),"Install and restart").await? {
        return Ok(());
    }
    update.timeout = Some(Duration::from_secs(600));
    let install: Result<()> = async {
        if let (Some(release), Some(token)) = (private_release, token) {
            let asset = release.assets.iter().find(|a| a.name == file && a.browser_download_url == update.download_url.as_str())
                .ok_or("Private update asset missing")?;
            let package = private_asset(&client, asset_url(asset)?, &token, Duration::from_secs(600)).await?
                .bytes().await.map_err(reqwest::Error::without_url)?;
            // Pinned updater 2.14.1 verifies the downloaded bytes inside install().
            update.install(&package)?;
        } else {
            update.download_and_install(|_, _| {}, || {}).await?;
        }
        Ok(())
    }.await;
    if let Err(error) = install {
        app.dialog().message(format!("The update could not be installed. {error}"))
            .title("Game update").show(|_| {});
        return Err(error);
    }
    // Tauri starts the replacement before exiting. Let it bind the same saved-game origin.
    server.abort();
    let _ = server.await;
    app.restart();
}

pub fn start(app: AppHandle, game: &'static str, label: &'static str, server: tauri::async_runtime::JoinHandle<()>, path: std::path::PathBuf) {
    tauri::async_runtime::spawn(async move {
        let result: Result<()> = async {
            check(&app, game, label, server, update_settings::read(&path).await?).await
        }.await;
        if let Err(error) = result {
            eprintln!("Desktop update check: {error}");
        }
    });
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn desktop_update_custom_feeds_never_read_credentials_and_pin_game_filename() {
        let mirror = "https://mirror.example/releases";
        assert!(private_token(mirror, || panic!("custom feeds must never inspect the token")).is_none());
        assert_eq!(private_token(DEFAULT_SERVER, || Some("fixture".into())).as_deref(), Some("fixture"));
        let file = "Petz-5-Reframed-linux-x64.deb";
        let tag = "v1.2.3";
        let package = |url| package_matches(mirror, &Url::parse(url).unwrap(), tag, file).unwrap();
        assert!(package("https://mirror.example/releases/1.2.3/Petz-5-Reframed-linux-x64.deb"));
        assert!(!package("https://other.example/releases/Petz-5-Reframed-linux-x64.deb"));
        assert!(!package("https://mirror.example/releases/Oddballz-Reframed-linux-x64.deb"));
        assert!(!package("https://user@mirror.example/releases/Petz-5-Reframed-linux-x64.deb"));
        assert!(package_matches(DEFAULT_SERVER,&Url::parse(&format!("{RELEASES}/download/{tag}/{file}")).unwrap(),tag,file).unwrap());
    }
}
