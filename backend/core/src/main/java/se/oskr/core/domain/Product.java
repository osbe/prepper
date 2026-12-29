package se.oskr.core.domain;

import io.quarkus.hibernate.orm.panache.PanacheEntity;
import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.EnumType;
import jakarta.persistence.Enumerated;
import jakarta.persistence.FetchType;
import jakarta.persistence.ManyToOne;

@Entity
public class Product extends PanacheEntity {

  @Column(nullable = false)
  public String name;

  @Enumerated(EnumType.STRING)
  @Column(nullable = false)
  public Category category;

  @Enumerated(EnumType.STRING)
  @Column(nullable = false)
  public Unit unit;

  @Column(nullable = false)
  public double targetQuantity;

  public String notes;

  @Enumerated(EnumType.STRING)
  @Column(nullable = false)
  public Area area;

  @Enumerated(EnumType.STRING)
  @Column(nullable = false)
  public Tracking tracking = Tracking.AMOUNT;

  /** Null until someone has answered. */
  @Enumerated(EnumType.STRING)
  public Answer answer;

  /** Only for {@link Tracking#CHECK}. An amount has a place on each stock entry instead. */
  @ManyToOne(fetch = FetchType.EAGER)
  public Place place;

  /**
   * Set when the target follows the household. Kept beside {@link #targetQuantity}, which is worked
   * out from it, so that changing the household back and forth does not wear the target down.
   */
  public Double targetPerPersonDay;

  /** Usual energy of 100 g or 100 ml, for food. Null if nobody has said. */
  public Integer kcalPer100;

  public double targetFor(Household household) {
    return Math.round(targetPerPersonDay * household.personDays() * 1e4) / 1e4;
  }
}
