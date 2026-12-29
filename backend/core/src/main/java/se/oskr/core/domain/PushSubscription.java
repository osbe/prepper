package se.oskr.core.domain;

import io.quarkus.hibernate.orm.panache.PanacheEntityBase;
import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.Id;

/**
 * A phone or browser that wants reminders, with the address and keys that its push service gave.
 */
@Entity
public class PushSubscription extends PanacheEntityBase {

  @Id
  @Column(length = 2048)
  public String endpoint;

  @Column(nullable = false)
  public String p256dh;

  @Column(nullable = false)
  public String auth;

  @Column(nullable = false, length = 2)
  public String language;

  /** Who was logged in when the reminders were turned on. */
  @Column(name = "user_id", nullable = false)
  public Long userId;
}
