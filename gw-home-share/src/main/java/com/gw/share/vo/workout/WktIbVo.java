package com.gw.share.vo.workout;

import com.gw.share.vo.common.BaseVo;
import java.math.BigDecimal;
import java.time.LocalDate;
import java.time.OffsetDateTime;
import lombok.*;
import lombok.experimental.SuperBuilder;

@Getter @Setter @SuperBuilder @NoArgsConstructor @AllArgsConstructor
public class WktIbVo extends BaseVo {
    private Long mbrAcctIdx;
    private LocalDate msrDt;
    private OffsetDateTime msrAt;
    private String devNm;
    private String condCd;
    private String memo;
    private BigDecimal wtKg;
    private BigDecimal smmKg;
    private BigDecimal fatKg;
    private BigDecimal pbfPct;
    private BigDecimal bmi;
    private Integer bmrKcal;
    private Integer vfl;
    private Integer score;
    private BigDecimal whr;
}
