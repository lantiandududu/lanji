#!/bin/zsh
set -euo pipefail

script_directory=${0:A:h}
project_directory=${script_directory:h}
service_label="top.lantian.lanji.local"
lanji_user_id=$(/usr/bin/id -u)
launch_agents_directory="${HOME}/Library/LaunchAgents"
plist_path="${launch_agents_directory}/${service_label}.plist"
log_directory="${HOME}/Library/Logs/lanji"
node_binary=$(command -v node)
npm_binary=$(command -v npm)
next_binary="${project_directory}/node_modules/next/dist/bin/next"

if /bin/launchctl print "gui/${lanji_user_id}/${service_label}" >/dev/null 2>&1; then
  /bin/launchctl bootout "gui/${lanji_user_id}/${service_label}"
fi

if /usr/sbin/lsof -nP -iTCP:3000 -sTCP:LISTEN >/dev/null 2>&1; then
  echo "端口 3000 正被其他进程使用。请先关闭旧的开发服务，再重新执行。" >&2
  exit 1
fi

cd "${project_directory}"
"${npm_binary}" run build

/bin/mkdir -p "${launch_agents_directory}" "${log_directory}"

/usr/bin/python3 - "${plist_path}" "${node_binary}" "${next_binary}" "${project_directory}" "${log_directory}" <<'PY'
import os
import plistlib
import sys

plist_path, node_binary, next_binary, project_directory, log_directory = sys.argv[1:]
payload = {
    "Label": "top.lantian.lanji.local",
    "ProgramArguments": [
        node_binary,
        next_binary,
        "start",
        "--hostname",
        "127.0.0.1",
        "--port",
        "3000",
    ],
    "WorkingDirectory": project_directory,
    "EnvironmentVariables": {
        "NODE_ENV": "production",
        "PORT": "3000",
    },
    "RunAtLoad": True,
    "KeepAlive": True,
    "ProcessType": "Background",
    "ThrottleInterval": 5,
    "StandardOutPath": os.path.join(log_directory, "service.log"),
    "StandardErrorPath": os.path.join(log_directory, "service-error.log"),
}
with open(plist_path, "wb") as handle:
    plistlib.dump(payload, handle, sort_keys=False)
os.chmod(plist_path, 0o600)
PY

/bin/launchctl bootstrap "gui/${lanji_user_id}" "${plist_path}"
/bin/launchctl enable "gui/${lanji_user_id}/${service_label}"
/bin/launchctl kickstart -k "gui/${lanji_user_id}/${service_label}"

echo "岚迹本地服务已安装：http://localhost:3000"
echo "登录 macOS 后会自动启动；日志位于 ${log_directory}。"
