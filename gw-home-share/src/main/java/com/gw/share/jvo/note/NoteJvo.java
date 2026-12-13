package com.gw.share.jvo.note;

import com.gw.share.vo.note.NoteVo;
import lombok.*;
import lombok.experimental.SuperBuilder;

@Getter @Setter @SuperBuilder @NoArgsConstructor @AllArgsConstructor
public class NoteJvo extends NoteVo {
    private String folderUuid;
    private String workUnitUuid;
}
