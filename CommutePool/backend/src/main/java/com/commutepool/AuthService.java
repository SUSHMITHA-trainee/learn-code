package com.commutepool;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import java.util.regex.Pattern;
@Service
public class AuthService {
 private final UserRepository users;private final PasswordEncoder encoder;private final JwtService jwt;
 public AuthService(UserRepository u,PasswordEncoder e,JwtService j){users=u;encoder=e;jwt=j;}
 @Transactional public Object register(AuthController.RegisterRequest q){
  String name=q.fullName().trim(),email=q.email().trim().toLowerCase();
  if(name.length()<2||name.length()>100)throw new ApiException.BadRequest("Name must contain 2 to 100 characters");
  if(!Pattern.matches("^[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\\.[A-Za-z]{2,}$",email))throw new ApiException.BadRequest("Enter a valid email address");
  if(q.password().length()<8||q.password().length()>72)throw new ApiException.BadRequest("Password must contain 8 to 72 characters");
  if(users.existsByEmailIgnoreCase(email))throw new ApiException.Conflict("Email is already registered");
  UserAccount u=users.save(new UserAccount(name,email,encoder.encode(q.password()),q.phone()==null?"":q.phone().trim()));
  return new AuthController.AuthResponse(jwt.generate(u.getId(),u.getEmail()),u.getId(),u.getFullName(),u.getEmail());
 }
 public Object login(AuthController.LoginRequest q){UserAccount u=users.findByEmailIgnoreCase(q.email().trim()).orElseThrow(()->new ApiException.Unauthorized("Invalid email or password"));if(!encoder.matches(q.password(),u.getPasswordHash()))throw new ApiException.Unauthorized("Invalid email or password");return new AuthController.AuthResponse(jwt.generate(u.getId(),u.getEmail()),u.getId(),u.getFullName(),u.getEmail());}
}
