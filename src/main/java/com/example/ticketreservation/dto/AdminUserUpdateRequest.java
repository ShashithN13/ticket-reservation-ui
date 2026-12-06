package com.example.ticketreservation.dto;

import jakarta.validation.constraints.NotBlank;

public record AdminUserUpdateRequest(@NotBlank String fullName) {}
