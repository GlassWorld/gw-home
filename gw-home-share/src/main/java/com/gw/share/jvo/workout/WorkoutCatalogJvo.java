package com.gw.share.jvo.workout;

import com.gw.share.vo.common.BaseVo;
import lombok.Getter;
import lombok.Setter;

@Getter @Setter
public class WorkoutCatalogJvo extends BaseVo {
    private String catCd;
    private String catNm;
    private String exNm;
    private String iconKey;
    private String kindCd;
    private String wtCd;
}
