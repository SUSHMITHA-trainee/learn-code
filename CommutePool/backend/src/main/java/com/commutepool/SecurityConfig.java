
package com.commutepool;

import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.http.HttpMethod;

import org.springframework.security.config.annotation.web.builders.HttpSecurity;
import org.springframework.security.config.http.SessionCreationPolicy;
import org.springframework.security.crypto.bcrypt.BCryptPasswordEncoder;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.security.web.SecurityFilterChain;
import org.springframework.security.web.authentication.UsernamePasswordAuthenticationFilter;

import org.springframework.web.cors.CorsConfiguration;
import org.springframework.web.cors.CorsConfigurationSource;
import org.springframework.web.cors.UrlBasedCorsConfigurationSource;

import java.util.List;

@Configuration
public class SecurityConfig {

  @Bean
  PasswordEncoder passwordEncoder() {
    return new BCryptPasswordEncoder();
  }

  @Bean
  SecurityFilterChain filterChain(
      HttpSecurity http,
      JwtFilter jwt) throws Exception {

    return http
        .csrf(csrf -> csrf.disable())
        .cors(cors -> {
        })
        .sessionManagement(session -> session
            .sessionCreationPolicy(SessionCreationPolicy.STATELESS))
        .authorizeHttpRequests(auth -> auth

            .requestMatchers(
                "/",
                "/api/auth/**",
                "/api/locations/**",
                "/error")
            .permitAll()

            .requestMatchers(
                HttpMethod.OPTIONS,
                "/**")
            .permitAll()

            .requestMatchers("/api/admin/**")
            .hasRole("ADMIN")

            .requestMatchers(
                HttpMethod.POST,
                "/api/rides")
            .hasRole("DRIVER")

            .requestMatchers(
                HttpMethod.PUT,
                "/api/rides/*")
            .hasRole("DRIVER")

            .requestMatchers(
                HttpMethod.DELETE,
                "/api/rides/*")
            .hasRole("DRIVER")

            .requestMatchers(
                HttpMethod.POST,
                "/api/rides/*/complete")
            .hasRole("DRIVER")

            .requestMatchers(
                HttpMethod.GET,
                "/api/rides/search")
            .hasRole("PASSENGER")

            .requestMatchers(
                HttpMethod.POST,
                "/api/rides/*/requests")
            .hasRole("PASSENGER")

            .requestMatchers(
                HttpMethod.GET,
                "/api/rides/*/requests")
            .hasRole("DRIVER")

            .requestMatchers(
                HttpMethod.POST,
                "/api/rides/*/requests/*/accept")
            .hasRole("DRIVER")

            .requestMatchers(
                HttpMethod.POST,
                "/api/rides/*/requests/*/reject")
            .hasRole("DRIVER")

            .anyRequest().authenticated())

        .addFilterBefore(
            jwt,
            UsernamePasswordAuthenticationFilter.class)
        .build();
  }

  @Bean
  CorsConfigurationSource corsConfigurationSource() {

    CorsConfiguration configuration = new CorsConfiguration();

    configuration.setAllowedOrigins(
        List.of("http://localhost:5173"));

    configuration.setAllowedMethods(
        List.of(
            "GET",
            "POST",
            "PUT",
            "PATCH",
            "DELETE",
            "OPTIONS"));

    configuration.setAllowedHeaders(List.of("*"));
    configuration.setAllowCredentials(true);

    UrlBasedCorsConfigurationSource source = new UrlBasedCorsConfigurationSource();

    source.registerCorsConfiguration("/**", configuration);

    return source;
  }
}
