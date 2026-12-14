package com.project.cryptx.service;

import java.util.Arrays;
import java.util.Map;

import org.springframework.cache.annotation.CacheEvict;
import org.springframework.cache.annotation.Cacheable;
import org.springframework.http.HttpHeaders;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import com.project.cryptx.config.Utility;
import com.project.cryptx.dto.PasswordResetReqDto;
import com.project.cryptx.dto.UpdateUserProfile;
import com.project.cryptx.dto.UserProfileDto;
import com.project.cryptx.exception.ResourceNotFoundException;
import com.project.cryptx.repo.UserRepo;
import com.project.cryptx.vo.Users;

import jakarta.servlet.http.Cookie;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import lombok.extern.slf4j.Slf4j;

@Slf4j
@Service
public class UserService {

    private UserRepo userRepo;
    private PasswordEncoder passwordEncoder;
    private Utility utility;

    public UserService(UserRepo userRepo, PasswordEncoder passwordEncoder, Utility utility) {
        this.userRepo = userRepo;
        this.passwordEncoder = passwordEncoder;
        this.utility = utility;
    }

    @Cacheable(key = "#userId", cacheNames = "user", unless = "#result == null", cacheManager = "cacheManager")
    public UserProfileDto getUser(Long userId) {
        log.debug("Cache being set for User Profile");
        Users user = userRepo.findWithWalletById(userId)
                .orElseThrow(() -> new ResourceNotFoundException("User not found"));
        return toUserProfileDto(user);
    }

    @CacheEvict(key = "#userId", cacheNames = "user", cacheManager = "cacheManager")
    public UserProfileDto updateProfile(Long userId, UpdateUserProfile updateReq) {
        Users existingUser = userRepo.findWithWalletById(userId)
                .orElseThrow(() -> new ResourceNotFoundException("User not found"));
        if (updateReq.getFirstName() != null) {
            existingUser.setFirstName(updateReq.getFirstName());
        }
        if (updateReq.getLastName() != null) {
            existingUser.setLastName(updateReq.getLastName());
        }
        if (updateReq.getDob() != null) {
            existingUser.setDob(updateReq.getDob());
        }
        userRepo.save(existingUser);
        return toUserProfileDto(existingUser);
    }

    private UserProfileDto toUserProfileDto(Users user) {
        UserProfileDto userProfileDto = new UserProfileDto();
        userProfileDto.setUsername(user.getUsername());
        if (user.getWallet() != null) {
            userProfileDto.setTotalAmount(user.getWallet().getBalance());
        } else {
            userProfileDto.setTotalAmount(java.math.BigDecimal.ZERO);
        }
        userProfileDto.setHasPassword(user.getPassword() != null);
        userProfileDto.setFirstName(user.getFirstName());
        userProfileDto.setLastName(user.getLastName());
        userProfileDto.setEmail(user.getEmail());
        userProfileDto.setDob(user.getDob());
        return userProfileDto;
    }

    @CacheEvict(key = "#userId", cacheNames = "user", cacheManager = "cacheManager")
    public ResponseEntity<?> setPassword(Long userId, PasswordResetReqDto passwordResetReqDto) {
        Users user = userRepo.findById(userId).orElse(null);
        if (!passwordResetReqDto.getPassword().equals(passwordResetReqDto.getConfirmPassword())) {
            return ResponseEntity.status(HttpStatus.BAD_REQUEST).body(Map.of("message", "Passwords do not match"));
        }
        user.setPassword(passwordEncoder.encode(passwordResetReqDto.getPassword()));
        userRepo.save(user);
        return ResponseEntity.status(HttpStatus.OK).body(Map.of("message", "Password set successfully"));

    }

    @CacheEvict(key = "#userId", cacheNames = "user", cacheManager = "cacheManager")
    public ResponseEntity<?> LogOut(Long userId, HttpServletRequest request,
            HttpServletResponse response) {
        String refreshTokenStr = Arrays.stream(request.getCookies() == null ? new Cookie[0] : request.getCookies())
                .filter(cookie -> "refresh_token".equals(cookie.getName()))
                .map(Cookie::getValue)
                .findFirst()
                .orElse(null);
        if (refreshTokenStr != null) {
            utility.deleteRefreshTokenFromDb(refreshTokenStr);
        }
        HttpHeaders headers = utility.getClearCookieHeaders();
        SecurityContextHolder.clearContext();
        return ResponseEntity.status(HttpStatus.OK)
                .headers(headers)
                .body(Map.of("message", "Logged out successfully"));
    }

    @CacheEvict(key = "#userId", cacheNames = "user", cacheManager = "cacheManager")
    public void evictUserCache(Long userId) {
        log.info("Evicting user cache for userId: {}", userId);
    }
}
