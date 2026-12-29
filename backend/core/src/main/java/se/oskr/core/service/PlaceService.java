package se.oskr.core.service;

import io.quarkus.panache.common.Sort;
import jakarta.enterprise.context.ApplicationScoped;
import jakarta.transaction.Transactional;
import java.util.List;
import java.util.Optional;
import se.oskr.core.domain.Answer;
import se.oskr.core.domain.Place;
import se.oskr.core.domain.Product;
import se.oskr.core.domain.StockEntry;

@ApplicationScoped
public class PlaceService {

  /** The request makes sense, but not with the places as they are now. */
  public static class PlaceConflictException extends RuntimeException {
    PlaceConflictException(String message) {
      super(message);
    }
  }

  @Transactional
  public List<Place> list() {
    return Place.listAll(Sort.by("name"));
  }

  /** Null for no place. A new name becomes a new place. */
  @Transactional
  public Place findOrCreate(String name) {
    if (name == null || name.isBlank()) return null;
    return findByName(name)
        .orElseGet(
            () -> {
              lock();
              return findByName(name).orElseGet(() -> create(name));
            });
  }

  /** Creates the place, or moves it. Everything in it follows. */
  @Transactional
  public Place save(String name, String inside) {
    if (name.isBlank()) throw new IllegalArgumentException("A place needs a name");
    lock();
    Place place = findOrCreate(name);
    Place parent = findOrCreate(inside);
    if (parent != null) {
      if (parent == place) throw new PlaceConflictException("A place cannot stand in itself");
      if (parent.inside != null) throw new PlaceConflictException("A box cannot stand in a box");
      if (Place.count("inside", place) > 0) {
        throw new PlaceConflictException("A place with boxes cannot be a box");
      }
    }
    place.inside = parent;
    return place;
  }

  @Transactional
  public Optional<Place> rename(long id, String name) {
    if (name.isBlank()) throw new IllegalArgumentException("A place needs a name");
    lock();
    Optional<Place> found = Place.findByIdOptional(id);
    found.ifPresent(
        place -> {
          if (findByName(name).filter(other -> other != place).isPresent()) {
            throw new PlaceConflictException("Another place has that name");
          }
          place.name = name.trim();
        });
    return found;
  }

  /**
   * Only an empty place can be removed, or things would lose their place without anyone knowing.
   */
  @Transactional
  public boolean delete(long id) {
    lock();
    if (StockEntry.count("place.id", id) > 0
        || Place.count("inside.id", id) > 0
        || Product.count("place.id = ?1 AND answer = ?2", id, Answer.HAVE) > 0) {
      throw new PlaceConflictException("The place is not empty");
    }
    // Things that the household no longer has are not shown there, so they cannot be in the way
    Product.update("place = null WHERE place.id = ?1", id);
    return Place.deleteById(id);
  }

  private static Place create(String name) {
    Place place = new Place();
    place.name = name.trim();
    place.persist();
    return place;
  }

  private static Optional<Place> findByName(String name) {
    return Place.find("lower(name) = lower(?1)", name.trim()).firstResultOptional();
  }

  /**
   * Rules about several places, and a name that two people add at once, need one change at a time.
   */
  private static void lock() {
    Place.getEntityManager()
        .createNativeQuery("LOCK TABLE place IN SHARE ROW EXCLUSIVE MODE")
        .executeUpdate();
  }
}
