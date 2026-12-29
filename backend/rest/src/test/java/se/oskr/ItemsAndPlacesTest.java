package se.oskr;

import static io.restassured.RestAssured.given;
import static org.hamcrest.Matchers.contains;
import static org.hamcrest.Matchers.hasSize;
import static org.hamcrest.Matchers.is;
import static org.hamcrest.Matchers.nullValue;
import static org.junit.jupiter.api.Assertions.assertEquals;

import io.quarkus.narayana.jta.QuarkusTransaction;
import io.quarkus.test.junit.QuarkusTest;
import io.restassured.response.ValidatableResponse;
import io.restassured.specification.RequestSpecification;
import java.util.UUID;
import java.util.concurrent.CompletableFuture;
import java.util.stream.IntStream;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.RepeatedTest;
import org.junit.jupiter.api.Test;
import se.oskr.core.domain.Place;
import se.oskr.core.domain.Product;
import se.oskr.core.domain.StockEntry;

@QuarkusTest
class ItemsAndPlacesTest {

  private int need;

  @BeforeEach
  void createNeed() {
    clear();
    need =
        as("admin")
            .body(
                """
                {"name":"Vegetables","category":"PRESERVED_FOOD","unit":"KG","targetQuantity":4}\
                """)
            .post("/products")
            .then()
            .statusCode(200)
            .extract()
            .path("id");
  }

  @AfterEach
  void clear() {
    QuarkusTransaction.requiringNew()
        .run(
            () -> {
              StockEntry.deleteAll();
              Product.deleteAll();
              Place.delete("inside IS NOT NULL");
              Place.deleteAll();
            });
  }

  // Count

  @Test
  void stockIsCountTimesPackageSize() {
    add("\"count\":6");
    stock().body("[0].count", is(6)).body("[0].quantity", is(0.5f));
    as("user").get("/products/" + need).then().body("currentStock", is(3f));
  }

  @Test
  void olderClientsAddOneAndDoNotChangeTheCount() {
    int id = add("\"notes\":\"\"");
    stock().body("[0].count", is(1));
    change(id, 5, UUID.randomUUID()).statusCode(204);

    as("admin")
        .body("{\"quantity\":0.4,\"expiryDate\":\"2030-01-31\"}")
        .put("/stock/" + id)
        .then()
        .statusCode(200)
        .body("count", is(6))
        .body("quantity", is(0.4f));
  }

  @Test
  void takingTheLastOneRemovesTheEntry() {
    int id = add("\"count\":2");
    change(id, -1, UUID.randomUUID()).statusCode(204);
    stock().body("[0].count", is(1));
    change(id, -1, UUID.randomUUID()).statusCode(204);
    stock().body("", hasSize(0));
    change(id, -1, UUID.randomUUID()).statusCode(404);
  }

  @Test
  void aRepeatedTakeCountsOnce() {
    int id = add("\"count\":6");
    UUID operation = UUID.randomUUID();
    change(id, -1, operation).statusCode(204);
    change(id, -1, operation).statusCode(204);
    stock().body("[0].count", is(5));
  }

  @Test
  void aRepeatedTakeOfTheLastOneSucceeds() {
    int id = add("\"count\":1");
    UUID operation = UUID.randomUUID();
    change(id, -1, operation).statusCode(204);
    change(id, -1, operation).statusCode(204);
  }

  // Several times, since a lost change is a matter of milliseconds
  @RepeatedTest(20)
  void takesAtTheSameTimeAllCount() {
    int id = add("\"count\":20");
    UUID repeated = UUID.randomUUID();
    var requests =
        IntStream.range(0, 12)
            .mapToObj(i -> i < 8 ? UUID.randomUUID() : repeated)
            .map(op -> CompletableFuture.runAsync(() -> change(id, -1, op).statusCode(204)))
            .toArray(CompletableFuture[]::new);
    CompletableFuture.allOf(requests).join();
    stock().body("[0].count", is(11));
  }

  @Test
  void aRepeatedAddAddsOnce() {
    String operation = "\"count\":6,\"operationId\":\"" + UUID.randomUUID() + "\"";
    assertEquals(add(operation), add(operation));
    stock().body("", hasSize(1));
  }

  @Test
  void aRepeatedAddOfSomethingDeletedDoesNotBringItBack() {
    String operation = "\"operationId\":\"" + UUID.randomUUID() + "\"";
    int id = add(operation);
    as("admin").delete("/stock/" + id).then().statusCode(204);
    as("admin").body(item(operation)).post("/products/" + need + "/stock").then().statusCode(404);
    stock().body("", hasSize(0));
  }

  @Test
  void remembersWhatIsUsedUp() {
    int id = add("\"subType\":\"Corn\"");
    add("\"subType\":\"corn \",\"quantity\":0.14");
    as("admin").delete("/stock/" + id).then().statusCode(204);
    as("user")
        .get("/stock/known")
        .then()
        .statusCode(200)
        .body("", hasSize(1))
        .body("[0].name", is("corn"))
        .body("[0].quantity", is(0.14f))
        .body("[0].productId", is(need));
  }

  @Test
  void remembersTheEnergyOfAnItem() {
    int id = add("\"subType\":\"Corn\",\"kcalPer100\":80");
    stock().body("[0].kcalPer100", is(80));
    add("\"subType\":\"corn\"");
    as("user").get("/stock/known").then().body("[0].kcalPer100", is(80));

    as("admin").body(item("\"subType\":\"Corn\"")).put("/stock/" + id).then().statusCode(200);
    stock().body("[0].kcalPer100", nullValue());
    as("admin")
        .body(item("\"kcalPer100\":901"))
        .post("/products/" + need + "/stock")
        .then()
        .statusCode(400);
  }

  // Places

  @Test
  void aNewNameBecomesAPlace() {
    add("\"location\":\"Basement\"");
    add("\"location\":\" basement \"");
    places().body("name", contains("Basement"));
    stock().body("location", contains("Basement", "Basement"));
  }

  @Test
  void aBoxTakesItsContentsAlong() {
    savePlace("Box 1", "Basement").statusCode(200).body("inside", is("Basement"));
    add("\"location\":\"Box 1\"");

    savePlace("box 1", "Garage").statusCode(200).body("inside", is("Garage"));

    places().body("name", contains("Basement", "Box 1", "Garage"));
    stock().body("[0].location", is("Box 1"));
  }

  @Test
  void onlyOneLevelOfBoxes() {
    savePlace("Box 1", "Basement").statusCode(200);
    savePlace("Box 2", "Box 1").statusCode(409);
    savePlace("Basement", "Garage").statusCode(409);
    savePlace("Garage", "Garage").statusCode(409);
    places().body("name", contains("Basement", "Box 1"));
  }

  @Test
  void movesAnEntryAndLeavesTheRestAlone() {
    int id = add("\"count\":6,\"subType\":\"Corn\"");
    move(id, "\"Attic\"").statusCode(200).body("location", is("Attic")).body("count", is(6));
    move(id, "null").statusCode(200).body("location", nullValue()).body("subType", is("Corn"));
  }

  @Test
  void renamesAPlace() {
    add("\"location\":\"Basment\"");
    savePlace("Attic", null).statusCode(200);
    int id = places().extract().path("find { it.name == 'Basment' }.id");

    rename(id, "attic").statusCode(409);
    rename(id, "Basement").statusCode(200);
    stock().body("[0].location", is("Basement"));
    rename(id, "basement").statusCode(200);
  }

  @Test
  void deletesOnlyEmptyPlaces() {
    savePlace("Box 1", "Basement").statusCode(200);
    int item = add("\"location\":\"Box 1\"");
    int basement = places().extract().path("[0].id");
    int box = places().extract().path("[1].id");

    as("admin").delete("/places/" + basement).then().statusCode(409);
    as("admin").delete("/places/" + box).then().statusCode(409);
    move(item, "null");
    as("admin").delete("/places/" + box).then().statusCode(204);
    as("admin").delete("/places/" + basement).then().statusCode(204);
    as("admin").delete("/places/" + basement).then().statusCode(404);
  }

  @Test
  void aThingHasAPlaceOfItsOwn() {
    int radio =
        as("admin")
            .body(
                """
                {"name":"Radio","category":"OTHER","unit":"PIECES","targetQuantity":0,
                 "area":"INFORMATION","tracking":"CHECK"}\
                """)
            .post("/products")
            .then()
            .statusCode(200)
            .body("location", nullValue())
            .extract()
            .path("id");
    moveThing(radio, "Hall").statusCode(200).body("location", is("Hall"));
    answer(radio, "HAVE");
    int hall = places().extract().path("[0].id");
    rename(hall, "Porch").statusCode(200);
    as("user").get("/products/" + radio).then().body("location", is("Porch"));

    // In the way as long as the household has it
    as("admin").delete("/places/" + hall).then().statusCode(409);
    answer(radio, "MISSING");
    as("admin").delete("/places/" + hall).then().statusCode(204);
    as("user").get("/products/" + radio).then().body("location", nullValue());

    moveThing(radio, "Box").statusCode(200);
    moveThing(radio, null).statusCode(200).body("location", nullValue());
    moveThing(need, "Hall").statusCode(400);
    moveThing(0, "Hall").statusCode(404);
    as("user").body("{}").put("/products/" + radio + "/place").then().statusCode(403);
  }

  @Test
  void rejectsBlankNames() {
    savePlace(" ", null).statusCode(400);
  }

  @Test
  void readOnlyUserCannotChangeAnything() {
    int id = add("\"count\":2");
    as("user").body("{\"name\":\"Attic\"}").put("/places").then().statusCode(403);
    as("user")
        .body("{\"location\":\"Attic\"}")
        .put("/stock/" + id + "/place")
        .then()
        .statusCode(403);
    as("user")
        .body("{\"change\":-1,\"operationId\":\"%s\"}".formatted(UUID.randomUUID()))
        .post("/stock/" + id + "/count-changes")
        .then()
        .statusCode(403);
  }

  private static RequestSpecification as(String user) {
    return given().auth().preemptive().basic(user, user).contentType("application/json");
  }

  private static String item(String fields) {
    String quantity = fields.contains("\"quantity\"") ? "" : "\"quantity\":0.5,";
    return "{%s\"expiryDate\":\"2030-01-31\",%s}".formatted(quantity, fields);
  }

  private int add(String fields) {
    return as("admin")
        .body(item(fields))
        .post("/products/" + need + "/stock")
        .then()
        .statusCode(200)
        .extract()
        .path("id");
  }

  private static ValidatableResponse change(int id, int change, UUID operation) {
    return as("admin")
        .body("{\"change\":%d,\"operationId\":\"%s\"}".formatted(change, operation))
        .post("/stock/" + id + "/count-changes")
        .then();
  }

  private static ValidatableResponse move(int id, String location) {
    return as("admin")
        .body("{\"location\":%s}".formatted(location))
        .put("/stock/" + id + "/place")
        .then();
  }

  private static ValidatableResponse moveThing(int id, String location) {
    return as("admin")
        .body(location == null ? "{}" : "{\"location\":\"%s\"}".formatted(location))
        .put("/products/" + id + "/place")
        .then();
  }

  private static void answer(int id, String answer) {
    as("admin")
        .body("{\"answer\":\"%s\"}".formatted(answer))
        .put("/products/" + id + "/answer")
        .then()
        .statusCode(200);
  }

  private static ValidatableResponse savePlace(String name, String inside) {
    String parent = inside == null ? "" : ",\"inside\":\"" + inside + "\"";
    return as("admin").body("{\"name\":\"%s\"%s}".formatted(name, parent)).put("/places").then();
  }

  private static ValidatableResponse rename(int id, String name) {
    return as("admin").body("{\"name\":\"%s\"}".formatted(name)).put("/places/" + id).then();
  }

  private static ValidatableResponse places() {
    return as("user").get("/places").then().statusCode(200);
  }

  private ValidatableResponse stock() {
    return as("user").get("/products/" + need + "/stock").then().statusCode(200);
  }
}
