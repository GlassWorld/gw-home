package com.gw.infra.db.mapper.note;

import com.gw.share.jvo.note.NoteJvo;
import com.gw.share.vo.note.NoteFolderVo;
import com.gw.share.vo.note.NoteVo;
import java.util.List;
import org.apache.ibatis.annotations.Mapper;
import org.apache.ibatis.annotations.Param;

@Mapper
public interface NoteMapper {
    List<NoteFolderVo> selectFolders(@Param("owner") Long owner);
    Long selectFolderId(@Param("owner") Long owner, @Param("uuid") String uuid);
    int insertFolder(NoteFolderVo folder);
    List<NoteJvo> selectNotes(@Param("owner") Long owner, @Param("keyword") String keyword);
    NoteJvo selectNote(@Param("owner") Long owner, @Param("uuid") String uuid);
    void insertNote(NoteVo note);
    int updateNote(NoteVo note);
    int updateTrash(@Param("owner") Long owner, @Param("uuid") String uuid, @Param("login") String login,
                    @Param("version") int version, @Param("trashed") boolean trashed);
}
