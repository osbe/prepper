package se.oskr.core.domain;

import io.quarkus.hibernate.orm.panache.PanacheEntityBase;
import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.Id;

/** The one household. There is no row until someone has set it up. */
@Entity
public class Household extends PanacheEntityBase {

  public static final long ID = 1;

  @Id public Long id = ID;

  @Column(nullable = false)
  public int people;

  @Column(nullable = false)
  public int days;

  public int personDays() {
    return people * days;
  }
}
