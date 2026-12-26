"""Build the standalone Windows x64 client with Python 3 and Zig 0.13."""
from pathlib import Path
from tempfile import TemporaryDirectory
import hashlib
import os
import shutil
import subprocess

root = Path(__file__).resolve().parent
output = root / "Pobierz-analize-dowolnego-tokena.exe"


def embed(name, filename):
    data = (root / filename).read_bytes().replace(b"\r\n", b"\n")
    rows = [",".join(map(str, data[i:i+24])) for i in range(0, len(data), 24)]
    return "static const unsigned char " + name + "[] = {\n" + ",\n".join(rows) + "\n};\n"


if __name__ == "__main__":
    with TemporaryDirectory() as work:
        (Path(work) / "assets.h").write_text(
            embed("panel", "panel.html") + embed("script", "token.js"), encoding="ascii")
        subprocess.run([os.environ.get("ZIG", "zig"), "cc", "-target", "x86_64-windows-gnu",
                        "-Os", "-s", "-Wl,--subsystem,windows", "-Wall", "-Wextra",
                        "-I", work, str(root / "token.c"), "-o", str(output),
                        "-luser32", "-lshell32", "-lws2_32", "-ladvapi32", "-lbcrypt"], check=True)
    if (root.parent / "package.json").is_file():
        shutil.copyfile(output, root.parent / output.name)
    print("SHA-256", hashlib.sha256(output.read_bytes()).hexdigest())
