package se.oskr;

import static io.restassured.RestAssured.given;
import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;

import io.quarkus.narayana.jta.QuarkusTransaction;
import io.quarkus.test.common.http.TestHTTPResource;
import io.quarkus.test.junit.QuarkusTest;
import io.restassured.specification.RequestSpecification;
import jakarta.inject.Inject;
import java.net.URL;
import java.time.LocalDate;
import java.util.UUID;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import se.oskr.core.domain.Household;
import se.oskr.core.domain.Product;
import se.oskr.core.domain.StockEntry;
import se.oskr.core.service.SupplyMetrics;

@QuarkusTest
class SupplyMetricsTest {

  private static final LocalDate TODAY = LocalDate.now();

  @Inject SupplyMetrics metrics;

  @TestHTTPResource(value = "/metrics", management = true)
  URL page;

  @BeforeEach
  @AfterEach
  void clear() {
    QuarkusTransaction.requiringNew()
        .run(
            () -> {
              StockEntry.deleteAll();
              Product.deleteAll();
              Household.deleteAll();
            });
  }

  @Test
  void isNotOnThePortThatTheInternetReaches() {
    given().get("/q/metrics").then().statusCode(404);
    given().get(page).then().statusCode(200);
  }

  @Test
  void saysHowLongWaterAndFoodLast() {
    saveHousehold(2, 7);
    // 3 litres a person and day
    int water = need("Water", "WATER", "LITERS", 42, "");
    add(water, 6, 2, TODAY.plusYears(1), "");
    add(water, 6, 1, TODAY.minusDays(1), ""); // too old to drink
    int rice = need("Rice", "DRY_GOODS", "KG", 5, ",\"kcalPer100\":350");
    add(rice, 1, 2, TODAY.minusDays(1), ""); // old food counts
    add(rice, 1, 1, TODAY.plusYears(1), ",\"kcalPer100\":240");
    int soup = need("Soup", "PRESERVED_FOOD", "CANS", 5, ",\"kcalPer100\":55");
    add(soup, 1, 3, TODAY, "");

    assertEquals(2, read("prepper_supply_days{supply=\"water\"}"));
    assertEquals(9400.0 / (2 * 2350), read("prepper_supply_days{supply=\"food\"}"), 1e-9);
    assertEquals(7, read("prepper_goal_days"));
    assertEquals(1, read("prepper_food_items_without_energy"));
  }

  @Test
  void saysNothingOfDaysWithoutAHousehold() {
    add(need("Water", "WATER", "LITERS", 42, ""), 6, 1, TODAY, "");
    assertEquals(Double.NaN, read("prepper_supply_days{supply=\"water\"}"));
    assertEquals(Double.NaN, read("prepper_goal_days"));
  }

  @Test
  void countsTheChecklistByArea() {
    add(need("Water", "WATER", "LITERS", 6, ""), 6, 1, TODAY, "");
    need("Juice", "WATER", "LITERS", 6, "");
    need("Syrup", "WATER", "LITERS", 0, ""); // no target
    need("Radio", "OTHER", "PIECES", 1, ",\"tracking\":\"CHECK\"");
    int stove = need("Stove", "OTHER", "PIECES", 1, ",\"tracking\":\"CHECK\"");
    admin().body("{\"answer\":\"NOT_NEEDED\"}").put("/products/" + stove + "/answer");

    assertEquals(1, read("prepper_needs{area=\"water\",status=\"done\"}"));
    assertEquals(1, read("prepper_needs{area=\"water\",status=\"missing\"}"));
    assertEquals(1, read("prepper_needs{area=\"other\",status=\"unanswered\"}"));
    assertEquals(0, read("prepper_needs{area=\"other\",status=\"missing\"}"));
  }

  @Test
  void countsPackagesByDateAndItemsToCheck() {
    int need = need("Corn", "PRESERVED_FOOD", "KG", 4, "");
    add(need, 1, 1, TODAY.minusDays(1), "");
    add(need, 1, 2, TODAY, "");
    add(need, 1, 3, TODAY.plusDays(30), "");
    add(need, 1, 4, TODAY.plusDays(31), "");
    int unseen = add(need, 1, 5, TODAY.plusYears(1), "");
    setCheckedOn(unseen, TODAY.minusMonths(6));

    assertEquals(1, read("prepper_packages{dated=\"past\"}"));
    assertEquals(5, read("prepper_packages{dated=\"soon\"}"));
    assertEquals(9, read("prepper_packages{dated=\"later\"}"));
    assertEquals(5, read("prepper_items"));
    assertEquals(1, read("prepper_items_check_due"));
  }

  @Test
  void countsWhatIsAddedAndTaken() {
    String added = "prepper_packages_added_total";
    String inTime = "prepper_packages_taken_total{dated=\"in_time\"}";
    String past = "prepper_packages_taken_total{dated=\"past\"}";
    double addedBefore = read(added);
    double inTimeBefore = read(inTime);
    double pastBefore = read(past);

    int need = need("Corn", "PRESERVED_FOOD", "KG", 4, "");
    int fresh = add(need, 1, 6, TODAY, "");
    int old = add(need, 1, 3, TODAY.minusDays(1), "");
    UUID operation = UUID.randomUUID();
    change(fresh, -2, operation);
    change(fresh, -2, operation); // sent again
    change(fresh, 1, UUID.randomUUID());
    change(old, -9, UUID.randomUUID()); // there are only 3
    admin().delete("/stock/" + fresh).then().statusCode(204);
    admin().delete("/stock/" + fresh).then().statusCode(404);

    assertEquals(10, read(added) - addedBefore);
    assertEquals(7, read(inTime) - inTimeBefore);
    assertEquals(3, read(past) - pastBefore);
  }

  private double read(String series) {
    metrics.refresh();
    String text = given().get(page).then().log().ifError().statusCode(200).extract().asString();
    String line =
        text.lines()
            .filter(l -> l.startsWith(series + " "))
            .findFirst()
            .orElseThrow(() -> new AssertionError(series + " is not in\n" + text));
    assertFalse(text.contains("Corn"), "Names must not be in the numbers");
    return Double.parseDouble(line.substring(series.length() + 1));
  }

  private static RequestSpecification admin() {
    return given().auth().preemptive().basic("admin", "admin").contentType("application/json");
  }

  private static void saveHousehold(int people, int days) {
    admin()
        .body("{\"people\":%d,\"days\":%d}".formatted(people, days))
        .put("/household")
        .then()
        .statusCode(200);
  }

  private static int need(String name, String category, String unit, int target, String more) {
    return admin()
        .body(
            "{\"name\":\"%s\",\"category\":\"%s\",\"unit\":\"%s\",\"targetQuantity\":%d%s}"
                .formatted(name, category, unit, target, more))
        .post("/products")
        .then()
        .statusCode(200)
        .extract()
        .path("id");
  }

  private static int add(int need, int quantity, int count, LocalDate expires, String more) {
    return admin()
        .body(
            "{\"quantity\":%d,\"count\":%d,\"expiryDate\":\"%s\"%s}"
                .formatted(quantity, count, expires, more))
        .post("/products/" + need + "/stock")
        .then()
        .statusCode(200)
        .extract()
        .path("id");
  }

  private static void change(int entry, int change, UUID operation) {
    admin()
        .body("{\"change\":%d,\"operationId\":\"%s\"}".formatted(change, operation))
        .post("/stock/" + entry + "/count-changes")
        .then()
        .statusCode(204);
  }

  private static void setCheckedOn(long id, LocalDate date) {
    QuarkusTransaction.requiringNew()
        .run(() -> StockEntry.update("checkedOn = ?1 WHERE id = ?2", date, id));
  }
}
