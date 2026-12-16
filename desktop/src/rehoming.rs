use axum::{
    body::{to_bytes, Body},
    extract::{Request, State},
    http::{header, HeaderMap, Method, StatusCode},
    response::{IntoResponse, Response},
    routing::{any, post},
    Json, Router,
};
use std::{sync::{Arc, OnceLock, RwLock}, time::Duration};

const SITE: &str = "https://reframed.petzonline.party";
const PREFIX: &str = "/api/rehoming/";
// Up to 32 MiB of custom files and a 1 MiB pet, base64 encoded with a manifest.
const MAX_OFFER: usize = 45 * 1024 * 1024;
const MAX_RESPONSE: usize = 16 * 1024 * 1024;
static CLIENT: OnceLock<Result<reqwest::Client, reqwest::Error>> = OnceLock::new();
const SELECTION: &str = "x-reframed-rehome-origin";

// The local game origin and the origin the page selected. Rehome and the reports (reports.rs) each keep their own.
#[derive(Clone)]
pub(crate) struct Settings {
    local: String,
    selected: Arc<RwLock<String>>,
}

impl Settings {
    pub(crate) fn new(local: &str) -> Self {
        Self { local: local.to_owned(), selected: Arc::new(RwLock::new(SITE.to_owned())) }
    }
}

fn selected_origin(input: &str, local: &str) -> Option<String> {
    if input.is_empty() { return Some(SITE.to_string()); }
    if input.len() > 2048 || input.chars().any(|c| c.is_control() || c.is_whitespace()) { return None; }
    let (_, host) = input.strip_suffix('/').unwrap_or(input).split_once("://")?;
    if host.is_empty() || host.contains(['@', '/', '\\', '#', '?']) { return None; }
    let url = reqwest::Url::parse(input).ok()?;
    if !matches!(url.scheme(), "https" | "http") || !url.has_host() { return None; }
    let origin = url.origin().ascii_serialization();
    (origin != local).then_some(origin)
}

pub fn serve(router: Router, origin: &str) -> Router {
    let state = Settings::new(origin);
    let routes = Router::new().route("/api/rehoming/{*path}", any(forward))
        .route("/__desktop/rehoming/origin", post(select)).with_state(state);
    router.merge(routes)
}

fn body_limit(method: &Method, path: &str) -> Option<usize> {
    let tail = path.strip_prefix(PREFIX)?;
    if tail == "pets" && method == Method::POST { return Some(MAX_OFFER); }
    if matches!(tail, "pets" | "name-rules") && method == Method::GET { return Some(0); }
    let (id, action) = tail.strip_prefix("pets/")?.split_once('/')?;
    if id.len() != 24 || !id.bytes().all(|c| c.is_ascii_digit() || (b'a'..=b'f').contains(&c)) {
        return None;
    }
    if method == Method::GET && action == "preview" { return Some(0); }
    if method != Method::POST { return None; }
    match action {
        "claim" => Some(64),
        "renew" | "adopted" | "release" | "withdraw" => Some(256),
        _ => None,
    }
}

fn local_request(origin: &str, method: &Method, headers: &HeaderMap) -> bool {
    let all_origins = headers.get_all(header::ORIGIN);
    let mut origins = all_origins.iter();
    let allowed = match origins.next() {
        Some(value) => value.as_bytes() == origin.as_bytes() && origins.next().is_none(),
        None => method == Method::GET,
    };
    allowed && headers.get_all("sec-fetch-site").iter().all(|v| v.as_bytes() == b"same-origin")
}

fn failure(status: StatusCode, reason: &str) -> Response {
    (status, Json(serde_json::json!({"error": reason}))).into_response()
}

fn json_request(headers: &HeaderMap) -> bool {
    headers.get(header::CONTENT_TYPE).and_then(|v| v.to_str().ok()).and_then(|v| v.split(';').next())
        .is_some_and(|v| v.trim().eq_ignore_ascii_case("application/json"))
}

pub(crate) async fn select(State(settings): State<Settings>, request: Request) -> Response {
    #[derive(serde::Deserialize)]
    #[serde(deny_unknown_fields)]
    struct Selection { origin: String }
    if !local_request(&settings.local, request.method(), request.headers()) {
        return failure(StatusCode::FORBIDDEN, "Use the game page");
    }
    if !json_request(request.headers()) { return failure(StatusCode::UNSUPPORTED_MEDIA_TYPE, "Expected JSON"); }
    let bytes = match read_body(request.into_body(), 4096).await { Ok(bytes) => bytes, Err(error) => return error };
    let origin = serde_json::from_slice::<Selection>(&bytes).ok().and_then(|selection| selected_origin(&selection.origin, &settings.local));
    let Some(origin) = origin else { return failure(StatusCode::BAD_REQUEST, "invalid-origin"); };
    *settings.selected.write().unwrap_or_else(|err| err.into_inner()) = origin.clone();
    Json(serde_json::json!({"origin": origin})).into_response()
}

async fn read_body(body: Body, limit: usize) -> Result<axum::body::Bytes, Response> {
    match tokio::time::timeout(Duration::from_secs(10), to_bytes(body, limit)).await {
        Ok(Ok(bytes)) => Ok(bytes),
        Ok(Err(_)) => Err(failure(StatusCode::PAYLOAD_TOO_LARGE, "too-large")),
        Err(_) => Err(failure(StatusCode::REQUEST_TIMEOUT, "network")),
    }
}

async fn forward(State(settings): State<Settings>, request: Request) -> Response {
    let limit = body_limit(request.method(), request.uri().path());
    let response_limit = if request.uri().path().ends_with("/claim") { MAX_OFFER } else { MAX_RESPONSE };
    relay(&settings, request, limit, SELECTION, response_limit).await
}

// One request of the game page to the selected origin, with the same rules for Rehome and the reports: limit is the
// most body bytes its route takes (None: no such route), pin names the request header that must repeat the selected
// origin, max_response bounds the answer.
pub(crate) async fn relay(settings: &Settings, request: Request, limit: Option<usize>, pin: &str, max_response: usize) -> Response {
    let path = request.uri().path().to_owned();
    let method = request.method().clone();
    let Some(limit) = limit.filter(|_| request.uri().query().is_none()) else {
        return failure(StatusCode::NOT_FOUND, "Not found");
    };
    if !local_request(&settings.local, &method, request.headers()) {
        return failure(StatusCode::FORBIDDEN, "Use the game page");
    }
    let selected = settings.selected.read().unwrap_or_else(|err| err.into_inner()).clone();
    let expected = request.headers().get_all(pin);
    if expected.iter().count() != 1 || !expected.iter().any(|v| v.as_bytes() == selected.as_bytes()) {
        return failure(StatusCode::CONFLICT, "origin-changed");
    }
    if method == Method::POST && !json_request(request.headers()) {
        return failure(StatusCode::UNSUPPORTED_MEDIA_TYPE, "Expected JSON");
    }
    let body = match read_body(request.into_body(), limit).await { Ok(bytes) => bytes, Err(error) => return error };
    let client = CLIENT.get_or_init(|| reqwest::Client::builder()
        .redirect(reqwest::redirect::Policy::none())
        .connect_timeout(Duration::from_secs(5)).timeout(Duration::from_secs(20)).build());
    let Ok(client) = client else { return failure(StatusCode::SERVICE_UNAVAILABLE, "network"); };
    let mut upstream = client.request(method.clone(), format!("{selected}{path}")).header(header::ACCEPT, "application/json");
    if max_response == MAX_OFFER || (limit == MAX_OFFER && body.len() > 1024 * 1024) {
        upstream = upstream.timeout(Duration::from_secs(75));
    }
    if method == Method::POST {
        upstream = upstream.header(header::ORIGIN, selected.as_str()).header(header::CONTENT_TYPE, "application/json").body(body);
    }
    let Ok(mut answer) = upstream.send().await else { return failure(StatusCode::SERVICE_UNAVAILABLE, "network"); };
    let status = answer.status();
    if status.is_redirection() || !answer.headers().get(header::CONTENT_TYPE).and_then(|v| v.to_str().ok())
        .is_some_and(|v| v.split(';').next().is_some_and(|s| s.trim().eq_ignore_ascii_case("application/json"))) {
        return failure(StatusCode::BAD_GATEWAY, "network");
    }
    let mut bytes = Vec::new();
    loop {
        match answer.chunk().await {
            Ok(Some(chunk)) if chunk.len() <= max_response - bytes.len() => bytes.extend_from_slice(&chunk),
            Ok(None) => break,
            _ => return failure(StatusCode::BAD_GATEWAY, "network"),
        }
    }
    (status, [(header::CONTENT_TYPE, "application/json"), (header::CACHE_CONTROL, "no-store")], Body::from(bytes)).into_response()
}

#[cfg(test)]
mod tests {
    use super::*;
    use tower::ServiceExt;
    #[test]
    fn desktop_rehoming_allows_only_game_paths_and_methods() {
        let pet = "/api/rehoming/pets/aabbccddeeff001122334455/";
        for action in ["claim", "renew", "adopted", "release", "withdraw"] {
            assert!(body_limit(&Method::POST, &format!("{pet}{action}")).is_some());
            assert_eq!(body_limit(&Method::GET, &format!("{pet}{action}")), None);
        }
        assert_eq!(body_limit(&Method::GET, &format!("{pet}preview")), Some(0));
        for action in ["../claim", "%2e%2e/claim", "claim/", "/preview", ""] {
            assert_eq!(body_limit(&Method::POST, &format!("{pet}{action}")), None);
        }
        assert_eq!(body_limit(&Method::POST, "/api/rehoming/pets"), Some(MAX_OFFER));
        assert_eq!(body_limit(&Method::GET, "/api/rehoming/name-rules"), Some(0));
        assert_eq!(body_limit(&Method::POST, "/api/rehoming/name-rules"), None);
    }
    #[test]
    fn desktop_rehoming_requires_the_local_game_origin_for_mutations() {
        let origin = "http://127.0.0.1:47551";
        let mut headers = HeaderMap::new();
        assert!(local_request(origin, &Method::GET, &headers));
        assert!(!local_request(origin, &Method::POST, &headers));
        headers.insert(header::ORIGIN, origin.parse().unwrap());
        assert!(local_request(origin, &Method::POST, &headers));
        headers.insert("sec-fetch-site", "cross-site".parse().unwrap());
        assert!(!local_request(origin, &Method::GET, &headers));
        headers.remove("sec-fetch-site");
        headers.append(header::ORIGIN, SITE.parse().unwrap());
        assert!(!local_request(origin, &Method::POST, &headers));
    }

    #[test]
    fn desktop_rehoming_accepts_only_http_origins_without_credentials() {
        let local = "http://127.0.0.1:47551";
        for value in [local, "ftp://example.test", "https://user:secret@example.test",
            "https://@example.test", "https://example.test/pets", "https://example.test?x=1",
            "https://example.test/#fragment", "https://example.test/../", " https://example.test"] {
            assert!(selected_origin(value, local).is_none(), "{value}");
        }
        assert_eq!(selected_origin("", local).as_deref(), Some(SITE));
        assert_eq!(selected_origin("https://EXAMPLE.test:443/", local).as_deref(), Some("https://example.test"));
        assert_eq!(selected_origin("http://[::1]:8080", local).as_deref(), Some("http://[::1]:8080"));
    }

    #[tokio::test]
    async fn desktop_rehoming_forwards_only_to_the_selected_origin_and_preserves_responses() {
        let listener = tokio::net::TcpListener::bind("127.0.0.1:0").await.unwrap();
        let site = format!("http://{}", listener.local_addr().unwrap());
        let expected_site = site.clone();
        let hits = Arc::new(std::sync::atomic::AtomicUsize::new(0));
        let upstream_hits = hits.clone();
        let upstream = Router::new().route("/api/rehoming/pets", post(move |request: Request| async move {
            upstream_hits.fetch_add(1, std::sync::atomic::Ordering::Relaxed);
            assert_eq!(request.headers().get(header::ORIGIN).unwrap().to_str().unwrap(), expected_site);
            for key in ["cookie", "authorization", "x-forwarded-for", SELECTION] {
                assert!(!request.headers().contains_key(key));
            }
            assert_eq!(to_bytes(request.into_body(), 64).await.unwrap().as_ref(), br#"{"pet":"authored"}"#);
            (StatusCode::CREATED, Json(serde_json::json!({"id": "fixture"})))
        })).route("/api/rehoming/name-rules", axum::routing::get(|| async {
            axum::response::Redirect::temporary("/api/rehoming/pets")
        }));
        let server = tokio::spawn(async move { axum::serve(listener, upstream).await.unwrap(); });
        let local = "http://127.0.0.1:47551";
        let router = serve(Router::new(), local);
        let select_site = Request::post("/__desktop/rehoming/origin").header(header::ORIGIN, local)
            .header(header::CONTENT_TYPE, "application/json")
            .body(Body::from(serde_json::json!({"origin": site}).to_string())).unwrap();
        assert_eq!(router.clone().oneshot(select_site).await.unwrap().status(), StatusCode::OK);
        let stale = "http://127.0.0.1:1";
        for selected in [stale, site.as_str()] {
            let request = Request::post("/api/rehoming/pets").header(header::ORIGIN, local)
                .header(header::CONTENT_TYPE, "application/json").header(SELECTION, selected)
                .header("cookie", "private=example").header("authorization", "fixture").header("x-forwarded-for", "fixture")
                .body(Body::from(r#"{"pet":"authored"}"#)).unwrap();
            let answer = router.clone().oneshot(request).await.unwrap();
            if selected == stale {
                assert_eq!(answer.status(), StatusCode::CONFLICT);
                assert_eq!(hits.load(std::sync::atomic::Ordering::Relaxed), 0);
            } else {
                assert_eq!(answer.status(), StatusCode::CREATED);
                assert_eq!(to_bytes(answer.into_body(), 64).await.unwrap().as_ref(), br#"{"id":"fixture"}"#);
            }
        }
        let redirect = Request::get("/api/rehoming/name-rules").header(SELECTION, site.as_str())
            .body(Body::empty()).unwrap();
        assert_eq!(router.oneshot(redirect).await.unwrap().status(), StatusCode::BAD_GATEWAY);
        assert_eq!(hits.load(std::sync::atomic::Ordering::Relaxed), 1);
        server.abort();
    }
}
