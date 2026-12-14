package com.gw.api.note;

import com.fasterxml.jackson.databind.ObjectMapper;
import com.gw.api.convert.note.NoteConvert;
import com.gw.api.dto.note.NoteDtos.*;
import com.gw.api.service.account.AccountLookupService;
import com.gw.api.service.note.NoteService;
import com.gw.infra.db.mapper.note.NoteMapper;
import com.gw.share.common.exception.BusinessException;
import com.gw.share.common.exception.ErrorCode;
import com.gw.share.jvo.note.NoteJvo;
import com.gw.share.vo.account.AcctVo;
import java.util.List;
import java.util.UUID;
import org.junit.jupiter.api.Test;
import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.Mockito.*;

class NoteServiceTest {
    final AccountLookupService accounts = mock(AccountLookupService.class);
    final NoteMapper mapper = mock(NoteMapper.class);
    final NoteConvert convert = new NoteConvert(new ObjectMapper());
    final NoteService service = new NoteService(accounts, mapper, convert);
    final UUID key = UUID.randomUUID();

    NoteServiceTest() {
        var actor = mock(AcctVo.class);
        when(actor.getIdx()).thenReturn(7L);
        when(accounts.getAccountByLoginId("me")).thenReturn(actor);
    }

    SaveNote input(UUID folder, int version) {
        return new SaveNote("", "본문", "  select 1;", folder, List.of(" SQL ", "SQL"),
                List.of(new Check("확인", true)), false, true, version);
    }

    @Test void rejectsForeignReferencesBeforeWrite() {
        when(mapper.selectFolderId(7L, key.toString())).thenReturn(null);
        assertThrows(BusinessException.class, () -> service.saveNote("me", null, input(key, 0)));
        verify(mapper).selectFolderId(7L, key.toString());
        verify(mapper, never()).insertNote(any());
    }

    @Test void hidesMissingNotesAndProtectsNewerVersions() {
        assertEquals(ErrorCode.NOT_FOUND, assertThrows(BusinessException.class,
                () -> service.changeTrash("me", key, new Trash(true, 1))).getErrorCode());
        when(mapper.selectNote(7L, key.toString())).thenReturn(NoteJvo.builder().rev(2).build());
        assertEquals(ErrorCode.NOTE_CONFLICT, assertThrows(BusinessException.class,
                () -> service.saveNote("me", key, input(null, 1))).getErrorCode());
    }

    @Test void preservesCodeAndChecksAndNormalizesTags() {
        var request = input(null, 0);
        var stored = convert.toVo(request, 7L, key.toString(), null, "me");
        var detail = convert.toDetail(NoteJvo.builder().body("본문").code(stored.getCode())
                .tags(stored.getTags()).chks(stored.getChks()).build());
        assertEquals(request.code(), detail.code());
        assertEquals(List.of("SQL"), detail.summary().tags());
        assertEquals(request.checks(), detail.checks());
    }
}
