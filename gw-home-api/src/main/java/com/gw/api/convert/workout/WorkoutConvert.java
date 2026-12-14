package com.gw.api.convert.workout;

import com.fasterxml.jackson.core.JsonProcessingException;
import com.fasterxml.jackson.core.type.TypeReference;
import com.fasterxml.jackson.databind.ObjectMapper;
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
            if (cardio && ex.durationSeconds() == null || !cardio && ex.distanceKm() != null) invalid();
            if (ex.sets() != null) for (var set : ex.sets()) {
                if ("BODY".equals(set.weightType()) && set.weightKg() != null) invalid();
                int count = set.setCount() == null ? 1 : set.setCount();
                total += count;
                if (total > 500 || sets.size() + count > 100) invalid();
                sets.addAll(Collections.nCopies(count, new SetEntry(set.weightType(), number(set.weightKg()), set.reps(), 1)));
            }
            if (cardio != sets.isEmpty()) invalid();
            exercises.add(new Exercise(ex.name().strip(), ex.equipment(), ex.bodyPart(), ex.kind(),
                    ex.durationSeconds(), number(ex.distanceKm()), sets));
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
