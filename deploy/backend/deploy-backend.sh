#!/usr/bin/env bash
set -euo pipefail
umask 077
cd -- "$(dirname -- "$0")"
exec 9>.backend-deploy.lock
flock -x 9

compose=(docker compose --env-file .env -f docker-compose.yml)
api=gw-be-api
uploads=/tmp/gw-home/uploads
volume=gw-home-uploads
old_id=
restart_old=false
discard_volume=false

# 검증 실패 시 이전 실행 상태를 복구하고 이번 시도에서 만든 임시 볼륨만 정리한다.
finish() {
  local status=$?
  trap - EXIT
  if "$restart_old"; then
    docker start "$old_id" >/dev/null || echo "기존 API 재시작 실패: $old_id" >&2
  fi
  if "$discard_volume"; then
    docker volume rm "$volume" >/dev/null || echo "이관 대상 볼륨을 확인하세요: $volume" >&2
  fi
  exit "$status"
}
trap finish EXIT
trap 'exit 130' INT
trap 'exit 143' TERM HUP

# 한 파일시스템에서 실제 복사량과 여유분을 확보할 수 있는지 확인한다.
require_space() {
  local label=$1 cost=$2 available=$3
  local margin=$(( (cost + 9) / 10 ))
  if (( margin < 64 * 1024 * 1024 )); then margin=$((64 * 1024 * 1024)); fi
  local required=$((cost + margin))
  printf '%s: 필요 %d bytes, 사용 가능 %d bytes\n' "$label" "$required" "$available"
  if (( available < required )); then
    echo "업로드 이관 공간 부족: $label" >&2
    return 1
  fi
}

"${compose[@]}" config --quiet
"${compose[@]}" pull backend
old_id=$(docker ps -aq --no-trunc --filter "name=^/${api}$")
current_mount=
if [[ -n "$old_id" ]]; then
  current_mount=$(docker inspect -f '{{range .Mounts}}{{if eq .Destination "/tmp/gw-home/uploads"}}{{.Type}}:{{.Name}}{{end}}{{end}}' "$old_id")
fi

if [[ -z "$old_id" || "$current_mount" == "volume:$volume" ]]; then
  docker volume create "$volume" >/dev/null
else
  # 기존에 별도로 마운트된 저장소는 중지된 컨테이너의 쓰기 레이어와 구분한다.
  if [[ -n "$current_mount" ]]; then
    echo "업로드 경로에 별도 마운트가 있습니다. 원본 마운트를 확인하세요: $current_mount" >&2
    exit 1
  fi
  image=$(docker image inspect -f '{{.Id}}' ghcr.io/glassworld/gw-home-backend:latest)
  known_volume=$(docker volume ls -q --filter "name=^${volume}$")
  if [[ -z "$known_volume" ]]; then
    docker volume create "$volume" >/dev/null
    discard_volume=true
  fi
  attached=$(docker ps -aq --filter "volume=$volume")
  [[ -z "$attached" ]] || { echo "이관 대상 볼륨을 사용하는 컨테이너가 있습니다." >&2; exit 1; }
  helper=(docker run --rm --network none --mount "type=volume,src=$volume,dst=/restore,volume-nocopy" --entrypoint bash)

  state=$(docker inspect -f '{{.State.Status}}' "$old_id")
  # 볼륨 내부에서 조회하므로 호스트 계정에 Docker 데이터 디렉터리 접근 권한이 없어도 된다.
  probe='stat -c %d . && stat -f -c "%a %S" .'
  backup_stats=$(bash -ec "$probe")
  volume_stats=$("${helper[@]}" --user 0 "$image" -ec "cd /restore && $probe")
  occupied=$("${helper[@]}" --user 0 "$image" -ec 'find /restore -mindepth 1 -printf x -quit')
  # 디스크에 쓰지 않고 원본을 한 번 읽어 실행·중지 상태 모두에서 복사 비용을 추정한다.
  stats_pattern='^([0-9]+)[[:space:]]+([0-9]+)[[:space:]]+([1-9][0-9]*)$'
  [[ $backup_stats =~ $stats_pattern ]] || { echo "백업 공간 측정 실패" >&2; exit 1; }
  backup_device=${BASH_REMATCH[1]} backup_unit=${BASH_REMATCH[3]}
  backup_free=$(( BASH_REMATCH[2] * backup_unit ))
  [[ $volume_stats =~ $stats_pattern ]] || { echo "볼륨 공간 측정 실패" >&2; exit 1; }
  volume_device=${BASH_REMATCH[1]} volume_unit=${BASH_REMATCH[3]}
  volume_free=$(( BASH_REMATCH[2] * volume_unit ))

  costs=$(docker cp "$old_id:$uploads/." - |
    LC_ALL=C tar --list --verbose --numeric-owner --quoting-style=escape --ignore-zeros --file=- |
    LC_ALL=C awk -v backup="$backup_unit" -v volume="$volume_unit" '
      function allocated(bytes, unit) { return (bytes ? int((bytes + unit - 1) / unit) : 1) * unit }
      $3 !~ /^[0-9]+$/ { exit 1 }
      { backup_cost += allocated($3, backup); volume_cost += allocated($3, volume) }
      END { printf "%.0f %.0f\n", backup_cost, volume_cost }')
  read -r backup_cost volume_cost <<< "$costs"
  if [[ -n "$occupied" ]]; then volume_cost=0; fi
  if [[ "$backup_device" == "$volume_device" ]]; then
    require_space '백업 + 볼륨' "$((backup_cost + volume_cost))" "$((backup_free < volume_free ? backup_free : volume_free))"
  else
    require_space '백업' "$backup_cost" "$backup_free"
    if [[ -z "$occupied" ]]; then require_space '볼륨' "$volume_cost" "$volume_free"; fi
  fi
  backup=$(mktemp -d "$PWD/uploads-backup.XXXXXXXX")
  mkdir "$backup/files"
  echo "기존 업로드 백업: $backup"
  case "$state" in
    running) restart_old=true; docker stop "$old_id" >/dev/null ;;
    exited|created) ;;
    *) echo "이관할 수 없는 기존 API 상태: $state" >&2; exit 1 ;;
  esac
  docker cp "$old_id:$uploads/." "$backup/files/"

  # 상대 경로와 빈 디렉터리까지 비교하고 일반 파일 내용은 SHA-256으로 확인한다.
  inventory='
    unexpected=$(find . ! -type f ! -type d -print -quit)
    [[ -z "$unexpected" ]]
    find . -type d -print0 | LC_ALL=C sort -z
    find . -type f -print0 | LC_ALL=C sort -z | xargs -0 -r sha256sum --zero
  '
  (cd "$backup/files" && bash -euo pipefail -c "$inventory") > "$backup/source.inventory"
  if [[ -z "$occupied" ]]; then
    tar -C "$backup/files" -cf - . | "${helper[@]}" -i --user 0 "$image" -ec '
      tar -xf - -C /restore
      chown -R appuser:appgroup /restore
    '
  fi
  "${helper[@]}" "$image" -euo pipefail -c "cd /restore && test -w . || exit 1; $inventory" > "$backup/volume.inventory"
  cmp "$backup/source.inventory" "$backup/volume.inventory"
  echo "업로드 파일 검증 완료"
  discard_volume=false
fi

"${compose[@]}" up -d backend
restart_old=false
