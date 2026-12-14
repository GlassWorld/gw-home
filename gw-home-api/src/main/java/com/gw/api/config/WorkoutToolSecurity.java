package com.gw.api.config;

import com.gw.api.service.account.AccountLookupService;
import com.gw.share.common.exception.BusinessException;
import jakarta.servlet.FilterChain;
import jakarta.servlet.ServletException;
import jakarta.servlet.http.*;
import java.io.IOException;
import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.util.HexFormat;
import java.util.List;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.context.annotation.*;
import org.springframework.core.annotation.Order;
import org.springframework.http.HttpMethod;
import org.springframework.security.authentication.UsernamePasswordAuthenticationToken;
import org.springframework.security.config.annotation.web.builders.HttpSecurity;
import org.springframework.security.config.annotation.web.configurers.AbstractHttpConfigurer;
import org.springframework.security.config.http.SessionCreationPolicy;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.security.web.SecurityFilterChain;
import org.springframework.security.web.authentication.UsernamePasswordAuthenticationFilter;
import org.springframework.web.filter.OncePerRequestFilter;

@Configuration
public class WorkoutToolSecurity {
    // 개인용 연결 서버의 비밀 키는 지정된 계정의 등록 요청에만 사용한다.
    @Bean @Order(1)
    public SecurityFilterChain workoutTools(HttpSecurity http, AccountLookupService accounts,
            @Value("${workout.tool.owner-uuid:}") String owner,
            @Value("${workout.tool.session-sha256:}") String sessionHash,
            @Value("${workout.tool.inbody-sha256:}") String bodyHash) throws Exception {
        return http.securityMatcher("/api/v1/workout-tools/**")
                .csrf(AbstractHttpConfigurer::disable)
                .sessionManagement(s -> s.sessionCreationPolicy(SessionCreationPolicy.STATELESS))
                .authorizeHttpRequests(auth -> auth
                        .requestMatchers(HttpMethod.POST, "/api/v1/workout-tools/sessions", "/api/v1/workout-tools/inbody").authenticated()
                        .anyRequest().denyAll())
                .addFilterBefore(new OncePerRequestFilter() {
                    @Override
                    protected void doFilterInternal(HttpServletRequest req, HttpServletResponse res, FilterChain next)
                            throws IOException, ServletException {
                        String hash = switch (req.getRequestURI().substring(req.getContextPath().length())) {
                            case "/api/v1/workout-tools/sessions" -> sessionHash;
                            case "/api/v1/workout-tools/inbody" -> bodyHash;
                            default -> "";
                        };
                        if (owner.isBlank() || !matches(req.getHeader("Authorization"), hash)) {
                            res.setStatus(401);
                            return;
                        }
                        try {
                            var account = accounts.getAccountByUuid(owner);
                            if (!"ACTIVE".equals(account.getAcctStat()) || account.isLckYn() || account.getDelAt() != null) {
                                res.setStatus(403);
                                return;
                            }
                            SecurityContextHolder.getContext().setAuthentication(
                                    new UsernamePasswordAuthenticationToken(account.getLgnId(), null, List.of()));
                        } catch (BusinessException ex) {
                            res.setStatus(403);
                            return;
                        }
                        next.doFilter(req, res);
                    }
                }, UsernamePasswordAuthenticationFilter.class)
                .build();
    }

    private boolean matches(String header, String hash) {
        if (header == null || !header.matches("Bearer [A-Za-z0-9_-]{43,128}") || !hash.matches("[0-9a-fA-F]{64}")) {
            return false;
        }
        try {
            byte[] actual = MessageDigest.getInstance("SHA-256").digest(header.substring(7).getBytes(StandardCharsets.US_ASCII));
            return MessageDigest.isEqual(actual, HexFormat.of().parseHex(hash));
        } catch (java.security.NoSuchAlgorithmException ex) {
            throw new IllegalStateException(ex);
        }
    }
}
