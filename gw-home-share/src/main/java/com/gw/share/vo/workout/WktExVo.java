package com.gw.share.vo.workout;

import com.gw.share.vo.common.BaseVo;
import java.math.BigDecimal;
import lombok.*;
import lombok.experimental.SuperBuilder;

@Getter @Setter @SuperBuilder @NoArgsConstructor @AllArgsConstructor
public class WktExVo extends BaseVo {
    private Long mbrAcctIdx;
    private Long wktSessIdx;
    private Integer sortOrd;
    private String exNm;
    private String eqpNm;
    private String partCd;
    private String kindCd;
    private Integer durSec;
    private BigDecimal distKm;
    private Integer calKcal;
    private BigDecimal spdKmh;
    private Integer hrBpm;
}
