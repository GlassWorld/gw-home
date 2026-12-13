package com.gw.api.work;

import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.request;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import com.gw.api.jwt.JwtProvider;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.CsvSource;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.http.HttpMethod;
import org.springframework.http.MediaType;
import org.springframework.test.web.servlet.MockMvc;

@SpringBootTest
@AutoConfigureMockMvc
class WorkRouteAccessIntegrationTest {

    @Autowired private MockMvc mockMvc;
    @Autowired private JwtProvider jwtProvider;

    @ParameterizedTest
    @CsvSource({
            "GET, /api/v1/missing-resource",
            "POST, /api/v1/missing-resource",
            "PUT, /api/v1/missing-resource/10000000-0000-0000-0000-000000000001",
            "GET, /api/v1/work-units/10000000-0000-0000-0000-000000000001/missing-resource",
            "GET, /api/v1/admin/missing-resource"
    })
    void unknownRoutesReturnCommonNotFound(String method, String path) throws Exception {
        String role = path.contains("/admin/") ? "ADMIN" : "USER";
        mockMvc.perform(request(HttpMethod.valueOf(method), path)
                        .header("Authorization", "Bearer " + jwtProvider.generateAccessToken("tester", role))
                        .contentType(MediaType.APPLICATION_JSON).content("{}"))
                .andExpect(status().isNotFound())
                .andExpect(jsonPath("$.success").value(false))
                .andExpect(jsonPath("$.message").value("리소스를 찾을 수 없습니다"));
    }

    @Test
    void unknownAdminRouteRespectsRoleBoundary() throws Exception {
        mockMvc.perform(get("/api/v1/admin/missing-resource")
                        .header("Authorization", "Bearer " + jwtProvider.generateAccessToken("tester", "USER")))
                .andExpect(status().isForbidden());
    }

    @Test
    void anonymousUserCannotAccessProtectedWork() throws Exception {
        mockMvc.perform(get("/api/v1/work-units")).andExpect(status().isForbidden());
    }
}
