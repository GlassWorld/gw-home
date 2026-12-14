package com.gw.api.controller.workout;

import com.gw.api.convert.workout.WorkoutTotals;
import com.gw.api.dto.workout.WorkoutDtos.*;
import com.gw.api.service.workout.WorkoutService;
import com.gw.share.common.response.ApiResponse;
import jakarta.validation.Valid;
import java.security.Principal;
import java.time.LocalDate;
import java.util.List;
import java.util.UUID;
import lombok.RequiredArgsConstructor;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/api/v1/workout-tools")
@RequiredArgsConstructor
public class WorkoutToolController {
    private final WorkoutService service;

    public record Receipt(UUID uuid, LocalDate date, Totals totals) {}

    // 연결 서버가 요청한 운동을 등록하고 해당 회차의 합계만 반환한다.
    @PostMapping("/sessions")
    public ApiResponse<Receipt> createWorkoutSession(Principal user, @Valid @RequestBody Session input) {
        var saved = service.saveSession(user.getName(), null, input);
        return ApiResponse.ok(new Receipt(saved.uuid(), saved.date(), WorkoutTotals.calculate(List.of(saved))));
    }

    // 인바디 전용 권한으로 측정 한 건을 등록하고 측정값은 다시 노출하지 않는다.
    @PostMapping("/inbody")
    public ApiResponse<Receipt> createInbodyMeasurement(Principal user, @Valid @RequestBody Measurement input) {
        var saved = service.saveMeasurement(user.getName(), null, input);
        return ApiResponse.ok(new Receipt(saved.uuid(), saved.date(), null));
    }
}
