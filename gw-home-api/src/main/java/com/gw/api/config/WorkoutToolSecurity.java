package com.gw.api.config;

import com.gw.api.service.workout.WorkoutApiKeyService;
import jakarta.servlet.FilterChain;
import jakarta.servlet.ServletException;
import jakarta.servlet.http.*;
import java.io.IOException;
import java.util.List;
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
    // 발급된 키는 소유자의 운동 조회·등록·부분 수정에만 사용한다.
    @Bean @Order(1)
    public SecurityFilterChain workoutTools(HttpSecurity http, WorkoutApiKeyService keys) throws Exception {
        return http.securityMatcher("/api/v1/workout-tools/**")
                .csrf(AbstractHttpConfigurer::disable)
                .sessionManagement(s -> s.sessionCreationPolicy(SessionCreationPolicy.STATELESS))
                .authorizeHttpRequests(auth -> auth
                        .requestMatchers(HttpMethod.GET, "/api/v1/workout-tools/rules", "/api/v1/workout-tools/catalog", "/api/v1/workout-tools/sessions",
                                "/api/v1/workout-tools/inbody", "/api/v1/workout-tools/stats").authenticated()
                        .requestMatchers(HttpMethod.POST, "/api/v1/workout-tools/sessions", "/api/v1/workout-tools/inbody").authenticated()
                        .requestMatchers(HttpMethod.PATCH, "/api/v1/workout-tools/rules", "/api/v1/workout-tools/sessions/{uuid}",
                                "/api/v1/workout-tools/inbody/{uuid}").authenticated()
                        .anyRequest().denyAll())
                .addFilterBefore(new OncePerRequestFilter() {
                    @Override
                    protected void doFilterInternal(HttpServletRequest req, HttpServletResponse res, FilterChain next)
                            throws IOException, ServletException {
                        String login = keys.authenticate(req.getHeader("Authorization"));
                        if (login == null) {
                            res.setStatus(401);
                            return;
                        }
                        SecurityContextHolder.getContext().setAuthentication(
                                new UsernamePasswordAuthenticationToken(login, null, List.of()));
                        next.doFilter(req, res);
                    }
                }, UsernamePasswordAuthenticationFilter.class)
                .build();
    }
}
