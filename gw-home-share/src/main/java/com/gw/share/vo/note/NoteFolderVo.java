package com.gw.share.vo.note;

import com.gw.share.vo.common.BaseVo;
import lombok.*;
import lombok.experimental.SuperBuilder;

@Getter @Setter @SuperBuilder @NoArgsConstructor @AllArgsConstructor
public class NoteFolderVo extends BaseVo {
    private String nm;
    private Long mbrAcctIdx;
}
