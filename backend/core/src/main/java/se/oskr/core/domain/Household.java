package se.oskr.core.domain;

import io.quarkus.hibernate.orm.panache.PanacheEntityBase;
import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.Id;

/** The one household. There is no row until someone has set it up. */
@Entity
public class Household extends PanacheEntityBase {

  public static final long ID = 1;

  public static final int DEFAULT_CHECK_EVERY_MONTHS = 6;

  /** What Livsmedelsverket says that the average person needs. */
  public static final int DEFAULT_KCAL_PER_PERSON_DAY = 2350;

  @Id public Long id = ID;

  @Column(nullable = false)
  public int people;

  @Column(nullable = false)
  public int days;

  @Column(nullable = false)
  public int checkEveryMonths = DEFAULT_CHECK_EVERY_MONTHS;

  @Column(nullable = false)
  public int kcalPerPersonDay = DEFAULT_KCAL_PER_PERSON_DAY;

  public int personDays() {
    return people * days;
  }
}
