package com.example.ticketreservation.service;

import com.example.ticketreservation.dto.AdminUserUpdateRequest;
import com.example.ticketreservation.dto.StatsResponse;
import com.example.ticketreservation.dto.UserResponse;
import com.example.ticketreservation.exception.ApiException;
import com.example.ticketreservation.model.ReservationStatus;
import com.example.ticketreservation.repository.EventRepository;
import com.example.ticketreservation.repository.ReservationRepository;
import com.example.ticketreservation.repository.UserRepository;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;

import java.math.BigDecimal;
import java.util.Objects;

@Service
public class AdminService {
    private final UserRepository users;
    private final EventRepository events;
    private final ReservationRepository reservations;

    public AdminService(UserRepository users, EventRepository events, ReservationRepository reservations) {
        this.users = users;
        this.events = events;
        this.reservations = reservations;
    }

    public StatsResponse stats() {
        var confirmed = reservations.findByStatus(ReservationStatus.CONFIRMED);
        long sold = 0;
        BigDecimal revenue = BigDecimal.ZERO;
        for (var reservation : confirmed) {
            sold += reservation.getSeats();
            revenue = revenue.add(Objects.requireNonNull(reservation.getAmount()));
        }
        return new StatsResponse(users.count(), events.count(), sold, revenue);
    }

    public UserResponse updateUser(String id, AdminUserUpdateRequest request) {
        var user = users.findById(id)
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "User not found"));
        user.setFullName(request.fullName().trim());
        users.save(user);
        return new UserResponse(user.getId(), user.getUsername(), user.getFullName(), user.getRole().name());
    }

    public void deleteUser(String id, String currentUsername) {
        var user = users.findById(id)
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "User not found"));

        if (user.getUsername().equals(currentUsername)) {
            throw new ApiException(HttpStatus.CONFLICT, "You cannot delete your own account");
        }

        boolean hasConfirmedReservations = reservations.findByCustomer(user.getUsername()).stream()
                .anyMatch(r -> r.getStatus() == ReservationStatus.CONFIRMED);
        if (hasConfirmedReservations) {
            throw new ApiException(HttpStatus.CONFLICT,
                    "Cannot delete a user with confirmed reservations");
        }

        users.delete(user);
    }
}
