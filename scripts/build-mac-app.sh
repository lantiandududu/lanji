#!/bin/zsh
set -euo pipefail

script_directory=${0:A:h}
project_directory=${script_directory:h}
app_name="岚迹"
bundle_identifier="top.lantian.lanji"
build_directory="${project_directory}/.build/macos"
app_directory="${project_directory}/dist/${app_name}.app"
contents_directory="${app_directory}/Contents"
macos_directory="${contents_directory}/MacOS"
resources_directory="${contents_directory}/Resources"
executable_path="${macos_directory}/Lanji"
icon_render_directory="${build_directory}/icon-render"
iconset_directory="${build_directory}/AppIcon.iconset"

/bin/rm -rf "${build_directory}" "${app_directory}"
/bin/mkdir -p "${build_directory}" "${macos_directory}" "${resources_directory}" "${icon_render_directory}" "${iconset_directory}"

/usr/bin/swiftc \
  -O \
  -parse-as-library \
  -framework AppKit \
  -framework Foundation \
  -framework WebKit \
  "${project_directory}/macos/LanjiApp.swift" \
  -o "${executable_path}"

/usr/bin/python3 - "${contents_directory}/Info.plist" "${bundle_identifier}" <<'PY'
import plistlib
import sys

plist_path, bundle_identifier = sys.argv[1:]
payload = {
    "CFBundleDevelopmentRegion": "zh_CN",
    "CFBundleDisplayName": "岚迹",
    "CFBundleExecutable": "Lanji",
    "CFBundleIdentifier": bundle_identifier,
    "CFBundleIconFile": "AppIcon",
    "CFBundleInfoDictionaryVersion": "6.0",
    "CFBundleName": "岚迹",
    "CFBundlePackageType": "APPL",
    "CFBundleShortVersionString": "1.0.0",
    "CFBundleVersion": "1",
    "LSMinimumSystemVersion": "13.0",
    "NSAppTransportSecurity": {
        "NSAllowsLocalNetworking": True,
    },
    "NSHighResolutionCapable": True,
    "NSSupportsAutomaticGraphicsSwitching": True,
}
with open(plist_path, "wb") as handle:
    plistlib.dump(payload, handle, sort_keys=False)
PY

/usr/bin/qlmanage -t -s 1024 -o "${icon_render_directory}" "${project_directory}/public/lanji-mark.svg" >/dev/null 2>&1
rendered_icon="${icon_render_directory}/lanji-mark.svg.png"

/usr/bin/sips -z 16 16 "${rendered_icon}" --out "${iconset_directory}/icon_16x16.png" >/dev/null
/usr/bin/sips -z 32 32 "${rendered_icon}" --out "${iconset_directory}/icon_16x16@2x.png" >/dev/null
/usr/bin/sips -z 32 32 "${rendered_icon}" --out "${iconset_directory}/icon_32x32.png" >/dev/null
/usr/bin/sips -z 64 64 "${rendered_icon}" --out "${iconset_directory}/icon_32x32@2x.png" >/dev/null
/usr/bin/sips -z 128 128 "${rendered_icon}" --out "${iconset_directory}/icon_128x128.png" >/dev/null
/usr/bin/sips -z 256 256 "${rendered_icon}" --out "${iconset_directory}/icon_128x128@2x.png" >/dev/null
/usr/bin/sips -z 256 256 "${rendered_icon}" --out "${iconset_directory}/icon_256x256.png" >/dev/null
/usr/bin/sips -z 512 512 "${rendered_icon}" --out "${iconset_directory}/icon_256x256@2x.png" >/dev/null
/usr/bin/sips -z 512 512 "${rendered_icon}" --out "${iconset_directory}/icon_512x512.png" >/dev/null
/usr/bin/sips -z 1024 1024 "${rendered_icon}" --out "${iconset_directory}/icon_512x512@2x.png" >/dev/null
/usr/bin/iconutil -c icns "${iconset_directory}" -o "${resources_directory}/AppIcon.icns"

/usr/bin/codesign --force --deep --sign - "${app_directory}"

echo "Mac App 已生成：${app_directory}"
