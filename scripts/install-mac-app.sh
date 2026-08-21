#!/bin/zsh
set -euo pipefail

script_directory=${0:A:h}
project_directory=${script_directory:h}
source_app="${project_directory}/dist/岚迹.app"
applications_directory="${HOME}/Applications"
target_app="${applications_directory}/岚迹.app"

"${project_directory}/scripts/build-mac-app.sh"
/bin/mkdir -p "${applications_directory}"

if [[ -e "${target_app}" ]]; then
  /usr/bin/pkill -TERM -f "^${target_app}/Contents/MacOS/Lanji$" 2>/dev/null || true
  for wait_attempt in {1..30}; do
    if ! /usr/bin/pgrep -f "^${target_app}/Contents/MacOS/Lanji$" >/dev/null; then
      break
    fi
    /bin/sleep 0.1
  done

  timestamp=$(/bin/date +%Y%m%d-%H%M%S)
  backup_app="${applications_directory}/岚迹-${timestamp}.app"
  /bin/mv "${target_app}" "${backup_app}"
  echo "旧版本已备份：${backup_app}"
fi

/usr/bin/ditto "${source_app}" "${target_app}"
/usr/bin/open -n "${target_app}"

echo "岚迹已安装并打开：${target_app}"
