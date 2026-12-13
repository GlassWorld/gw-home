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
class ReportRetirementIntegrationTest {

    @Autowired private MockMvc mockMvc;
    @Autowired private JwtProvider jwtProvider;

    @ParameterizedTest
    @CsvSource({
            "GET, /api/v1/work-git/accounts",
            "POST, /api/v1/work-git/accounts",
            "GET, /api/v1/work-git/projects",
            "GET, /api/v1/work-git/projects/options",
            "POST, /api/v1/work-git/projects/10000000-0000-0000-0000-000000000001/connection-test",
            "GET, /api/v1/work-units/10000000-0000-0000-0000-000000000001/git-commits",
            "GET, /api/v1/daily-reports",
            "GET, /api/v1/daily-reports/10000000-0000-0000-0000-000000000001",
            "GET, /api/v1/daily-reports/missing",
            "POST, /api/v1/daily-reports",
            "PUT, /api/v1/daily-reports/10000000-0000-0000-0000-000000000001",
            "GET, /api/v1/weekly-reports",
            "GET, /api/v1/weekly-reports/10000000-0000-0000-0000-000000000001",
            "GET, /api/v1/weekly-reports/open",
            "GET, /api/v1/weekly-reports/open/members",
            "GET, /api/v1/weekly-reports/open/10000000-0000-0000-0000-000000000001",
            "GET, /api/v1/weekly-reports/daily-sources",
            "POST, /api/v1/weekly-reports",
            "PUT, /api/v1/weekly-reports/10000000-0000-0000-0000-000000000001",
            "POST, /api/v1/weekly-reports/ai-draft",
            "GET, /api/v1/admin/daily-reports",
            "GET, /api/v1/admin/daily-reports/missing"
    })
    void retiredRoutesReturnCommonNotFound(String method, String path) throws Exception {
        String role = path.contains("/admin/") ? "ADMIN" : "USER";
        mockMvc.perform(request(HttpMethod.valueOf(method), path)
                        .header("Authorization", "Bearer " + jwtProvider.generateAccessToken("tester", role))
                        .contentType(MediaType.APPLICATION_JSON).content("{}"))
                .andExpect(status().isNotFound())
                .andExpect(jsonPath("$.success").value(false))
                .andExpect(jsonPath("$.message").value("리소스를 찾을 수 없습니다"));
    }

    @Test
    void removedAdminRouteStillRespectsRoleBoundary() throws Exception {
        mockMvc.perform(get("/api/v1/admin/daily-reports")
                        .header("Authorization", "Bearer " + jwtProvider.generateAccessToken("tester", "USER")))
                .andExpect(status().isForbidden());
    }

    @Test
    void anonymousUserCannotAccessProtectedWork() throws Exception {
        mockMvc.perform(get("/api/v1/work-units")).andExpect(status().isForbidden());
    }
}
