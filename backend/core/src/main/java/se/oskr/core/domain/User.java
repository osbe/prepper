package se.oskr.core.domain;

import io.quarkus.hibernate.orm.panache.PanacheEntity;
import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.EnumType;
import jakarta.persistence.Enumerated;
import jakarta.persistence.Table;
import java.time.Instant;

@Entity
@Table(name = "users")
public class User extends PanacheEntity {

  /** The spare key to the app. Its password is set on the server. */
  public static final String ADMIN = "admin";

  @Column(nullable = false)
  public String username;

  /** Hashed. Null until an invited person has chosen one. */
  public String password;

  @Column(nullable = false)
  @Enumerated(EnumType.STRING)
  public Access access;

  /** What a login cookie refers to. A new value ends all logins of the person. */
  @Column(nullable = false)
  public String sessionKey;

  public String inviteHash;

  public Instant inviteExpires;

  public boolean isBuiltIn() {
    return username.equals(ADMIN);
  }
}
