//! Reference official Tier 3 sidecar agent using `kuku-plugin-sdk::sidecar::serve_stdio`.

use std::time::Duration;

use kuku_plugin_sdk::sidecar::{extract_json_string, json_quote, serve_stdio};
use kuku_plugin_sdk::HOST_PLUGIN_ABI_VERSION;

fn handle_request(method: &str, raw_json: &str) -> Result<String, (i32, String)> {
    match method {
        "agent.info" => Ok(format!(
            r#"{{"name":"kuku.tier3-agent-demo","abiVersion":{}}}"#,
            json_quote(HOST_PLUGIN_ABI_VERSION)
        )),
        "agent.echo" => {
            let text = extract_json_string(raw_json, "text").unwrap_or_default();
            Ok(format!(r#"{{"echo":{}}}"#, json_quote(&text)))
        }
        other => Err((-32601, format!("unsupported sidecar method: {other}"))),
    }
}

fn main() -> std::io::Result<()> {
    serve_stdio(Duration::from_secs(15), handle_request)
}

#[cfg(test)]
mod tests {
    use super::*;
    use kuku_plugin_sdk::sidecar::{jsonrpc_request, SidecarRunner};
    use kuku_plugin_sdk::SidecarFrame;
    use std::io::Cursor;

    #[test]
    fn sidecar_handles_info_echo_ping_and_shutdown() {
        let mut input = Vec::new();
        input.extend(SidecarFrame::new(jsonrpc_request(1, "sidecar.ping", "{}")).unwrap().encode().unwrap());
        input.extend(SidecarFrame::new(jsonrpc_request(2, "agent.info", "{}")).unwrap().encode().unwrap());
        input.extend(SidecarFrame::new(jsonrpc_request(3, "agent.echo", r#"{"text":"kuku"}"#)).unwrap().encode().unwrap());
        input.extend(SidecarFrame::new(jsonrpc_request(4, "sidecar.shutdown", "{}")).unwrap().encode().unwrap());

        let mut output = Vec::new();
        let mut runner = SidecarRunner::new(Duration::from_secs(15), handle_request);
        runner.serve(&mut Cursor::new(input), &mut output).unwrap();

        let mut cur = Cursor::new(output);
        let r1 = SidecarFrame::read_from(&mut cur).unwrap();
        let r2 = SidecarFrame::read_from(&mut cur).unwrap();
        let r3 = SidecarFrame::read_from(&mut cur).unwrap();
        let r4 = SidecarFrame::read_from(&mut cur).unwrap();

        assert!(r1.payload_utf8.contains(r#""abiVersion":"1.6.0""#));
        assert!(r2.payload_utf8.contains(r#""name":"kuku.tier3-agent-demo""#));
        assert!(r3.payload_utf8.contains(r#""echo":"kuku""#));
        assert!(r4.payload_utf8.contains(r#""stopping":true"#));
    }
}
