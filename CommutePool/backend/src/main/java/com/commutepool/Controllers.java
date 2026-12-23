package com.commutepool;
import jakarta.validation.Valid;import jakarta.validation.constraints.*;import org.springframework.web.bind.annotation.*;import java.time.*;import java.math.BigDecimal;import java.util.*;
@RestControllerAdvice class ControllerSupport {}
@RestController @RequestMapping("/api/profile") class ProfileController {
 private final UserRepository users;ProfileController(UserRepository u){users=u;}
 @GetMapping public Object me(@org.springframework.security.core.annotation.AuthenticationPrincipal(expression="id") Long id){UserAccount u=users.findById(id).orElseThrow(()->new ApiException.NotFound("User not found"));return Map.of("id",u.getId(),"fullName",u.getFullName(),"email",u.getEmail(),"phone",u.getPhone()==null?"":u.getPhone());}
 record ProfileUpdate(@NotBlank @Size(min=2,max=100) String fullName,@Size(max=25) String phone){}
 @PutMapping public Object update(@org.springframework.security.core.annotation.AuthenticationPrincipal(expression="id") Long id,@Valid @RequestBody ProfileUpdate x){UserAccount u=users.findById(id).orElseThrow(()->new ApiException.NotFound("User not found"));u.update(x.fullName().trim(),x.phone());return Map.of("id",u.getId(),"fullName",u.getFullName(),"email",u.getEmail(),"phone",u.getPhone()==null?"":u.getPhone());}
}
@RestController @RequestMapping("/api/rides") class RideController {
 private final RideService service;private final RideRepository rides;
 RideController(RideService s,RideRepository r){service=s;rides=r;}
 @PostMapping public Ride create(@org.springframework.security.core.annotation.AuthenticationPrincipal(expression="id") Long id,@Valid @RequestBody RideService.RideInput x){return service.create(id,x);}
 @GetMapping("/{id}") public Ride get(@PathVariable Long id){return rides.findById(id).orElseThrow(()->new ApiException.NotFound("Ride not found"));}
 @GetMapping("/mine") public List<Ride> mine(@org.springframework.security.core.annotation.AuthenticationPrincipal(expression="id") Long id){return service.mine(id);}
 @GetMapping("/search") public List<Ride> search(@RequestParam(required=false) String origin,@RequestParam(required=false) String destination,@RequestParam LocalDate date,@RequestParam(required=false) LocalTime time,@RequestParam(defaultValue="1") Integer seats){return service.search(origin,destination,date,time,seats);}
 @PutMapping("/{id}") public Ride update(@org.springframework.security.core.annotation.AuthenticationPrincipal(expression="id") Long user,@PathVariable Long id,@Valid @RequestBody RideService.RideInput x){return service.update(user,id,x);}
 @DeleteMapping("/{id}") public Map<String,String> cancel(@org.springframework.security.core.annotation.AuthenticationPrincipal(expression="id") Long user,@PathVariable Long id){service.cancel(user,id);return Map.of("message","Ride cancelled");}
 @PostMapping("/{id}/complete") public Map<String,String> complete(@org.springframework.security.core.annotation.AuthenticationPrincipal(expression="id") Long user,@PathVariable Long id){service.complete(user,id);return Map.of("message","Ride marked completed");}
}
@RestController @RequestMapping("/api") class RequestController {
 private final RequestService service;RequestController(RequestService s){service=s;}
 record CreateRequest(@Min(1) @Max(8) int seats){}
 @PostMapping("/rides/{rideId}/requests") public RideRequest request(@org.springframework.security.core.annotation.AuthenticationPrincipal(expression="id") Long user,@PathVariable Long rideId,@Valid @RequestBody CreateRequest x){return service.request(user,rideId,x.seats());}
 @GetMapping("/rides/{rideId}/requests") public List<RideRequest> forRide(@org.springframework.security.core.annotation.AuthenticationPrincipal(expression="id") Long user,@PathVariable Long rideId){return service.forRide(user,rideId);}
 @PostMapping("/rides/{rideId}/requests/{requestId}/accept") public RideRequest accept(@org.springframework.security.core.annotation.AuthenticationPrincipal(expression="id") Long user,@PathVariable Long rideId,@PathVariable Long requestId){return service.accept(user,rideId,requestId);}
 @PostMapping("/rides/{rideId}/requests/{requestId}/reject") public RideRequest reject(@org.springframework.security.core.annotation.AuthenticationPrincipal(expression="id") Long user,@PathVariable Long rideId,@PathVariable Long requestId){return service.reject(user,rideId,requestId);}
 @GetMapping("/requests/mine") public List<RideRequest> mine(@org.springframework.security.core.annotation.AuthenticationPrincipal(expression="id") Long user){return service.mine(user);}
 @PostMapping("/requests/{id}/confirm") public RideRequest confirm(@org.springframework.security.core.annotation.AuthenticationPrincipal(expression="id") Long user,@PathVariable Long id){return service.confirm(user,id);}
 @PostMapping("/requests/{id}/cancel") public RideRequest cancel(@org.springframework.security.core.annotation.AuthenticationPrincipal(expression="id") Long user,@PathVariable Long id){return service.cancel(user,id);}
}
