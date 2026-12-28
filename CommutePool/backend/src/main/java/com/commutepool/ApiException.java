package com.commutepool;
import org.springframework.http.HttpStatus;
public class ApiException extends RuntimeException {
 private final HttpStatus status;
 public ApiException(HttpStatus status,String message){super(message);this.status=status;}
 public HttpStatus getStatus(){return status;}
 public static class BadRequest extends ApiException{public BadRequest(String m){super(HttpStatus.BAD_REQUEST,m);}}
 public static class Unauthorized extends ApiException{public Unauthorized(String m){super(HttpStatus.UNAUTHORIZED,m);}}
 public static class Forbidden extends ApiException{public Forbidden(String m){super(HttpStatus.FORBIDDEN,m);}}
 public static class NotFound extends ApiException{public NotFound(String m){super(HttpStatus.NOT_FOUND,m);}}
 public static class Conflict extends ApiException{public Conflict(String m){super(HttpStatus.CONFLICT,m);}}
}
