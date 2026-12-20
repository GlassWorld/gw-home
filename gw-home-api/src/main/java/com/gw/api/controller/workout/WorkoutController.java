package com.gw.api.controller.workout;

import com.gw.api.dto.workout.WorkoutDtos.*;
import com.gw.api.service.workout.WorkoutService;
import com.gw.share.common.response.*;
import jakarta.validation.Valid;
import java.security.Principal;
import java.time.LocalDate;
import java.time.OffsetDateTime;
import java.util.UUID;
import java.util.List;
import lombok.RequiredArgsConstructor;
import org.springframework.http.CacheControl;
import org.springframework.http.ResponseEntity;
import org.springframework.http.converter.HttpMessageNotReadableException;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.method.annotation.MethodArgumentTypeMismatchException;

@RestController
@RequestMapping("/api/v1/workouts")
@RequiredArgsConstructor
public class WorkoutController {
    private final WorkoutService service;

    // 본인 운동 규칙이 공유 캐시에 남지 않도록 조회한다.
    @GetMapping("/rules")
    public ResponseEntity<ApiResponse<Rules>> rules(Principal user) {
        return ResponseEntity.ok().cacheControl(CacheControl.noStore())
                .body(ApiResponse.ok(service.rules(user.getName())));
    }

    // 로그인한 사용자가 편집한 운동 규칙을 저장한다.
    @PutMapping("/rules")
    public ApiResponse<Rules> saveRules(Principal user, @Valid @RequestBody Rules input) {
        return ApiResponse.ok(service.saveRules(user.getName(), input));
    }

    // 운동 선택과 기존 기록의 아이콘 표시에 사용할 종목 목록을 요청한다.
    @GetMapping("/catalog")
    public ApiResponse<List<CatalogItem>> catalog(Principal user) {
        return ApiResponse.ok(service.catalog(user.getName()));
    }

    // 날짜 범위의 운동 또는 인바디 목록을 요청한다.
    @GetMapping("/{kind:sessions|inbody}")
    public ApiResponse<PageResponse<?>> list(Principal user, @PathVariable String kind,
            @RequestParam LocalDate from, @RequestParam LocalDate to,
            @RequestParam(defaultValue="1") int page, @RequestParam(defaultValue="20") int size) {
        return ApiResponse.ok(service.list(user.getName(), "inbody".equals(kind), from, to, page, size));
    }

    // 운동 또는 측정 기록 한 건을 요청한다.
    @GetMapping("/{kind:sessions|inbody}/{uuid}")
    public ApiResponse<Object> detail(Principal user, @PathVariable String kind, @PathVariable UUID uuid) {
        return ApiResponse.ok(service.detail(user.getName(), "inbody".equals(kind), uuid));
    }

    // 새 운동 기록을 등록한다.
    @PostMapping("/sessions")
    public ApiResponse<Session> create(Principal user, @Valid @RequestBody Session input) {
        return ApiResponse.ok(service.saveSession(user.getName(), null, input));
    }

    // 운동 회차의 종목과 세트를 수정한다.
    @PutMapping("/sessions/{uuid}")
    public ApiResponse<Session> update(Principal user, @PathVariable UUID uuid, @Valid @RequestBody Session input) {
        return ApiResponse.ok(service.saveSession(user.getName(), uuid, input));
    }

    // 인바디 측정값을 등록한다.
    @PostMapping("/inbody")
    public ApiResponse<Measurement> measure(Principal user, @Valid @RequestBody Measurement input) {
        return ApiResponse.ok(service.saveMeasurement(user.getName(), null, input));
    }

    // 선택한 인바디 측정값을 수정한다.
    @PutMapping("/inbody/{uuid}")
    public ApiResponse<Measurement> updateMeasurement(Principal user, @PathVariable UUID uuid,
            @Valid @RequestBody Measurement input) {
        return ApiResponse.ok(service.saveMeasurement(user.getName(), uuid, input));
    }

    // 선택한 버전의 일지 또는 측정 기록을 삭제한다.
    @DeleteMapping("/{kind:sessions|inbody}/{uuid}")
    public ApiResponse<Void> delete(Principal user, @PathVariable String kind, @PathVariable UUID uuid,
            @RequestParam OffsetDateTime version) {
        service.remove(user.getName(), "inbody".equals(kind), uuid, version);
        return ApiResponse.ok();
    }

    // 차트와 기간 요약을 요청한다.
    @GetMapping({"/stats", "/summary"})
    public ApiResponse<Stats> stats(Principal user, @RequestParam LocalDate from, @RequestParam LocalDate to) {
        return ApiResponse.ok(service.stats(user.getName(), from, to));
    }

    // 변환할 수 없는 수치와 날짜를 입력 오류로 반환한다.
    @ExceptionHandler({HttpMessageNotReadableException.class, MethodArgumentTypeMismatchException.class,
            org.springframework.web.bind.MissingServletRequestParameterException.class})
    public ResponseEntity<ApiResponse<Void>> invalid() {
        return ResponseEntity.badRequest().body(ApiResponse.fail("운동 기록의 날짜와 입력값을 확인하세요."));
    }
}
