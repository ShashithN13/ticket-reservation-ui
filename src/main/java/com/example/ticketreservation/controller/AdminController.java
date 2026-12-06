package com.example.ticketreservation.controller;

import com.example.ticketreservation.dto.AdminUserUpdateRequest;
import com.example.ticketreservation.dto.StatsResponse;
import com.example.ticketreservation.dto.UserResponse;
import com.example.ticketreservation.service.AdminService;
import com.example.ticketreservation.service.AuthService;
import jakarta.validation.Valid;
import org.springframework.security.core.Authentication;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.*;

import java.util.List;

@RestController
@RequestMapping("/api/admin")
@PreAuthorize("hasRole('ADMIN')")
public class AdminController {
    private final AuthService auth;
    private final AdminService admin;

    public AdminController(AuthService auth, AdminService admin) {
        this.auth = auth;
        this.admin = admin;
    }

    @GetMapping("/users")
    public List<UserResponse> users() {
        return auth.listUsers();
    }

    @GetMapping("/stats")
    public StatsResponse stats() {
        return admin.stats();
    }

    @PutMapping("/users/{id}")
    public UserResponse updateUser(@PathVariable String id,
                                   @Valid @RequestBody AdminUserUpdateRequest request) {
        return admin.updateUser(id, request);
    }

    @DeleteMapping("/users/{id}")
    public void deleteUser(@PathVariable String id, Authentication authentication) {
        admin.deleteUser(id, authentication.getName());
    }
}
