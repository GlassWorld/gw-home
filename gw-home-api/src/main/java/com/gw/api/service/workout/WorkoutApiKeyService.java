package com.gw.api.service.workout;

import com.gw.api.service.account.AccountLookupService;
import com.gw.infra.db.mapper.workout.WorkoutMapper;
import com.gw.share.common.exception.BusinessException;
import com.gw.share.common.exception.ErrorCode;
import com.gw.share.vo.workout.WktApiKeyVo;
import java.nio.charset.StandardCharsets;
import java.security.*;
import java.time.OffsetDateTime;
import java.util.*;
import java.util.function.LongFunction;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
@Slf4j
@RequiredArgsConstructor
@Transactional(readOnly = true)
public class WorkoutApiKeyService {
    private final WorkoutMapper mapper;
    private final AccountLookupService accounts;
    private final SecureRandom random = new SecureRandom();

    public record KeyStatus(String uuid, OffsetDateTime issuedAt) {}
    public record IssuedKey(KeyStatus status, String token) {
        @Override public String toString() { return "IssuedKey[redacted]"; }
    }

    // 로그인한 사용자의 활성 키 발급 상태만 조회한다.
    public KeyStatus status(String login) {
        return owned("조회", login, false, this::current);
    }

    // 이전 키를 확인한 후 같은 트랜잭션에서 새 키로 교체한다.
    @Transactional
    public IssuedKey issue(String login, UUID previous) {
        return owned("발급", login, true, owner -> {
            if (previous != null) retire(owner, previous, login);
            else if (mapper.selectActiveKey(owner) != null) throw changed();
            byte[] bytes = new byte[32];
            random.nextBytes(bytes);
            String token = "wkt_" + Base64.getUrlEncoder().withoutPadding().encodeToString(bytes);
            mapper.insertKey(WktApiKeyVo.builder().mbrAcctIdx(owner).keyHash(hash(token)).createdBy(login).build());
            return new IssuedKey(current(owner), token);
        });
    }

    // 요청한 계정과 키 식별자가 모두 일치하는 키만 폐기한다.
    @Transactional
    public void revoke(String login, UUID uuid) {
        owned("폐기", login, true, owner -> {
            retire(owner, uuid, login);
            return null;
        });
    }

    // 유효한 운동 전용 키의 활성 계정을 찾는다.
    public String authenticate(String header) {
        log.debug("운동 키 인증 시작");
        try {
            String login = header != null && header.matches("Bearer wkt_[A-Za-z0-9_-]{43}")
                    ? mapper.selectKeyLogin(hash(header.substring(7))) : null;
            log.debug("운동 키 인증 {}", login == null ? "거부" : "성공");
            return login;
        } catch (RuntimeException ex) {
            log.warn("운동 키 인증 실패");
            throw ex;
        }
    }

    private KeyStatus current(long owner) {
        var key = mapper.selectActiveKey(owner);
        return key == null ? new KeyStatus(null, null) : new KeyStatus(key.getUuid(), key.getCreatedAt());
    }

    private void retire(long owner, UUID uuid, String login) {
        if (mapper.revokeKey(owner, uuid.toString(), login) != 1) throw changed();
    }

    private BusinessException changed() {
        return new BusinessException(ErrorCode.DUPLICATE, "발급 상태가 바뀌었습니다. 다시 확인하세요.");
    }

    private <T> T owned(String action, String login, boolean lock, LongFunction<T> work) {
        log.info("운동 키 {} 시작", action);
        try {
            var account = accounts.getAccountByLoginId(login);
            if (lock && mapper.selectOwnerForUpdate(account.getIdx()) == null) throw new BusinessException(ErrorCode.NOT_FOUND);
            if (!"ACTIVE".equals(account.getAcctStat()) || account.isLckYn() || account.getDelAt() != null) {
                throw new BusinessException(ErrorCode.FORBIDDEN);
            }
            T result = work.apply(account.getIdx());
            log.info("운동 키 {} 완료", action);
            return result;
        } catch (RuntimeException ex) {
            log.warn("운동 키 {} 실패", action);
            throw ex;
        }
    }

    private String hash(String token) {
        try {
            return HexFormat.of().formatHex(MessageDigest.getInstance("SHA-256")
                    .digest(token.getBytes(StandardCharsets.US_ASCII)));
        } catch (NoSuchAlgorithmException ex) {
            throw new IllegalStateException(ex);
        }
    }
}
