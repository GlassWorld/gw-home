package com.gw.api.controller.workout;

import com.gw.api.service.workout.WorkoutApiKeyService;
import com.gw.api.service.workout.WorkoutApiKeyService.*;
import com.gw.share.common.response.ApiResponse;
import java.security.Principal;
import java.util.UUID;
import lombok.RequiredArgsConstructor;
import org.springframework.http.CacheControl;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/api/v1/workouts/api-key")
@RequiredArgsConstructor
public class WorkoutApiKeyController {
    private final WorkoutApiKeyService service;

    // 본인의 운동 키 발급 상태를 요청한다.
    @GetMapping
    public ApiResponse<KeyStatus> status(Principal user) {
        return ApiResponse.ok(service.status(user.getName()));
    }

    // 발급이나 교체 직후에만 원문 키를 반환한다.
    @PostMapping
    public ResponseEntity<ApiResponse<IssuedKey>> issue(Principal user, @RequestParam(required=false) UUID previous) {
        return ResponseEntity.ok().cacheControl(CacheControl.noStore())
                .body(ApiResponse.ok(service.issue(user.getName(), previous)));
    }

    // 로그인한 사용자가 확인한 운동 키를 폐기한다.
    @DeleteMapping
    public ApiResponse<Void> revoke(Principal user, @RequestParam UUID uuid) {
        service.revoke(user.getName(), uuid);
        return ApiResponse.ok();
    }
}
