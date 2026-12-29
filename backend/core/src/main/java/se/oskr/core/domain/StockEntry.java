package se.oskr.core.domain;

import io.quarkus.hibernate.orm.panache.PanacheEntity;
import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.FetchType;
import jakarta.persistence.ManyToOne;
import java.time.LocalDate;

@Entity
public class StockEntry extends PanacheEntity {

  @ManyToOne(fetch = FetchType.EAGER, optional = false)
  public Product product;

  /** Amount in one package. */
  @Column(nullable = false)
  public double quantity;

  @Column(nullable = false)
  public int packageCount = 1;

  public String subType;

  public LocalDate purchasedDate;

  public LocalDate expiryDate;

  @ManyToOne(fetch = FetchType.EAGER)
  public Place place;

  public String notes;

  /** When someone last saw that it is still there. */
  public LocalDate checkedOn;

  /** The expiry date that a reminder has been sent about. */
  public LocalDate expiryRemindedFor;

  /** From the package. Null means as usual for the product. */
  public Integer kcalPer100;
}
