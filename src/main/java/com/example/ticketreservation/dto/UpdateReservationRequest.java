package com.example.ticketreservation.dto;

import jakarta.validation.constraints.Min;

public record UpdateReservationRequest(@Min(1) int seats) {}
