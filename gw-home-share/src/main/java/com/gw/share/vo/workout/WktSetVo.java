package com.gw.share.vo.workout;

import com.gw.share.vo.common.BaseVo;
import java.math.BigDecimal;
import lombok.*;
import lombok.experimental.SuperBuilder;

@Getter @Setter @SuperBuilder @NoArgsConstructor @AllArgsConstructor
public class WktSetVo extends BaseVo {
    private Long mbrAcctIdx;
    private Long wktExIdx;
    private Integer setNo;
    private String wtCd;
    private BigDecimal wtKg;
    private Integer reps;
}
