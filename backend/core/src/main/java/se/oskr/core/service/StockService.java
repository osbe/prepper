package se.oskr.core.service;

import jakarta.enterprise.context.ApplicationScoped;
import jakarta.inject.Inject;
import jakarta.transaction.Transactional;
import java.time.LocalDate;
import java.util.List;
import java.util.Optional;
import java.util.UUID;
import org.hibernate.Session;
import org.hibernate.type.StandardBasicTypes;
import se.oskr.core.domain.Product;
import se.oskr.core.domain.StockEntry;

@ApplicationScoped
public class StockService {

  @Inject PlaceService placeService;

  @Inject Session entityManager;

  @Inject SupplyMetrics metrics;

  @Transactional
  public List<StockEntry> listForProduct(long productId) {
    return StockEntry.list("product.id = ?1 ORDER BY expiryDate ASC NULLS LAST, id", productId);
  }

  /**
   * @param operationId may be null. A repeated one adds nothing and returns the entry from the
   *     first time, or nothing if it is gone since.
   */
  @Transactional
  public Optional<StockEntry> create(long productId, ItemData data, UUID operationId) {
    Optional<Product> product = Product.findByIdOptional(productId);
    if (product.isEmpty()) return Optional.empty();
    if (operationId != null && !isNew(operationId)) {
      Long id =
          (Long)
              entityManager
                  .createNativeQuery(
                      "SELECT stockentry_id FROM operation WHERE id = :id", Long.class)
                  .setParameter("id", operationId)
                  .getSingleResult();
      return id == null ? Optional.empty() : StockEntry.findByIdOptional(id);
    }

    StockEntry entry = new StockEntry();
    entry.product = product.get();
    apply(entry, data);
    entry.checkedOn = LocalDate.now();
    entry.persist();
    if (operationId != null) {
      entityManager
          .createNativeQuery("UPDATE operation SET stockentry_id = :entry WHERE id = :id")
          .setParameter("entry", entry.id)
          .setParameter("id", operationId)
          .executeUpdate();
    }
    metrics.added(entry.packageCount);
    return Optional.of(entry);
  }

  @Transactional
  public Optional<StockEntry> updateQuantity(long id, double quantity) {
    Optional<StockEntry> found = StockEntry.findByIdOptional(id);
    found.ifPresent(entry -> entry.quantity = quantity);
    return found;
  }

  @Transactional
  public Optional<StockEntry> update(long id, ItemData data) {
    Optional<StockEntry> found = findLocked(id);
    found.ifPresent(entry -> apply(entry, data));
    return found;
  }

  @Transactional
  public Optional<StockEntry> move(long id, String location) {
    Optional<StockEntry> found = StockEntry.findByIdOptional(id);
    found.ifPresent(entry -> entry.place = placeService.findOrCreate(location));
    return found;
  }

  /**
   * Adds to or takes from the number of packages. The entry is removed when none are left. Says
   * what to change and not the new total, so that two people who each take one have taken two.
   *
   * @return false if there is no such entry
   */
  @Transactional
  public boolean changeCount(long id, int change, UUID operationId) {
    if (!isNew(operationId)) return true;
    Optional<StockEntry> found = findLocked(id);
    found.ifPresent(
        entry -> {
          int count = Math.addExact(entry.packageCount, change);
          if (change > 0) {
            metrics.added(change);
          } else {
            metrics.taken(entry, Math.min(-change, entry.packageCount));
          }
          if (count > 0) {
            entry.packageCount = count;
          } else {
            entry.delete();
          }
        });
    return found.isPresent();
  }

  /**
   * Notes that someone has seen that the entry is still there. A check made offline may arrive
   * after a later one, and the clock of a phone may be ahead.
   */
  @Transactional
  public Optional<StockEntry> check(long id, LocalDate date) {
    LocalDate today = LocalDate.now();
    LocalDate checkedOn = date.isAfter(today) ? today : date;
    Optional<StockEntry> found = findLocked(id);
    found.ifPresent(
        entry -> {
          if (entry.checkedOn == null || checkedOn.isAfter(entry.checkedOn)) {
            entry.checkedOn = checkedOn;
          }
        });
    return found;
  }

  @Transactional
  public boolean delete(long id) {
    Optional<StockEntry> found = findLocked(id);
    found.ifPresent(
        entry -> {
          metrics.taken(entry, entry.packageCount);
          entry.delete();
        });
    return found.isPresent();
  }

  @Transactional
  public List<StockEntry> listExpiring(int days) {
    LocalDate today = LocalDate.now();
    LocalDate cutoff = today.plusDays(days);
    return StockEntry.list(
        "expiryDate >= ?1 AND expiryDate <= ?2 ORDER BY expiryDate ASC", today, cutoff);
  }

  @Transactional
  public List<StockEntry> listExpired() {
    return StockEntry.list("expiryDate < ?1 ORDER BY expiryDate ASC", LocalDate.now());
  }

  @Transactional
  public List<KnownItem> listKnownItems() {
    @SuppressWarnings("unchecked")
    List<Object[]> rows =
        entityManager
            .createNativeQuery(
                "SELECT product_id, name, quantity, kcalper100 FROM knownitem ORDER BY lower(name),"
                    + " product_id")
            .getResultList();
    return rows.stream()
        .map(
            row ->
                new KnownItem(
                    ((Number) row[0]).longValue(),
                    (String) row[1],
                    ((Number) row[2]).doubleValue(),
                    (Integer) row[3]))
        .toList();
  }

  private void apply(StockEntry entry, ItemData data) {
    entry.quantity = data.quantity();
    if (data.count() != null) entry.packageCount = data.count();
    entry.subType = data.subType();
    entry.purchasedDate = data.purchasedDate();
    entry.expiryDate = data.expiryDate();
    entry.place = placeService.findOrCreate(data.location());
    entry.notes = data.notes();
    entry.kcalPer100 = data.kcalPer100();

    if (data.subType() != null && !data.subType().isBlank()) {
      entityManager
          .createNativeQuery(
              """
              INSERT INTO knownitem (product_id, name, quantity, kcalper100)
              VALUES (:product, :name, :quantity, :kcal)
              ON CONFLICT (product_id, lower(name))
              DO UPDATE SET name = excluded.name, quantity = excluded.quantity,
                  kcalper100 = COALESCE(excluded.kcalper100, knownitem.kcalper100)\
              """)
          .setParameter("product", entry.product.id)
          .setParameter("name", data.subType().trim())
          .setParameter("quantity", data.quantity())
          .setParameter("kcal", data.kcalPer100(), StandardBasicTypes.INTEGER)
          .executeUpdate();
    }
  }

  private Optional<StockEntry> findLocked(long id) {
    // First the lock, then the entry. Hibernate's own lock on an entry with joins reads it before
    // it
    // locks it, so a change made in between would be lost.
    entityManager
        .createNativeQuery("SELECT id FROM stockentry WHERE id = :id FOR UPDATE")
        .setParameter("id", id)
        .getResultList();
    return StockEntry.findByIdOptional(id);
  }

  /** Remembers the operation. A second request with the same id waits for the first to finish. */
  private boolean isNew(UUID operationId) {
    return entityManager
            .createNativeQuery("INSERT INTO operation (id) VALUES (:id) ON CONFLICT DO NOTHING")
            .setParameter("id", operationId)
            .executeUpdate()
        == 1;
  }
}
