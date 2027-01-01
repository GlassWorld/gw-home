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
        "spring.datasource.username=postgres", "spring.datasource.password=${WORKOUT_TEST_PASSWORD}"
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
    String keyId;
    static final String KEY = API+"api-key";

    @BeforeEach void setup() throws Exception {
        jdbc.update("""
            INSERT INTO tb_mbr_acct(mbr_acct_uuid,lgn_id,pwd,email,created_by)
            VALUES ('10000000-0000-4000-8000-000000000001','owner','x','a@test','owner'),
                   (gen_random_uuid(),'other','x','b@test','other')
            """);
        user = "Bearer " + jwt.generateAccessToken("owner","USER");
        var issued = json.readTree(mvc.perform(post(KEY).header("Authorization",user))
                .andExpect(status().isOk()).andExpect(header().string("Cache-Control","no-store"))
                .andReturn().getResponse().getContentAsByteArray()).get("data");
        keyId = issued.at("/status/uuid").asText();
        tool = "Bearer "+issued.get("token").asText();
    }

    @Test void rotateAndRevoke() throws Exception {
        mvc.perform(get(KEY).header("Authorization",user)).andExpect(jsonPath("$.data.uuid").value(keyId))
                .andExpect(jsonPath("$.data.issued_at").exists()).andExpect(jsonPath("$.data.token").doesNotExist());
        mvc.perform(post(KEY).header("Authorization",user)).andExpect(status().isConflict());
        String other = "Bearer "+jwt.generateAccessToken("other","USER");
        mvc.perform(delete(KEY).param("uuid",keyId).header("Authorization",other)).andExpect(status().isConflict());
        mvc.perform(post(KEY).header("Authorization",tool)).andExpect(status().isForbidden());
        mvc.perform(post(KEY)).andExpect(status().isForbidden());
        var fresh = json.readTree(mvc.perform(post(KEY).param("previous",keyId).header("Authorization",user))
                .andExpect(status().isOk()).andReturn().getResponse().getContentAsByteArray()).get("data");
        String next = "Bearer "+fresh.get("token").asText();
        mvc.perform(get(TOOL+"catalog").header("Authorization",tool)).andExpect(status().isUnauthorized());
        mvc.perform(delete(KEY).param("uuid",keyId).header("Authorization",user)).andExpect(status().isConflict());
        mvc.perform(get(TOOL+"catalog").header("Authorization",next)).andExpect(status().isOk());
        mvc.perform(delete(KEY).param("uuid",fresh.at("/status/uuid").asText()).header("Authorization",user))
                .andExpect(status().isOk());
        mvc.perform(get(TOOL+"catalog").header("Authorization",next)).andExpect(status().isUnauthorized());
        mvc.perform(post(TOOL+"sessions").header("Authorization",next)).andExpect(status().isUnauthorized());
    }

    @Test void lockedAccount() throws Exception {
        jdbc.update("UPDATE tb_mbr_acct SET lck_yn = true WHERE lgn_id = 'owner'");
        mvc.perform(get(TOOL+"catalog").header("Authorization",tool)).andExpect(status().isUnauthorized());
    }

    @Test void toolScope() throws Exception {
        mvc.perform(get(TOOL+"catalog").header("Authorization",tool))
                .andExpect(status().isOk()).andExpect(jsonPath("$.data.length()").value(28));
        for (String kind : new String[]{"sessions", "inbody"}) {
            for (String key : new String[]{user, "Bearer invalid"}) {
                mvc.perform(get(TOOL+kind+RANGE).header("Authorization",key)).andExpect(status().isUnauthorized());
            }
            mvc.perform(delete(TOOL+kind).header("Authorization",tool)).andExpect(status().isForbidden());
        }
        mvc.perform(get(TOOL+"sessions"+RANGE+"&page=0").header("Authorization",tool))
                .andExpect(status().isBadRequest());
        mvc.perform(get(TOOL+"stats?from=2025-01-01&to=2026-01-02").header("Authorization",tool))
                .andExpect(status().isBadRequest());
        mvc.perform(get(API+"sessions"+RANGE).header("Authorization",tool)).andExpect(status().isForbidden());
    }

    @Test void rulesArePrivateVersionedAndRejectToolPut() throws Exception {
        var other = "Bearer " + jwt.generateAccessToken("other","USER");
        var path = API+"rules";
        mvc.perform(get(TOOL+"rules").header("Authorization",tool)).andExpect(status().isOk())
                .andExpect(content().json("{\"success\":true,\"data\":{\"content\":null,\"updated_at\":null}}"));
        mvc.perform(get(TOOL+"rules")).andExpect(status().isUnauthorized());
        mvc.perform(put(TOOL+"rules").header("Authorization",tool)).andExpect(status().isForbidden());
        mvc.perform(put(path).header("Authorization",user).contentType("application/json")
                .content("{\"content\":\"  \"}")).andExpect(status().isBadRequest());
        var input = json.createObjectNode().put("content","# 주간 계획\n- 휴식 포함");
        var saved = json.readTree(mvc.perform(put(path).header("Authorization",user)
                .contentType("application/json").content(input.toString())).andExpect(status().isOk())
                .andReturn().getResponse().getContentAsByteArray()).get("data");
        mvc.perform(get(path).header("Authorization",other)).andExpect(status().isOk())
                .andExpect(jsonPath("$.data.content").doesNotExist());
        mvc.perform(put(path).header("Authorization",user).contentType("application/json")
                .content(input.toString())).andExpect(status().isConflict());
        input.put("updated_at",saved.get("updated_at").asText()).put("content","수정\n- 휴식");
        mvc.perform(put(path).header("Authorization",user).contentType("application/json")
                .content(input.toString())).andExpect(status().isOk());
        mvc.perform(put(path).header("Authorization",user).contentType("application/json")
                .content(input.toString())).andExpect(status().isConflict());
        mvc.perform(get(TOOL+"rules").header("Authorization",tool)).andExpect(status().isOk())
                .andExpect(header().string("Cache-Control","no-store"))
                .andExpect(jsonPath("$.data.content").value("수정\n- 휴식"));
    }

    @Test void toolEditsOnlyOneRuleAndRequiresConfirmationForLastRemoval() throws Exception {
        String path = TOOL+"rules";
        var create = json.createObjectNode().put("action","create").put("after","- 주 2회");
        mvc.perform(patch(path).contentType("application/json").content(create.toString()))
                .andExpect(status().isUnauthorized());
        mvc.perform(delete(path).header("Authorization",tool)).andExpect(status().isForbidden());
        var initial = patchRule(create, 200);
        patchRule(create, 409);
        var append = json.createObjectNode().put("action","append").put("after","- 주 3회")
                .put("updated_at",initial.get("updated_at").asText());
        var added = patchRule(append, 200);
        Assertions.assertEquals("- 주 2회\n- 주 3회",added.get("content").asText());
        patchRule(append, 409);
        var edit = json.createObjectNode().put("action","replace").put("before","주").put("after","월")
                .put("updated_at",added.get("updated_at").asText());
        patchRule(edit, 400);
        patchRule(edit.put("before","없음"), 400);
        patchRule(edit.put("before","2회").put("after"," "), 400);
        patchRule(edit.put("after","4회").put("owner","other"), 400);
        edit.remove("owner");
        var changed = patchRule(edit, 200);
        Assertions.assertEquals("- 주 4회\n- 주 3회",changed.get("content").asText());
        String other = "Bearer " + jwt.generateAccessToken("other","USER");
        mvc.perform(get(API+"rules").header("Authorization",other)).andExpect(status().isOk())
                .andExpect(jsonPath("$.data.content").doesNotExist());
        var remove = json.createObjectNode().put("action","remove").put("before","\n- 주 3회")
                .put("updated_at",changed.get("updated_at").asText());
        var remaining = patchRule(remove, 200);
        Assertions.assertEquals("- 주 4회",remaining.get("content").asText());
        remove.put("updated_at",remaining.get("updated_at").asText()).put("before","- 주 4회");
        patchRule(remove, 400);
        patchRule(remove.put("confirm_all","true"), 400);
        Assertions.assertTrue(patchRule(remove.put("confirm_all",true), 200).get("content").isNull());
        patchRule(remove, 409);
        patchRule(create, 200);
        patchRule(remove, 409);
    }

    private com.fasterxml.jackson.databind.JsonNode patchRule(com.fasterxml.jackson.databind.node.ObjectNode input,
                                                              int expected) throws Exception {
        var response = mvc.perform(patch(TOOL+"rules").header("Authorization",tool)
                .contentType("application/json").content(input.toString())).andExpect(status().is(expected))
                .andReturn().getResponse();
        return json.readTree(response.getContentAsByteArray()).get("data");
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
        for (int i=0; i<2; i++) {
            mvc.perform(post(TOOL+"sessions").header("Authorization",tool).contentType("application/json").content(request))
                    .andExpect(status().isOk()).andExpect(jsonPath("$.data.totals.volume_kg").value(1800))
                    .andExpect(jsonPath("$.data.totals.cardio_seconds").value(900));
        }
        mvc.perform(post(API+"sessions").header("Authorization","Bearer "+jwt.generateAccessToken("other","USER"))
                .contentType("application/json").content(request.replace(id.toString(), UUID.randomUUID().toString())))
                .andExpect(status().isOk());
        mvc.perform(get(TOOL+"sessions"+RANGE+"&size=1").header("Authorization",tool))
                .andExpect(status().isOk()).andExpect(jsonPath("$.data.total_count").value(1))
                .andExpect(jsonPath("$.data.content[0].uuid").value(id.toString()))
                .andExpect(jsonPath("$.data.content[0].exercises[0].sets[0].weight_kg").value(50));
        mvc.perform(get(TOOL+"sessions"+RANGE+"&page=2&size=1").header("Authorization",tool))
                .andExpect(jsonPath("$.data.content").isEmpty());
        mvc.perform(get(TOOL+"stats"+RANGE).header("Authorization",tool))
                .andExpect(jsonPath("$.data.totals.volume_kg").value(1800));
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

    private com.fasterxml.jackson.databind.JsonNode latest(String kind) throws Exception {
        return json.readTree(mvc.perform(get(TOOL+kind+RANGE).header("Authorization",tool))
                .andExpect(status().isOk()).andReturn().getResponse().getContentAsByteArray()).at("/data/content/0");
    }

    private org.springframework.test.web.servlet.ResultActions change(String path, String version, String fields) throws Exception {
        String body = "{\"updated_at\":\""+version+"\""+(fields.isEmpty() ? "" : ","+fields)+"}";
        return mvc.perform(patch(TOOL+path).header("Authorization",tool).contentType("application/json").content(body));
    }

    @Test void runningAndParts() throws Exception {
        var id = UUID.randomUUID();
        String input = """
            {"uuid":"%s","date":"2026-12-15","exercises":[
              {"name":"어시스트 풀업","kind":"STRENGTH","sets":[{"weight_type":"BODY","set_count":3}]},
              {"name":"러닝","kind":"CARDIO","duration_seconds":1521,"distance_km":2.71,"speed_kmh":6.4,"heart_rate_bpm":0,"calories_kcal":210},
              {"name":"걷기","kind":"CARDIO","duration_seconds":300,"distance_km":1}]}
            """.formatted(id);
        mvc.perform(post(TOOL+"sessions").header("Authorization",tool).contentType("application/json").content(input))
                .andExpect(status().isOk());
        var saved = latest("sessions");
        org.junit.jupiter.api.Assertions.assertFalse(saved.at("/exercises/1/heart_rate_bpm").isNumber());
        change("sessions/"+id,saved.get("updated_at").asText(),"\"exercise_number\":2,\"heart_rate_bpm\":132")
                .andExpect(status().isOk());
        org.junit.jupiter.api.Assertions.assertEquals(6.4, latest("sessions").at("/exercises/1/speed_kmh").asDouble());
        String more = """
            {"uuid":"%s","date":"2026-12-15","exercises":[
              {"name":"풀업","kind":"STRENGTH","sets":[{"weight_type":"BODY","set_count":2}]},
              {"name":"달리기","kind":"CARDIO","duration_seconds":600}]}
            """.formatted(UUID.randomUUID());
        mvc.perform(post(TOOL+"sessions").header("Authorization",tool).contentType("application/json").content(more))
                .andExpect(status().isOk());
        mvc.perform(get(TOOL+"stats"+RANGE).header("Authorization",tool))
                .andExpect(jsonPath("$.data.parts[0].name").value("등"))
                .andExpect(jsonPath("$.data.parts[0].sets").value(5))
                .andExpect(jsonPath("$.data.parts[0].days").value(1))
                .andExpect(jsonPath("$.data.running.count").value(2))
                .andExpect(jsonPath("$.data.running.seconds").value(2121))
                .andExpect(jsonPath("$.data.running.pace_seconds").value(561))
                .andExpect(jsonPath("$.data.running.average_speed_kmh").value(6.41))
                .andExpect(jsonPath("$.data.series[0].running.heart_rates[0]").value(132))
                .andExpect(jsonPath("$.data.running.calories_kcal").value(210));
    }

    @Test void patchSingleSetAndCardio() throws Exception {
        var id = UUID.randomUUID();
        var path = "sessions/"+id;
        String input = """
            {"uuid":"%s","date":"2026-12-15","memo":"보존","exercises":[
              {"name":"벤치 프레스","kind":"STRENGTH","sets":[{"weight_type":"TOTAL","weight_kg":50,"reps":10,"set_count":3}]},
              {"name":"걷기","kind":"CARDIO","duration_seconds":900,"distance_km":1.2}]}
            """.formatted(id);
        mvc.perform(post(TOOL+"sessions").header("Authorization",tool).contentType("application/json").content(input))
                .andExpect(status().isOk());
        String version = latest("sessions").get("updated_at").asText();
        String fields = "\"exercise_number\":1,\"set_number\":3,\"weight_kg\":55";
        for (String bad : new String[]{"", "\"exercises\":[]", "\"weight_kg\":40", fields.replace(":3",":4"),
                fields.replace(":1",":2"), fields+",\"duration_seconds\":60", fields+",\"reps\":1.5"}) {
            change(path,version,bad).andExpect(status().isBadRequest());
        }
        change(path,version,fields).andExpect(status().isOk()).andExpect(jsonPath("$.data.totals.volume_kg").value(1550));
        change(path,version,fields).andExpect(status().isConflict());
        var saved = latest("sessions");
        change(path,saved.get("updated_at").asText(),"\"exercise_number\":2,\"duration_seconds\":1200")
                .andExpect(status().isOk()).andExpect(jsonPath("$.data.totals.cardio_seconds").value(1200));
        mvc.perform(get(TOOL+"sessions"+RANGE).header("Authorization",tool))
                .andExpect(jsonPath("$.data.total_count").value(1))
                .andExpect(jsonPath("$.data.content[0].memo").value("보존"))
                .andExpect(jsonPath("$.data.content[0].exercises[0].sets[0].weight_kg").value(50))
                .andExpect(jsonPath("$.data.content[0].exercises[0].sets[2].weight_kg").value(55))
                .andExpect(jsonPath("$.data.content[0].exercises[1].distance_km").value(1.2));
    }

    @Test void patchMeasurementPreservesOtherValues() throws Exception {
        var id = UUID.randomUUID();
        var path = "inbody/"+id;
        String input = """
            {"uuid":"%s","date":"2026-12-15","weight_kg":70.2,"body_fat_percent":23.4,"memo":"아침","condition":"BEFORE"}
            """.formatted(id);
        mvc.perform(post(TOOL+"inbody").header("Authorization",tool).contentType("application/json").content(input))
                .andExpect(status().isOk());
        String version = latest("inbody").get("updated_at").asText();
        for (String bad : new String[]{"\"weight_kg\":null","\"date\":\"2026-12-05\"","\"body_fat_percent\":101","\"score\":1.5"}) {
            change(path,version,bad).andExpect(status().isBadRequest());
        }
        String fields = "\"body_fat_percent\":21.2,\"skeletal_muscle_kg\":31";
        change(path,version,fields).andExpect(status().isOk()).andExpect(jsonPath("$.data.weight_kg").doesNotExist());
        change(path,version,fields).andExpect(status().isConflict());
        mvc.perform(get(TOOL+"inbody"+RANGE).header("Authorization",tool))
                .andExpect(jsonPath("$.data.total_count").value(1))
                .andExpect(jsonPath("$.data.content[0].body_fat_percent").value(21.2))
                .andExpect(jsonPath("$.data.content[0].weight_kg").value(70.2))
                .andExpect(jsonPath("$.data.content[0].skeletal_muscle_kg").value(31))
                .andExpect(jsonPath("$.data.content[0].condition").value("BEFORE"))
                .andExpect(jsonPath("$.data.content[0].memo").value("아침"));
        String other = "Bearer "+jwt.generateAccessToken("other","USER");
        var otherKey = json.readTree(mvc.perform(post(KEY).header("Authorization",other))
                .andReturn().getResponse().getContentAsByteArray()).at("/data/token").asText();
        tool = "Bearer "+otherKey;
        change(path,version,fields).andExpect(status().isNotFound());
        mvc.perform(delete(TOOL+path).header("Authorization",tool)).andExpect(status().isForbidden());
    }

    @Test void partialMeasurement() throws Exception {
        String request = "{\"uuid\":\""+UUID.randomUUID()+"\",\"date\":\"2026-12-01\",\"weight_kg\":70.2}";
        mvc.perform(post(TOOL+"inbody").header("Authorization",tool)
                .contentType("application/json").content(request)).andExpect(status().isOk())
                .andExpect(jsonPath("$.data.weight_kg").doesNotExist());
        mvc.perform(post(API+"inbody").header("Authorization",user)
                .contentType("application/json").content(request)).andExpect(status().isOk());
        mvc.perform(get(TOOL+"inbody"+RANGE).header("Authorization",tool))
                .andExpect(status().isOk()).andExpect(jsonPath("$.data.content[0].weight_kg").value(70.2));
        mvc.perform(get(API+"inbody"+RANGE).header("Authorization",user)).andExpect(jsonPath("$.data.total_count").value(1));
        mvc.perform(post(API+"inbody").header("Authorization",user).contentType("application/json")
                .content(request.replace("70.2","null"))).andExpect(status().isBadRequest());
    }
}
