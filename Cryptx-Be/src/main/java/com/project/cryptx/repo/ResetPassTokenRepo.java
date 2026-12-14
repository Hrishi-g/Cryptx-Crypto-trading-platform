
package com.project.cryptx.repo;

import java.util.Optional;

import org.springframework.data.jpa.repository.EntityGraph;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

import com.project.cryptx.vo.ResetPassToken;

@Repository
public interface ResetPassTokenRepo extends JpaRepository<ResetPassToken, Long> {

    @EntityGraph(attributePaths = "user")
    Optional<ResetPassToken> findByToken(String token);

}