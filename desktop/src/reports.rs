// Crash and bug reports of the desktop game (Petz 5's Send report, web/petz/browser-report-server.js). The desktop
// app's own server takes no reports, so the page asks the report server the player chose in Online Options for its
// settings (GET) and sends a report there (POST), both through this forwarder, with Rehome's rules (rehoming.rs): only
// the local game page, a selection of its own (POST /__desktop/reports/origin, an HTTP(S) origin without credentials,
// the public site by default) repeated in every request, bounded bodies and answers, no redirects, no cookies, and the
// selected origin as the request's Origin, which its server takes as its own page's.
use crate::rehoming::{relay, select, Settings};
use axum::{
    extract::{Request, State},
    http::Method,
    response::Response,
    routing::{any, post},
    Router,
};

const ROUTE: &str = "/api/crash-reports";
const SELECTION: &str = "x-reframed-report-origin";
// The largest report a server takes, every limit of server/shared/crash_reports.py at its highest
// (CrashReportConfig.max_request_bytes): 262144 bytes of text JSON-escaped, an 8 MiB picture and a 32 MiB saved game in
// base64. The page itself keeps under the chosen server's own maxRequestBytes.
const MAX_REPORT: usize = 6 * 262_144 + 1024 + 4 * ((8_388_608 + 2) / 3) + 4 * ((33_554_432 + 2) / 3);
// A server answers with its settings, a receipt or a refusal: a few hundred bytes.
const MAX_RESPONSE: usize = 64 * 1024;

pub fn serve(router: Router, origin: &str) -> Router {
    let routes = Router::new().route(ROUTE, any(forward))
        .route("/__desktop/reports/origin", post(select)).with_state(Settings::new(origin));
    router.merge(routes)
}

fn body_limit(method: &Method) -> Option<usize> {
    match *method {
        Method::GET => Some(0),
        Method::POST => Some(MAX_REPORT),
        _ => None,
    }
}

async fn forward(State(settings): State<Settings>, request: Request) -> Response {
    let limit = body_limit(request.method());
    relay(&settings, request, limit, SELECTION, MAX_RESPONSE).await
}

#[cfg(test)]
mod tests {
    use super::*;
    use axum::{
        body::{to_bytes, Body},
        http::{header, StatusCode},
        Json,
    };
    use std::sync::{atomic::{AtomicUsize, Ordering}, Arc};
    use tower::ServiceExt;

    const LOCAL: &str = "http://127.0.0.1:47551";

    fn choose(origin: &str) -> Request {
        Request::post("/__desktop/reports/origin").header(header::ORIGIN, LOCAL).header(header::CONTENT_TYPE, "application/json")
            .body(Body::from(serde_json::json!({"origin": origin}).to_string())).unwrap()
    }

    #[test]
    fn desktop_reports_take_only_their_methods_and_the_largest_report_a_server_takes() {
        assert_eq!(body_limit(&Method::GET), Some(0));
        assert_eq!(body_limit(&Method::POST), Some(MAX_REPORT));
        for method in [Method::PUT, Method::DELETE, Method::PATCH, Method::OPTIONS, Method::HEAD] {
            assert_eq!(body_limit(&method), None, "{method}");
        }
        // 6 x 262144 + 1024 = 1573888, and 8 MiB and 32 MiB in base64: 11184812 and 44739244.
        assert_eq!(MAX_REPORT, 57_497_944);
    }

    #[tokio::test]
    async fn desktop_reports_forward_only_to_the_selected_origin_and_keep_its_answers() {
        let listener = tokio::net::TcpListener::bind("127.0.0.1:0").await.unwrap();
        let site = format!("http://{}", listener.local_addr().unwrap());
        let expected_site = site.clone();
        let hits = Arc::new(AtomicUsize::new(0));
        let upstream_hits = hits.clone();
        let upstream = Router::new().route(ROUTE, axum::routing::get(|| async {
            Json(serde_json::json!({"enabled": true, "maxBytes": 65536}))
        }).post(move |request: Request| async move {
            upstream_hits.fetch_add(1, Ordering::Relaxed);
            assert_eq!(request.headers().get(header::ORIGIN).unwrap().to_str().unwrap(), expected_site);
            for key in ["cookie", "authorization", "x-forwarded-for", SELECTION] {
                assert!(!request.headers().contains_key(key));
            }
            assert_eq!(to_bytes(request.into_body(), 64).await.unwrap().as_ref(), br#"{"code":"RF-1234ABCD"}"#);
            (StatusCode::CREATED, Json(serde_json::json!({"id": "fixture"})))
        }));
        let server = tokio::spawn(async move { axum::serve(listener, upstream).await.unwrap(); });
        let router = serve(crate::rehoming::serve(Router::new(), LOCAL), LOCAL);
        assert_eq!(router.clone().oneshot(choose(&site)).await.unwrap().status(), StatusCode::OK);
        // Rehome keeps its own server: the report server was not selected for it.
        let rehome = Request::get("/api/rehoming/pets").header("x-reframed-rehome-origin", site.as_str()).body(Body::empty()).unwrap();
        assert_eq!(router.clone().oneshot(rehome).await.unwrap().status(), StatusCode::CONFLICT);
        let settings = Request::get(ROUTE).header(SELECTION, site.as_str()).body(Body::empty()).unwrap();
        let answer = router.clone().oneshot(settings).await.unwrap();
        assert_eq!(answer.status(), StatusCode::OK);
        assert_eq!(to_bytes(answer.into_body(), 256).await.unwrap().as_ref(), br#"{"enabled":true,"maxBytes":65536}"#);
        let report = |selected: &str, origin: &str, kind: &str| Request::post(ROUTE).header(header::ORIGIN, origin)
            .header(header::CONTENT_TYPE, kind).header(SELECTION, selected)
            .header("cookie", "private=example").header("authorization", "fixture").header("x-forwarded-for", "fixture")
            .body(Body::from(r#"{"code":"RF-1234ABCD"}"#)).unwrap();
        for (request, status) in [
            (report("http://127.0.0.1:1", LOCAL, "application/json"), StatusCode::CONFLICT),
            (report(&site, "https://elsewhere.example", "application/json"), StatusCode::FORBIDDEN),
            (report(&site, LOCAL, "text/plain"), StatusCode::UNSUPPORTED_MEDIA_TYPE),
        ] {
            assert_eq!(router.clone().oneshot(request).await.unwrap().status(), status);
        }
        assert_eq!(hits.load(Ordering::Relaxed), 0);
        let answer = router.clone().oneshot(report(&site, LOCAL, "application/json")).await.unwrap();
        assert_eq!(answer.status(), StatusCode::CREATED);
        assert_eq!(answer.headers().get(header::CACHE_CONTROL).unwrap(), "no-store");
        assert_eq!(to_bytes(answer.into_body(), 64).await.unwrap().as_ref(), br#"{"id":"fixture"}"#);
        assert_eq!(hits.load(Ordering::Relaxed), 1);
        for request in [
            Request::get("/api/crash-reports?x=1").header(SELECTION, site.as_str()).body(Body::empty()).unwrap(),
            Request::put(ROUTE).header(header::ORIGIN, LOCAL).header(SELECTION, site.as_str()).body(Body::empty()).unwrap(),
        ] {
            assert_eq!(router.clone().oneshot(request).await.unwrap().status(), StatusCode::NOT_FOUND);
        }
        assert_eq!(hits.load(Ordering::Relaxed), 1);
        server.abort();
    }

    #[tokio::test]
    async fn desktop_reports_refuse_an_answer_too_large_or_redirected() {
        let listener = tokio::net::TcpListener::bind("127.0.0.1:0").await.unwrap();
        let site = format!("http://{}", listener.local_addr().unwrap());
        let upstream = Router::new().route(ROUTE, axum::routing::get(|| async {
            Json(serde_json::json!({"error": "x".repeat(MAX_RESPONSE)}))
        }).post(|| async { axum::response::Redirect::temporary("/elsewhere") }));
        let server = tokio::spawn(async move { axum::serve(listener, upstream).await.unwrap(); });
        let router = serve(Router::new(), LOCAL);
        assert_eq!(router.clone().oneshot(choose(&site)).await.unwrap().status(), StatusCode::OK);
        let large = Request::get(ROUTE).header(SELECTION, site.as_str()).body(Body::empty()).unwrap();
        assert_eq!(router.clone().oneshot(large).await.unwrap().status(), StatusCode::BAD_GATEWAY);
        let moved = Request::post(ROUTE).header(header::ORIGIN, LOCAL).header(header::CONTENT_TYPE, "application/json")
            .header(SELECTION, site.as_str()).body(Body::from("{}")).unwrap();
        assert_eq!(router.oneshot(moved).await.unwrap().status(), StatusCode::BAD_GATEWAY);
        server.abort();
    }
}
