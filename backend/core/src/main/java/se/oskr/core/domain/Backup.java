package se.oskr.core.domain;

import io.quarkus.hibernate.orm.panache.PanacheEntityBase;
import jakarta.persistence.Entity;
import jakarta.persistence.Id;
import java.time.Duration;
import java.time.Instant;
import org.hibernate.annotations.Immutable;

/**
 * The last good backup of the database. There is always exactly one row. The backup job writes it
 * from outside, so the application only reads it.
 */
@Entity
@Immutable
public class Backup extends PanacheEntityBase {

  public static final long ID = 1;

  /** Backups are made every night, so one bad night is let pass. */
  private static final Duration LATE_AFTER = Duration.ofDays(2);

  @Id public Long id;

  /** Null if no job has ever told of a backup. */
  public Instant finishedAt;

  public boolean isLate() {
    return finishedAt != null && age().compareTo(LATE_AFTER) > 0;
  }

  public Duration age() {
    return Duration.between(finishedAt, Instant.now());
  }
}
