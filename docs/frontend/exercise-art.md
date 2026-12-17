# 운동 종목별 일러스트

[Marvin Nazari의 exercise-images](https://github.com/MarvinNazari/exercise-images/tree/2786aefa4b36a08faeca8114e0d1eb0af3ef6732)에서 [CC0-1.0으로 공개된 원본](https://github.com/MarvinNazari/exercise-images/blob/2786aefa4b36a08faeca8114e0d1eb0af3ef6732/LICENSE)을 사용한다. 버전 1.0.0의 WebP 54개를 변환 없이 [정적 이미지 폴더](../../gw-home-ui/public/icons/exercises)에 두었다. 기본 종목 28개는 아래 표의 키로 파일명을 바꿨다. 그림은 대표 동작이며 개별 기구나 운동 방식을 확정하지 않는다.

종목 선택창은 분류별로 필터링한다. 입력한 검색어는 띄어쓰기를 무시해 종목명·분류명과 비교한다. 선택하면 운동 유형과 기본 부위가 채워지며 직접 입력한 기존 부위는 우선한다. 기존 운동이나 GPT 기록은 이름·유형이 일치할 때 그림을 표시한다. 목록에 없는 종목은 [추가 매칭 목록](../../gw-home-ui/features/workout/types/workout.ts)의 운동 유형과 공백을 뺀 이름으로 그림만 찾는다. 두 목록에 모두 없으면 기본 기호와 원문을 유지한다. 목록 API를 사용할 수 없어도 직접 입력할 수 있다.

추가 그림 26개는 원본의 `images/{아이콘 키}/end.webp`를 사용한다. `deadlift`, `romanian-deadlift`, `dumbbell-romanian-deadlift`, `incline-dumbbell-press`, `pec-deck`은 `start.webp`를 사용한다. 로터리 토르소는 스탠딩 트위스터로, 트레드밀은 달리기로 표시한다.

| 종목 | 아이콘 키 | 원본 파일 |
|---|---|---|
| 벤치프레스 | `bench` | [bench-press/start.webp](https://github.com/MarvinNazari/exercise-images/blob/2786aefa4b36a08faeca8114e0d1eb0af3ef6732/images/bench-press/start.webp) |
| 체스트 프레스 | `chest-press` | [chest-press-machine/end.webp](https://github.com/MarvinNazari/exercise-images/blob/2786aefa4b36a08faeca8114e0d1eb0af3ef6732/images/chest-press-machine/end.webp) |
| 덤벨 벤치프레스 | `dumbbell-bench` | [dumbbell-chest-press/end.webp](https://github.com/MarvinNazari/exercise-images/blob/2786aefa4b36a08faeca8114e0d1eb0af3ef6732/images/dumbbell-chest-press/end.webp) |
| 푸시업 | `push-up` | [push-up/end.webp](https://github.com/MarvinNazari/exercise-images/blob/2786aefa4b36a08faeca8114e0d1eb0af3ef6732/images/push-up/end.webp) |
| 랫풀다운 | `lat-pulldown` | [lat-pulldown/end.webp](https://github.com/MarvinNazari/exercise-images/blob/2786aefa4b36a08faeca8114e0d1eb0af3ef6732/images/lat-pulldown/end.webp) |
| 시티드 로우 | `seated-row` | [seated-cable-row/end.webp](https://github.com/MarvinNazari/exercise-images/blob/2786aefa4b36a08faeca8114e0d1eb0af3ef6732/images/seated-cable-row/end.webp) |
| 풀업 | `pull-up` | [pull-up/end.webp](https://github.com/MarvinNazari/exercise-images/blob/2786aefa4b36a08faeca8114e0d1eb0af3ef6732/images/pull-up/end.webp) |
| 보조 풀업 | `assisted-pull-up` | [assisted-pull-up/end.webp](https://github.com/MarvinNazari/exercise-images/blob/2786aefa4b36a08faeca8114e0d1eb0af3ef6732/images/assisted-pull-up/end.webp) |
| 바벨 로우 | `barbell-row` | [bent-over-row/end.webp](https://github.com/MarvinNazari/exercise-images/blob/2786aefa4b36a08faeca8114e0d1eb0af3ef6732/images/bent-over-row/end.webp) |
| 숄더 프레스 | `shoulder-press` | [shoulder-press-machine/end.webp](https://github.com/MarvinNazari/exercise-images/blob/2786aefa4b36a08faeca8114e0d1eb0af3ef6732/images/shoulder-press-machine/end.webp) |
| 사이드 레터럴 레이즈 | `lateral-raise` | [lateral-raises/end.webp](https://github.com/MarvinNazari/exercise-images/blob/2786aefa4b36a08faeca8114e0d1eb0af3ef6732/images/lateral-raises/end.webp) |
| 프런트 레이즈 | `front-raise` | [front-raises/end.webp](https://github.com/MarvinNazari/exercise-images/blob/2786aefa4b36a08faeca8114e0d1eb0af3ef6732/images/front-raises/end.webp) |
| 덤벨 컬 | `curl` | [biceps-curl/end.webp](https://github.com/MarvinNazari/exercise-images/blob/2786aefa4b36a08faeca8114e0d1eb0af3ef6732/images/biceps-curl/end.webp) |
| 해머 컬 | `hammer-curl` | [hammer-curls/end.webp](https://github.com/MarvinNazari/exercise-images/blob/2786aefa4b36a08faeca8114e0d1eb0af3ef6732/images/hammer-curls/end.webp) |
| 트라이셉스 푸시다운 | `pushdown` | [tricep-pushdowns/end.webp](https://github.com/MarvinNazari/exercise-images/blob/2786aefa4b36a08faeca8114e0d1eb0af3ef6732/images/tricep-pushdowns/end.webp) |
| 스쿼트 | `squat` | [squat/end.webp](https://github.com/MarvinNazari/exercise-images/blob/2786aefa4b36a08faeca8114e0d1eb0af3ef6732/images/squat/end.webp) |
| 레그 프레스 | `leg-press` | [leg-press/start.webp](https://github.com/MarvinNazari/exercise-images/blob/2786aefa4b36a08faeca8114e0d1eb0af3ef6732/images/leg-press/start.webp) |
| 레그 컬 | `leg-curl` | [leg-curl/end.webp](https://github.com/MarvinNazari/exercise-images/blob/2786aefa4b36a08faeca8114e0d1eb0af3ef6732/images/leg-curl/end.webp) |
| 레그 익스텐션 | `leg-extension` | [leg-extension/end.webp](https://github.com/MarvinNazari/exercise-images/blob/2786aefa4b36a08faeca8114e0d1eb0af3ef6732/images/leg-extension/end.webp) |
| 런지 | `lunge` | [reverse-lunge/end.webp](https://github.com/MarvinNazari/exercise-images/blob/2786aefa4b36a08faeca8114e0d1eb0af3ef6732/images/reverse-lunge/end.webp) |
| 크런치 | `crunch` | [crunches/end.webp](https://github.com/MarvinNazari/exercise-images/blob/2786aefa4b36a08faeca8114e0d1eb0af3ef6732/images/crunches/end.webp) |
| 플랭크 | `plank` | [plank/hold.webp](https://github.com/MarvinNazari/exercise-images/blob/2786aefa4b36a08faeca8114e0d1eb0af3ef6732/images/plank/hold.webp) |
| 레그 레이즈 | `leg-raise` | [leg-raises/end.webp](https://github.com/MarvinNazari/exercise-images/blob/2786aefa4b36a08faeca8114e0d1eb0af3ef6732/images/leg-raises/end.webp) |
| 플라잉 니 | `knee-raise` | [standing-knee-drive/end.webp](https://github.com/MarvinNazari/exercise-images/blob/2786aefa4b36a08faeca8114e0d1eb0af3ef6732/images/standing-knee-drive/end.webp) |
| 걷기 | `walk` | [treadmill-incline-walk/hold.webp](https://github.com/MarvinNazari/exercise-images/blob/2786aefa4b36a08faeca8114e0d1eb0af3ef6732/images/treadmill-incline-walk/hold.webp) |
| 달리기 | `run` | [treadmill-run/hold.webp](https://github.com/MarvinNazari/exercise-images/blob/2786aefa4b36a08faeca8114e0d1eb0af3ef6732/images/treadmill-run/hold.webp) |
| 사이클 | `cycle` | [stationary-bike/hold.webp](https://github.com/MarvinNazari/exercise-images/blob/2786aefa4b36a08faeca8114e0d1eb0af3ef6732/images/stationary-bike/hold.webp) |
| 계단 오르기 | `stairs` | [stair-climber/hold.webp](https://github.com/MarvinNazari/exercise-images/blob/2786aefa4b36a08faeca8114e0d1eb0af3ef6732/images/stair-climber/hold.webp) |

런지는 리버스 런지, 플라잉 니는 스탠딩 니 드라이브, 걷기와 달리기는 트레드밀 동작으로 표시한다. 실제 기록명과 중량 계산 기준은 사용자 입력을 따른다.
