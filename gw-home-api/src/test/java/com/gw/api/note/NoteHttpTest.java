package com.gw.api.note;

import com.gw.api.dto.note.NoteDtos.*;
import com.gw.api.jwt.JwtProvider;
import com.gw.api.service.note.NoteService;
import com.gw.share.common.exception.BusinessException;
import com.gw.share.common.exception.ErrorCode;
import java.util.List;
import java.util.UUID;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.test.mock.mockito.MockBean;
import org.springframework.test.web.servlet.MockMvc;
import static org.mockito.Mockito.*;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.*;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.*;

@SpringBootTest @AutoConfigureMockMvc
class NoteHttpTest {
    @Autowired MockMvc mvc;
    @Autowired JwtProvider jwt;
    @MockBean NoteService service;
    private static final String PATH = "/api/v1/notes";
    private String token() { return "Bearer " + jwt.generateAccessToken("tester", "USER"); }

    @Test void requiresAuthentication() throws Exception {
        mvc.perform(get(PATH)).andExpect(status().isForbidden());
        mvc.perform(post(PATH)).andExpect(status().isForbidden());
        mvc.perform(put(PATH + "/" + UUID.randomUUID() + "/trash")).andExpect(status().isForbidden());
        verifyNoInteractions(service);
    }

    @Test void acceptsUntitledNoteAndUsesPrincipal() throws Exception {
        UUID work = UUID.randomUUID();
        var summary = new Summary("external", "", "기록", null, work.toString(), List.of(), false, false, 1, null, false);
        var request = new SaveNote("", "기록", null, null, work, List.of(), List.of(), false, false, 0);
        when(service.saveNote("tester", null, request)).thenReturn(new Detail(summary, "기록", null, List.of()));
        mvc.perform(post(PATH).header("Authorization", token()).contentType("application/json").content("""
                {"title":"","body":"기록","tags":[],"checks":[],"work_unit_uuid":"%s","mbr_acct_idx":999}
                """.formatted(work)))
                .andExpect(status().isOk()).andExpect(jsonPath("$.data.summary.work_unit_uuid").value(work.toString()))
                .andExpect(jsonPath("$.data.summary.mbr_acct_idx").doesNotExist());
    }

    @Test void rejectsInvalidInputAndSignalsVersionConflict() throws Exception {
        UUID uuid = UUID.randomUUID();
        mvc.perform(post(PATH).header("Authorization", token()).contentType("application/json").content("""
                {"title":"","body":"","tags":[" "],"checks":[null]}
                """)).andExpect(status().isBadRequest());
        when(service.changeTrash("tester", uuid, new Trash(true, 1)))
                .thenThrow(new BusinessException(ErrorCode.NOTE_CONFLICT));
        mvc.perform(put(PATH + "/" + uuid + "/trash").header("Authorization", token()).contentType("application/json")
                .content("""
                {"trashed":true,"version":1}
                """)).andExpect(status().isConflict());
    }
}
