"""Public demonstration smoke tests. Run against a server you operate."""
import json
from pathlib import Path
import sys
import urllib.error
import urllib.request

url = (sys.argv[1] if len(sys.argv) > 1 else "http://127.0.0.1:8000").rstrip("/")
with urllib.request.urlopen(url + "/health", timeout=30) as response:
    assert json.load(response)["ready"] is True


def check(data, status):
    request = urllib.request.Request(url + "/api/verify", data=json.dumps(data).encode(),
                                     headers={"Content-Type": "application/json"})
    try:
        response = urllib.request.urlopen(request, timeout=30)
    except urllib.error.HTTPError as exc:
        response = exc
    with response:
        assert response.status == status, response.status
        return json.load(response)


js = (Path(__file__).parent / "static/app.js").read_text(encoding="utf-8")
samples, _ = json.JSONDecoder().raw_decode(js.split("const samples = ")[1])
labels = ["contradicted", "partially_supported", "supported", "unverifiable"]
assert len(samples) == len(labels)
for (title, context, question, claim), label in zip(samples, labels):
    item = check(dict(context=context, question=question, claim=claim), 200)
    assert set(item["scores"]) == set(labels)
    assert abs(sum(item["scores"].values()) - 1) < 0.0001
    assert item["label"] == label == max(item["scores"], key=item["scores"].get)
    print(title, label)
assert check(dict(context="elma " * 600, question="Ne?", claim="Elma"), 422)["error"] == "too_long"
assert check(dict(context="Metin", claim="Elma"), 422)["error"] == "required"
assert check(dict(context="Metin", question=" ", claim="Elma"), 422)["error"] == "required"
print("OK")
