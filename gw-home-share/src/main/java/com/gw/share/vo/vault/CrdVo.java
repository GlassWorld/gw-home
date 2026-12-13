package com.gw.share.vo.vault;

import com.gw.share.vo.common.BaseVo;
import lombok.AllArgsConstructor;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;
import lombok.experimental.SuperBuilder;

@Getter
@Setter
@SuperBuilder
@NoArgsConstructor
@AllArgsConstructor
public class CrdVo extends BaseVo {

    // 회원 계정 PK
    private Long mbrAcctIdx;

    // 제목
    private String ttl;

    // 로그인 ID
    private String lgnId;

    // 등록·변경 시에만 사용하는 암호문과 전용 키 식별자
    private String pwd;
    private String pwdKid;

    // 메모
    private String memo;
}
