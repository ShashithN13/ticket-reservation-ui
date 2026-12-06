package com.example.ticketreservation.dto;
import jakarta.validation.constraints.*;
public record ReservationRequest(@NotBlank String eventId, @Min(1) int seats) {}
