package com.gw.share.vo.workout;

import com.gw.share.vo.common.BaseVo;
import lombok.*;
import lombok.experimental.SuperBuilder;

@Getter @Setter @SuperBuilder @NoArgsConstructor @AllArgsConstructor
public class WktApiKeyVo extends BaseVo {
    private Long mbrAcctIdx;
    private String keyHash;
}
