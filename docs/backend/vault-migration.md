# 자격증명 비밀번호 전환

기존 DB에서는 검증본 [tb_vlt_crd_dry_run.sql](../../gw-home-infra-db/src/main/resources/sql/ddl/vault/tb_vlt_crd_dry_run.sql)과 적용본 [tb_vlt_crd_encrypt.sql](../../gw-home-infra-db/src/main/resources/sql/ddl/vault/tb_vlt_crd_encrypt.sql)을 사용한다. 신규 설치용 tb_vlt_crd.sql이나 all-ddl.sql은 실행하지 않는다. 앱 시작·배포 시 자동 전환하지 않는다.

## 실행 전 확인

1. 대상은 PostgreSQL의 `gw` 데이터베이스, `home.tb_vlt_crd`다. Spring local과 dev 설정이 사용하는 접속 대상을 기준으로 한다. 이 프로젝트의 루트 `.env.local`에 있는 예전 `DB_URL`은 두 프로필의 실제 URL과 다를 수 있다.
2. 원격 DB에는 신뢰할 수 있는 암호화 연결을 사용한다. `pgcrypto`가 없다면 확장 설치 권한이 필요하다. 테이블 소유자 또는 동등한 권한으로 실행한다. 세션의 검색 경로에 사용하는 확장 스키마는 신뢰할 수 있어야 한다.
3. 운영 앱과 기존 클라이언트의 접근을 중단한다. 구버전 앱이 암호문을 비밀번호로 읽을 수 있다. 변경 전 시점으로 복원 가능한 DB 백업을 확보한다. 백업에는 평문이 있으므로 암호화해 접근을 제한한다. 키는 DB 백업과 분리해 보관한다.
4. 암호학적 난수 **64바이트**를 표준 Base64 한 줄로 인코딩한 **전용 키 하나**를 준비한다. 88자이며 끝의 `==`도 포함한다. JWT, OTP, 과거 Git 키를 재사용하지 않는다. 기존 키가 있으면 해당 키를 사용한다.

### 최초 키 생성

Windows PowerShell 5.1 이상에서 저장소 루트를 기준으로 [키 생성 스크립트](../../scripts/New-VaultKey.ps1)를 한 번 실행한다. 루트에 Git에서 제외된 `.env.local`이 필요하다. 빈 설정도 기존 항목으로 인식하므로 예제에서 복사한 빈 `VAULT_ENCRYPTION_KEY=` 줄만 있는 경우에는 먼저 그 줄을 제거한다. 기존 키는 삭제하지 않는다.

```powershell
.\scripts\New-VaultKey.ps1 -SaveLocal
```

키는 화면에 출력되지 않는다. `-SaveLocal`을 사용하면 현재 PowerShell과 루트 `.env.local`에 설정된다. 생략하면 현재 PowerShell에만 설정된다. 전환 전에 키를 별도 비밀 관리 도구에 백업하고 복구 가능한 사본을 확인한다. GitHub Actions로 배포하면 같은 이름의 Actions Secret에도 동일한 값을 설정한다. 값 자체를 Git, SQL 파일, 쿼리 기록, 로그, 대화에 남기지 않는다.

## SQL 실행 순서

이전 실행이 오류로 중단됐다면 그 세션에서 `ROLLBACK;`을 먼저 실행해 실패한 트랜잭션과 잠금을 정리한다. 새 실행은 다른 미완료 작업이 없는 전용 세션을 사용한다.

두 파일 모두 별도의 변수 바인딩이나 사용자 정의 함수 없이 실행한다. 파일 상단의 아래 한 줄만 수정한다.

```sql
-- 작은따옴표 사이에 전용 키 값만 넣는다.
SET LOCAL gw.vault_key = '';
```

- 애플리케이션에 사용할 `VAULT_ENCRYPTION_KEY` 값을 한 줄로 넣는다. 변수명과 등호는 넣지 않는다. Base64 값 끝의 `==`는 유지한다.
- 키가 입력된 쿼리는 [PostgreSQL 로그](https://www.postgresql.org/docs/15/runtime-config-logging.html)나 도구의 실행 기록에 남을 수 있다. 민감한 쿼리를 기록하지 않는 신뢰할 수 있는 환경에서만 사용하고, 키를 입력한 문서를 저장하거나 공유하지 않는다. 기록 여부를 확인할 수 없다면 키를 SQL에 붙여넣지 않는다.
- `SET LOCAL`은 트랜잭션에만 적용된다. 키 입력 줄만 따로 실행하지 않는다. 스크립트의 첫 `BEGIN;`부터 마지막 문장까지 같은 세션에서 순서대로 실행한다. 문장별 자동 커밋은 끄고 오류 시 실행을 중단한다.
- 키가 비어 있거나 형식이 틀리면 금고 테이블 잠금 전에 중단한다. 형식만으로 키가 앱 설정과 같은지는 판별할 수 없으므로 두 파일과 앱에 같은 키를 사용한다. 임시 테이블은 트랜잭션 종료 시 사라진다.

- 다음 조회로 대상과 행 수만 확인한다. 삭제 표시 행도 전체 건수에 포함한다.

```sql
-- 대상 DB와 전환 대상 건수를 확인한다.
SELECT current_database() AS db, count(*) AS total_rows,
       count(*) FILTER (WHERE del_at IS NOT NULL) AS deleted_rows
FROM home.tb_vlt_crd;
```

1. 위 조회 결과와 백업을 확인한다. 검증본과 적용본에 같은 전용 키를 입력한다.
2. 첫 실행은 마지막 문장이 `ROLLBACK;`인 검증본을 사용한다. 마지막 조회 결과의 `total_rows`, `converted_rows`, `verified_rows`가 모두 사전 건수와 같은지 확인한다.
3. 같은 키를 사용해 마지막 문장이 `COMMIT;`인 적용본을 실행한다. 실행 중 배타 잠금을 사용하며 잠금 대기가 5초를 넘거나 한 건이라도 검증에 실패하면 중단한다. 오류로 실행이 멈춘 세션은 즉시 `ROLLBACK;`한다.
4. 적용 후 검증본을 다시 실행한다. `converted_rows = 0`이고 `total_rows = verified_rows`여야 한다. 아래 쿼리로 키 식별자 수와 누락 건수도 확인한다. 값 자체를 조회하지 않는다.

```sql
-- 행이 있으면 키 식별자 종류는 1, 누락 건수는 0이어야 한다.
SELECT count(*) AS total_rows, count(DISTINCT pwd_kid) AS key_count,
       count(*) FILTER (WHERE pwd_kid IS NULL OR pwd IS NULL) AS missing_rows
FROM home.tb_vlt_crd;
```

5. 동일한 키를 가진 새 API와 새 UI를 함께 시작한다. 새로고침한 브라우저에서 기존 항목 1건 복사, 표시, 비밀번호를 비워 둔 제목 수정, 신규 테스트 항목 등록·비밀번호 변경을 확인한 뒤 접근을 재개한다.

## 검증 실패 시

오류가 나면 해당 세션에서 `ROLLBACK;`을 실행하고 원인을 먼저 확인한다. 다음 제약 이름을 기준으로 확인할 수 있다.

| 제약 | 확인할 내용 |
|---|---|
| `vlt_schema_complete` | 키 식별자 열과 암호문 제약 중 하나만 존재한다. 임의로 열을 지우지 말고 적용 이력을 확인한다. |
| `vlt_key_valid` | 키 길이나 Base64 형식을 확인한다. |
| `vlt_all_verified` | 일치하는 키인지, 암호문 인증과 원문·소유자 검증에 실패한 행이 있는지 확인한다. |
| `vlt_all_converted`, `vlt_stored_matches` | 변경 건수 또는 저장 결과가 달라졌다. 변경 트리거와 테이블 상태를 확인한다. |

## 보존 범위와 복구

- 한 트랜잭션에서 각 행의 `pwd`를 JWE로 변환하고 `pwd_kid VARCHAR(64) NOT NULL`과 `ck_vlt_crd_pwd_jwe` 제약을 추가한다. 키 식별자는 SHA-256 지문이다. 기존 UUID, 소유자, 태그 매핑, 감사·삭제 일시, 제목, 아이디, 메모는 변경하지 않는다. PK·시퀀스·인덱스 변경과 새 기본값은 없다.
- PostgreSQL 15 [pgcrypto](https://www.postgresql.org/docs/15/pgcrypto.html)와 앱의 JJWT가 같은 [JWE](https://www.rfc-editor.org/rfc/rfc7516.html) 및 [A256CBC-HS512](https://www.rfc-editor.org/rfc/rfc7518.html#section-5.2.5)를 사용한다. 키 앞 32바이트는 HMAC, 뒤 32바이트는 AES용이다. 행마다 무작위 IV를 사용하고 소유자와 UUID도 인증한다. 앱은 비밀번호를 복사하거나 표시할 때만 한 건씩 읽는다.
- 키가 다르거나 손상된 행이 있으면 재암호화를 시도하지 않는다. 기존 키로 복구해야 한다. 전환 SQL은 키 교체용이 아니다. 키를 분실하면 암호문이나 지문으로 원문을 복구할 수 없다.
- 커밋 전에는 전체 롤백한다. 커밋 후 구버전으로 복귀해야 한다면 앱을 중지하고 점검 중 확보한 백업을 별도 DB에 복원해 검증한다. 전환 후 추가 변경이 있다면 먼저 별도 보존하고 차이를 대조한다. 키 열만 삭제하거나 구버전 앱만 재배포하면 원문은 복원되지 않는다.
- 기존 백업, WAL, 이전 행 버전에 남은 평문에는 별도 보존·폐기 정책이 필요하다. GitLab·보고서 테이블과 토큰은 이 SQL에서 읽거나 변경하지 않는다.
