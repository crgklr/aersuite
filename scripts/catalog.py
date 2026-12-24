#!/usr/bin/env python3
"""The catalog app stores (KDE's Discover, GNOME Software) read from a dnf repository.

    scripts/catalog.py ORIGIN PACKAGES-DIR OUT-DIR

Makes OUT-DIR/appstream.xml.gz and OUT-DIR/appstream-icons.tar.gz from the packages that bring a
metainfo file. Needs `appstreamcli compose`, rpm, rpm2cpio and cpio.
"""
import gzip
import os
import subprocess
import sys
import tarfile
import tempfile
import xml.etree.ElementTree as ET
from pathlib import Path

origin, packages, out = sys.argv[1], Path(sys.argv[2]), Path(sys.argv[3])
out.mkdir(parents=True, exist_ok=True)
catalog = None
with tempfile.TemporaryDirectory() as work:
    icons = Path(work, "icons")
    for package in sorted(packages.glob("*.rpm")):
        def ask(*query):
            return subprocess.run(["rpm", "-qp", "--nosignature", *query, package], check=True,
                                  capture_output=True, text=True).stdout
        if ".metainfo.xml" not in ask("-l"):
            continue
        name = ask("--qf", "%{NAME}")
        root, data = Path(work, name, "root"), Path(work, name, "data")
        root.mkdir(parents=True)
        with subprocess.Popen(["rpm2cpio", package], stdout=subprocess.PIPE) as unpack:
            subprocess.run(["cpio", "-idm", "--quiet", "--no-absolute-filenames"], stdin=unpack.stdout, cwd=root,
                           check=True)
        subprocess.run(["appstreamcli", "compose", f"--origin={origin}", "--prefix=/usr", "--no-color",
                        "--print-report=full", f"--result-root={work}/{name}/result", f"--data-dir={data}",
                        f"--icons-dir={icons}", root], check=True)
        found = ET.fromstring(gzip.decompress(next(data.glob("*.xml.gz")).read_bytes()))
        apps = found.findall("component")
        if not apps:
            sys.exit(f"{package.name}: nothing in it could be listed")
        for app in apps:        # which package a store installs for it
            pkgname = ET.Element("pkgname")
            pkgname.text = name
            app.insert(list(app).index(app.find("id")) + 1, pkgname)
        if catalog is None:
            catalog = found
        else:
            catalog.extend(apps)
    if catalog is None:
        sys.exit("no package brings a metainfo file")
    catalog.set("origin", origin)       # stores look for the icons under this name
    ET.indent(catalog)
    with gzip.GzipFile(out / "appstream.xml.gz", "wb", mtime=0) as fh:
        fh.write(ET.tostring(catalog, encoding="utf-8", xml_declaration=True))
    with tarfile.open(out / "appstream-icons.tar.gz", "w:gz") as tar:
        for size in sorted(os.listdir(icons)):
            tar.add(icons / size, arcname=size)
for app in catalog:
    print("listed:", app.findtext("id"), "from", app.findtext("pkgname"))
