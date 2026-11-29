#!/usr/bin/env python3
"""Package the validated static build and four read-only shared portraits."""
from argparse import ArgumentParser
from hashlib import sha256
from pathlib import Path
from zipfile import ZIP_DEFLATED, ZipFile

root=Path(__file__).resolve().parents[1]
p=ArgumentParser()
p.add_argument("target",type=Path)
args=p.parse_args()
assets = [root.parent / "assets/character" / f"head-{i}.png" for i in range(4)]
required = [root / name for name in (
    "index.html", "benchmark.html", "dist/index.html", "dist/dev.html",
    "cover/index.html", "cover/cover-frost-ark.webp", "cover/art-manifest.json",
)] + assets
missing = [str(file.relative_to(root.parent)) for file in required if not file.is_file()]
bundles = root / "dist/assets"
for suffix in ("js", "css"):
    if not any(file.is_file() for file in bundles.glob(f"*.{suffix}")):
        missing.append(f"{root.name}/dist/assets/*.{suffix}")
if missing:
    raise SystemExit("Missing required release files: " + ", ".join(missing))

files = list(dict.fromkeys(required + [
    file for directory in ("dist", "cover")
    for file in sorted((root / directory).rglob("*")) if file.is_file()
]))
args.target.parent.mkdir(parents=True, exist_ok=True)
with ZipFile(args.target, "w", ZIP_DEFLATED, compresslevel=6) as output:
    for file in files:
        output.write(file, file.relative_to(root.parent).as_posix())
with ZipFile(args.target) as output:
    bad = output.testzip()
    if bad:
        raise RuntimeError(f"invalid release member: {bad}")
    if set(output.namelist()) != {str(file.relative_to(root.parent).as_posix()) for file in files}:
        raise RuntimeError("release member list does not match validated inputs")
print(f"{args.target.name}	{args.target.stat().st_size}	{sha256(args.target.read_bytes()).hexdigest()}")
