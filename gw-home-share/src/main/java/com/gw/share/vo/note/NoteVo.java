package com.gw.share.vo.note;

import com.gw.share.vo.common.BaseVo;
import lombok.*;
import lombok.experimental.SuperBuilder;

@Getter @Setter @SuperBuilder @NoArgsConstructor @AllArgsConstructor
public class NoteVo extends BaseVo {
    private Long mbrAcctIdx;
    private Long noteFldrIdx;
    private Long workUnitIdx;
    private String ttl;
    private String body;
    private String code;
    private String tags;
    private String chks;
    private boolean pinned;
    private boolean starred;
    private int rev;
}
