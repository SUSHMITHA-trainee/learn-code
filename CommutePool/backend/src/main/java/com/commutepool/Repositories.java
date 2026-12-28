
package com.commutepool;

import org.springframework.data.jpa.repository.*;
import org.springframework.data.repository.query.Param;

import java.util.List;
import java.util.Optional;

interface UserRepository extends JpaRepository<UserAccount, Long> {

    Optional<UserAccount> findByEmailIgnoreCase(String email);

    boolean existsByEmailIgnoreCase(String email);

    List<UserAccount> findAllByOrderByCreatedAtDesc();

    @Query("""
            select distinct u
            from UserAccount u
            join u.roles role
            where role = :role
            order by u.createdAt desc
            """)
    List<UserAccount> findAllByRole(@Param("role") Role role);

    long countByAccountStatus(String accountStatus);
}
