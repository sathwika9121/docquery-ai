package com.docquery.dto;

import jakarta.validation.constraints.Email;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Size;

public class AuthDtos {
    public record RegisterRequest(
            @NotBlank(message = "Full name is required")
            @Pattern(regexp = "^[A-Za-z ]+$", message = "Full name must contain alphabets only")
            String fullName,

            @Email(message = "Please enter a valid email address")
            @NotBlank(message = "Email is required")
            String email,

            @NotBlank(message = "Country code is required")
            @Pattern(regexp = "^\\+?[0-9]{1,4}$", message = "Country code must contain digits only (e.g. +1 or 1)")
            String countryCode,

            @NotBlank(message = "Phone number is required")
            @Pattern(regexp = "^[0-9]{7,15}$", message = "Phone number must contain 7 to 15 digits only")
            String phoneNumber,

            @Size(min = 8, message = "Password must be at least 8 characters")
            String password,

            String department,
            String jobTitle
    ) {}

    public record LoginRequest(
            @Email(message = "Please enter a valid email address")
            @NotBlank(message = "Email is required")
            String email,

            @NotBlank(message = "Password is required")
            String password
    ) {}

    public record ForgotPasswordRequest(@Email @NotBlank String email) {}

    public record ResetPasswordRequest(
            @NotBlank String token,
            @Size(min = 8, message = "Password must be at least 8 characters") String newPassword
    ) {}

    public record UpdateProfileRequest(
            @NotBlank
            @Pattern(regexp = "^[A-Za-z ]+$", message = "Full name must contain alphabets only")
            String fullName,
            @Pattern(regexp = "^\\+?[0-9]{1,4}$", message = "Country code must contain digits only")
            String countryCode,
            @Pattern(regexp = "^[0-9]{7,15}$", message = "Phone number must contain 7 to 15 digits only")
            String phoneNumber,
            String department,
            String jobTitle,
            String avatarUrl
    ) {}

    public record ChangePasswordRequest(
            @NotBlank String currentPassword,
            @Size(min = 8, message = "New password must be at least 8 characters") String newPassword
    ) {}
}
