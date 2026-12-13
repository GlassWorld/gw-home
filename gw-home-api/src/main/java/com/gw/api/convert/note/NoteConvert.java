package com.gw.api.convert.note;

import com.fasterxml.jackson.core.JsonProcessingException;
import com.fasterxml.jackson.core.type.TypeReference;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.gw.api.dto.note.NoteDtos.*;
import com.gw.share.jvo.note.NoteJvo;
import com.gw.share.vo.note.NoteVo;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Component;

@Component
@RequiredArgsConstructor
public class NoteConvert {
    private final ObjectMapper json;

    // 코드와 본문은 공백까지 보존하고 태그만 정리한다.
    public NoteVo toVo(SaveNote request, Long owner, String uuid, Long folder, Long work, String login) {
        try {
            return NoteVo.builder().uuid(uuid).mbrAcctIdx(owner).noteFldrIdx(folder).workUnitIdx(work)
                    .ttl(request.title()).body(request.body()).code(request.code())
                    .tags(json.writeValueAsString(request.tags().stream().map(String::strip).distinct().toList()))
                    .chks(json.writeValueAsString(request.checks())).pinned(request.pinned()).starred(request.starred())
                    .rev(request.version()).createdBy(login).updatedBy(login).build();
        } catch (JsonProcessingException error) {
            throw new IllegalStateException("메모 직렬화 실패", error);
        }
    }

    // 목록과 저장 결과는 동일한 미리보기 규칙을 사용한다.
    public Summary toSummary(NoteJvo note) {
        String body = note.getBody();
        int end = body.offsetByCodePoints(0, Math.min(220, body.codePointCount(0, body.length())));
        return new Summary(note.getUuid(), note.getTtl(), body.substring(0, end), note.getFolderUuid(),
                note.getWorkUnitUuid(), read(note.getTags(), new TypeReference<>() { }),
                note.isPinned(), note.isStarred(), note.getRev(), note.getUpdatedAt(), note.getDelAt() != null);
    }

    // 본문과 체크 항목은 단건 조회 시에만 변환한다.
    public Detail toDetail(NoteJvo note) {
        return new Detail(toSummary(note), note.getBody(), note.getCode(), read(note.getChks(), new TypeReference<>() { }));
    }

    private <T> T read(String value, TypeReference<T> type) {
        try {
            return json.readValue(value, type);
        } catch (JsonProcessingException error) {
            throw new IllegalStateException("메모 역직렬화 실패", error);
        }
    }
}
