package se.oskr.core.service;

import io.quarkus.panache.common.Sort;
import jakarta.enterprise.context.ApplicationScoped;
import jakarta.inject.Inject;
import jakarta.transaction.Transactional;
import java.util.Comparator;
import java.util.List;
import java.util.Optional;
import se.oskr.core.domain.Answer;
import se.oskr.core.domain.Category;
import se.oskr.core.domain.Household;
import se.oskr.core.domain.Product;
import se.oskr.core.domain.StockEntry;
import se.oskr.core.domain.Tracking;

@ApplicationScoped
public class ProductService {

  @Inject PlaceService placeService;

  @Transactional
  public List<Product> list(Category category) {
    if (category != null) {
      return Product.list("category", Sort.by("id"), category);
    }
    return Product.listAll(Sort.by("id"));
  }

  @Transactional
  public Product create(ProductData data) {
    Product product = new Product();
    product.area = data.category().defaultArea();
    apply(product, data);
    product.persist();
    return product;
  }

  @Transactional
  public Optional<Product> findById(long id) {
    return Product.findByIdOptional(id);
  }

  @Transactional
  public Optional<Product> update(long id, ProductData data) {
    Optional<Product> found = Product.findByIdOptional(id);
    found.ifPresent(product -> apply(product, data));
    return found;
  }

  @Transactional
  public Optional<Product> answer(long id, Answer answer) {
    Optional<Product> found = Product.findByIdOptional(id);
    found.ifPresent(product -> product.answer = answer);
    return found;
  }

  /** Null for no place. A new name becomes a new place. */
  @Transactional
  public Optional<Product> move(long id, String location) {
    Optional<Product> found = Product.findByIdOptional(id);
    found.ifPresent(
        product -> {
          if (product.tracking != Tracking.CHECK) {
            throw new IllegalArgumentException("An amount has its places on the stock entries");
          }
          product.place = placeService.findOrCreate(location);
        });
    return found;
  }

  private static void apply(Product product, ProductData data) {
    boolean follows =
        data.followsHousehold() != null
            ? data.followsHousehold()
            : product.targetPerPersonDay != null;
    product.name = data.name();
    product.category = data.category();
    product.unit = data.unit();
    product.targetQuantity = data.targetQuantity();
    product.notes = data.notes();
    product.kcalPer100 = data.kcalPer100();
    if (data.area() != null) product.area = data.area();
    if (data.tracking() != null) product.tracking = data.tracking();
    if (product.tracking == Tracking.AMOUNT) product.place = null;

    // Without a household there is nothing to follow yet. Its setup makes every target follow it.
    Household household = Household.findById(Household.ID);
    product.targetPerPersonDay =
        follows && household != null && product.tracking == Tracking.AMOUNT
            ? product.targetQuantity / household.personDays()
            : null;
  }

  @Transactional
  public boolean delete(long id) {
    StockEntry.delete("product.id", id);
    return Product.deleteById(id);
  }

  @Transactional
  public double currentStock(long productId) {
    Object result =
        StockEntry.getEntityManager()
            .createQuery(
                "SELECT COALESCE(SUM(s.quantity * s.packageCount), 0.0) FROM StockEntry s WHERE"
                    + " s.product.id = :id")
            .setParameter("id", productId)
            .getSingleResult();
    return ((Number) result).doubleValue();
  }

  @Transactional
  public List<Product> listLowStock() {
    return Product.<Product>listAll().stream()
        .filter(p -> p.tracking == Tracking.AMOUNT && p.answer != Answer.NOT_NEEDED)
        .filter(p -> currentStock(p.id) < p.targetQuantity / 4.0)
        .sorted(Comparator.comparingDouble(p -> currentStock(p.id) / p.targetQuantity))
        .toList();
  }
}
