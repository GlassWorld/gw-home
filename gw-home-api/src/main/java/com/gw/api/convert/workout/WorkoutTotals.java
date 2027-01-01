package com.gw.api.convert.workout;

import com.gw.api.dto.workout.WorkoutDtos.*;
import java.math.BigDecimal;
import java.math.RoundingMode;
import java.time.LocalDate;
import java.util.*;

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

    // 종목 목록의 표준 분류를 우선하고, 직접 입력한 변형 이름만 보완한다.
    public static Map<String, String> classification(List<CatalogItem> catalog) {
        Map<String, String> result = new HashMap<>();
        add(result, "가슴", "인클라인벤치프레스 인클라인덤벨프레스 인클라인체스트프레스 펙덱플라이");
        add(result, "등", "어시스트풀업 원암덤벨로우 로우머신 해머스트렝스하이로우");
        add(result, "어깨", "리버스펙덱 페이스풀 덤벨레터럴레이즈 머신레터럴레이즈 스탠딩레터럴레이즈");
        add(result, "팔", "바벨컬 프리처컬 로프푸시다운 덤벨해머컬 리버스바벨컬 클로즈그립벤치프레스");
        add(result, "하체", "힙어덕션 힙어브덕션 스탠딩힙어브덕션 카프레이즈 라잉레그컬 덤벨런지 루마니안데드리프트 바벨루마니안데드리프트");
        add(result, "복근", "버티컬니레이즈 앱도미널크런치 싯업 케이블크런치 라잉레그레이즈 경사복근크런치 로터리토르소");
        for (var item : catalog) if ("STRENGTH".equals(item.kind())) result.put(key(item.name()), item.categoryName());
        return result;
    }

    private static void add(Map<String, String> map, String part, String names) {
        for (String name : names.split(" ")) map.put(name, part);
    }

    private static String key(String name) {
        return name.replaceAll("\\s+", "").toLowerCase(Locale.ROOT);
    }

    // 같은 날의 여러 회차를 한 운동일로 합산하고 복합 운동도 한 부위에만 배정한다.
    public static List<Part> parts(List<Session> rows, Map<String, String> classification) {
        Map<String, Set<LocalDate>> dates = new HashMap<>();
        Map<String, Map<String, Integer>> counts = new TreeMap<>();
        for (var row : rows) for (var ex : row.exercises()) {
            if (!"STRENGTH".equals(ex.kind())) continue;
            String part = ex.bodyPart() == null || ex.bodyPart().isBlank()
                    ? classification.getOrDefault(key(ex.name()), "미분류") : ex.bodyPart().strip();
            dates.computeIfAbsent(part, ignored -> new HashSet<>()).add(row.date());
            counts.computeIfAbsent(part, ignored -> new TreeMap<>()).merge(ex.name(), ex.sets().size(), Integer::sum);
        }
        return counts.entrySet().stream().map(entry -> new Part(entry.getKey(),
                entry.getValue().values().stream().mapToInt(Integer::intValue).sum(),
                dates.get(entry.getKey()).size(), entry.getValue()))
                .sorted(Comparator.comparingInt(Part::sets).reversed()).toList();
    }

    // 거리 없는 러닝도 횟수와 시간에 포함하되 페이스와 속도 계산에서 제외한다.
    public static Running running(List<Session> rows) {
        int count = 0, distances = 0, calories = 0;
        long seconds = 0, timed = 0, kcal = 0;
        BigDecimal km = BigDecimal.ZERO;
        List<Integer> rates = new ArrayList<>();
        for (var row : rows) for (var ex : row.exercises()) {
            if (!"CARDIO".equals(ex.kind()) || !RUN_NAMES.contains(key(ex.name()))) continue;
            count++;
            seconds += ex.durationSeconds();
            if (ex.distanceKm() != null) {
                distances++;
                timed += ex.durationSeconds();
                km = km.add(ex.distanceKm());
            }
            if (ex.caloriesKcal() != null) {
                calories++;
                kcal += ex.caloriesKcal();
            }
            if (ex.heartRateBpm() != null && ex.heartRateBpm() > 0) rates.add(ex.heartRateBpm());
        }
        return new Running(count, seconds, distances == 0 ? null : km, timed,
                calories == 0 ? null : kcal, distances, calories, rates,
                timed == 0 ? null : km.multiply(BigDecimal.valueOf(3600)).divide(BigDecimal.valueOf(timed), 2, RoundingMode.HALF_UP),
                timed == 0 ? null : BigDecimal.valueOf(timed).divide(km, 0, RoundingMode.HALF_UP).longValue());
    }

    private static final Set<String> RUN_NAMES = Set.of("러닝", "런닝", "달리기", "조깅", "실내러닝", "야외러닝",
            "트레드밀러닝", "트레드밀달리기", "러닝머신달리기", "런닝머신달리기", "running", "run");
}
