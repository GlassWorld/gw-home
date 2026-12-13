package com.gw.api.vault;

import static org.mockito.Mockito.*;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.*;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.*;

import com.gw.api.jwt.JwtProvider;
import com.gw.api.service.account.AccountLookupService;
import com.gw.infra.db.mapper.vault.VaultCategoryMapper;
import com.gw.infra.db.mapper.vault.VaultCredentialCategoryMapper;
import com.gw.infra.db.mapper.vault.VaultMapper;
import com.gw.share.common.util.VaultPasswordEncryptor;
import com.gw.share.vo.account.AcctVo;
import com.gw.share.vo.vault.CrdVo;
import java.util.Base64;
import java.util.List;
import java.util.UUID;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.test.mock.mockito.MockBean;
import org.springframework.test.context.DynamicPropertyRegistry;
import org.springframework.test.context.DynamicPropertySource;
import org.springframework.test.web.servlet.MockMvc;

@SpringBootTest
@AutoConfigureMockMvc
class VaultHttpTest {
    private static final String PATH = "/api/v1/vault/credentials";
    @Autowired MockMvc mvc;
    @Autowired JwtProvider jwt;
    @Autowired VaultPasswordEncryptor encryptor;
    @MockBean AccountLookupService accounts;
    @MockBean VaultMapper mapper;
    @MockBean VaultCategoryMapper categories;
    @MockBean VaultCredentialCategoryMapper links;

    @DynamicPropertySource
    static void testKey(DynamicPropertyRegistry properties) {
        properties.add("vault.encryption-key", () -> Base64.getEncoder().encodeToString(new byte[64]));
    }

    @Test
    void onlyExplicitAuthenticatedRevealReturnsPasswordAndDisablesCaching() throws Exception {
        String uuid = UUID.randomUUID().toString();
        String token = "Bearer " + jwt.generateAccessToken("tester", "USER");
        String url = PATH + "/" + uuid;
        String ciphertext = encryptor.encrypt(7L, uuid, "  demo  ");
        CrdVo row = CrdVo.builder().idx(15L).uuid(uuid).ttl("demo").pwd(ciphertext).build();
        when(accounts.getAccountByLoginId("tester")).thenReturn(AcctVo.builder().idx(7L).build());
        when(mapper.selectCredentialList(List.of(), List.of(), 7L)).thenReturn(List.of(row));
        when(mapper.selectCredential(uuid, 7L)).thenReturn(row);
        when(mapper.selectCredentialPassword(uuid, 7L)).thenReturn(ciphertext);

        mvc.perform(get(PATH).header("Authorization", token))
                .andExpect(status().isOk()).andExpect(jsonPath("$.data[0].title").value("demo"))
                .andExpect(jsonPath("$.data[0].password").doesNotHaveJsonPath());
        mvc.perform(get(url).header("Authorization", token))
                .andExpect(status().isOk()).andExpect(jsonPath("$.data.password").doesNotHaveJsonPath());
        mvc.perform(post(url + "/password")).andExpect(status().isForbidden());
        verify(mapper, never()).selectCredentialPassword(any(), any());
        mvc.perform(post(url + "/password").header("Authorization", token))
                .andExpect(status().isOk()).andExpect(header().string("Cache-Control", "no-store"))
                .andExpect(jsonPath("$.data.password").value("  demo  "));
        verify(mapper).selectCredentialPassword(uuid, 7L);
    }
}
