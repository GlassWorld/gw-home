package com.gw.infra.db.mapper.workout;

import com.gw.share.vo.workout.*;
import com.gw.share.jvo.workout.WktSessJvo;
import com.gw.share.jvo.workout.WorkoutCatalogJvo;
import java.time.LocalDate;
import java.time.OffsetDateTime;
import java.util.List;
import org.apache.ibatis.annotations.Mapper;
import org.apache.ibatis.annotations.Param;

@Mapper
public interface WorkoutMapper {
    WktRuleVo selectRules(@Param("owner") long owner);
    int insertRules(WktRuleVo rules);
    int updateRules(WktRuleVo rules);
    int retireRules(@Param("owner") long owner, @Param("version") OffsetDateTime version, @Param("login") String login);
    WktApiKeyVo selectActiveKey(@Param("owner") long owner);
    String selectKeyLogin(@Param("hash") String hash);
    int insertKey(WktApiKeyVo key);
    int revokeKey(@Param("owner") long owner, @Param("uuid") String uuid, @Param("login") String login);
    List<WorkoutCatalogJvo> selectCatalog();
    Long selectOwnerForUpdate(@Param("owner") long owner);
    List<WktSessJvo> selectSessions(@Param("owner") long owner, @Param("uuid") String uuid,
                                    @Param("from") LocalDate from, @Param("to") LocalDate to);
    List<WktIbVo> selectMeasurements(@Param("owner") long owner, @Param("uuid") String uuid,
                                     @Param("from") LocalDate from, @Param("to") LocalDate to);
    int insertSession(WktSessVo session);
    int insertExercise(WktExVo exercise);
    int insertSets(@Param("sets") List<WktSetVo> sets);
    int insertMeasurement(WktIbVo measurement);
    int updateSession(WktSessVo session);
    int updateMeasurement(WktIbVo measurement);
    int deleteSets(@Param("owner") long owner, @Param("id") long id, @Param("login") String login);
    int deleteExercises(@Param("owner") long owner, @Param("id") long id, @Param("login") String login);
    int deleteSession(@Param("owner") long owner, @Param("id") long id, @Param("login") String login);
    int deleteMeasurement(@Param("owner") long owner, @Param("id") long id, @Param("login") String login);
}
