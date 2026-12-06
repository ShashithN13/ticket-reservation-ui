package com.example.ticketreservation.service;
import com.example.ticketreservation.dto.*;
import com.example.ticketreservation.exception.ApiException;
import com.example.ticketreservation.model.*;
import com.example.ticketreservation.repository.UserRepository;
import com.example.ticketreservation.security.JwtService;
import org.springframework.dao.DuplicateKeyException;
import org.springframework.http.HttpStatus;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import java.util.List;
@Service
public class AuthService {
    private final UserRepository users; private final PasswordEncoder encoder; private final JwtService jwt;
    public AuthService(UserRepository users,PasswordEncoder encoder,JwtService jwt) { this.users=users; this.encoder=encoder; this.jwt=jwt; }
    public UserResponse register(RegisterRequest r) {
        String username = r.username().trim();
        if(users.existsByUsername(username)) throw new ApiException(HttpStatus.CONFLICT,"Username already exists");
        Role role = Role.CUSTOMER;
        if (r.role() != null && !r.role().isBlank()) {
            if ("ORGANIZER".equalsIgnoreCase(r.role().trim())) {
                role = Role.ORGANIZER;
            } else if (!"CUSTOMER".equalsIgnoreCase(r.role().trim())) {
                throw new ApiException(HttpStatus.BAD_REQUEST, "Role must be CUSTOMER or ORGANIZER");
            }
        }
        AppUser u=new AppUser(null,username,encoder.encode(r.password()),r.fullName(),role);
        try {
            users.save(u);
        } catch (DuplicateKeyException e) {
            throw new ApiException(HttpStatus.CONFLICT,"Username already exists");
        }
        return toResponse(u);
    }
    public AuthResponse login(LoginRequest r) {
        AppUser u=users.findFirstByUsernameOrderByIdAsc(r.username().trim()).orElseThrow(()->new ApiException(HttpStatus.UNAUTHORIZED,"Invalid credentials"));
        if(!encoder.matches(r.password(),u.getPassword())) throw new ApiException(HttpStatus.UNAUTHORIZED,"Invalid credentials");
        return new AuthResponse(jwt.generateToken(u.getUsername()),"Bearer",jwt.getExpirationMs(),u.getUsername(),u.getFullName(),u.getRole().name());
    }
    public UserResponse me(String username) { return toResponse(users.findFirstByUsernameOrderByIdAsc(username).orElseThrow(()->new ApiException(HttpStatus.NOT_FOUND,"User not found"))); }
    public List<UserResponse> listUsers() { return users.findAll().stream().map(this::toResponse).toList(); }
    private UserResponse toResponse(AppUser u) { return new UserResponse(u.getId(),u.getUsername(),u.getFullName(),u.getRole().name()); }
}
