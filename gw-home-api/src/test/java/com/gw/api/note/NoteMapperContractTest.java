package com.gw.api.note;

import com.fasterxml.jackson.databind.ObjectMapper;
import com.gw.infra.db.config.MyBatisConfig;
import com.gw.infra.db.mapper.note.NoteMapper;
import java.nio.file.Files;
import java.nio.file.Path;
import java.util.Map;
import java.util.TreeMap;
import javax.sql.DataSource;
import org.junit.jupiter.api.Test;
import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.Mockito.mock;

class NoteMapperContractTest {
    // 실제 매퍼에서 검색 분기를 포함한 실행 SQL과 바인딩 순서를 검증용으로 추출한다.
    @Test void exportBoundSql() throws Exception {
        var config = new MyBatisConfig().sqlSessionFactory(mock(DataSource.class)).getConfiguration();
        var result = new TreeMap<String, Object>();
        for (var method : NoteMapper.class.getDeclaredMethods()) {
            var statement = config.getMappedStatement(NoteMapper.class.getName() + "." + method.getName());
            for (String term : method.getName().equals("selectNotes") ? new String[]{"", "SQL"} : new String[]{""}) {
                var bound = statement.getBoundSql(Map.of("keyword", term));
                var params = bound.getParameterMappings().stream().map(p -> p.getProperty()).toList();
                assertTrue(params.contains("owner") || params.contains("mbrAcctIdx"));
                assertEquals(!term.isEmpty(), params.contains("keyword"));
                result.put(method.getName() + term, Map.of("sql", bound.getSql(), "params", params));
            }
        }
        var file = Path.of("build", "note-sql.json");
        Files.createDirectories(file.getParent());
        new ObjectMapper().writeValue(file.toFile(), result);
    }
}
