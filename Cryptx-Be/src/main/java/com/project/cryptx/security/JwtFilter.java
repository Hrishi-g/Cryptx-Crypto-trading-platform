package com.project.cryptx.security;

import jakarta.servlet.FilterChain;
import jakarta.servlet.ServletException;
import jakarta.servlet.http.Cookie;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import lombok.extern.slf4j.Slf4j;

import org.springframework.security.authentication.UsernamePasswordAuthenticationToken;
import org.springframework.security.core.authority.SimpleGrantedAuthority;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.security.web.authentication.WebAuthenticationDetailsSource;
import org.springframework.stereotype.Component;
import org.springframework.web.filter.OncePerRequestFilter;

import com.project.cryptx.dto.AuthDto;

import io.jsonwebtoken.Claims;
import io.jsonwebtoken.ExpiredJwtException;
import io.jsonwebtoken.JwtException;
import java.io.IOException;
import java.util.Arrays;
import java.util.Date;
import java.util.List;
import java.util.stream.Collectors;

@Slf4j
@Component
public class JwtFilter extends OncePerRequestFilter {

    private JwtUtils jwtUtils;

    public JwtFilter(JwtUtils jwtUtils) {
        this.jwtUtils = jwtUtils;
    }

    @Override
    protected boolean shouldNotFilter(HttpServletRequest request) {
        String path = request.getRequestURI();
        return path.startsWith("/home/crypto/")
                || path.equals("/actuator/health")
                || path.startsWith("/ws/crypto/")
                || path.equals("/auth/login")
                || path.equals("/auth/signup")
                || path.equals("/auth/refresh")
                || path.equals("/auth/csrf")
                || path.equals("/auth/send-reset-password-link")
                || path.equals("/auth/reset-password")
                || path.startsWith("/auth/oauth2/");
    }

    @Override
    protected void doFilterInternal(HttpServletRequest request, HttpServletResponse response, FilterChain filterChain)
            throws ServletException, IOException {
        log.debug("Filter triggered for URL: {}", request.getRequestURI());

        String[] tokens = null;
        if (request.getCookies() != null) {
            tokens = Arrays.stream(request.getCookies())
                    .filter(cookie -> "jwt_token".equals(cookie.getName()))
                    .map(Cookie::getValue)
                    .toArray(String[]::new);
        }

        if (tokens != null && tokens.length > 0) {
            log.debug("Found {} jwt_token cookies for URL: {}", tokens.length, request.getRequestURI());
            for (String token : tokens) {
                try {
                    if (SecurityContextHolder.getContext().getAuthentication() == null) {
                        Claims claims = jwtUtils.extractAllClaims(token);
                        String subject = claims.getSubject();
                        Long userId = subject != null ? Long.parseLong(subject) : null;
                        Date expiration = claims.getExpiration();
                        List<?> rawRoles = claims.get("roles", List.class);
                        List<String> roles = rawRoles == null ? List.of()
                                : rawRoles.stream().filter(String.class::isInstance).map(String.class::cast).toList();

                        if (userId != null && expiration != null && !expiration.before(new Date())) {
                            log.debug("Successfully validated JWT for userId: {}", userId);
                            List<SimpleGrantedAuthority> authorities = roles.stream()
                                    .map(SimpleGrantedAuthority::new)
                                    .collect(Collectors.toList());

                            AuthDto authUser = new AuthDto(userId, roles);

                            UsernamePasswordAuthenticationToken authToken = new UsernamePasswordAuthenticationToken(
                                    authUser, null, authorities);

                            authToken.setDetails(new WebAuthenticationDetailsSource().buildDetails(request));
                            SecurityContextHolder.getContext().setAuthentication(authToken);

                            // Successfully authenticated with this token, stop checking others
                            break;
                        } else {
                            log.warn("JWT is invalid or expired for token starting with: {}",
                                    token.substring(0, Math.min(10, token.length())));
                        }
                    }
                } catch (ExpiredJwtException e) {
                    log.warn("One of the JWT Tokens has expired: {}", e.getMessage());
                } catch (JwtException | IllegalArgumentException e) {
                    log.error("One of the JWT validations failed: {}", e.getMessage(), e);
                }
            }
        } else {
            log.debug("No jwt_token cookie found in request to URL: {}", request.getRequestURI());
        }

        // Crucial: This must be outside the catch block so the request isn't dropped
        filterChain.doFilter(request, response);
    }
}
