#!/usr/bin/env python3
"""The catalog app stores (KDE's Discover, GNOME Software) read from a package repository.

    scripts/catalog.py ORIGIN PACKAGES-DIR OUT-DIR

Lists the packages that bring a metainfo file. From .rpm files it makes appstream.xml.gz and
appstream-icons.tar.gz, for dnf; from .deb files Components-amd64.yml and icons-SIZE.tar, each also
as .gz, for apt. Needs `appstreamcli compose`, and rpm, rpm2cpio and cpio or dpkg-deb.
"""
import gzip
import os
import shutil
import subprocess
import sys
import tarfile
import tempfile
import xml.etree.ElementTree as ET
from pathlib import Path


def ask(*command):
    return subprocess.run(command, check=True, capture_output=True, text=True).stdout


def unpack(package, root):
    """Put the package's files in root and return its name."""
    if package.suffix == ".deb":
        subprocess.run(["dpkg-deb", "-x", package, root], check=True)
        return ask("dpkg-deb", "-f", package, "Package").strip()
    with subprocess.Popen(["rpm2cpio", package], stdout=subprocess.PIPE) as archive:
        subprocess.run(["cpio", "-idm", "--quiet", "--no-absolute-filenames"], stdin=archive.stdout, cwd=root,
                       check=True)
    return ask("rpm", "-qp", "--nosignature", "--qf", "%{NAME}", package)


def compress(path):
    with open(path, "rb") as plain, gzip.GzipFile(f"{path}.gz", "wb", mtime=0) as packed:
        shutil.copyfileobj(plain, packed)


origin, packages, out = sys.argv[1], Path(sys.argv[2]), Path(sys.argv[3])
out.mkdir(parents=True, exist_ok=True)
catalog = None
with tempfile.TemporaryDirectory() as work:
    icons = Path(work, "icons")
    found_packages = sorted([*packages.glob("*.rpm"), *packages.glob("*.deb")])
    for package in found_packages:
        root, data = Path(work, package.name, "root"), Path(work, package.name, "data")
        root.mkdir(parents=True)
        name = unpack(package, root)
        if not list(root.glob("usr/share/metainfo/*.metainfo.xml")):
            continue
        subprocess.run(["appstreamcli", "compose", f"--origin={origin}", "--prefix=/usr", "--no-color",
                        "--print-report=full", f"--result-root={work}/{package.name}/result", f"--data-dir={data}",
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
    listing = Path(work, "appstream.xml")
    listing.write_bytes(ET.tostring(catalog, encoding="utf-8", xml_declaration=True))
    if found_packages[0].suffix == ".deb":
        subprocess.run(["appstreamcli", "convert", listing, out / "Components-amd64.yml"], check=True)
        compress(out / "Components-amd64.yml")
        for size in sorted(os.listdir(icons)):
            with tarfile.open(out / f"icons-{size}.tar", "w") as tar:
                for icon in sorted(os.listdir(icons / size)):
                    tar.add(icons / size / icon, arcname=icon)
            compress(out / f"icons-{size}.tar")
    else:
        shutil.copy(listing, out / "appstream.xml")
        compress(out / "appstream.xml")
        os.remove(out / "appstream.xml")
        with tarfile.open(out / "appstream-icons.tar.gz", "w:gz") as tar:
            for size in sorted(os.listdir(icons)):
                tar.add(icons / size, arcname=size)
for app in catalog:
    print("listed:", app.findtext("id"), "from", app.findtext("pkgname"))
