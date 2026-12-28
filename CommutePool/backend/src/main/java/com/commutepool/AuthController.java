
package com.commutepool;

import jakarta.validation.Valid;
import jakarta.validation.constraints.Email;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Size;

import org.springframework.web.bind.annotation.*;

import java.util.Set;

@RestController
@RequestMapping("/api/auth")
public class AuthController {

    private final AuthService service;

    public AuthController(AuthService service) {
        this.service = service;
    }

    public record RegisterRequest(

            @NotBlank(message = "Full name is required") @Size(min = 2, max = 100, message = "Name must contain 2 to 100 characters") String fullName,

            @NotBlank(message = "Email address is required") @Email(message = "Please enter a valid email address") @Size(max = 150, message = "Email cannot exceed 150 characters") String email,

            @NotBlank(message = "Password is required") @Size(min = 8, max = 72, message = "Password must contain 8 to 72 characters") String password,

            @NotBlank(message = "Phone number is required") @Pattern(regexp = "^[6-9][0-9]{9}$", message = "Enter a valid 10-digit Indian mobile number") String phone,

            @NotNull(message = "Please select an account role") Role role) {
    }

    public record LoginRequest(

            @NotBlank(message = "Email address is required") @Email(message = "Please enter a valid email address") String email,

            @NotBlank(message = "Password is required") String password) {
    }

    public record AuthResponse(
            String token,
            Long userId,
            String fullName,
            String email,
            Set<Role> roles) {
    }

    @PostMapping("/register")
    public AuthResponse register(
            @Valid @RequestBody RegisterRequest request) {

        return (AuthResponse) service.register(request);
    }

    @PostMapping("/login")
    public AuthResponse login(
            @Valid @RequestBody LoginRequest request) {

        return (AuthResponse) service.login(request);
    }
}
