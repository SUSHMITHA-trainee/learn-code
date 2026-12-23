package com.commutepool;

import jakarta.persistence.*;
import java.time.Instant;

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
    private Instant createdAt;
    @Column(name = "updated_at", insertable = false, updatable = false)
    private Instant updatedAt;

    protected UserAccount() {
    }

    public UserAccount(String name, String email, String hash, String phone) {
        this.fullName = name;
        this.email = email;
        this.passwordHash = hash;
        this.phone = phone;
        this.accountStatus = "ACTIVE";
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

    public String getAccountStatus() {
        return accountStatus;
    }

    public void update(String name, String phone) {
        this.fullName = name;
        this.phone = phone;
    }
}
