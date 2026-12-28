package com.commutepool;

import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.regex.Pattern;

@Service
public class AuthService {

    private static final Pattern NAME_PATTERN = Pattern.compile("^[\\p{L}\\p{M}]+(?:[ .'-][\\p{L}\\p{M}]+)*$");
    private static final Pattern EMAIL_PATTERN = Pattern.compile("^[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\\.[A-Za-z]{2,}$");

    private final UserRepository users;
    private final PasswordEncoder encoder;
    private final JwtService jwt;

    public AuthService(UserRepository users, PasswordEncoder encoder, JwtService jwt) {
        this.users = users;
        this.encoder = encoder;
        this.jwt = jwt;
    }

    @Transactional
    public Object register(AuthController.RegisterRequest request) {
        String name = request.fullName().trim();
        String email = request.email().trim().toLowerCase();
        String phone = request.phone().trim();
        String password = request.password();

        if (name.length() < 2 || name.length() > 100) {
            throw new ApiException.BadRequest("Name must contain 2 to 100 characters");
        }

        if (!NAME_PATTERN.matcher(name).matches()) {
            throw new ApiException.BadRequest("Name contains invalid characters");
        }

        if (email.length() > 150 || !EMAIL_PATTERN.matcher(email).matches()) {
            throw new ApiException.BadRequest("Please enter a valid email address");
        }

        if (!phone.matches("^[6-9][0-9]{9}$")) {
            throw new ApiException.BadRequest("Enter a valid 10-digit Indian mobile number");
        }

        if (password.length() < 8 || password.length() > 72) {
            throw new ApiException.BadRequest("Password must contain 8 to 72 characters");
        }

        if (!password.matches(".*[A-Z].*")) {
            throw new ApiException.BadRequest("Password must contain an uppercase letter");
        }

        if (!password.matches(".*[a-z].*")) {
            throw new ApiException.BadRequest("Password must contain a lowercase letter");
        }

        if (!password.matches(".*[0-9].*")) {
            throw new ApiException.BadRequest("Password must contain a number");
        }

        if (!password.matches(".*[^A-Za-z0-9].*")) {
            throw new ApiException.BadRequest("Password must contain a special character");
        }

        Role selectedRole = request.role();
        if (selectedRole != Role.DRIVER && selectedRole != Role.PASSENGER) {
            throw new ApiException.BadRequest("Only DRIVER or PASSENGER registration is allowed");
        }

        if (users.existsByEmailIgnoreCase(email)) {
            throw new ApiException.Conflict("Email is already registered");
        }

        UserAccount user = users.save(new UserAccount(name, email, encoder.encode(password), phone, selectedRole));
        return new AuthController.AuthResponse(
                jwt.generate(user.getId(), user.getEmail()),
                user.getId(),
                user.getFullName(),
                user.getEmail(),
                user.getRoles());
    }

    @Transactional(readOnly = true)
    public Object login(AuthController.LoginRequest request) {
        String email = request.email().trim().toLowerCase();

        UserAccount user = users.findByEmailIgnoreCase(email)
                .orElseThrow(() -> new ApiException.Unauthorized("Invalid email or password"));

        if (!encoder.matches(request.password(), user.getPasswordHash())) {
            throw new ApiException.Unauthorized("Invalid email or password");
        }

        if (!"ACTIVE".equalsIgnoreCase(user.getAccountStatus())) {
            throw new ApiException.Unauthorized("Your account is inactive. Please contact the administrator");
        }

        return new AuthController.AuthResponse(
                jwt.generate(user.getId(), user.getEmail()),
                user.getId(),
                user.getFullName(),
                user.getEmail(),
                user.getRoles());
    }
}
