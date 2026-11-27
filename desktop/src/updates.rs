use reqwest::{Client, Url};
use crate::update_settings::{self, Preferences, DEFAULT_SERVER};
use std::{error::Error, time::Duration};
use tauri::AppHandle;
use tauri_plugin_dialog::{DialogExt, MessageDialogButtons};
use tauri_plugin_updater::UpdaterExt;

const RELEASES: &str = "https://github.com/PetzReframed/Reframed/releases";
pub const PUBLIC_KEY: &str = match option_env!("REFRAMED_UPDATER_PUBLIC_KEY") {
    Some(value) => value,
    None => "",
};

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
    let feed_name = format!("{game}-update.json");
    let public_feed = Url::parse(&format!("{}/{feed_name}", prefs.server))?;
    let response = client.get(public_feed.clone()).send().await?;
    if response.status() == reqwest::StatusCode::NOT_FOUND { return Ok(()); }
    let feed: serde_json::Value = response.error_for_status()?.json().await?;
    if feed["game"].as_str() != Some(game) { return Err("Mismatched game update feed".into()); }
    let tag = feed["tag"].as_str().ok_or("Update tag missing")?;
    if tag.is_empty() || tag.len() > 128 || !tag.bytes().all(|c| c.is_ascii_alphanumeric() || b".-".contains(&c)) {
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
    fn desktop_update_custom_feeds_pin_game_filename() {
        let mirror = "https://mirror.example/releases";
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
