// The Petz WebView owns the tools and the assets. Its private poll session and
// the MCP client's bearer credential are separate and live only in this process.
use axum::{
    body::to_bytes,
    extract::{Request, State},
    http::{header, HeaderMap, Method, StatusCode},
    response::{IntoResponse, Response},
    routing::{any, post},
    Json, Router,
};
use serde_json::{json, Value};
use std::{collections::HashSet, net::Ipv4Addr, sync::Arc, time::Duration};
use subtle::ConstantTimeEq;
use tokio::{
    net::TcpListener,
    sync::{oneshot, Mutex, Notify, Semaphore},
    time::{timeout, timeout_at, Instant},
};

const MAX_REQUEST: usize = 1024 * 1024;
const MAX_REPLY: usize = 8 * MAX_REQUEST;
const MAX_CALLS: usize = 8;
const IDLE: Duration = Duration::from_secs(120);
const CALL_TIME: Duration = Duration::from_secs(90);
const VERSIONS: &[&str] = &["2025-11-25", "2025-06-18", "2025-03-26"];

struct Bridge {
    origin: String,
    current: Mutex<Option<Session>>,
    client_readers: Semaphore,
    page_readers: Semaphore,
}

struct Session {
    key: String,
    tools: Value,
    last_poll: Instant,
    serial: u64,
    calls: Vec<Call>,
    ready: Arc<Notify>,
    stop: Arc<Notify>,
}

struct Call {
    id: u64,
    request_id: Value,
    message: Option<Value>,
    answer: oneshot::Sender<Value>,
}

impl Drop for Session {
    fn drop(&mut self) {
        // Dropping the senders also releases every waiting tools/call.
        self.ready.notify_one();
        self.stop.notify_one();
    }
}

#[derive(Clone)]
struct Endpoint {
    bridge: Arc<Bridge>,
    authority: String,
    bearer: String,
    key: String,
}

fn secret() -> Result<String, StatusCode> {
    let mut bytes = [0; 32];
    getrandom::fill(&mut bytes).map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?;
    Ok(crate::digest_hex(&bytes))
}

fn matches_header(headers: &HeaderMap, name: &str, value: &str) -> bool {
    let values = headers.get_all(name);
    let mut values = values.iter();
    values.next().is_some_and(|v| bool::from(v.as_bytes().ct_eq(value.as_bytes()))) && values.next().is_none()
}

fn local_host(request: &Request, authority: &str) -> bool {
    matches_header(request.headers(), "host", authority)
        && request.uri().authority().is_none_or(|v| v.as_str() == authority)
        && request.headers().get_all("sec-fetch-site").iter().all(|v| v == "same-origin")
}

async fn body(readers: &Semaphore, request: Request, limit: usize) -> Result<Value, StatusCode> {
    let _reader = readers.try_acquire().map_err(|_| StatusCode::TOO_MANY_REQUESTS)?;
    let mime = request.headers().get(header::CONTENT_TYPE).and_then(|v| v.to_str().ok())
        .and_then(|v| v.split(';').next()).unwrap_or("").trim();
    if !mime.eq_ignore_ascii_case("application/json") { return Err(StatusCode::UNSUPPORTED_MEDIA_TYPE); }
    let bytes = timeout(Duration::from_secs(5), to_bytes(request.into_body(), limit)).await
        .map_err(|_| StatusCode::REQUEST_TIMEOUT)?.map_err(|_| StatusCode::PAYLOAD_TOO_LARGE)?;
    serde_json::from_slice(&bytes).map_err(|_| StatusCode::BAD_REQUEST)
}

fn valid_tools(tools: &Value) -> bool {
    let Some(list) = tools.as_array() else { return false };
    let mut names = HashSet::new();
    (1..=128).contains(&list.len()) && list.iter().all(|tool| {
        let name = tool["name"].as_str().unwrap_or("");
        (1..=128).contains(&name.len()) && names.insert(name)
            && name.bytes().all(|c| c.is_ascii_alphanumeric() || b"_.-".contains(&c))
            && tool["inputSchema"]["type"] == "object"
    })
}

impl Bridge {
    fn new(origin: &str) -> Self {
        // Uploads from a client must never prevent the player from stopping it.
        Self {
            origin: origin.to_owned(), current: Mutex::new(None),
            client_readers: Semaphore::new(4), page_readers: Semaphore::new(4),
        }
    }

    async fn start(self: &Arc<Self>, tools: Value) -> Result<Value, StatusCode> {
        if !valid_tools(&tools) { return Err(StatusCode::BAD_REQUEST); }
        let mut current = self.current.lock().await;
        if current.is_some() { return Err(StatusCode::CONFLICT); }
        let listener = TcpListener::bind((Ipv4Addr::LOCALHOST, 0)).await.map_err(|_| StatusCode::SERVICE_UNAVAILABLE)?;
        let authority = listener.local_addr().map_err(|_| StatusCode::SERVICE_UNAVAILABLE)?.to_string();
        let token = secret()?;
        let key = secret()?;
        let stop = Arc::new(Notify::new());
        let endpoint = Endpoint {
            bridge: self.clone(), authority: authority.clone(), bearer: format!("Bearer {token}"), key: key.clone(),
        };
        *current = Some(Session {
            key: key.clone(), tools, last_poll: Instant::now(), serial: 0, calls: Vec::new(),
            ready: Arc::new(Notify::new()), stop: stop.clone(),
        });
        let app = Router::new().route("/mcp", any(mcp)).with_state(endpoint.clone());
        tokio::spawn(async move {
            let _ = axum::serve(listener, app).with_graceful_shutdown(endpoint.shutdown(stop)).await;
        });
        Ok(json!({"url": format!("http://{authority}/mcp"), "token": token, "session": key}))
    }

    async fn next(&self, key: &str) -> Result<Value, StatusCode> {
        let deadline = Instant::now() + Duration::from_secs(2);
        loop {
            let ready = {
                let mut current = self.current.lock().await;
                let session = active(&mut current, key)?;
                session.last_poll = Instant::now();
                session.calls.retain(|c| !c.answer.is_closed());
                if let Some(call) = session.calls.iter_mut().find_map(|c| c.message.take()) {
                    return Ok(call);
                }
                session.ready.clone()
            };
            if timeout_at(deadline, ready.notified()).await.is_err() { return Ok(json!({})); }
        }
    }
}

fn active<'a>(current: &'a mut Option<Session>, key: &str) -> Result<&'a mut Session, StatusCode> {
    if current.as_ref().is_some_and(|s| s.last_poll.elapsed() >= IDLE) { *current = None; }
    current.as_mut().filter(|s| bool::from(s.key.as_bytes().ct_eq(key.as_bytes()))).ok_or(StatusCode::GONE)
}

async fn editor(bridge: Arc<Bridge>, command: &str, request: Request)
    -> Result<Json<Value>, StatusCode>
{
    let headers = request.headers();
    if !local_host(&request, bridge.origin.trim_start_matches("http://"))
        || !matches_header(headers, "origin", &bridge.origin)
        || !matches_header(headers, "x-reframed-editor", "1") {
        return Err(StatusCode::FORBIDDEN);
    }
    let limit = match command {
        "start" => MAX_REQUEST, "reply" => MAX_REPLY, "next" | "pending" | "stop" => 256,
        _ => return Err(StatusCode::NOT_FOUND),
    };
    let mut input = body(&bridge.page_readers, request, limit).await?;
    if command == "start" {
        let tools = input.get_mut("tools").ok_or(StatusCode::BAD_REQUEST)?.take();
        return bridge.start(tools).await.map(Json);
    }
    let key = input["session"].as_str().ok_or(StatusCode::BAD_REQUEST)?;
    if command == "next" { return bridge.next(key).await.map(Json); }
    let mut current = bridge.current.lock().await;
    let session = active(&mut current, key)?;
    if command == "stop" {
        *current = None;
    } else {
        let id = input["id"].as_u64().ok_or(StatusCode::BAD_REQUEST)?;
        if command == "pending" {
            let active = session.calls.iter().any(|call| call.id == id && call.message.is_none() && !call.answer.is_closed());
            return Ok(Json(json!({"active":active})));
        }
        let result = input.get_mut("result").ok_or(StatusCode::BAD_REQUEST)?.take();
        if !result["content"].is_array() { return Err(StatusCode::BAD_REQUEST); }
        let index = session.calls.iter().position(|c| c.id == id && c.message.is_none()).ok_or(StatusCode::GONE)?;
        session.calls.remove(index).answer.send(result).map_err(|_| StatusCode::GONE)?;
        session.last_poll = Instant::now();
    }
    Ok(Json(json!({})))
}

impl Endpoint {
    // Only requests from the private editor page refresh the deadline. An MCP
    // client cannot keep a listener alive after the window has gone away.
    async fn shutdown(self, stop: Arc<Notify>) {
        loop {
            let deadline = {
                let mut current = self.bridge.current.lock().await;
                let Ok(session) = active(&mut current, &self.key) else { return };
                session.last_poll + IDLE
            };
            if timeout_at(deadline, stop.notified()).await.is_ok() { return; }
        }
    }
}

fn rpc_error(id: &Value, code: i32, message: &str) -> Response {
    Json(json!({"jsonrpc":"2.0","id":id,"error":{"code":code,"message":message}})).into_response()
}

async fn mcp(State(endpoint): State<Endpoint>, request: Request) -> Response {
    let headers = request.headers();
    if !local_host(&request, &endpoint.authority) || (headers.contains_key(header::ORIGIN)
        && !matches_header(headers, "origin", &format!("http://{}", endpoint.authority))) {
        return StatusCode::FORBIDDEN.into_response();
    }
    if !matches_header(headers, "authorization", &endpoint.bearer) {
        return (StatusCode::UNAUTHORIZED, [(header::WWW_AUTHENTICATE, "Bearer")]).into_response();
    }
    if request.method() != Method::POST {
        return (StatusCode::METHOD_NOT_ALLOWED, [(header::ALLOW, "POST")]).into_response();
    }
    if headers.contains_key("mcp-protocol-version")
        && !VERSIONS.iter().any(|version| matches_header(headers, "mcp-protocol-version", version)) {
        return StatusCode::BAD_REQUEST.into_response();
    }
    let message = match body(&endpoint.bridge.client_readers, request, MAX_REQUEST).await {
        Ok(value) => value,
        Err(status) => return status.into_response(),
    };
    let mut current = endpoint.bridge.current.lock().await;
    let Ok(session) = active(&mut current, &endpoint.key) else { return StatusCode::GONE.into_response() };
    let method = message["method"].as_str().unwrap_or("");
    if message["jsonrpc"] != "2.0" || method.is_empty() {
        return rpc_error(&Value::Null, -32600, "Invalid request");
    }
    if message.get("id").is_none() && method.starts_with("notifications/") {
        if method == "notifications/cancelled" {
            let cancelled = &message["params"]["requestId"];
            session.calls.retain(|c| &c.request_id != cancelled);
        }
        return StatusCode::ACCEPTED.into_response();
    }
    let id = &message["id"];
    if !id.is_string() && !id.is_i64() && !id.is_u64() {
        return rpc_error(&Value::Null, -32600, "Invalid request ID");
    }
    let result = match method {
        "initialize" => {
            let requested = message["params"]["protocolVersion"].as_str().unwrap_or("");
            let version = if VERSIONS.contains(&requested) { requested } else { VERSIONS[0] };
            json!({"protocolVersion":version,"capabilities":{"tools":{}},
                "instructions":"Call editor_target first for the selected game, active session, MCP workFolder and exportFolder paths, formats and hexOptions. Use list_work_files, stage_work_file and write_work_file (or pass workFile directly) to read and write files in the MCP work folder, and export_bundle or export_asset to write finished ZIP bundles and assets into exportFolder. Use list_sessions, switch_session or create_session to manage workbench sessions, and pass sessionId on session tools to target a specific session even if the player switches sessions in the editor. Create palettes and transparent textures with create_palette and create_texture, link them to the draft, then use validate_asset and the live Test Pen. Only the player can install files.",
                "serverInfo":{"name":"petz-reframed-editor","version":env!("CARGO_PKG_VERSION")}})
        }
        "ping" => json!({}),
        "tools/list" => json!({"tools":session.tools}),
        "tools/call" => {
            let params = &message["params"];
            if !session.tools.as_array().unwrap().iter().any(|tool| tool["name"] == params["name"]) {
                return rpc_error(id, -32602, "Unknown editor tool");
            }
            let args = params.get("arguments");
            if args.is_some_and(|v| !v.is_object()) { return rpc_error(id, -32602, "Expected an arguments object"); }
            session.calls.retain(|c| !c.answer.is_closed());
            if session.calls.len() >= MAX_CALLS { return rpc_error(id, -32000, "Editor queue full"); }
            let (answer, receive) = oneshot::channel();
            session.serial += 1;
            let serial = session.serial;
            let payload = json!({"id":serial,"name":params["name"],"arguments":args.unwrap_or(&json!({}))});
            session.calls.push(Call { id: serial, request_id: id.clone(), message: Some(payload), answer });
            session.ready.notify_one();
            drop(current);
            match timeout(CALL_TIME, receive).await {
                Ok(Ok(result)) => result,
                Ok(Err(_)) => return rpc_error(id, -32000, "Editor closed or request cancelled"),
                Err(_) => return rpc_error(id, -32000, "Editor timed out"),
            }
        }
        _ => return rpc_error(id, -32601, "Method not found"),
    };
    Json(json!({"jsonrpc":"2.0","id":id,"result":result})).into_response()
}

pub fn serve(mut routes: Router, origin: &str) -> Router {
    let bridge = Arc::new(Bridge::new(origin));
    // Keep editor.js and its imports on the desktop payload's static file service.
    for command in ["start", "next", "pending", "reply", "stop"] {
        let bridge = bridge.clone();
        routes = routes.route(&format!("/__desktop_editor/{command}"), post(move |request: Request| editor(bridge, command, request)));
    }
    routes
}

#[cfg(test)]
mod tests {
    use super::*;
    use axum::body::Body;
    use tower::ServiceExt;

    const LOCAL: &str = "http://127.0.0.1:47551";

    fn control(command: &str, body: Value) -> Request {
        Request::post(format!("/__desktop_editor/{command}"))
            .header(header::HOST, "127.0.0.1:47551")
            .header(header::ORIGIN, LOCAL)
            .header(header::CONTENT_TYPE, "application/json")
            .header("x-reframed-editor", "1")
            .body(Body::from(body.to_string())).unwrap()
    }

    async fn send(routes: &Router, command: &str, body: Value) -> Value {
        let response = routes.clone().oneshot(control(command, body)).await.unwrap();
        assert_eq!(response.status(), StatusCode::OK, "{command}");
        serde_json::from_slice(&to_bytes(response.into_body(), MAX_REPLY).await.unwrap()).unwrap()
    }

    fn tools() -> Value {
        json!({"tools":[{"name":"inspect","inputSchema":{"type":"object"}}]})
    }

    fn client() -> reqwest::Client {
        reqwest::Client::builder().no_proxy().timeout(Duration::from_secs(20)).build().unwrap()
    }

    fn rpc(client: &reqwest::Client, start: &Value, message: Value) -> reqwest::RequestBuilder {
        client.post(start["url"].as_str().unwrap()).bearer_auth(start["token"].as_str().unwrap()).json(&message)
    }

    async fn next(routes: &Router, page: &Value) -> Value {
        timeout(Duration::from_secs(10), async {
            loop {
                let call = send(routes, "next", page.clone()).await;
                if call.get("id").is_some() { return call; }
            }
        }).await.expect("MCP call did not reach the editor")
    }

    #[tokio::test]
    async fn desktop_asset_editor_requires_the_game_origin_and_rejects_invalid_tools_and_large_inputs() {
        let routes = serve(Router::new(), LOCAL).fallback(|| async { "static payload" });
        let script = Request::get("/__desktop_editor/editor.js").body(Body::empty()).unwrap();
        let response = routes.clone().oneshot(script).await.unwrap();
        assert_eq!(response.status(), StatusCode::OK);
        assert_eq!(to_bytes(response.into_body(), 64).await.unwrap().as_ref(), b"static payload");
        for name in ["host", "origin", "x-reframed-editor"] {
            let mut missing = control("start", tools());
            missing.headers_mut().remove(name);
            let mut duplicate = control("start", tools());
            duplicate.headers_mut().append(name, "wrong".parse().unwrap());
            for request in [missing, duplicate] {
                assert_eq!(routes.clone().oneshot(request).await.unwrap().status(), StatusCode::FORBIDDEN);
            }
        }
        let mut foreign = control("start", tools());
        foreign.headers_mut().insert(header::ORIGIN, "https://example.org".parse().unwrap());
        assert_eq!(routes.clone().oneshot(foreign).await.unwrap().status(), StatusCode::FORBIDDEN);
        let invalid = control("start", json!({"tools":[{"name":"inspect"}]}));
        assert_eq!(routes.clone().oneshot(invalid).await.unwrap().status(), StatusCode::BAD_REQUEST);
        let huge = control("start", json!({"tools":["x".repeat(MAX_REQUEST)]}));
        assert_eq!(routes.oneshot(huge).await.unwrap().status(), StatusCode::PAYLOAD_TOO_LARGE);
    }

    #[tokio::test]
    async fn desktop_asset_editor_authorizes_mcp_and_keeps_the_poll_key_private() {
        let routes = serve(Router::new(), LOCAL);
        let start = send(&routes, "start", tools()).await;
        let url = start["url"].as_str().unwrap();
        assert!(url.starts_with("http://127.0.0.1:") && url.ends_with("/mcp"));
        assert_ne!(start["session"], start["token"]);
        let client = client();
        assert_eq!(client.post(url).send().await.unwrap().status(), StatusCode::UNAUTHORIZED);
        let list = json!({"jsonrpc":"2.0","id":2,"method":"tools/list"});
        for (key, value) in [("host", "example.org"), ("origin", "https://example.org")] {
            let response = rpc(&client, &start, list.clone()).header(key, value).send().await.unwrap();
            assert_eq!(response.status(), StatusCode::FORBIDDEN);
        }
        let wrong = control("stop", json!({"session":start["token"]}));
        assert_eq!(routes.clone().oneshot(wrong).await.unwrap().status(), StatusCode::GONE);
        assert_eq!(routes.clone().oneshot(control("start", tools())).await.unwrap().status(), StatusCode::CONFLICT);
        let init = json!({"jsonrpc":"2.0","id":"begin","method":"initialize","params":{"protocolVersion":"2025-06-18"}});
        let result: Value = rpc(&client, &start, init).send().await.unwrap().json().await.unwrap();
        assert_eq!(result["result"]["protocolVersion"], "2025-06-18");
        assert_eq!(result["result"]["capabilities"], json!({"tools":{}}));
        assert!(result["result"]["instructions"].as_str().unwrap().contains("editor_target"));
        assert!(result["result"]["instructions"].as_str().unwrap().contains("sessionId"));
        let notice = json!({"jsonrpc":"2.0","method":"notifications/initialized"});
        assert_eq!(rpc(&client, &start, notice).send().await.unwrap().status(), StatusCode::ACCEPTED);
        let result: Value = rpc(&client, &start, list.clone()).send().await.unwrap().json().await.unwrap();
        assert_eq!(result, json!({"jsonrpc":"2.0","id":2,"result":tools()}));
        let bad = json!({"jsonrpc":"2.0","id":3,"method":"tools/call","params":{"name":"unknown"}});
        let result: Value = rpc(&client, &start, bad).send().await.unwrap().json().await.unwrap();
        assert_eq!(result["error"]["code"], -32602);
        let page = json!({"session":start["session"]});
        send(&routes, "stop", page.clone()).await;
        let fresh = send(&routes, "start", tools()).await;
        assert_ne!(fresh["session"], start["session"]);
        let stale = client.post(fresh["url"].as_str().unwrap()).bearer_auth(start["token"].as_str().unwrap()).json(&list);
        assert_eq!(stale.send().await.unwrap().status(), StatusCode::UNAUTHORIZED);
        assert_eq!(routes.clone().oneshot(control("stop", page)).await.unwrap().status(), StatusCode::GONE);
        send(&routes, "stop", json!({"session":fresh["session"]})).await;
    }

    #[tokio::test]
    async fn desktop_asset_editor_can_stop_while_client_readers_are_busy() {
        let bridge = Arc::new(Bridge::new(LOCAL));
        let start = bridge.start(tools()["tools"].take()).await.unwrap();
        let _busy = bridge.client_readers.try_acquire_many(4).unwrap();
        let ping = json!({"jsonrpc":"2.0","method":"ping","id":1});
        let response = rpc(&client(), &start, ping).send().await.unwrap();
        assert_eq!(response.status(), StatusCode::TOO_MANY_REQUESTS);
        let stop = control("stop", json!({"session":start["session"]}));
        assert_eq!(editor(bridge.clone(), "stop", stop).await.unwrap().0, json!({}));
        assert!(bridge.current.lock().await.is_none());
    }

    #[tokio::test]
    async fn desktop_asset_editor_reports_cancelled_calls_to_the_page() {
        let routes = serve(Router::new(), LOCAL);
        let start = send(&routes, "start", tools()).await;
        let page = json!({"session":start["session"]});
        let client = client();
        let request = json!({"jsonrpc":"2.0","id":"run","method":"tools/call","params":{"name":"inspect"}});
        let response = tokio::spawn(rpc(&client, &start, request).send());
        let call = next(&routes, &page).await;
        let pending = json!({"session":start["session"],"id":call["id"]});
        assert_eq!(send(&routes, "pending", pending.clone()).await["active"], true);
        let cancel = json!({"jsonrpc":"2.0","method":"notifications/cancelled","params":{"requestId":"run"}});
        assert_eq!(rpc(&client, &start, cancel).send().await.unwrap().status(), StatusCode::ACCEPTED);
        assert_eq!(send(&routes, "pending", pending).await["active"], false);
        let closed: Value = response.await.unwrap().unwrap().json().await.unwrap();
        assert_eq!(closed["error"]["code"], -32000);
        send(&routes, "stop", page).await;
    }

    #[tokio::test]
    async fn desktop_asset_editor_bounds_outstanding_calls_routes_replies_and_closes_waiters() {
        let routes = serve(Router::new(), LOCAL);
        let start = send(&routes, "start", tools()).await;
        let page = json!({"session":start["session"]});
        let client = client();
        let call = |id| rpc(&client, &start, json!({"jsonrpc":"2.0","id":format!("call-{id}"),"method":"tools/call",
            "params":{"name":"inspect","arguments":{"index":id}}}));
        let mut responses = Vec::new();
        let mut last = Value::Null;
        for index in 0..MAX_CALLS {
            responses.push(tokio::spawn(call(index).send()));
            let command = next(&routes, &page).await;
            assert_eq!(command["name"], "inspect");
            assert_eq!(command["arguments"], json!({"index":index}));
            last = command["id"].clone();
        }
        let full: Value = call(MAX_CALLS).send().await.unwrap().json().await.unwrap();
        assert_eq!(full["error"]["code"], -32000);
        let pending = json!({"session":start["session"],"id":last});
        assert_eq!(send(&routes, "pending", pending.clone()).await["active"], true);
        let result = json!({"content":[{"type":"text","text":"done"}]});
        let reply = json!({"session":start["session"],"id":last,"result":result});
        send(&routes, "reply", reply.clone()).await;
        let actual: Value = responses.pop().unwrap().await.unwrap().unwrap().json().await.unwrap();
        assert_eq!(actual, json!({"jsonrpc":"2.0","id":format!("call-{}",MAX_CALLS-1),"result":result}));
        assert_eq!(routes.clone().oneshot(control("reply", reply)).await.unwrap().status(), StatusCode::GONE);
        assert_eq!(send(&routes, "pending", pending).await["active"], false);
        send(&routes, "stop", page).await;
        for response in responses {
            let closed: Value = response.await.unwrap().unwrap().json().await.unwrap();
            assert_eq!(closed["error"]["code"], -32000);
        }
    }
}
