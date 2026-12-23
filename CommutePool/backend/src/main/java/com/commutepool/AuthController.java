package com.commutepool;
import jakarta.validation.Valid;import jakarta.validation.constraints.*;import org.springframework.web.bind.annotation.*;
@RestController @RequestMapping("/api/auth")
public class AuthController {
 private final AuthService service;public AuthController(AuthService s){service=s;}
 public record RegisterRequest(@NotBlank String fullName,@NotBlank @Email String email,@NotBlank @Size(min=8,max=72) String password,@Size(max=25) String phone){}
 public record LoginRequest(@NotBlank @Email String email,@NotBlank String password){}
 public record AuthResponse(String token,Long userId,String fullName,String email){}
 @PostMapping("/register") public Object register(@Valid @RequestBody RegisterRequest q){return service.register(q);}
 @PostMapping("/login") public Object login(@Valid @RequestBody LoginRequest q){return service.login(q);}
}
