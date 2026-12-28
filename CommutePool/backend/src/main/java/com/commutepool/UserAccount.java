
package com.commutepool;

import jakarta.persistence.*;

import java.time.LocalDateTime;
import java.util.HashSet;
import java.util.Set;

@Entity
@Table(name = "Users", schema = "dbo")
public class UserAccount {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    @Column(name = "user_id")
    private Long id;

    @Column(name = "full_name", nullable = false, length = 100)
    private String fullName;

    @Column(name = "email", nullable = false, unique = true, length = 150)
    private String email;

    @Column(name = "password_hash", nullable = false, length = 255)
    private String passwordHash;

    @Column(name = "phone_number", length = 20)
    private String phone;

    @Column(name = "profile_photo_url", length = 500)
    private String profilePhotoUrl;

    @Column(name = "account_status", length = 20)
    private String accountStatus = "ACTIVE";

    @Column(name = "created_at", insertable = false, updatable = false)
    private LocalDateTime createdAt;

    @Column(name = "updated_at", insertable = false, updatable = false)
    private LocalDateTime updatedAt;

    @ElementCollection(fetch = FetchType.EAGER)
    @CollectionTable(name = "UserRoles", schema = "dbo", joinColumns = @JoinColumn(name = "user_id"))
    @Column(name = "role", nullable = false, length = 20, columnDefinition = "NVARCHAR(20)")
    @Enumerated(EnumType.STRING)
    private Set<Role> roles = new HashSet<>();

    protected UserAccount() {
    }

    public UserAccount(
            String name,
            String email,
            String hash,
            String phone,
            Role role) {

        if (role != Role.DRIVER && role != Role.PASSENGER) {
            throw new ApiException.BadRequest(
                    "Only DRIVER or PASSENGER registration is allowed");
        }

        this.fullName = name;
        this.email = email;
        this.passwordHash = hash;
        this.phone = phone;
        this.accountStatus = "ACTIVE";
        this.roles.add(role);
    }

    public UserAccount(
            String name,
            String email,
            String hash,
            String phone) {

        this(name, email, hash, phone, Role.PASSENGER);
    }

    public Long getId() {
        return id;
    }

    public String getFullName() {
        return fullName;
    }

    public String getEmail() {
        return email;
    }

    public String getPhone() {
        return phone;
    }

    public String getPasswordHash() {
        return passwordHash;
    }

    public String getProfilePhotoUrl() {
        return profilePhotoUrl;
    }

    public String getAccountStatus() {
        return accountStatus;
    }

    public LocalDateTime getCreatedAt() {
        return createdAt;
    }

    public LocalDateTime getUpdatedAt() {
        return updatedAt;
    }

    public Set<Role> getRoles() {
        return Set.copyOf(roles);
    }

    public boolean hasRole(Role role) {
        return roles.contains(role);
    }

    public void addRole(Role role) {
        if (role != null) {
            roles.add(role);
        }
    }

    public void removeRole(Role role) {
        if (role != null) {
            roles.remove(role);
        }
    }

    public void update(String name, String phone) {
        this.fullName = name;
        this.phone = phone;
    }

    public void updateByAdmin(String name, String phone) {
        if (name == null || name.isBlank()) {
            throw new ApiException.BadRequest("Name is required");
        }

        this.fullName = name.trim();
        this.phone = phone == null ? "" : phone.trim();
    }

    public void activate() {
        this.accountStatus = "ACTIVE";
    }

    public void deactivate() {
        this.accountStatus = "INACTIVE";
    }
}
