package com.gw.api.service.workout;

import com.fasterxml.jackson.databind.node.ObjectNode;
import com.gw.api.convert.workout.WorkoutConvert;
import com.gw.api.convert.workout.WorkoutTotals;
import com.gw.api.dto.workout.WorkoutDtos.*;
import com.gw.api.service.account.AccountLookupService;
import com.gw.infra.db.mapper.workout.WorkoutMapper;
import com.gw.share.common.exception.BusinessException;
import com.gw.share.common.exception.ErrorCode;
import com.gw.share.common.response.PageResponse;
import com.gw.share.vo.common.BaseVo;
import com.gw.share.vo.workout.WktSetVo;
import com.gw.share.vo.workout.WktRuleVo;
import java.time.*;
import java.util.*;
import java.util.function.Function;
import java.util.stream.Collectors;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
@Slf4j
@RequiredArgsConstructor
@Transactional(readOnly = true)
public class WorkoutService {
    private final AccountLookupService accounts;
    private final WorkoutMapper mapper;
    private final WorkoutConvert convert;

    // 현재 계정의 계획 규칙을 조회하고 미등록은 빈 응답으로 구분한다.
    public Rules rules(String login) {
        return owned("rules", login, false, this::readRules);
    }

    private Rules readRules(long owner) {
        var row = mapper.selectRules(owner);
        return row == null ? new Rules(null, null) : new Rules(row.getRuleTxt(), row.getUpdatedAt());
    }

    // 조회 시점과 현재 문서가 일치할 때만 요청한 부분을 변경한다.
    @Transactional
    public Rules patchRules(String login, ObjectNode changes) {
        return owned("patchRules", login, true, owner -> {
            var current = readRules(owner);
            boolean create = "create".equals(changes.path("action").textValue());
            if (create) {
                if (current.content() != null) throw conflict();
            } else {
                var version = convert.patchVersion(changes);
                if (current.updatedAt() == null || !version.isEqual(current.updatedAt())) throw conflict();
            }
            String content = convert.editRules(current.content(), changes);
            if (content == null) {
                if (mapper.retireRules(owner, current.updatedAt(), login) != 1) throw conflict();
                return readRules(owner);
            }
            return persistRules(owner, login, new Rules(content, current.updatedAt()));
        });
    }

    // 계정 잠금과 수정 시각으로 최초 등록 중복 및 다른 화면의 변경 유실을 막는다.
    @Transactional
    public Rules saveRules(String login, Rules input) {
        return owned("saveRules", login, true, owner -> persistRules(owner, login, input));
    }

    private Rules persistRules(long owner, String login, Rules input) {
        var row = WktRuleVo.builder().mbrAcctIdx(owner).ruleTxt(input.content())
                .updatedAt(input.updatedAt()).createdBy(login).updatedBy(login).build();
        if (input.updatedAt() == null) {
            if (mapper.selectRules(owner) != null) throw conflict();
            mapper.insertRules(row);
        } else if (mapper.updateRules(row) != 1) {
            throw conflict();
        }
        return readRules(owner);
    }

    // 로그인 계정에 공통 운동 종목과 기본 입력 기준을 제공한다.
    public List<CatalogItem> catalog(String login) {
        return owned("catalog", login, false, owner ->
                mapper.selectCatalog().stream().map(convert::catalogItem).toList());
    }

    // 기간별 본인 운동과 인바디를 최신순으로 조회한다.
    public PageResponse<?> list(String login, boolean body, LocalDate from, LocalDate to, int page, int size) {
        return owned("list", login, false, owner -> {
            checkPeriod(from, to);
            if (page < 1 || size < 1 || size > 100) throw new BusinessException(ErrorCode.BAD_REQUEST);
            long skip = (long) (page - 1) * size;
            if (body) {
                var rows = mapper.selectMeasurements(owner, null, from, to);
                return PageResponse.of(rows.stream().skip(skip).limit(size).map(convert::measurement).toList(), page, size, rows.size());
            }
            var rows = mapper.selectSessions(owner, null, from, to);
            return PageResponse.of(rows.stream().skip(skip).limit(size).map(convert::session).toList(), page, size, rows.size());
        });
    }

    // 본인의 활성 기록 한 건을 조회한다.
    public Object detail(String login, boolean body, UUID uuid) {
        return owned("detail", login, false, owner -> body
                ? convert.measurement(active(mapper.selectMeasurements(owner, uuid.toString(), null, null)))
                : convert.session(active(mapper.selectSessions(owner, uuid.toString(), null, null))));
    }

    // 계정 잠금 안에서 최신 회차와 요청 버전을 대조하고 지정한 값만 반영한다.
    @Transactional
    public Session patchSession(String login, UUID uuid, ObjectNode changes) {
        return owned("patchSession", login, true, owner -> {
            var old = active(mapper.selectSessions(owner, uuid.toString(), null, null));
            checkVersion(uuid, uuid, convert.patchVersion(changes), old);
            return saveSession(login, uuid, convert.patchSession(convert.session(old), changes));
        });
    }

    // 기존 측정의 미지정 지표와 측정 시각을 유지한 채 본인 기록을 갱신한다.
    @Transactional
    public Measurement patchMeasurement(String login, UUID uuid, ObjectNode changes) {
        return owned("patchMeasurement", login, true, owner -> {
            var old = active(mapper.selectMeasurements(owner, uuid.toString(), null, null));
            checkVersion(uuid, uuid, convert.patchVersion(changes), old);
            return saveMeasurement(login, uuid, convert.patchMeasurement(convert.measurement(old), changes));
        });
    }

    // 동일 요청의 재전송을 구분하고 회차와 종목 및 세트를 함께 저장한다.
    @Transactional
    public Session saveSession(String login, UUID path, Session input) {
        return owned("saveSession", login, true, owner -> {
            Session record = convert.normalized(input);
            var row = convert.sessionVo(record, owner, login);
            var previous = mapper.selectSessions(owner, row.getUuid(), null, null);
            if (path == null) {
                if (!previous.isEmpty()) {
                    if (previous.getFirst().getDelAt() != null) throw conflict();
                    Session existing = convert.session(previous.getFirst());
                    if (!record.equals(convert.normalized(existing))) throw conflict();
                    return existing;
                }
                if (mapper.insertSession(row) != 1) throw conflict();
            } else {
                var old = active(previous);
                checkVersion(path, input.uuid(), input.updatedAt(), old);
                row.setIdx(old.getIdx());
                if (mapper.updateSession(row) != 1) throw conflict();
                clearDetails(owner, row.getIdx(), login);
            }
            int order = 0;
            List<WktSetVo> sets = new ArrayList<>();
            for (Exercise exercise : record.exercises()) {
                var item = convert.exerciseVo(exercise, row, ++order);
                mapper.insertExercise(item);
                int number = 0;
                for (SetEntry set : exercise.sets()) sets.add(convert.setVo(set, item, ++number));
            }
            if (!sets.isEmpty()) mapper.insertSets(sets);
            return convert.session(active(mapper.selectSessions(owner, row.getUuid(), null, null)));
        });
    }

    // 운동 기록과 독립적으로 한 번의 측정을 저장한다.
    @Transactional
    public Measurement saveMeasurement(String login, UUID path, Measurement input) {
        return owned("saveMeasurement", login, true, owner -> {
            var row = convert.measurementVo(input, owner, login);
            var previous = mapper.selectMeasurements(owner, row.getUuid(), null, null);
            if (path == null) {
                if (!previous.isEmpty()) {
                    var old = previous.getFirst();
                    row.setUpdatedAt(old.getUpdatedAt());
                    if (old.getDelAt() != null || !convert.measurement(row).equals(convert.measurement(old))) throw conflict();
                    return convert.measurement(old);
                }
                if (mapper.insertMeasurement(row) != 1) throw conflict();
            } else {
                var old = active(previous);
                checkVersion(path, input.uuid(), input.updatedAt(), old);
                row.setIdx(old.getIdx());
                if (mapper.updateMeasurement(row) != 1) throw conflict();
            }
            return convert.measurement(active(mapper.selectMeasurements(owner, row.getUuid(), null, null)));
        });
    }

    // 버전이 일치하는 측정 또는 운동 회차와 모든 하위 기록을 소프트 삭제한다.
    @Transactional
    public void remove(String login, boolean body, UUID uuid, OffsetDateTime version) {
        owned("remove", login, true, owner -> {
            BaseVo old = body ? active(mapper.selectMeasurements(owner, uuid.toString(), null, null))
                    : active(mapper.selectSessions(owner, uuid.toString(), null, null));
            checkVersion(uuid, uuid, version, old);
            if (body) mapper.deleteMeasurement(owner, old.getIdx(), login);
            else {
                clearDetails(owner, old.getIdx(), login);
                mapper.deleteSession(owner, old.getIdx(), login);
            }
            return null;
        });
    }

    // 날짜별 실적과 전체 기간 누계를 같은 기준으로 집계한다.
    public Stats stats(String login, LocalDate from, LocalDate to) {
        return owned("stats", login, false, owner -> {
            checkPeriod(from, to);
            var rows = mapper.selectSessions(owner, null, from, to).stream().map(convert::session).toList();
            var days = rows.stream().collect(Collectors.groupingBy(Session::date, TreeMap::new, Collectors.toList()));
            var classification = WorkoutTotals.classification(mapper.selectCatalog().stream().map(convert::catalogItem).toList());
            var series = days.entrySet().stream().map(e -> new Day(e.getKey(), WorkoutTotals.calculate(e.getValue()),
                    WorkoutTotals.parts(e.getValue(), classification), WorkoutTotals.running(e.getValue()))).toList();
            return new Stats(WorkoutTotals.calculate(rows), series,
                    WorkoutTotals.parts(rows, classification), WorkoutTotals.running(rows));
        });
    }

    private void clearDetails(long owner, long id, String login) {
        mapper.deleteSets(owner, id, login);
        mapper.deleteExercises(owner, id, login);
    }

    private void checkPeriod(LocalDate from, LocalDate to) {
        if (to.isBefore(from) || to.toEpochDay() - from.toEpochDay() > 365) throw new BusinessException(ErrorCode.BAD_REQUEST);
    }

    private <T extends BaseVo> T active(List<T> rows) {
        if (rows.isEmpty() || rows.getFirst().getDelAt() != null) throw new BusinessException(ErrorCode.NOT_FOUND);
        return rows.getFirst();
    }

    private void checkVersion(UUID path, UUID uuid, OffsetDateTime version, BaseVo old) {
        if (!path.equals(uuid) || version == null) throw new BusinessException(ErrorCode.BAD_REQUEST);
        if (!version.isEqual(old.getUpdatedAt())) throw conflict();
    }

    private BusinessException conflict() {
        return new BusinessException(ErrorCode.DUPLICATE, "기록이 이미 존재하거나 변경되었습니다. 새로고침 후 확인하세요.");
    }

    private <T> T owned(String action, String login, boolean write, Function<Long,T> operation) {
        log.info("운동 {} 시작", action);
        try {
            long owner = accounts.getAccountByLoginId(login).getIdx();
            if (write && mapper.selectOwnerForUpdate(owner) == null) throw new BusinessException(ErrorCode.NOT_FOUND);
            T result = operation.apply(owner);
            log.info("운동 {} 완료", action);
            return result;
        } catch (RuntimeException ex) {
            log.warn("운동 {} 실패 {}", action, ex.getClass().getSimpleName());
            throw ex;
        }
    }
}
