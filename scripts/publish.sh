#!/bin/bash
# Builds the website into build/: the website, and signed dnf and apt
# repositories made from the newest release of each app. Rebuilt from the
# releases every time, so no packages are kept in git.
#
# Needs createrepo_c, appstreamcli compose, cpio, rpmsign, apt-ftparchive, gpg and, for downloads, gh.
# PACKAGE_SIGNING_KEY: the private signing key, armored.
# LOCAL_DIST=dir: take packages from this folder instead of GitHub (testing).
set -euo pipefail
cd "$(dirname "$0")/.."

org=${ORG:-crgklr}
url=${SITE_URL:-https://$org.github.io/aersuite}
repos=(aerplay aeremote aer-extensions)
debs=(debian13 ubuntu26.04)
out=build
rm -rf "$out"
mkdir -p "$out/rpm/fedora44"
for d in "${debs[@]}"; do mkdir -p "$out/deb/$d"; done
cp -r site/. "$out/"

export GNUPGHOME
GNUPGHOME=$(mktemp -d)
in=$(mktemp -d)
trap 'rm -rf "$GNUPGHOME" "$in"' EXIT
printf '%s\n' "${PACKAGE_SIGNING_KEY:?set PACKAGE_SIGNING_KEY}" | gpg --batch --quiet --import
fpr=$(gpg --list-secret-keys --with-colons | awk -F: '/^fpr/ {print $10; exit}')
gpg --armor --export "$fpr" > "$out/aer.asc"
gpg --export "$fpr" > "$out/aer.gpg"

if [ -n "${LOCAL_DIST:-}" ]; then
  cp "$LOCAL_DIST"/*.rpm "$LOCAL_DIST"/*.deb "$in/"
else
  # A missing release stops the run, so a bad day never empties the repository.
  for r in "${repos[@]}"; do
    gh release download --repo "$org/$r" --pattern '*.rpm' --pattern '*.deb' --dir "$in"
  done
fi

# Packages named for one system go to that system; "all" packages go to every one.
cp "$in"/*.rpm "$out/rpm/fedora44/"
for f in "$in"/*.deb; do
  placed=no
  for d in "${debs[@]}"; do
    case "$f" in *"~$d"_*|*".$d"_*) cp "$f" "$out/deb/$d/"; placed=yes ;; esac
  done
  if [ $placed = no ]; then
    case "$f" in
      *_all.deb) for d in "${debs[@]}"; do cp "$f" "$out/deb/$d/"; done ;;
      *) echo "no repository for $(basename "$f")" >&2; exit 1 ;;
    esac
  fi
done

rpmsign --define "__gpg $(command -v gpg)" --define "_gpg_name $fpr" --define "_openpgp_sign_id $fpr" --addsign "$out"/rpm/fedora44/*.rpm
createrepo_c --quiet "$out/rpm/fedora44"
# What Discover and GNOME Software list the apps from.
catalog=$(mktemp -d)
scripts/catalog.py aer "$out/rpm/fedora44" "$catalog"
modifyrepo_c --mdtype=appstream "$catalog/appstream.xml.gz" "$out/rpm/fedora44/repodata"
modifyrepo_c --mdtype=appstream-icons "$catalog/appstream-icons.tar.gz" "$out/rpm/fedora44/repodata"
rm -r "$catalog"
gpg --batch --yes --detach-sign --armor "$out/rpm/fedora44/repodata/repomd.xml"
cat > "$out/aer.repo" <<REPO
[aer]
name=Aer Suite
baseurl=$url/rpm/fedora\$releasever
enabled=1
gpgcheck=1
repo_gpgcheck=1
gpgkey=$url/aer.asc
REPO

# Lists and signs the current folder; arguments are more settings for its Release file.
sign_release() {
  local rel; rel=$(mktemp)
  apt-ftparchive -o APT::FTPArchive::Release::Origin=Aer -o APT::FTPArchive::Release::Label="Aer Suite" "$@" release . > "$rel"
  mv "$rel" Release
  chmod 644 Release
  gpg --batch --yes --clearsign -o InRelease Release
  gpg --batch --yes --detach-sign --armor -o Release.gpg Release
}
catalog=$PWD/scripts/catalog.py
for d in "${debs[@]}"; do (
  cd "$out/deb/$d"
  apt-ftparchive packages . > Packages
  gzip -9kn Packages
  # "deb … stable main": the layout that can carry a catalog for app stores.
  mkdir -p dists/stable/main/binary-amd64
  cp Packages Packages.gz dists/stable/main/binary-amd64/
  "$catalog" aer . dists/stable/main/dep11
  (cd dists/stable && sign_release -o APT::FTPArchive::Release::Suite=stable -o APT::FTPArchive::Release::Codename=stable \
    -o APT::FTPArchive::Release::Components=main -o APT::FTPArchive::Release::Architectures=amd64)
  # "deb … ./": the plain layout the site gave out until December 24, 2026.
  rm -f InRelease Release Release.gpg
  mkdir ../flat && ln Packages Packages.gz ../flat/
  (cd ../flat && sign_release) && mv ../flat/{InRelease,Release,Release.gpg} . && rm -r ../flat
); done

# The Files extensions' installer, at a short address (LOCAL_INSTALLER for testing).
if [ -n "${LOCAL_INSTALLER:-}" ]; then cp "$LOCAL_INSTALLER" "$out/extensions.sh"
else curl -fsSL -o "$out/extensions.sh" "https://raw.githubusercontent.com/$org/aer-extensions/main/install.sh"; fi

sed -i "s/@FPR@/$fpr/g" "$out/index.html"
touch "$out/.nojekyll"
(cd "$out" && find . -type f | sort)
