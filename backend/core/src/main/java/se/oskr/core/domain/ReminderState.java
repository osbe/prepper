package se.oskr.core.domain;

import io.quarkus.hibernate.orm.panache.PanacheEntityBase;
import jakarta.persistence.Entity;
import jakarta.persistence.Id;
import java.time.LocalDate;

/** When the last reminder of each kind was sent. There is always exactly one row. */
@Entity
public class ReminderState extends PanacheEntityBase {

  public static final long ID = 1;

  @Id public Long id = ID;

  public LocalDate checkSentOn;

  public LocalDate expirySentOn;

  public LocalDate backupSentOn;
}
