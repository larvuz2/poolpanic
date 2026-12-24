"""Tiny fal client (curl, the key from FAL_KEY, never printed). run(endpoint, body_dict) -> result dict."""
import json, os, subprocess, time, base64, sys, tempfile

def _curl(args, secs=300):
    return subprocess.run(["curl", "-sS", "--max-time", str(secs), *args], capture_output=True, check=True).stdout

def _auth():
    return ["-H", "Authorization: Key " + os.environ["FAL_KEY"], "-H", "Content-Type: application/json"]

def data_uri(path):
    mt = "image/png" if path.lower().endswith(".png") else "image/jpeg"
    return f"data:{mt};base64," + base64.b64encode(open(path, "rb").read()).decode()

def run(endpoint, body, poll=4, limit=900):
    f = tempfile.NamedTemporaryFile("w", suffix=".json", delete=False); json.dump(body, f); f.close()
    q = json.loads(_curl(["-X", "POST", *_auth(), "--data-binary", "@" + f.name, "https://queue.fal.run/" + endpoint]))
    os.unlink(f.name)
    if "status_url" not in q: raise SystemExit("not queued: " + json.dumps(q)[:400])
    for _ in range(limit // poll):
        time.sleep(poll)
        s = json.loads(_curl([*_auth(), q["status_url"]]))
        if s.get("status") == "COMPLETED": break
        if s.get("status") == "FAILED" or s.get("error"): raise SystemExit("failed: " + json.dumps(s)[:400])
    return json.loads(_curl([*_auth(), q["response_url"]]))

def download(url, out):
    _curl(["-L", "-o", out, url])
