// Native message dialogs for the desktop host, without tauri-plugin-dialog.
// tauri-plugin-dialog injects an init script that replaces window.alert and
// window.confirm with async IPC calls to plugin:dialog|message. That breaks
// synchronous confirm() checks (a Promise is always truthy) and fails under
// this app's closed Tauri capability list ("capabilities": []).
//
// Calling rfd directly keeps WebView2 (Windows) and WebKitGTK (Linux) on their
// own synchronous browser dialogs. On macOS, wry's WKUIDelegate does not
// implement JavaScript alert/confirm panels, so a same-origin loopback route
// presents a native sheet synchronously for window.alert and window.confirm.
use rfd::{AsyncMessageDialog, MessageButtons, MessageDialogResult};
use tauri::{AppHandle, Manager};
use tokio::sync::oneshot;

#[cfg(any(target_os = "macos", test))]
use axum::{
    extract::{DefaultBodyLimit, State},
    http::{header, HeaderMap, StatusCode},
    routing::post,
    Json, Router,
};
#[cfg(any(target_os = "macos", test))]
use serde::{Deserialize, Serialize};
#[cfg(any(target_os = "macos", test))]
use std::{future::Future, pin::Pin, sync::Arc};
#[cfg(any(target_os = "macos", test))]
use tokio::sync::Mutex;

#[cfg(any(target_os = "macos", test))]
pub const ROUTE: &str = "/__desktop/dialog";
#[cfg(any(target_os = "macos", test))]
const HEADER: &str = "x-reframed-dialog";
#[cfg(any(target_os = "macos", test))]
const MAX_BODY: usize = 64 * 1024;

// GTK3 passes strings through CString::new().unwrap(), so strip NUL bytes first.
fn sanitize(text: &str) -> String {
    text.replace('\0', "")
}

fn accepted(result: &MessageDialogResult, ok_label: Option<&str>) -> bool {
    match result {
        MessageDialogResult::Ok | MessageDialogResult::Yes => true,
        MessageDialogResult::Custom(label) => {
            ok_label.map_or(label == "Ok", |expected| label == expected)
        }
        _ => false,
    }
}

async fn show(
    app: &AppHandle,
    title: String,
    message: String,
    buttons: MessageButtons,
    parent_window: Option<&str>,
) -> tauri::Result<MessageDialogResult> {
    let (send, receive) = oneshot::channel();
    let handle = app.clone();
    let parent_label = parent_window.map(str::to_owned);
    app.run_on_main_thread(move || {
        let mut dialog = AsyncMessageDialog::new()
            .set_title(sanitize(&title))
            .set_description(sanitize(&message))
            .set_buttons(buttons);
        if let Some(label) = parent_label.as_deref() {
            if let Some(window) = handle.get_webview_window(label) {
                dialog = dialog.set_parent(&window);
            }
        }
        let future = dialog.show();
        tauri::async_runtime::spawn(async move {
            let _ = send.send(future.await);
        });
    })?;
    Ok(receive.await.unwrap_or(MessageDialogResult::Cancel))
}

pub async fn confirm_buttons(
    app: &AppHandle,
    title: &str,
    message: String,
    ok_label: &str,
    cancel_label: &str,
) -> tauri::Result<bool> {
    let result = show(
        app,
        title.to_owned(),
        message,
        MessageButtons::OkCancelCustom(ok_label.to_owned(), cancel_label.to_owned()),
        None,
    )
    .await?;
    Ok(accepted(&result, Some(ok_label)))
}

pub fn notify(app: &AppHandle, title: &'static str, message: String) {
    notify_then(app, title, message, || {});
}

pub fn notify_then(
    app: &AppHandle,
    title: &'static str,
    message: String,
    after: impl FnOnce() + Send + 'static,
) {
    let app = app.clone();
    tauri::async_runtime::spawn(async move {
        let _ = show(&app, title.to_owned(), message, MessageButtons::Ok, None).await;
        after();
    });
}

#[cfg(any(target_os = "macos", test))]
#[derive(Clone, Copy, Debug, Deserialize, PartialEq, Eq)]
#[serde(rename_all = "lowercase")]
enum DialogKind {
    Alert,
    Confirm,
}

#[cfg(any(target_os = "macos", test))]
#[derive(Deserialize)]
#[serde(rename_all = "camelCase", deny_unknown_fields)]
struct DialogRequest {
    kind: DialogKind,
    message: String,
}

#[cfg(any(target_os = "macos", test))]
#[derive(Serialize)]
struct DialogResponse {
    ok: bool,
}

#[cfg(any(target_os = "macos", test))]
type Presenter = Arc<
    dyn Fn(DialogKind, String) -> Pin<Box<dyn Future<Output = Result<bool, ()>> + Send>>
        + Send
        + Sync,
>;

#[cfg(any(target_os = "macos", test))]
#[derive(Clone)]
struct DialogState {
    origin: String,
    active: Arc<Mutex<()>>,
    present: Presenter,
}

#[cfg(any(target_os = "macos", test))]
fn authorized(headers: &HeaderMap, origin: &str) -> bool {
    let all_origins = headers.get_all(header::ORIGIN);
    let mut origins = all_origins.iter();
    let origin_matches = origins
        .next()
        .is_some_and(|value| value.as_bytes() == origin.as_bytes())
        && origins.next().is_none();
    origin_matches
        && headers
            .get(HEADER)
            .is_some_and(|value| value.as_bytes() == b"1")
        && headers
            .get_all("sec-fetch-site")
            .iter()
            .all(|value| value.as_bytes() == b"same-origin")
}

#[cfg(any(target_os = "macos", test))]
async fn handle(
    State(state): State<DialogState>,
    headers: HeaderMap,
    Json(request): Json<DialogRequest>,
) -> Result<Json<DialogResponse>, (StatusCode, &'static str)> {
    if !authorized(&headers, &state.origin) {
        return Err((StatusCode::FORBIDDEN, "Use the game page"));
    }
    let _guard = state.active.lock().await;
    let ok = (state.present)(request.kind, request.message)
        .await
        .map_err(|()| (StatusCode::INTERNAL_SERVER_ERROR, "Could not show dialog"))?;
    Ok(Json(DialogResponse { ok }))
}

#[cfg(any(target_os = "macos", test))]
fn serve_with<F, Fut>(routes: Router, origin: &str, present: F) -> Router
where
    F: Fn(DialogKind, String) -> Fut + Send + Sync + 'static,
    Fut: Future<Output = Result<bool, ()>> + Send + 'static,
{
    let state = DialogState {
        origin: origin.to_owned(),
        active: Arc::new(Mutex::new(())),
        present: Arc::new(move |kind, message| Box::pin(present(kind, message))),
    };
    routes.merge(
        Router::new()
            .route(ROUTE, post(handle))
            .layer(DefaultBodyLimit::max(MAX_BODY))
            .with_state(state),
    )
}

#[cfg(target_os = "macos")]
pub fn serve(routes: Router, app: AppHandle, origin: &str) -> Router {
    let title = app
        .config()
        .product_name
        .clone()
        .unwrap_or_else(|| "Reframed".to_owned());
    serve_with(routes, origin, move |kind, message| {
        let app = app.clone();
        let title = title.clone();
        async move {
            let buttons = match kind {
                DialogKind::Alert => MessageButtons::Ok,
                DialogKind::Confirm => MessageButtons::OkCancel,
            };
            let result = show(&app, title, message, buttons, Some("main"))
                .await
                .map_err(|_| ())?;
            Ok(match kind {
                DialogKind::Alert => true,
                DialogKind::Confirm => accepted(&result, None),
            })
        }
    })
}

#[cfg(any(target_os = "macos", test))]
pub fn webview_script(origin: &str) -> String {
    let quoted_origin = serde_json::to_string(origin).expect("origin string serializes to JSON");
    format!(
        r#"(() => {{
  const origin = {quoted_origin};
  const call = (kind, message) => {{
    if (window.location.origin !== origin) return false;
    try {{
      const request = new XMLHttpRequest();
      request.open('POST', '{ROUTE}', false);
      request.setRequestHeader('Content-Type', 'application/json');
      request.setRequestHeader('{HEADER}', '1');
      request.send(JSON.stringify({{ kind, message }}));
      if (request.status !== 200) return false;
      return JSON.parse(request.responseText).ok === true;
    }} catch {{
      return false;
    }}
  }};
  window.alert = function alert(message) {{
    call('alert', arguments.length ? String(message) : '');
  }};
  window.confirm = function confirm(message) {{
    return call('confirm', arguments.length ? String(message) : '');
  }};
}})();"#
    )
}

#[cfg(test)]
mod tests {
    use super::*;
    use axum::{
        body::{to_bytes, Body},
        extract::Request,
    };
    use std::sync::Mutex as StdMutex;
    use tower::ServiceExt;

    const LOCAL: &str = "http://127.0.0.1:47551";

    #[test]
    fn desktop_dialog_acceptance_and_sanitization_match_platform_results() {
        assert!(accepted(&MessageDialogResult::Ok, None));
        assert!(accepted(&MessageDialogResult::Yes, None));
        assert!(!accepted(&MessageDialogResult::Cancel, None));
        assert!(!accepted(&MessageDialogResult::No, None));
        assert!(accepted(&MessageDialogResult::Custom("Update".into()), Some("Update")));
        assert!(!accepted(&MessageDialogResult::Custom("Later".into()), Some("Update")));
        assert!(accepted(&MessageDialogResult::Ok, Some("Update")));
        assert_eq!(sanitize("Discard\0 edits?\0"), "Discard edits?");
    }

    #[test]
    fn desktop_dialog_macos_script_keeps_alert_and_confirm_synchronous() {
        let script = webview_script(LOCAL);
        assert!(script.contains(LOCAL));
        assert!(script.contains("request.open('POST', '/__desktop/dialog', false)"));
        assert!(!script.contains("async function"));
        assert!(!script.contains("plugin:dialog"));
    }

    #[tokio::test]
    async fn desktop_dialog_route_requires_same_origin_header_and_dispatches_kinds() {
        let seen = Arc::new(StdMutex::new(Vec::<(DialogKind, String)>::new()));
        let recorded = seen.clone();
        let router = serve_with(Router::new(), LOCAL, move |kind, message| {
            recorded.lock().unwrap().push((kind, message.clone()));
            async move { Ok(kind == DialogKind::Alert || message == "allow") }
        });

        let post_dialog = |origin: Option<&str>, header_value: Option<&str>, fetch_site: Option<&str>, body: String| {
            let mut builder = Request::post(ROUTE).header(header::CONTENT_TYPE, "application/json");
            if let Some(value) = origin {
                builder = builder.header(header::ORIGIN, value);
            }
            if let Some(value) = header_value {
                builder = builder.header(HEADER, value);
            }
            if let Some(value) = fetch_site {
                builder = builder.header("sec-fetch-site", value);
            }
            builder.body(Body::from(body)).unwrap()
        };

        for request in [
            post_dialog(None, Some("1"), Some("same-origin"), r#"{"kind":"confirm","message":"allow"}"#.into()),
            post_dialog(Some("https://elsewhere.example"), Some("1"), Some("same-origin"), r#"{"kind":"confirm","message":"allow"}"#.into()),
            post_dialog(Some(LOCAL), None, Some("same-origin"), r#"{"kind":"confirm","message":"allow"}"#.into()),
            post_dialog(Some(LOCAL), Some("1"), Some("cross-site"), r#"{"kind":"confirm","message":"allow"}"#.into()),
        ] {
            assert_eq!(router.clone().oneshot(request).await.unwrap().status(), StatusCode::FORBIDDEN);
        }

        let unknown = post_dialog(Some(LOCAL), Some("1"), Some("same-origin"), r#"{"kind":"confirm","message":"x","extra":1}"#.into());
        assert_eq!(router.clone().oneshot(unknown).await.unwrap().status(), StatusCode::UNPROCESSABLE_ENTITY);

        let oversized = post_dialog(
            Some(LOCAL),
            Some("1"),
            Some("same-origin"),
            serde_json::json!({"kind": "alert", "message": "x".repeat(MAX_BODY)}).to_string(),
        );
        assert_eq!(router.clone().oneshot(oversized).await.unwrap().status(), StatusCode::PAYLOAD_TOO_LARGE);
        assert!(seen.lock().unwrap().is_empty());

        for (kind, message, expected) in [
            ("confirm", "allow", true),
            ("confirm", "deny", false),
            ("alert", "saved", true),
        ] {
            let response = router
                .clone()
                .oneshot(post_dialog(
                    Some(LOCAL),
                    Some("1"),
                    Some("same-origin"),
                    serde_json::json!({"kind": kind, "message": message}).to_string(),
                ))
                .await
                .unwrap();
            assert_eq!(response.status(), StatusCode::OK);
            let bytes = to_bytes(response.into_body(), 128).await.unwrap();
            assert_eq!(
                serde_json::from_slice::<serde_json::Value>(&bytes).unwrap(),
                serde_json::json!({"ok": expected})
            );
        }

        assert_eq!(
            *seen.lock().unwrap(),
            vec![
                (DialogKind::Confirm, "allow".into()),
                (DialogKind::Confirm, "deny".into()),
                (DialogKind::Alert, "saved".into()),
            ]
        );
    }
}
