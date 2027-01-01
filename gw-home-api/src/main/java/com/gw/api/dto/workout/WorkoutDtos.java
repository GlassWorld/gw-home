package com.gw.api.dto.workout;

import com.fasterxml.jackson.annotation.JsonInclude;
import jakarta.validation.Valid;
import jakarta.validation.constraints.*;
import java.math.BigDecimal;
import java.time.*;
import java.util.List;
import java.util.UUID;

public final class WorkoutDtos {
    private WorkoutDtos() {}

    @JsonInclude(JsonInclude.Include.ALWAYS)
    public record Rules(@NotBlank @Size(max=20000) String content, OffsetDateTime updatedAt) {}

    public record CatalogItem(String uuid, String category, String categoryName, String name,
                              String iconKey, String kind, String weightType) {}

    public record SetEntry(
            @NotNull @Pattern(regexp="TOTAL|PAIR|PER_HAND|BODY|ASSIST") String weightType,
            @PositiveOrZero @Digits(integer=5, fraction=2) BigDecimal weightKg,
            @Positive @Max(100000) Integer reps,
            @Positive @Max(100) Integer setCount) {}

    public record Exercise(
            @NotBlank @Size(max=100) String name, @Size(max=100) String equipment,
            @Size(max=30) String bodyPart, @NotNull @Pattern(regexp="STRENGTH|CARDIO") String kind,
            @Positive @Max(86400) Integer durationSeconds,
            @Positive @Digits(integer=5, fraction=3) BigDecimal distanceKm,
            @PositiveOrZero Integer caloriesKcal,
            @Positive @Digits(integer=3, fraction=3) BigDecimal speedKmh,
            @PositiveOrZero @Max(999) Integer heartRateBpm,
            @Size(max=100) List<@NotNull @Valid SetEntry> sets) {}

    public record Session(
            @NotNull UUID uuid, @NotNull LocalDate date, @Size(max=2000) String conditionMemo,
            @Size(max=4000) String memo, @Size(max=2000) String nextMemo,
            @NotEmpty @Size(max=100) List<@NotNull @Valid Exercise> exercises,
            OffsetDateTime updatedAt) {}

    public record Measurement(
            @NotNull UUID uuid, @NotNull LocalDate date, OffsetDateTime measuredAt,
            @Size(max=100) String deviceName, @Pattern(regexp="BEFORE|AFTER|UNKNOWN") String condition,
            @Size(max=2000) String memo,
            @Positive @Digits(integer=4,fraction=2) BigDecimal weightKg,
            @PositiveOrZero @Digits(integer=4,fraction=2) BigDecimal skeletalMuscleKg,
            @PositiveOrZero @Digits(integer=4,fraction=2) BigDecimal bodyFatKg,
            @PositiveOrZero @Max(100) @Digits(integer=3,fraction=2) BigDecimal bodyFatPercent,
            @Positive @Digits(integer=3,fraction=2) BigDecimal bmi,
            @Positive Integer basalMetabolicRateKcal, @PositiveOrZero Integer visceralFatLevel,
            @PositiveOrZero Integer score,
            @PositiveOrZero @Digits(integer=2,fraction=3) BigDecimal waistHipRatio,
            OffsetDateTime updatedAt) {}

    public record Totals(long days, int sessions, int sets, long reps, BigDecimal volumeKg,
                         long cardioSeconds, int excludedCount) {}
    public record Day(LocalDate date, Totals totals, List<Part> parts, Running running) {}
    public record Part(String name, int sets, int days, java.util.Map<String, Integer> exercises) {}
    public record Running(int count, long seconds, BigDecimal distanceKm, long timedSeconds,
                          Long caloriesKcal, int distances, int calories, List<Integer> heartRates,
                          BigDecimal averageSpeedKmh, Long paceSeconds) {}
    public record Stats(Totals totals, List<Day> series, List<Part> parts, Running running) {}
}
