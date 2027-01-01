package com.gw.api.convert.workout;

import com.fasterxml.jackson.core.JsonProcessingException;
import com.fasterxml.jackson.core.type.TypeReference;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.fasterxml.jackson.databind.node.ObjectNode;
import jakarta.validation.Validator;
import com.gw.api.dto.workout.WorkoutDtos.*;
import com.gw.share.common.exception.*;
import com.gw.share.jvo.workout.WktSessJvo;
import com.gw.share.jvo.workout.WorkoutCatalogJvo;
import com.gw.share.vo.workout.*;
import java.math.BigDecimal;
import java.time.*;
import java.util.*;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Component;

@Component
@RequiredArgsConstructor
public class WorkoutConvert {
    private final ObjectMapper json;
    private final Validator validator;
    private static final Set<String> SESSION_FIELDS = Set.of("updated_at", "exercise_number", "set_number",
            "reps", "weight_kg", "duration_seconds", "distance_km", "calories_kcal", "speed_kmh", "heart_rate_bpm",
            "memo", "condition_memo", "next_memo");
    private static final Set<String> MEASUREMENT_FIELDS = Set.of("updated_at", "weight_kg", "skeletal_muscle_kg",
            "body_fat_kg", "body_fat_percent", "bmi", "basal_metabolic_rate_kcal", "visceral_fat_level",
            "score", "waist_hip_ratio", "condition", "device_name", "memo");

    // 문서에서 정확히 한 번 나타나는 원문만 교체한다. null은 확인된 전체 삭제다.
    public String editRules(String current, ObjectNode changes) {
        String action = changes.path("action").textValue();
        String before = changes.path("before").textValue();
        String after = changes.path("after").textValue();
        if (action == null) invalid();
        String result;
        switch (action) {
            case "create" -> {
                if (changes.size() != 2 || current != null) invalid();
                result = after;
            }
            case "append" -> {
                if (changes.size() != 3 || after == null || after.isBlank() || current.contains(after)) invalid();
                result = current + (current.endsWith("\n") ? "" : "\n") + after;
            }
            case "replace", "remove" -> {
                if (before == null || before.isBlank()) invalid();
                int index = current.indexOf(before);
                if (index < 0 || index != current.lastIndexOf(before)) invalid();
                boolean remove = action.equals("remove");
                if (remove) {
                    after = "";
                } else if (changes.size() != 4 || after == null || after.isBlank() || before.equals(after)) {
                    invalid();
                }
                result = current.substring(0, index) + after + current.substring(index + before.length());
                if (remove && result.isBlank()) {
                    if (changes.size() != 4 || !changes.path("confirm_all").booleanValue()) invalid();
                    return null;
                }
                if (remove && changes.size() != 3) invalid();
            }
            default -> throw new BusinessException(ErrorCode.BAD_REQUEST);
        }
        if (result == null || result.isBlank() || result.length() > 20000 || result.indexOf(0) >= 0) invalid();
        return result;
    }

    public OffsetDateTime patchVersion(ObjectNode changes) {
        if (!changes.path("updated_at").isTextual() || changes.size() < 2) invalid();
        try {
            return OffsetDateTime.parse(changes.get("updated_at").textValue());
        } catch (DateTimeException ex) {
            throw new BusinessException(ErrorCode.BAD_REQUEST);
        }
    }

    // 조회 순서대로 펼쳐진 개별 세트 하나만 바꾸고 미지정 값은 원본에서 이어받는다.
    public Session patchSession(Session old, ObjectNode changes) {
        checkFields(changes, SESSION_FIELDS);
        boolean strength = changes.has("weight_kg") || changes.has("reps");
        boolean cardio = changes.has("duration_seconds") || changes.has("distance_km")
                || changes.has("calories_kcal") || changes.has("speed_kmh") || changes.has("heart_rate_bpm");
        if ((strength && cardio) || changes.has("exercise_number") != (strength || cardio)
                || changes.has("set_number") != strength) invalid();
        List<Exercise> exercises = new ArrayList<>(old.exercises());
        if (strength || cardio) {
            int index = position(changes, "exercise_number", exercises.size());
            Exercise exercise = exercises.get(index);
            if (cardio != "CARDIO".equals(exercise.kind())) invalid();
            List<SetEntry> sets = new ArrayList<>(exercise.sets());
            if (strength) {
                int number = position(changes, "set_number", sets.size());
                SetEntry set = sets.get(number);
                sets.set(number, new SetEntry(set.weightType(), decimal(changes, "weight_kg", set.weightKg()),
                        integer(changes, "reps", set.reps()), set.setCount()));
            }
            exercises.set(index, new Exercise(exercise.name(), exercise.equipment(), exercise.bodyPart(), exercise.kind(),
                    integer(changes, "duration_seconds", exercise.durationSeconds()),
                    decimal(changes, "distance_km", exercise.distanceKm()),
                    integer(changes, "calories_kcal", exercise.caloriesKcal()),
                    decimal(changes, "speed_kmh", exercise.speedKmh()),
                    integer(changes, "heart_rate_bpm", exercise.heartRateBpm()), sets));
        }
        return validated(new Session(old.uuid(), old.date(), string(changes, "condition_memo", old.conditionMemo()),
                string(changes, "memo", old.memo()), string(changes, "next_memo", old.nextMemo()), exercises, old.updatedAt()));
    }

    // 측정일과 시각은 그대로 두고 허용된 측정값만 덮어쓴다.
    public Measurement patchMeasurement(Measurement old, ObjectNode changes) {
        checkFields(changes, MEASUREMENT_FIELDS);
        return validated(new Measurement(old.uuid(), old.date(), old.measuredAt(),
                string(changes, "device_name", old.deviceName()), string(changes, "condition", old.condition()),
                string(changes, "memo", old.memo()), decimal(changes, "weight_kg", old.weightKg()),
                decimal(changes, "skeletal_muscle_kg", old.skeletalMuscleKg()), decimal(changes, "body_fat_kg", old.bodyFatKg()),
                decimal(changes, "body_fat_percent", old.bodyFatPercent()), decimal(changes, "bmi", old.bmi()),
                integer(changes, "basal_metabolic_rate_kcal", old.basalMetabolicRateKcal()),
                integer(changes, "visceral_fat_level", old.visceralFatLevel()), integer(changes, "score", old.score()),
                decimal(changes, "waist_hip_ratio", old.waistHipRatio()), old.updatedAt()));
    }

    private void checkFields(ObjectNode changes, Set<String> fields) {
        changes.fields().forEachRemaining(entry -> {
            if (!fields.contains(entry.getKey()) || entry.getValue().isNull()) invalid();
        });
    }

    private int position(ObjectNode changes, String name, int size) {
        Integer value = integer(changes, name, null);
        if (value == null || value < 1 || value > size) invalid();
        return value - 1;
    }

    private Integer integer(ObjectNode changes, String name, Integer original) {
        if (!changes.has(name)) return original;
        var value = changes.get(name);
        if (!value.isIntegralNumber() || !value.canConvertToInt()) invalid();
        return value.intValue();
    }

    private BigDecimal decimal(ObjectNode changes, String name, BigDecimal original) {
        if (!changes.has(name)) return original;
        if (!changes.get(name).isNumber()) invalid();
        return changes.get(name).decimalValue();
    }

    private String string(ObjectNode changes, String name, String original) {
        if (!changes.has(name)) return original;
        if (!changes.get(name).isTextual()) invalid();
        return changes.get(name).textValue();
    }

    private <T> T validated(T record) {
        if (!validator.validate(record).isEmpty()) invalid();
        return record;
    }

    public CatalogItem catalogItem(WorkoutCatalogJvo row) {
        return new CatalogItem(row.getUuid(), row.getCatCd(), row.getCatNm(), row.getExNm(),
                row.getIconKey(), row.getKindCd(), row.getWtCd());
    }

    public WktSessVo sessionVo(Session input, long owner, String login) {
        return WktSessVo.builder().uuid(input.uuid().toString()).mbrAcctIdx(owner).wktDt(input.date())
                .condMemo(input.conditionMemo()).memo(input.memo()).nextMemo(input.nextMemo())
                .createdBy(login).updatedBy(login).build();
    }

    public WktExVo exerciseVo(Exercise input, WktSessVo parent, int order) {
        return WktExVo.builder().mbrAcctIdx(parent.getMbrAcctIdx()).wktSessIdx(parent.getIdx())
                .sortOrd(order).exNm(input.name()).eqpNm(input.equipment()).partCd(input.bodyPart())
                .kindCd(input.kind()).durSec(input.durationSeconds()).distKm(input.distanceKm())
                .calKcal(input.caloriesKcal()).spdKmh(input.speedKmh()).hrBpm(input.heartRateBpm())
                .createdBy(parent.getCreatedBy()).build();
    }

    public WktSetVo setVo(SetEntry input, WktExVo parent, int order) {
        return WktSetVo.builder().mbrAcctIdx(parent.getMbrAcctIdx()).wktExIdx(parent.getIdx())
                .setNo(order).wtCd(input.weightType()).wtKg(input.weightKg()).reps(input.reps())
                .createdBy(parent.getCreatedBy()).build();
    }

    // 동일 구성의 세트를 개별 행으로 펼친 뒤 재시도 비교에도 같은 형태를 사용한다.
    public Session normalized(Session input) {
        List<Exercise> exercises = new ArrayList<>();
        int total = 0;
        for (var ex : input.exercises()) {
            List<SetEntry> sets = new ArrayList<>();
            boolean cardio = "CARDIO".equals(ex.kind());
            if (cardio && ex.durationSeconds() == null || !cardio && (ex.distanceKm() != null
                    || ex.caloriesKcal() != null || ex.speedKmh() != null || ex.heartRateBpm() != null)) invalid();
            if (ex.sets() != null) for (var set : ex.sets()) {
                if ("BODY".equals(set.weightType()) && set.weightKg() != null) invalid();
                int count = set.setCount() == null ? 1 : set.setCount();
                total += count;
                if (total > 500 || sets.size() + count > 100) invalid();
                sets.addAll(Collections.nCopies(count, new SetEntry(set.weightType(), number(set.weightKg()), set.reps(), 1)));
            }
            if (cardio != sets.isEmpty()) invalid();
            exercises.add(new Exercise(ex.name().strip(), ex.equipment(), ex.bodyPart(), ex.kind(),
                    ex.durationSeconds(), number(ex.distanceKm()), ex.caloriesKcal(), number(ex.speedKmh()),
                    Integer.valueOf(0).equals(ex.heartRateBpm()) ? null : ex.heartRateBpm(), sets));
        }
        return new Session(input.uuid(), input.date(), input.conditionMemo(), input.memo(), input.nextMemo(), exercises, null);
    }

    public Session session(WktSessJvo row) {
        try {
            List<Exercise> exercises = json.readValue(row.getExercises(), new TypeReference<>() {});
            return new Session(UUID.fromString(row.getUuid()), row.getWktDt(), row.getCondMemo(),
                    row.getMemo(), row.getNextMemo(), exercises, row.getUpdatedAt());
        } catch (JsonProcessingException e) {
            throw new IllegalStateException("운동 상세 변환 실패", e);
        }
    }

    public WktIbVo measurementVo(Measurement m, long owner, String login) {
        if (m.weightKg() == null && m.skeletalMuscleKg() == null && m.bodyFatKg() == null &&
                m.bodyFatPercent() == null && m.bmi() == null && m.basalMetabolicRateKcal() == null &&
                m.visceralFatLevel() == null && m.score() == null && m.waistHipRatio() == null) invalid();
        return WktIbVo.builder().uuid(m.uuid().toString()).mbrAcctIdx(owner).msrDt(m.date()).msrAt(m.measuredAt())
                .devNm(m.deviceName()).condCd(m.condition() == null ? "UNKNOWN" : m.condition()).memo(m.memo())
                .wtKg(m.weightKg()).smmKg(m.skeletalMuscleKg()).fatKg(m.bodyFatKg()).pbfPct(m.bodyFatPercent())
                .bmi(m.bmi()).bmrKcal(m.basalMetabolicRateKcal()).vfl(m.visceralFatLevel()).score(m.score())
                .whr(m.waistHipRatio()).createdBy(login).updatedBy(login).build();
    }

    public Measurement measurement(WktIbVo row) {
        return new Measurement(UUID.fromString(row.getUuid()), row.getMsrDt(), row.getMsrAt() == null ? null :
                row.getMsrAt().withOffsetSameInstant(ZoneOffset.UTC), row.getDevNm(), row.getCondCd(), row.getMemo(),
                number(row.getWtKg()), number(row.getSmmKg()), number(row.getFatKg()), number(row.getPbfPct()),
                number(row.getBmi()), row.getBmrKcal(), row.getVfl(), row.getScore(), number(row.getWhr()), row.getUpdatedAt());
    }

    private BigDecimal number(BigDecimal n) {
        return n == null ? null : n.stripTrailingZeros();
    }

    private void invalid() { throw new BusinessException(ErrorCode.BAD_REQUEST); }
}
