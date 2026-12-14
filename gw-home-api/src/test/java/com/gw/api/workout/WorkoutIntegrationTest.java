package com.gw.api.workout;

import com.fasterxml.jackson.databind.ObjectMapper;
import com.gw.api.jwt.JwtProvider;
import java.util.UUID;
import org.junit.jupiter.api.*;
import org.junit.jupiter.api.condition.EnabledIfEnvironmentVariable;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.transaction.annotation.Transactional;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.*;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.*;

@SpringBootTest(properties = {
        "spring.datasource.url=${WORKOUT_TEST_URL}",
        "spring.datasource.username=postgres", "spring.datasource.password=${WORKOUT_TEST_PASSWORD}",
        "workout.tool.owner-uuid=10000000-0000-4000-8000-000000000001",
        "workout.tool.session-sha256=${WORKOUT_TEST_HASH}",
        "workout.tool.inbody-sha256=${WORKOUT_TEST_BODY_HASH}"
})
@AutoConfigureMockMvc @Transactional
@EnabledIfEnvironmentVariable(named="WORKOUT_TEST_URL", matches="jdbc:postgresql://127[.]0[.]0[.]1:[0-9]+/postgres[?]currentSchema=home")
class WorkoutIntegrationTest {
    @Autowired MockMvc mvc;
    @Autowired JwtProvider jwt;
    @Autowired JdbcTemplate jdbc;
    @Autowired ObjectMapper json;
    static final String API = "/api/v1/workouts/";
    static final String RANGE = "?from=2026-12-01&to=2026-12-31";
    static final String TOOL = "/api/v1/workout-tools/";
    String user;
    String tool;

    @BeforeEach void setup() {
        jdbc.update("""
            INSERT INTO tb_mbr_acct(mbr_acct_uuid,lgn_id,pwd,email,created_by)
            VALUES ('10000000-0000-4000-8000-000000000001','owner','x','a@test','owner'),
                   (gen_random_uuid(),'other','x','b@test','other')
            """);
        user = "Bearer " + jwt.generateAccessToken("owner","USER");
        tool = "Bearer " + System.getenv("WORKOUT_TEST_TOKEN");
    }

    @Test void catalogRequiresLoginAndReturnsOrderedEntries() throws Exception {
        mvc.perform(get(API+"catalog")).andExpect(status().isForbidden());
        mvc.perform(get(API+"catalog").header("Authorization",user))
                .andExpect(status().isOk()).andExpect(jsonPath("$.data.length()").value(28))
                .andExpect(jsonPath("$.data[0].category_name").value("가슴"))
                .andExpect(jsonPath("$.data[0].icon_key").value("bench"))
                .andExpect(jsonPath("$.data[0].idx").doesNotExist())
                .andExpect(jsonPath("$.data[27].kind").value("CARDIO"));
    }

    @Test void catalogSkipsHiddenCategories() throws Exception {
        // 조회 전 별도 테스트 트랜잭션에서 분류를 숨겨 세션 캐시와 분리한다.
        jdbc.update("UPDATE tb_wkt_cat SET del_at = now() WHERE cat_cd = 'chest'");
        mvc.perform(get(API+"catalog").header("Authorization",user))
                .andExpect(jsonPath("$.data.length()").value(24))
                .andExpect(jsonPath("$.data[0].category").value("back"));
    }

    @Test void registerAndEdit() throws Exception {
        var id = UUID.randomUUID();
        String request = """
            {"uuid":"%s","date":"2026-12-15","exercises":[
                {"name":"스쿼트","kind":"STRENGTH","sets":[{"weight_type":"TOTAL","weight_kg":50,"reps":12,"set_count":3}]},
                {"name":"걷기","kind":"CARDIO","duration_seconds":900}]}
            """.formatted(id);
        mvc.perform(post(TOOL+"sessions").contentType("application/json").content(request)).andExpect(status().isUnauthorized());
        mvc.perform(post(TOOL+"inbody").header("Authorization",tool)).andExpect(status().isUnauthorized());
        for (int i=0; i<2; i++) {
            mvc.perform(post(TOOL+"sessions").header("Authorization",tool).contentType("application/json").content(request))
                    .andExpect(status().isOk()).andExpect(jsonPath("$.data.totals.volume_kg").value(1800))
                    .andExpect(jsonPath("$.data.totals.cardio_seconds").value(900));
        }
        mvc.perform(get(API+"sessions"+RANGE).header("Authorization",tool)).andExpect(status().isForbidden());
        mvc.perform(get(API+"sessions"+RANGE).header("Authorization",user)).andExpect(status().isOk())
                .andExpect(jsonPath("$.data.total_count").value(1)).andExpect(jsonPath("$.data.content[0].idx").doesNotExist());
        var path = API+"sessions/"+id;
        mvc.perform(get(path).header("Authorization","Bearer "+jwt.generateAccessToken("other","USER")))
                .andExpect(status().isNotFound());
        var prev = json.readTree(mvc.perform(get(path).header("Authorization",user)).andReturn()
                .getResponse().getContentAsByteArray()).get("data");
        String edited = prev.toString().replace("스쿼트","벤치 프레스");
        var result = mvc.perform(put(path).header("Authorization",user).contentType("application/json").content(edited))
                .andExpect(status().isOk()).andExpect(jsonPath("$.data.exercises[0].name").value("벤치 프레스"))
                .andReturn().getResponse();
        mvc.perform(put(path).header("Authorization",user).contentType("application/json").content(edited))
                .andExpect(status().isConflict());
        String version = json.readTree(result.getContentAsByteArray()).get("data").get("updated_at").asText();
        mvc.perform(delete(path).header("Authorization",user).param("version",version)).andExpect(status().isOk());
        mvc.perform(get(API+"stats"+RANGE).header("Authorization",user)).andExpect(jsonPath("$.data.totals.sets").value(0));
        mvc.perform(post(API+"sessions").header("Authorization",user).contentType("application/json").content(request))
                .andExpect(status().isConflict());
    }

    @Test void partialMeasurement() throws Exception {
        String request = "{\"uuid\":\""+UUID.randomUUID()+"\",\"date\":\"2026-12-01\",\"weight_kg\":70.2}";
        mvc.perform(post(TOOL+"inbody").header("Authorization","Bearer "+System.getenv("WORKOUT_TEST_BODY_TOKEN"))
                .contentType("application/json").content(request)).andExpect(status().isOk())
                .andExpect(jsonPath("$.data.weight_kg").doesNotExist());
        mvc.perform(post(API+"inbody").header("Authorization",user)
                .contentType("application/json").content(request)).andExpect(status().isOk());
        mvc.perform(get(API+"inbody"+RANGE).header("Authorization",user)).andExpect(jsonPath("$.data.total_count").value(1));
        mvc.perform(post(API+"inbody").header("Authorization",user).contentType("application/json")
                .content(request.replace("70.2","null"))).andExpect(status().isBadRequest());
    }
}
