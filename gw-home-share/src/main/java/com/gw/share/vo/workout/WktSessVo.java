package com.gw.share.vo.workout;

import com.gw.share.vo.common.BaseVo;
import java.time.LocalDate;
import lombok.*;
import lombok.experimental.SuperBuilder;

@Getter @Setter @SuperBuilder @NoArgsConstructor @AllArgsConstructor
public class WktSessVo extends BaseVo {
    private Long mbrAcctIdx;
    private LocalDate wktDt;
    private Integer sessNo;
    private String condMemo;
    private String memo;
    private String nextMemo;
}
