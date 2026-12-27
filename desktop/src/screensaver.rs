//! Windows entry points for Petz Reframed.scr and its two game menu commands.
use axum::{http::{HeaderMap, StatusCode}, routing::post, Router};
use std::{env, fs, io::{self, Read, Write}, net::TcpStream, os::windows::process::CommandExt,
          path::{Path, PathBuf}, process::Command, time::Duration};
use crate::dialog;
use tauri::{AppHandle, Manager, WebviewUrl, WebviewWindowBuilder, WindowEvent};

#[derive(Clone, Copy, Debug, PartialEq, Eq)]
pub enum Mode { Show, Preview(isize), Settings }

fn preview_handle(text: &str) -> Option<isize> {
    let value = text.parse::<usize>().ok()?;
    (value != 0).then_some(value as isize)
}

pub fn launch_mode(is_scr: bool, args: &[String]) -> io::Result<Option<Mode>> {
    let arg = args.first().map(|s| s.to_ascii_lowercase()).unwrap_or_default();
    if arg == "--screensaver" { return Ok(Some(Mode::Show)); }
    if !is_scr { return Ok(None); }
    let (flag, inline) = arg.split_once(':').unwrap_or((&arg, ""));
    match flag {
        "" | "/c" | "-c" => Ok(Some(Mode::Settings)),
        "/s" | "-s" => Ok(Some(Mode::Show)),
        "/p" | "-p" => preview_handle(if inline.is_empty() {
            args.get(1).map(String::as_str).unwrap_or("")
        } else { inline }).map(|h| Some(Mode::Preview(h)))
            .ok_or_else(|| io::Error::other("Invalid Windows screen saver preview parent")),
        _ => Err(io::Error::other("Unknown Windows screen saver switch")),
    }
}

const SAVER: &str = "Petz Reframed.scr";
const SESSION: &str = "/__desktop/screensaver/session";
const TOKEN_HEADER: &str = "x-reframed-saver-token";
#[link(name = "bcrypt")]
extern "system" { fn BCryptGenRandom(provider: isize, buffer: *mut u8, length: u32, flags: u32) -> i32; }
#[link(name = "kernel32")]
extern "system" { fn GetSystemDirectoryW(buffer: *mut u16, length: u32) -> u32; }
#[repr(C)]
#[derive(Default)]
struct Rect { left: i32, top: i32, right: i32, bottom: i32 }
#[link(name = "user32")]
extern "system" {
    fn GetClientRect(hwnd: isize, rect: *mut Rect) -> i32;
    fn SetParent(child: isize, parent: isize) -> isize;
    fn GetParent(child: isize) -> isize;
    fn GetWindowLongW(hwnd: isize, index: i32) -> i32;
    fn SetWindowLongW(hwnd: isize, index: i32, value: i32) -> i32;
    fn MoveWindow(hwnd: isize, x: i32, y: i32, width: i32, height: i32, repaint: i32) -> i32;
    fn SystemParametersInfoW(action: u32, param: u32, value: isize, flags: u32) -> i32;
}

fn system_program(name: &str) -> io::Result<Command> {
    let mut path = [0u16; 32768];
    let n = unsafe { GetSystemDirectoryW(path.as_mut_ptr(), path.len() as u32) } as usize;
    if n == 0 || n >= path.len() { return Err(io::Error::last_os_error()); }
    use std::{ffi::OsString, os::windows::ffi::OsStringExt};
    let mut command = Command::new(PathBuf::from(OsString::from_wide(&path[..n])).join(name));
    command.creation_flags(0x08000000);
    Ok(command)
}

fn options() -> io::Result<()> {
    let saver = env::current_exe()?.with_file_name(SAVER);
    if !saver.is_file() { return Err(io::Error::new(io::ErrorKind::NotFound, "Installed Petz screen saver is missing")); }
    let status = system_program("reg.exe")?
        .args(["add", r"HKCU\Control Panel\Desktop", "/v", "SCRNSAVE.EXE", "/t", "REG_SZ", "/d"])
        .arg(saver).arg("/f").status()?;
    if !status.success() { return Err(io::Error::other("Windows could not select the Petz screen saver")); }
    // SPI_SETSCREENSAVEACTIVE with SPIF_UPDATEINIFILE | SPIF_SENDCHANGE.
    if unsafe { SystemParametersInfoW(0x11, 1, 0, 3) } == 0 { return Err(io::Error::last_os_error()); }
    system_program("rundll32.exe")?.args(["shell32.dll,Control_RunDLL", "desk.cpl,,1"]).spawn()?;
    Ok(())
}

fn report(app: &AppHandle, error: impl std::fmt::Display) {
    dialog::notify(app, "Petz Reframed Screen Saver", error.to_string());
}

// The menu and Windows /s share the running game's controller and profile.
// Dropping this activation's sender releases every .scr waiting for dismissal.
struct GameSaver {
    fullscreen: bool,
    topmost: bool,
    minimized: bool,
    dismissed: tokio::sync::watch::Sender<()>,
}
static GAME_SAVER: std::sync::Mutex<Option<GameSaver>> = std::sync::Mutex::new(None);

fn game_saver(app: &AppHandle, show: bool) -> tauri::Result<Option<tokio::sync::watch::Receiver<()>>> {
    let Some(window) = app.get_webview_window("main") else { return Ok(None) };
    let mut state = GAME_SAVER.lock().unwrap_or_else(|e| e.into_inner());
    if show {
        if let Some(active) = state.as_ref() { return Ok(Some(active.dismissed.subscribe())); }
        let fullscreen = window.is_fullscreen()?;
        let topmost = window.is_always_on_top()?;
        let minimized = window.is_minimized()?;
        let opened = (|| {
            if minimized { window.unminimize()?; }
            if !fullscreen { window.set_fullscreen(true)?; }
            if !topmost { window.set_always_on_top(true)?; }
            crate::background::saver(&window, true)?;
            window.eval("window.dispatchEvent(new Event('petz-show-screen-saver'))")
        })();
        if let Err(error) = opened {
            let _ = crate::background::saver(&window, false);
            if !topmost { let _ = window.set_always_on_top(false); }
            if !fullscreen { let _ = window.set_fullscreen(false); }
            if minimized { let _ = window.minimize(); }
            return Err(error);
        }
        let (dismissed, wait) = tokio::sync::watch::channel(());
        *state = Some(GameSaver { fullscreen, topmost, minimized, dismissed });
        return Ok(Some(wait));
    }
    if let Some(active) = state.as_ref() {
        window.eval("window.dispatchEvent(new Event('petz-hide-screen-saver'))")?;
        if !active.fullscreen { window.set_fullscreen(false)?; }
        if !active.topmost { window.set_always_on_top(false)?; }
        crate::background::saver(&window, false)?;
        if active.minimized { window.minimize()?; } else { window.set_focus()?; }
        *state = None;
    }
    Ok(None)
}

pub fn menu(app: AppHandle, path: &str) -> bool {
    match path {
        "/__desktop/screensaver/activate" | "/__desktop/screensaver/dismiss" => {
            if let Err(error) = game_saver(&app, path.ends_with("/activate")) { report(&app, error); }
        }
        "/__desktop/screensaver/options" => {
            std::thread::spawn(move || { if let Err(e) = options() { report(&app, e); } });
        }
        _ => return false,
    }
    true
}

fn label(mode: Mode) -> &'static str {
    match mode { Mode::Show => "screensaver", Mode::Settings => "screensaver-settings", Mode::Preview(_) => "screensaver-preview" }
}

pub async fn show(app: &AppHandle, mode: Mode, incognito: bool) -> io::Result<tauri::WebviewWindow> {
    // WebView2 environments belong to the UI thread. Create the second
    // controller on that thread with the environment already serving Petz.
    if let Some(parent) = app.get_webview_window("main").or_else(|| app.webview_windows().into_values().next()) {
        let (send, receive) = tokio::sync::oneshot::channel();
        let app = app.clone();
        parent.with_webview(move |parent| {
            let _ = send.send(build_window(&app, mode, Some(parent), incognito));
        }).map_err(io::Error::other)?;
        return receive.await.map_err(io::Error::other)?;
    }
    build_window(app, mode, None, incognito)
}

pub fn build_window(app: &AppHandle, mode: Mode, parent: Option<tauri::webview::PlatformWebview>, incognito: bool) -> io::Result<tauri::WebviewWindow> {
    let name = label(mode);
    if let Some(window) = app.get_webview_window(name) {
        if !matches!(mode, Mode::Preview(_)) { window.set_focus().map_err(io::Error::other)?; }
        return Ok(window);
    }
    let query = match mode { Mode::Show => "1", Mode::Settings => "settings", Mode::Preview(_) => "1&preview=1" };
    let url = format!("http://127.0.0.1:47551/petz/?screensaver={query}").parse().map_err(io::Error::other)?;
    let owner = app.clone();
    let mut window = WebviewWindowBuilder::new(app, name, WebviewUrl::External(url))
        .incognito(incognito)
        .title("Petz Reframed Screen Saver").initialization_script("window.__REFRAMED_DESKTOP__=true;window.__REFRAMED_DESKTOP_PETZ__=true;window.__REFRAMED_DESKTOP_RESOURCES__=true;window.__REFRAMED_PETZ_SAVER_WINDOW__=true;window.addEventListener('contextmenu',event=>event.preventDefault(),true);")
        .on_navigation(move |url| {
            if url.scheme() != "http" || url.host_str() != Some("127.0.0.1") || url.port() != Some(47551) { return false; }
            if url.path() == "/__desktop/close" {
                if let Some(window) = owner.get_webview_window(name) { let _ = window.close(); }
                return false;
            }
            url.path() == "/petz/"
        });
    if let Some(parent) = parent {
        window = window.with_environment(parent.environment());
    }
    let mut bounds = Rect::default();
    match mode {
        Mode::Show => window = window.fullscreen(true).decorations(false).always_on_top(true),
        Mode::Settings => window = window.inner_size(440.0, 330.0).resizable(false),
        Mode::Preview(parent) => {
            if unsafe { GetClientRect(parent, &mut bounds) } == 0 { return Err(io::Error::last_os_error()); }
            window = window.visible(false).focused(false).decorations(false).skip_taskbar(true);
        }
    }
    let w = window.build().map_err(io::Error::other)?;
    if let Mode::Preview(parent) = mode {
        let hwnd = w.hwnd().map_err(io::Error::other)?.0 as isize;
        unsafe {
            let style = GetWindowLongW(hwnd, -16);
            SetWindowLongW(hwnd, -16, (style & !(0x80000000u32 as i32)) | 0x40000000);
            SetParent(hwnd, parent);
            if GetParent(hwnd) != parent || MoveWindow(hwnd, 0, 0, bounds.right, bounds.bottom, 1) == 0 {
                let error = io::Error::last_os_error();
                let _ = w.close();
                return Err(error);
            }
        }
        w.show().map_err(io::Error::other)?;
    }
    Ok(w)
}

fn session_file(app: &AppHandle) -> io::Result<PathBuf> {
    Ok(app.path().app_local_data_dir().map_err(io::Error::other)?.join("screen-saver-session"))
}

pub fn serve(router: Router, app: AppHandle, handoff: Option<std::sync::Arc<tokio::sync::Notify>>) -> io::Result<Router> {
    let mut bytes = [0u8; 32];
    if unsafe { BCryptGenRandom(0, bytes.as_mut_ptr(), bytes.len() as u32, 2) } != 0 {
        return Err(io::Error::other("Windows could not initialize the saver session"));
    }
    let token = bytes.iter().map(|b| format!("{b:02x}")).collect::<String>();
    let path = session_file(&app)?;
    fs::create_dir_all(path.parent().unwrap())?;
    fs::write(path, &token)?;
    Ok(router.route(SESSION, post(move |headers: HeaderMap| {
        let app = app.clone();
        let handoff = handoff.clone();
        let authorized = !headers.contains_key("origin") && !headers.contains_key("sec-fetch-site") &&
            headers.get(TOKEN_HEADER).and_then(|s| s.to_str().ok()) == Some(token.as_str());
        async move {
            if !authorized { return StatusCode::FORBIDDEN; }
            let mode = match headers.get("x-reframed-saver-mode").and_then(|s| s.to_str().ok()) {
                Some("transfer-listener") => {
                    let Some(handoff) = handoff else { return StatusCode::CONFLICT; };
                    handoff.notify_one();
                    return StatusCode::NO_CONTENT;
                }
                Some("show") => Mode::Show, Some("settings") => Mode::Settings,
                Some(text) => match preview_handle(text) { Some(h) => Mode::Preview(h), None => return StatusCode::BAD_REQUEST },
                None => return StatusCode::BAD_REQUEST,
            };
            if mode == Mode::Show && app.get_webview_window("main").is_some() {
                let (send, receive) = tokio::sync::oneshot::channel();
                let owner = app.clone();
                if app.run_on_main_thread(move || { let _ = send.send(game_saver(&owner, true)); }).is_err() {
                    return StatusCode::INTERNAL_SERVER_ERROR;
                }
                match receive.await {
                    Ok(Ok(Some(mut dismissed))) => {
                        let _ = dismissed.changed().await;
                        return StatusCode::NO_CONTENT;
                    }
                    Ok(Err(error)) => report(&app, error),
                    _ => {}
                }
                return StatusCode::INTERNAL_SERVER_ERROR;
            }
            match show(&app, mode, false).await {
                Ok(window) => {
                    let (closed, wait) = tokio::sync::watch::channel(false);
                    window.on_window_event(move |event| { if matches!(event, WindowEvent::Destroyed) { let _ = closed.send(true); } });
                    let mut wait = wait;
                    if app.get_webview_window(label(mode)).is_some() { let _ = wait.wait_for(|value| *value).await; }
                    StatusCode::NO_CONTENT
                }
                Err(e) => { report(&app, e); StatusCode::INTERNAL_SERVER_ERROR }
            }
        }
    })))
}

// Windows waits for the .scr process through the lifetime of its preview or
// full-screen window. A running game owns the stable origin and creates that
// window on request. Browser callers cannot supply the per-process credential.
pub fn forward(app: &AppHandle, mode: Mode) -> io::Result<()> {
    let arg = match mode { Mode::Show => "show".into(), Mode::Settings => "settings".into(), Mode::Preview(h) => (h as usize).to_string() };
    request(app, &arg, None)
}

fn request(app: &AppHandle, arg: &str, timeout: Option<Duration>) -> io::Result<()> {
    let token = fs::read_to_string(session_file(app)?)?;
    if token.len() != 64 || !token.bytes().all(|b| b.is_ascii_hexdigit()) { return Err(io::Error::other("Invalid saver session")); }
    let mut stream = TcpStream::connect_timeout(&"127.0.0.1:47551".parse().unwrap(), Duration::from_secs(3))?;
    stream.set_read_timeout(timeout)?;
    write!(stream, "POST {SESSION} HTTP/1.1\r\nHost: 127.0.0.1:47551\r\n{TOKEN_HEADER}: {token}\r\nX-Reframed-Saver-Mode: {arg}\r\nContent-Length: 0\r\nConnection: close\r\n\r\n")?;
    let mut status = [0u8; 12];
    stream.read_exact(&mut status)?;
    if &status != b"HTTP/1.1 204" { return Err(io::Error::other("Running Petz game did not accept the saver request")); }
    Ok(())
}

// Windows can launch its preview before the player opens the game. The
// preview keeps its window and native lifetime while the game takes over
// serving the identical resource tree and browser-storage origin.
pub fn take_over_listener(app: &AppHandle, port: u16) -> io::Result<std::net::TcpListener> {
    request(app, "transfer-listener", Some(Duration::from_secs(3)))?;
    let deadline = std::time::Instant::now() + Duration::from_secs(3);
    loop {
        match std::net::TcpListener::bind((std::net::Ipv4Addr::LOCALHOST, port)) {
            Err(e) if e.kind() == io::ErrorKind::AddrInUse && std::time::Instant::now() < deadline => {
                std::thread::sleep(Duration::from_millis(25));
            }
            result => return result,
        }
    }
}

pub fn mode() -> io::Result<Option<Mode>> {
    let exe = env::current_exe()?;
    launch_mode(Path::new(&exe).extension().is_some_and(|s| s.eq_ignore_ascii_case("scr")), &env::args().skip(1).collect::<Vec<_>>())
}

#[cfg(test)]
mod tests {
    use super::*;
    #[test]
    fn saver_switches_keep_settings_preview_and_game_startup_distinct() {
        for (scr, args, expected) in [
            (true, vec!["/S"], Some(Mode::Show)), (true, vec!["/p", "123"], Some(Mode::Preview(123))),
            (true, vec!["/P:456"], Some(Mode::Preview(456))), (true, vec!["/c:321"], Some(Mode::Settings)),
            (true, vec![], Some(Mode::Settings)), (false, vec!["/c"], None),
            (false, vec!["--screensaver"], Some(Mode::Show)),
        ] {
            assert_eq!(launch_mode(scr, &args.into_iter().map(str::to_owned).collect::<Vec<_>>()).unwrap(), expected);
        }
        assert!(launch_mode(true, &["/p".into(), "0".into()]).is_err());
    }
}
