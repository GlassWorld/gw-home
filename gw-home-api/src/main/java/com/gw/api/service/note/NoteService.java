package com.gw.api.service.note;

import com.gw.api.convert.note.NoteConvert;
import com.gw.api.dto.note.NoteDtos.*;
import com.gw.api.service.account.AccountLookupService;
import com.gw.infra.db.mapper.note.NoteMapper;
import com.gw.infra.db.mapper.work.WorkUnitMapper;
import com.gw.share.common.exception.BusinessException;
import com.gw.share.common.exception.ErrorCode;
import com.gw.share.jvo.note.NoteJvo;
import com.gw.share.vo.note.NoteFolderVo;
import java.util.UUID;
import java.util.function.Function;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
@Slf4j
@RequiredArgsConstructor
@Transactional(readOnly = true)
public class NoteService {
    private final AccountLookupService accounts;
    private final NoteMapper notes;
    private final WorkUnitMapper workUnits;
    private final NoteConvert convert;

    // 본인의 폴더와 조건에 맞는 메모 미리보기를 반환한다.
    public Workspace getWorkspace(String login, String keyword) {
        return owned("getWorkspace", login, owner -> {
            if (keyword != null && keyword.length() > 200) throw new BusinessException(ErrorCode.BAD_REQUEST);
            return new Workspace(
                    notes.selectFolders(owner).stream().map(f -> new Folder(f.getUuid(), f.getNm())).toList(),
                    notes.selectNotes(owner, keyword).stream().map(convert::toSummary).toList());
        });
    }

    // 소유자별로 중복되지 않는 폴더를 만든다.
    @Transactional
    public Folder createFolder(String login, SaveFolder request) {
        return owned("createFolder", login, owner -> {
            var folder = NoteFolderVo.builder().uuid(UUID.randomUUID().toString()).mbrAcctIdx(owner)
                    .nm(request.name().strip()).createdBy(login).build();
            if (notes.insertFolder(folder) != 1) throw new BusinessException(ErrorCode.DUPLICATE);
            return new Folder(folder.getUuid(), folder.getNm());
        });
    }

    // 본인의 메모 한 건을 휴지통 여부와 함께 읽는다.
    public Detail getNote(String login, UUID uuid) {
        return owned("getNote", login, owner -> convert.toDetail(requireNote(owner, uuid.toString())));
    }

    // 소유자가 일치하는 폴더와 업무만 연결하고 편집 버전을 검사한다.
    @Transactional
    public Detail saveNote(String login, UUID uuid, SaveNote request) {
        return owned("saveNote", login, owner -> {
            if ((uuid == null) != (request.version() == 0)) throw new BusinessException(ErrorCode.BAD_REQUEST);
            Long folder = null;
            if (request.folderUuid() != null) {
                folder = notes.selectFolderId(owner, request.folderUuid().toString());
                if (folder == null) throw new BusinessException(ErrorCode.NOT_FOUND);
            }
            Long work = null;
            if (request.workUnitUuid() != null) {
                var unit = workUnits.selectWorkUnit(request.workUnitUuid().toString(), owner);
                if (unit == null) throw new BusinessException(ErrorCode.NOT_FOUND);
                work = unit.getIdx();
            }
            String key = (uuid == null ? UUID.randomUUID() : uuid).toString();
            var note = convert.toVo(request, owner, key, folder, work, login);
            if (uuid == null) {
                notes.insertNote(note);
            } else if (notes.updateNote(note) != 1) {
                conflict(owner, key);
            }
            return convert.toDetail(requireNote(owner, key));
        });
    }

    // 기존 내용을 변경하지 않고 본인 메모의 휴지통 상태만 갱신한다.
    @Transactional
    public Summary changeTrash(String login, UUID uuid, Trash request) {
        return owned("changeTrash", login, owner -> {
            String key = uuid.toString();
            if (notes.updateTrash(owner, key, login, request.version(), request.trashed()) != 1) {
                conflict(owner, key);
            }
            return convert.toSummary(requireNote(owner, key));
        });
    }

    private NoteJvo requireNote(Long owner, String uuid) {
        var note = notes.selectNote(owner, uuid);
        if (note == null) throw new BusinessException(ErrorCode.NOT_FOUND);
        return note;
    }

    // 타인의 UUID는 존재 여부를 알리지 않고 본인 메모의 충돌만 구분한다.
    private void conflict(Long owner, String uuid) {
        requireNote(owner, uuid);
        throw new BusinessException(ErrorCode.NOTE_CONFLICT);
    }

    private <T> T owned(String action, String login, Function<Long, T> operation) {
        log.info("{} 시작 - loginId={}", action, login);
        try {
            T result = operation.apply(accounts.getAccountByLoginId(login).getIdx());
            log.info("{} 완료 - loginId={}", action, login);
            return result;
        } catch (RuntimeException error) {
            log.error("{} 실패 - loginId={}, 원인={}", action, login, error.getClass().getSimpleName());
            throw error;
        }
    }
}
