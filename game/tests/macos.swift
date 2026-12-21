// Integration test only. Link against the Mac host's bridge source files, never the installed application.
// Only the fixture below can be launched. The user's CLI is neither discovered nor run.
import AppKit
import WebKit
import Foundation
import CryptoKit

enum TestError: Error { case failed(String) }

@MainActor final class TestWindow: NSWindow {
    // The host may be under a locked desktop or CI. Only the disposable test window is considered key.
    override var isKeyWindow: Bool { true }
}

@main struct HostTest {
    @MainActor static func main() async {
        do { try await run() } catch { print("Failed", error); exit(1) }
    }

    @MainActor static func run() async throws {
        let fm = FileManager.default
        let folder = fm.temporaryDirectory.appendingPathComponent("test-worlds-" + UUID().uuidString)
        try fm.createDirectory(at: folder, withIntermediateDirectories: false)
        defer { try? fm.removeItem(at: folder) }
        setenv("THREERT_DATA", folder.path, 1)
        let fake = folder.appendingPathComponent("fixture")
        let script = """
            #!/bin/sh
            set -eu
            grep -q '悟空' || exit 9
            while [ "$1" != "--output-last-message" ]; do shift; done
            printf '%s' '[{"at":"31.5.4","code":null}]' > "$2"
            """
        try Data(script.utf8).write(to: fake)
        try fm.setAttributes([.posixPermissions: 0o700], ofItemAtPath: fake.path)
        let dist = URL(fileURLWithPath: CommandLine.arguments[1])
        let data = try Data(contentsOf: dist.appendingPathComponent("files.json"))
        let meta = try JSONSerialization.jsonObject(with: data) as! [String: Any]
        let webApp = meta["webApp"] as! [String: Any]
        let revision = webApp["revision"] as! String
        var assets = [String:Data]()
        for (path, file) in meta["files"] as! [String:[String:Any]] {
            let contents = try Data(contentsOf: dist.appendingPathComponent(path))
            precondition(SHA256.hash(data:contents).map { String(format:"%02x",$0) }.joined() == file["sha256"] as! String)
            assets[path] = contents
        }
        assets["test-frame.html"] = Data("""
          <!doctype html><meta charset=utf-8><script>
          window.webkit.messageHandlers.threeRTHarness.postMessage({action:'info',version:1})
            .then(()=>parent.postMessage("allowed","*")).catch(()=>parent.postMessage("denied","*"))
          </script>
        """.utf8)
        let payload: [String:Any] = ["revision":revision, "index": 325, "edits":[["at":"27.5.3","code":NSNull()] as [String:Any]]]
        let transfer = try JSONSerialization.data(withJSONObject: payload).base64EncodedString()
        let package = try WebPackage(project:"github.com/fixture/book", title:"Fixture", entry:"index.html",
                                     capabilities:Set(webApp["capabilities"] as! [String]), assets:assets, remix:transfer)
        let other = try WebPackage(project:"github.com/fixture/other", title:"Fixture", entry:"index.html",
                                   capabilities:[], assets:assets, remix:nil)
        precondition(package.path(for:package.url)=="index.html" && other.path(for:package.url)==nil)
        precondition(package.path(for:URL(string:"https://example.org/"))==nil)
        precondition(package.dataStoreID != other.dataStoreID)
        let _ = NSApplication.shared
        NSApp.setActivationPolicy(.accessory)
        NSApp.finishLaunching()
        let window = TestWindow(contentRect:NSRect(x:0,y:0,width:1130,height:760),
                                styleMask:[.titled,.resizable], backing:.buffered, defer:false)
        let runner = LocalHarness(timeout:5) { _ in fake }
        var frames = 0
        let host = WebPlayer.Coordinator(package, runner:runner, ready:{}, report:{ print("Navigation error", $0) }, firstFrame:{ frames += 1 })
        let web = host.makeWebView()
        window.contentView=web
        window.orderFront(nil)
        defer { host.close(); window.orderOut(nil) }
        web.load(URLRequest(url:package.url))
        func js(_ script: String) async throws -> String {
            let result = try await web.evaluateJavaScript(script)
            return result as? String ?? ""
        }
        func waitFor(_ expr:String) async throws {
            for _ in 0..<90 {
                if (try? await js("String(Boolean("+expr+"))")) == "true" { return }
                try await Task.sleep(nanoseconds:120_000_000)
            }
            let title = try? await js("document.body.innerText.slice(-280)")
            throw TestError.failed(expr+" — "+(title ?? "No DOM"))
        }
        try await waitFor("document.querySelector('#generate') && !document.querySelector('#generate').disabled")
        try await waitFor("document.querySelector('#count').textContent==='2' && document.querySelector('#view').getContext('webgl2')")
        try await waitFor("document.querySelector('.lit').getBoundingClientRect().top > document.querySelector('.codeview').getBoundingClientRect().top && document.querySelector('.lit').getBoundingClientRect().bottom < document.querySelector('.codeview').getBoundingClientRect().bottom")
        precondition(frames == 1)
        print("Passed package verification, WebGL, WASM, IndexedDB and web → Mac handoff")
        let shot = try await web.takeSnapshot(configuration:nil)
        precondition(shot.size.width>800)
        if CommandLine.arguments.count>2 {
            let png = NSBitmapImageRep(data:shot.tiffRepresentation!)!.representation(using:.png,properties:[:])!
            try png.write(to:URL(fileURLWithPath:CommandLine.arguments[2]))
        }
        _ = try await js("""
          window.webkit.messageHandlers.threeRTHarness.postMessage({action:"generate",provider:"/bin/sh",version:1,prompt:"?"})
            .then(()=>window.unknown='allowed').catch(()=>window.unknown='denied');
          const frame=document.createElement("iframe");frame.src="./test-frame.html";
          window.addEventListener("message",e=>{if(e.source===frame.contentWindow)window.frameTest=e.data});
          document.body.append(frame);void 0;
          """)
        try await waitFor("window.unknown==='denied'&&window.frameTest==='denied'")
        print("Passed unknown provider and nested frame rejection")
        _ = try await js("""
          document.querySelector('.agent-panel textarea').value='让悟空留队，后文也要能走通。';
          document.querySelector('#generate').click();void 0;
        """)
        for _ in 0..<30 where window.attachedSheet == nil { try await Task.sleep(nanoseconds:100_000_000) }
        guard let consent = window.attachedSheet else {
            throw TestError.failed(try await js("document.querySelector('.agent-panel').innerText"))
        }
        // The only executable in this test host is our disposable shell fixture.
        window.endSheet(consent, returnCode:.alertSecondButtonReturn)
        try await waitFor("!document.querySelector('#save').disabled && document.querySelector('.preview').innerText.includes('10/10')")
        _ = try await js("document.querySelector('#save').click();void 0")
        try await waitFor("document.querySelectorAll('.branch').length===3 && document.querySelector('.branch.current').innerText.includes('1329')")
        print("Passed consent → fixture proposal → typed Rust preview → real Git fork")
        _ = web.reload()
        try await waitFor("document.querySelector('#generate') && document.querySelector('#count').textContent==='3'")
        print("Passed reload with all branches")
    }
}
