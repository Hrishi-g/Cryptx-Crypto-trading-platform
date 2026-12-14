package com.project.cryptx.repo;

import java.util.Optional;
import org.springframework.data.jpa.repository.EntityGraph;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

import com.project.cryptx.vo.Users;

@Repository
public interface UserRepo extends JpaRepository<Users, Long> {
    @EntityGraph(attributePaths = "wallet")
    Optional<Users> findWithWalletById(Long id);

    Optional<Users> findByUsername(String username);

    Optional<Users> findByEmail(String identifier);

    Optional<Users> findByUsernameOrEmail(String username, String email);

    Optional<Users> findByProviderAndProviderId(String provider, String providerId);
}
