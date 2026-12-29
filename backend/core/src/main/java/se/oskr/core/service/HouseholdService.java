package se.oskr.core.service;

import jakarta.enterprise.context.ApplicationScoped;
import jakarta.inject.Inject;
import jakarta.transaction.Transactional;
import java.util.List;
import java.util.Optional;
import se.oskr.core.domain.Household;
import se.oskr.core.domain.Product;
import se.oskr.core.domain.Tracking;

@ApplicationScoped
public class HouseholdService {

  /** Targets from before there was a household were set for one week. */
  private static final int DAYS_BEFORE_HOUSEHOLD = 7;

  @Inject ProductService productService;

  @Transactional
  public Optional<Household> find() {
    return Household.findByIdOptional(Household.ID);
  }

  /**
   * Saves the household and adjusts every target that follows it. The first time, existing targets
   * start to follow it, and the starter needs are added. After that they are ignored, so a repeated
   * request cannot add them twice.
   *
   * @param checkEveryMonths null leaves it as it is
   * @param kcalPerPersonDay null leaves it as it is
   */
  @Transactional
  public Household save(
      int people,
      int days,
      Integer checkEveryMonths,
      Integer kcalPerPersonDay,
      List<ProductData> starterNeeds) {
    // Two people may set it up at once, and there is no row to lock yet
    Household.getEntityManager()
        .createNativeQuery("LOCK TABLE household IN EXCLUSIVE MODE")
        .executeUpdate();

    Household household = Household.findById(Household.ID);
    boolean isNew = household == null;
    if (isNew) household = new Household();
    household.people = people;
    household.days = days;
    if (checkEveryMonths != null) household.checkEveryMonths = checkEveryMonths;
    if (kcalPerPersonDay != null) household.kcalPerPersonDay = kcalPerPersonDay;

    if (isNew) {
      household.persist();
      for (Product product : Product.<Product>listAll()) {
        if (product.tracking == Tracking.AMOUNT) {
          product.targetPerPersonDay =
              product.targetQuantity / (people * (double) DAYS_BEFORE_HOUSEHOLD);
        }
      }
    }

    for (Product product : Product.<Product>list("targetPerPersonDay IS NOT NULL")) {
      product.targetQuantity = product.targetFor(household);
    }

    if (isNew) starterNeeds.forEach(productService::create);
    return household;
  }
}
