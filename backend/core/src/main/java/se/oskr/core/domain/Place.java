package se.oskr.core.domain;

import io.quarkus.hibernate.orm.panache.PanacheEntity;
import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.FetchType;
import jakarta.persistence.ManyToOne;

/** Where things are kept. Names are unique without regard to case, and clients refer to them. */
@Entity
public class Place extends PanacheEntity {

  @Column(nullable = false)
  public String name;

  /** Set for a box: the place it stands in, which is never a box itself. */
  @ManyToOne(fetch = FetchType.EAGER)
  public Place inside;
}
