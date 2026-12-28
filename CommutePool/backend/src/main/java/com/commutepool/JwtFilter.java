package com.commutepool;

import jakarta.servlet.FilterChain;
import jakarta.servlet.ServletException;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;

import org.springframework.security.authentication.UsernamePasswordAuthenticationToken;
import org.springframework.security.core.authority.SimpleGrantedAuthority;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.stereotype.Component;
import org.springframework.web.filter.OncePerRequestFilter;

import java.io.IOException;
import java.util.ArrayList;
import java.util.List;

@Component
public class JwtFilter extends OncePerRequestFilter {

    private final JwtService jwt;
    private final UserRepository users;

    public JwtFilter(JwtService jwt, UserRepository users) {
        this.jwt = jwt;
        this.users = users;
    }

    public record AuthenticatedUser(Long id, String email) {
    }

    @Override
    protected void doFilterInternal(
            HttpServletRequest request,
            HttpServletResponse response,
            FilterChain chain) throws ServletException, IOException {

        String header = request.getHeader("Authorization");

        if (header != null && header.startsWith("Bearer ")) {

            try {
                String token = header.substring(7);

                String email = jwt.subject(token);
                Long userId = jwt.userId(token);

                if (SecurityContextHolder.getContext()
                        .getAuthentication() == null) {

                    UserAccount account = users.findById(userId)
                            .filter(user -> user.getEmail().equalsIgnoreCase(email))
                            .filter(user -> "ACTIVE".equalsIgnoreCase(
                                    user.getAccountStatus()))
                            .orElse(null);

                    if (account != null) {

                        AuthenticatedUser principal = new AuthenticatedUser(
                                account.getId(),
                                account.getEmail());

                        List<SimpleGrantedAuthority> authorities = new ArrayList<>();

                        for (Role role : account.getRoles()) {
                            authorities.add(
                                    new SimpleGrantedAuthority(
                                            "ROLE_" + role.name()));
                        }

                        authorities.add(
                                new SimpleGrantedAuthority("ROLE_MEMBER"));

                        UsernamePasswordAuthenticationToken authentication = new UsernamePasswordAuthenticationToken(
                                principal,
                                null,
                                authorities);

                        SecurityContextHolder.getContext()
                                .setAuthentication(authentication);
                    }
                }

            } catch (Exception ignored) {
                SecurityContextHolder.clearContext();
            }
        }

        chain.doFilter(request, response);
    }
}
