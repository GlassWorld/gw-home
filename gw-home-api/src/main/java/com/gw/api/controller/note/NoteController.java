package com.gw.api.controller.note;

import com.gw.api.dto.note.NoteDtos.*;
import com.gw.api.service.note.NoteService;
import com.gw.share.common.exception.BusinessException;
import com.gw.share.common.exception.ErrorCode;
import com.gw.share.common.response.ApiResponse;
import jakarta.validation.Valid;
import java.security.Principal;
import java.util.UUID;
import lombok.RequiredArgsConstructor;
import org.springframework.http.ResponseEntity;
import org.springframework.http.converter.HttpMessageNotReadableException;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.method.annotation.MethodArgumentTypeMismatchException;

@RestController
@RequestMapping("/api/v1/notes")
@RequiredArgsConstructor
public class NoteController {
    private final NoteService service;

    // 인증 사용자의 메모와 폴더 목록을 검색한다.
    @GetMapping
    public ApiResponse<Workspace> getWorkspace(Principal principal, @RequestParam(required = false) String keyword) {
        return ApiResponse.ok(service.getWorkspace(login(principal), keyword));
    }

    // 인증 사용자의 개인 메모 폴더 생성을 요청한다.
    @PostMapping("/folders")
    public ApiResponse<Folder> createFolder(Principal principal, @Valid @RequestBody SaveFolder request) {
        return ApiResponse.ok(service.createFolder(login(principal), request));
    }

    // 인증 사용자의 메모 상세를 조회한다.
    @GetMapping("/{uuid}")
    public ApiResponse<Detail> getNote(Principal principal, @PathVariable UUID uuid) {
        return ApiResponse.ok(service.getNote(login(principal), uuid));
    }

    // 인증 사용자의 새 메모를 등록한다.
    @PostMapping
    public ApiResponse<Detail> createNote(Principal principal, @Valid @RequestBody SaveNote request) {
        return ApiResponse.ok(service.saveNote(login(principal), null, request));
    }

    // 본인 메모의 특정 버전에 대한 수정을 요청한다.
    @PutMapping("/{uuid}")
    public ApiResponse<Detail> updateNote(Principal principal, @PathVariable UUID uuid, @Valid @RequestBody SaveNote request) {
        return ApiResponse.ok(service.saveNote(login(principal), uuid, request));
    }

    // 인증 사용자의 메모를 휴지통으로 보내거나 복원한다.
    @PutMapping("/{uuid}/trash")
    public ApiResponse<Summary> changeTrash(Principal principal, @PathVariable UUID uuid, @Valid @RequestBody Trash request) {
        return ApiResponse.ok(service.changeTrash(login(principal), uuid, request));
    }

    // 잘못된 UUID와 JSON 형식을 잘못된 요청으로 응답한다.
    @ExceptionHandler({HttpMessageNotReadableException.class, MethodArgumentTypeMismatchException.class})
    public ResponseEntity<ApiResponse<Void>> invalidRequest() {
        return ResponseEntity.badRequest().body(ApiResponse.fail(ErrorCode.BAD_REQUEST.getMessage()));
    }

    private String login(Principal principal) {
        if (principal == null) throw new BusinessException(ErrorCode.UNAUTHORIZED);
        return principal.getName();
    }
}
