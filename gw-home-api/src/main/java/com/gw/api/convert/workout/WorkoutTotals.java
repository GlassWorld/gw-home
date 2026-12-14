package com.gw.api.convert.workout;

import com.gw.api.dto.workout.WorkoutDtos.*;
import java.math.BigDecimal;
import java.util.List;

public final class WorkoutTotals {
    private WorkoutTotals() {}

    // 개별 세트로 펼친 기록만 받아 총 중량과 반복 횟수를 계산한다.
    public static Totals calculate(List<Session> rows) {
        long reps = 0, seconds = 0;
        int sets = 0, excluded = 0;
        BigDecimal volume = BigDecimal.ZERO;
        for (var row : rows) for (var exercise : row.exercises()) {
            if ("CARDIO".equals(exercise.kind())) seconds += exercise.durationSeconds();
            for (var set : exercise.sets()) {
                sets++;
                if (set.reps() != null) reps += set.reps();
                if ("BODY".equals(set.weightType()) || "ASSIST".equals(set.weightType())) continue;
                if (set.weightKg() == null || set.reps() == null || "PER_HAND".equals(set.weightType())) {
                    excluded++;
                    continue;
                }
                long factor = "PAIR".equals(set.weightType()) ? 2 : 1;
                volume = volume.add(set.weightKg().multiply(BigDecimal.valueOf(factor * set.reps())));
            }
        }
        return new Totals(rows.stream().map(Session::date).distinct().count(), rows.size(), sets, reps, volume, seconds, excluded);
    }
}
