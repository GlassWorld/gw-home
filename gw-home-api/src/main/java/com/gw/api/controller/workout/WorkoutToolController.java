package com.gw.api.controller.workout;

import com.fasterxml.jackson.databind.node.ObjectNode;
import com.gw.api.convert.workout.WorkoutTotals;
import com.gw.api.dto.workout.WorkoutDtos.*;
import com.gw.api.service.workout.WorkoutService;
import com.gw.share.common.response.ApiResponse;
import com.gw.share.common.response.PageResponse;
import jakarta.validation.Valid;
import java.security.Principal;
import java.time.LocalDate;
import java.util.List;
import java.util.UUID;
import lombok.RequiredArgsConstructor;
import org.springframework.http.CacheControl;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/api/v1/workout-tools")
@RequiredArgsConstructor
public class WorkoutToolController {
    private final WorkoutService service;

    // 본인 운동 규칙이 공유 캐시에 남지 않도록 조회한다.
    @GetMapping("/rules")
    public ResponseEntity<ApiResponse<Rules>> rules(Principal user) {
        return ResponseEntity.ok().cacheControl(CacheControl.noStore())
                .body(ApiResponse.ok(service.rules(user.getName())));
    }

    // 키 소유자의 규칙 한 곳을 편집하고 저장된 최신 문서를 반환한다.
    @PatchMapping("/rules")
    public ResponseEntity<ApiResponse<Rules>> patchRules(Principal user, @RequestBody ObjectNode changes) {
        return ResponseEntity.ok().cacheControl(CacheControl.noStore())
                .body(ApiResponse.ok(service.patchRules(user.getName(), changes)));
    }

    public record Receipt(UUID uuid, LocalDate date, Totals totals) {}

    // 운동 키로 Home에서 선택할 수 있는 운동 종목을 요청한다.
    @GetMapping("/catalog")
    public ApiResponse<List<CatalogItem>> catalog(Principal user) {
        return ApiResponse.ok(service.catalog(user.getName()));
    }

    // 지정된 계정의 운동 회차 또는 인바디 기록을 최신순으로 요청한다.
    @GetMapping("/{kind:sessions|inbody}")
    public ApiResponse<PageResponse<?>> history(Principal user, @PathVariable String kind,
            @RequestParam LocalDate from, @RequestParam LocalDate to,
            @RequestParam(defaultValue="1") int page, @RequestParam(defaultValue="5") int size) {
        return ApiResponse.ok(service.list(user.getName(), "inbody".equals(kind), from, to, page, size));
    }

    // 지정된 계정의 기간별 운동 합계와 일별 추이를 요청한다.
    @GetMapping("/stats")
    public ApiResponse<Stats> stats(Principal user, @RequestParam LocalDate from, @RequestParam LocalDate to) {
        return ApiResponse.ok(service.stats(user.getName(), from, to));
    }

    // 조회한 회차의 지정한 세트, 유산소 수치 또는 메모만 수정한다.
    @PatchMapping("/sessions/{uuid}")
    public ApiResponse<Receipt> updateWorkout(Principal user, @PathVariable UUID uuid, @RequestBody ObjectNode changes) {
        var saved = service.patchSession(user.getName(), uuid, changes);
        return ApiResponse.ok(new Receipt(saved.uuid(), saved.date(), WorkoutTotals.calculate(List.of(saved))));
    }

    // 조회한 측정의 지정한 값만 수정하고 측정 내용은 다시 노출하지 않는다.
    @PatchMapping("/inbody/{uuid}")
    public ApiResponse<Receipt> updateInbody(Principal user, @PathVariable UUID uuid, @RequestBody ObjectNode changes) {
        var saved = service.patchMeasurement(user.getName(), uuid, changes);
        return ApiResponse.ok(new Receipt(saved.uuid(), saved.date(), null));
    }

    // 연결 서버가 요청한 운동을 등록하고 해당 회차의 합계만 반환한다.
    @PostMapping("/sessions")
    public ApiResponse<Receipt> createWorkoutSession(Principal user, @Valid @RequestBody Session input) {
        var saved = service.saveSession(user.getName(), null, input);
        return ApiResponse.ok(new Receipt(saved.uuid(), saved.date(), WorkoutTotals.calculate(List.of(saved))));
    }

    // 운동 키로 측정 한 건을 등록하고 측정값은 다시 노출하지 않는다.
    @PostMapping("/inbody")
    public ApiResponse<Receipt> createInbodyMeasurement(Principal user, @Valid @RequestBody Measurement input) {
        var saved = service.saveMeasurement(user.getName(), null, input);
        return ApiResponse.ok(new Receipt(saved.uuid(), saved.date(), null));
    }
}
