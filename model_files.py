"""Fetch only the six pinned public Hugging Face files at image build time."""
import hashlib
import os
import shutil
import time
import urllib.request
from pathlib import Path

BASE = "dbmdz/electra-base-turkish-cased-discriminator"
LORA = "angeldust007/tr-factbench-electra-lora"
FILES = {
    BASE: ("44ba696463e4d853078f3094cec76ba4e924cfd1", {
        "config.json": "4ac73ccd6345815bc2227976b02f9cb0c5735758266389ebadc431526a336aab",
        "model.safetensors": "a3c30fe54cadcd509d3dd3a82cb70742297553f56bb7a5098435707b81099fb8",
    }),
    LORA: ("14bca36dac817c7c55713c23df48a307903f1059", {
        "adapter_config.json": "362bdea1a0414644aca41fc68dd0b48566cbbf5790517f61d0bccbed5c497232",
        "adapter_model.safetensors": "ea9bb34249180923ce863d17915556ab5f45a9d5ec3ae8deecef098d0f457f3b",
        "tokenizer_config.json": "62708bb94febdb0dee32fcf3b369e28b6dfb50b73b5231dde06dd8e95d0a11e7",
        "tokenizer.json": "0196a1b30307ea8f6791a8281b1f0d9a4a716906ae44bc9416ef0d7d885bcec3",
    }),
}


def folder(repo):
    if "MODEL_DIR" in os.environ:
        return Path(os.environ["MODEL_DIR"]) / ("base" if repo == BASE else "adapter")
    cache = Path(os.getenv("HF_HOME", Path.home() / ".cache/huggingface"))
    return cache / "hub" / ("models--" + repo.replace("/", "--")) / "snapshots" / FILES[repo][0]


def valid(path, sha):
    if not path.is_file():
        return False
    with path.open("rb") as src:
        return hashlib.file_digest(src, "sha256").hexdigest() == sha


def prepare(download=False):
    for repo, (revision, files) in FILES.items():
        for name, sha in files.items():
            path = folder(repo) / name
            if valid(path, sha):
                continue
            if not download or path.exists():
                raise RuntimeError(f"Missing or unexpected model file: {path}")
            path.parent.mkdir(parents=True, exist_ok=True)
            tmp = path.with_suffix(".part")
            url = f"https://huggingface.co/{repo}/resolve/{revision}/{name}"
            for attempt in range(4):
                try:
                    with urllib.request.urlopen(url, timeout=100) as source, tmp.open("wb") as dest:
                        shutil.copyfileobj(source, dest, 1024 * 1024)
                    if not valid(tmp, sha):
                        raise OSError("Unexpected checksum for " + name)
                    tmp.replace(path)
                    break
                except OSError:
                    if attempt == 3:
                        raise
                    time.sleep(2 ** attempt)


if __name__ == "__main__":
    prepare(download=True)
