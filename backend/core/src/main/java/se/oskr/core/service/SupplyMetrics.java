package se.oskr.core.service;

import io.micrometer.core.instrument.Counter;
import io.micrometer.core.instrument.Gauge;
import io.micrometer.core.instrument.MeterRegistry;
import io.quarkus.scheduler.Scheduled;
import jakarta.annotation.PostConstruct;
import jakarta.enterprise.context.ApplicationScoped;
import jakarta.inject.Inject;
import jakarta.transaction.Transactional;
import java.time.LocalDate;
import java.util.List;
import java.util.Locale;
import java.util.function.ToDoubleFunction;
import se.oskr.core.domain.Answer;
import se.oskr.core.domain.Area;
import se.oskr.core.domain.Backup;
import se.oskr.core.domain.Household;
import se.oskr.core.domain.Product;
import se.oskr.core.domain.PushSubscription;
import se.oskr.core.domain.StockEntry;
import se.oskr.core.domain.Tracking;
import se.oskr.core.domain.Unit;

/**
 * How prepared the household is, in numbers that are followed over time in Grafana. They hold no
 * names, since whoever is on the home network can see them.
 */
@ApplicationScoped
public class SupplyMetrics {

  private static final int EXPIRES_WITHIN_DAYS = 30;

  private enum NeedStatus {
    DONE,
    MISSING,
    UNANSWERED,
    NOT_NEEDED
  }

  private enum Dated {
    PAST,
    SOON,
    LATER
  }

  private record Need(Product product, NeedStatus status) {}

  private record Snapshot(
      LocalDate today,
      Household household,
      List<Need> needs,
      List<StockEntry> entries,
      Backup backup,
      long phones) {}

  @Inject MeterRegistry registry;

  @Inject BackupService backupService;

  /** Null when the numbers are not known. Then nothing is shown, instead of something old. */
  private volatile Snapshot snapshot;

  private Counter added;
  private Counter takenInTime;
  private Counter takenPastDate;

  @PostConstruct
  void register() {
    gauge("prepper.supply.days", "supply", "water", SupplyMetrics::waterDays);
    gauge("prepper.supply.days", "supply", "food", SupplyMetrics::foodDays);
    gauge("prepper.goal.days", s -> s.household == null ? Double.NaN : s.household.days);
    for (Area area : Area.values()) {
      for (NeedStatus status : NeedStatus.values()) {
        if (status == NeedStatus.NOT_NEEDED) continue;
        Gauge.builder("prepper.needs", () -> value(s -> countNeeds(s, area, status)))
            .tag("area", label(area))
            .tag("status", label(status))
            .register(registry);
      }
    }
    for (Dated dated : Dated.values()) {
      gauge("prepper.packages", "dated", label(dated), s -> countPackages(s, dated));
    }
    gauge("prepper.items", s -> s.entries.size());
    gauge("prepper.items.check.due", SupplyMetrics::countCheckDue);
    gauge("prepper.food.items.without.energy", SupplyMetrics::countWithoutEnergy);
    gauge("prepper.reminder.phones", s -> s.phones);
    gauge(
        "prepper.backup.finished.timestamp.seconds",
        s ->
            s.backup.finishedAt == null
                ? Double.NaN
                : (double) s.backup.finishedAt.getEpochSecond());

    added = registry.counter("prepper.packages.added");
    takenInTime = registry.counter("prepper.packages.taken", "dated", "in_time");
    takenPastDate = registry.counter("prepper.packages.taken", "dated", "past");
  }

  void added(int packages) {
    added.increment(packages);
  }

  void taken(StockEntry entry, int packages) {
    boolean isPast = entry.expiryDate.isBefore(LocalDate.now());
    (isPast ? takenPastDate : takenInTime).increment(packages);
  }

  @Scheduled(every = "1m")
  @Transactional
  public void refresh() {
    try {
      snapshot = read();
    } catch (RuntimeException e) {
      snapshot = null;
      throw e;
    }
  }

  private Snapshot read() {
    List<StockEntry> entries = StockEntry.listAll();
    List<Need> needs =
        Product.<Product>listAll().stream()
            .map(product -> new Need(product, statusOf(product, entries)))
            .toList();
    return new Snapshot(
        LocalDate.now(),
        Household.findById(Household.ID),
        needs,
        entries,
        backupService.last(),
        PushSubscription.count());
  }

  private void gauge(String name, ToDoubleFunction<Snapshot> number) {
    Gauge.builder(name, () -> value(number)).register(registry);
  }

  private void gauge(String name, String tag, String tagValue, ToDoubleFunction<Snapshot> number) {
    Gauge.builder(name, () -> value(number)).tag(tag, tagValue).register(registry);
  }

  private double value(ToDoubleFunction<Snapshot> number) {
    Snapshot current = snapshot;
    return current == null ? Double.NaN : number.applyAsDouble(current);
  }

  private static String label(Enum<?> value) {
    return value.name().toLowerCase(Locale.ROOT);
  }

  // The web app works out the rest itself, since it must do so without contact with the server:
  // needStatus in checklist.ts, waterSupply in crisis.ts and foodSupply in foodEnergy.ts.
  // Change them together.

  private static NeedStatus statusOf(Product product, List<StockEntry> entries) {
    if (product.answer == Answer.NOT_NEEDED) return NeedStatus.NOT_NEEDED;
    if (product.tracking == Tracking.CHECK) {
      if (product.answer == null) return NeedStatus.UNANSWERED;
      return product.answer == Answer.HAVE ? NeedStatus.DONE : NeedStatus.MISSING;
    }
    if (product.targetQuantity == 0) return NeedStatus.NOT_NEEDED;
    double stock =
        entries.stream()
            .filter(entry -> entry.product.id.equals(product.id))
            .mapToDouble(SupplyMetrics::amount)
            .sum();
    return stock >= product.targetQuantity ? NeedStatus.DONE : NeedStatus.MISSING;
  }

  /** Water past its date is not counted: the advice is not to drink it. */
  private static double waterDays(Snapshot s) {
    if (s.household == null) return Double.NaN;
    double target =
        s.needs.stream()
            .filter(need -> isWater(need.product) && need.product.tracking != Tracking.CHECK)
            .filter(need -> need.status != NeedStatus.NOT_NEEDED)
            .mapToDouble(need -> need.product.targetQuantity)
            .sum();
    if (target == 0) return Double.NaN;
    double amount =
        s.entries.stream()
            .filter(entry -> isWater(entry.product) && dated(s, entry) != Dated.PAST)
            .mapToDouble(SupplyMetrics::amount)
            .sum();
    return amount / (target / s.household.days);
  }

  /** Best before is not a last day, so old food counts too. */
  private static double foodDays(Snapshot s) {
    if (s.household == null) return Double.NaN;
    List<StockEntry> counted =
        s.entries.stream().filter(entry -> isFood(entry) && kcal(entry) != null).toList();
    if (counted.isEmpty()) return Double.NaN;
    double total = counted.stream().mapToDouble(SupplyMetrics::kcal).sum();
    return total / ((double) s.household.people * s.household.kcalPerPersonDay);
  }

  private static long countWithoutEnergy(Snapshot s) {
    return s.entries.stream().filter(entry -> isFood(entry) && kcal(entry) == null).count();
  }

  private static long countNeeds(Snapshot s, Area area, NeedStatus status) {
    return s.needs.stream()
        .filter(need -> need.product.area == area && need.status == status)
        .count();
  }

  private static long countPackages(Snapshot s, Dated dated) {
    return s.entries.stream()
        .filter(entry -> dated(s, entry) == dated)
        .mapToLong(entry -> entry.packageCount)
        .sum();
  }

  private static long countCheckDue(Snapshot s) {
    int months =
        s.household == null ? Household.DEFAULT_CHECK_EVERY_MONTHS : s.household.checkEveryMonths;
    LocalDate last = s.today.minusMonths(months);
    return s.entries.stream()
        .filter(entry -> entry.checkedOn == null || !entry.checkedOn.isAfter(last))
        .count();
  }

  private static Dated dated(Snapshot s, StockEntry entry) {
    if (entry.expiryDate.isBefore(s.today)) return Dated.PAST;
    return entry.expiryDate.isAfter(s.today.plusDays(EXPIRES_WITHIN_DAYS))
        ? Dated.LATER
        : Dated.SOON;
  }

  private static boolean isWater(Product product) {
    return product.area == Area.WATER && product.unit == Unit.LITERS;
  }

  private static boolean isFood(StockEntry entry) {
    return entry.product.area == Area.FOOD;
  }

  private static double amount(StockEntry entry) {
    return entry.quantity * entry.packageCount;
  }

  /** Null when nobody has said, or when it is counted in something that has no known weight. */
  private static Double kcal(StockEntry entry) {
    Integer per100 = entry.kcalPer100 != null ? entry.kcalPer100 : entry.product.kcalPer100;
    if (per100 == null) return null;
    return switch (entry.product.unit) {
      case KG, LITERS -> amount(entry) * 10 * per100;
      case GRAMS -> amount(entry) / 100 * per100;
      case CANS, PIECES -> null;
    };
  }
}
