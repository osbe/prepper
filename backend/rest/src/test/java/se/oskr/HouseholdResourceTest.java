package se.oskr;

import static io.restassured.RestAssured.given;
import static org.hamcrest.Matchers.contains;
import static org.hamcrest.Matchers.hasItem;
import static org.hamcrest.Matchers.is;
import static org.hamcrest.Matchers.not;
import static org.hamcrest.Matchers.nullValue;

import io.quarkus.narayana.jta.QuarkusTransaction;
import io.quarkus.test.junit.QuarkusTest;
import io.restassured.response.ValidatableResponse;
import io.restassured.specification.RequestSpecification;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.EnumSource;
import se.oskr.core.domain.Household;
import se.oskr.core.domain.Product;
import se.oskr.core.domain.StockEntry;
import se.oskr.model.Answer;
import se.oskr.model.Area;

@QuarkusTest
class HouseholdResourceTest {

  private static final String RADIO =
      """
      {"name":"Radio","category":"OTHER","unit":"PIECES","targetQuantity":0,
       "area":"INFORMATION","tracking":"CHECK"}\
      """;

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
  void isMissingUntilSetUp() {
    as("user").get("/household").then().statusCode(404);
    save(4, 7);
    as("user").get("/household").then().statusCode(200).body("people", is(4)).body("days", is(7));
  }

  @Test
  void theEnergyNeedStaysUntilItIsChanged() {
    save(4, 7).body("kcalPerPersonDay", is(2350));
    String body = "{\"people\":4,\"days\":7,\"kcalPerPersonDay\":%d}";
    as("admin").body(body.formatted(2000)).put("/household").then().statusCode(200);
    save(4, 7).body("kcalPerPersonDay", is(2000));
    as("admin").body(body.formatted(1)).put("/household").then().statusCode(400);
  }

  @Test
  void aFoodHasAUsualEnergy() {
    String food =
        "{\"name\":\"Rice\",\"category\":\"DRY_GOODS\",\"unit\":\"KG\",\"targetQuantity\":1%s}";
    int id = create(food.formatted(",\"kcalPer100\":355"));
    product(id).body("kcalPer100", is(355));
    as("admin").body(food.formatted("")).put("/products/" + id).then().statusCode(200);
    product(id).body("kcalPer100", nullValue());
  }

  @Test
  void setupKeepsExistingTargetsForAWeekAndThenTheyFollow() {
    int id = create(amount(140, null));

    save(4, 7);
    product(id).body("targetQuantity", is(140f)).body("followsHousehold", is(true));
    save(5, 7);
    product(id).body("targetQuantity", is(175f));
    save(5, 3);
    product(id).body("targetQuantity", is(75f));
  }

  @Test
  void setupForLongerThanAWeekRaisesExistingTargets() {
    int id = create(amount(140, null));
    save(4, 14);
    product(id).body("targetQuantity", is(280f));
  }

  @Test
  void targetsComeBackExactly() {
    save(4, 7);
    int id = create(amount(1.25, true));
    save(3, 11);
    save(4, 7);
    product(id).body("targetQuantity", is(1.25f));
  }

  @Test
  void fixedTargetsDoNotFollow() {
    save(4, 7);
    int id = create(amount(10, false));
    save(8, 7);
    product(id).body("targetQuantity", is(10f)).body("followsHousehold", is(false));
  }

  @Test
  void starterNeedsAreAddedOnlyOnce() {
    String body = "{\"people\":4,\"days\":7,\"starterNeeds\":[%s]}".formatted(RADIO);
    for (int i = 0; i < 2; i++) {
      as("admin").body(body).put("/household").then().statusCode(200);
    }
    as("user")
        .get("/products")
        .then()
        .body("size()", is(1))
        .body("[0].name", is("Radio"))
        .body("[0].area", is("INFORMATION"))
        .body("[0].tracking", is("CHECK"))
        .body("[0].answer", nullValue());
  }

  @Test
  void anInvalidStarterNeedSavesNothing() {
    as("admin")
        .body("{\"people\":4,\"days\":7,\"starterNeeds\":[%s,{\"name\":\"x\"}]}".formatted(RADIO))
        .put("/household")
        .then()
        .statusCode(400);
    as("user").get("/household").then().statusCode(404);
    as("user").get("/products").then().body("size()", is(0));
  }

  @Test
  void needsAtLeastOnePersonAndOneDay() {
    as("admin").body("{\"people\":0,\"days\":7}").put("/household").then().statusCode(400);
    as("admin").body("{\"people\":4,\"days\":0}").put("/household").then().statusCode(400);
  }

  @Test
  void readOnlyUserCannotChangeAnything() {
    int id = create(RADIO);
    as("user").body("{\"people\":4,\"days\":7}").put("/household").then().statusCode(403);
    as("user")
        .body("{\"answer\":\"HAVE\"}")
        .put("/products/" + id + "/answer")
        .then()
        .statusCode(403);
  }

  @Test
  void olderClientsCannotEraseTheNewFields() {
    save(4, 7);
    int id = create(amount(28, true).replace("}", ",\"area\":\"HEAT\"}"));
    answer(id, "\"NOT_NEEDED\"");

    // What 0.29 sends
    as("admin").body(amount(56, null)).put("/products/" + id).then().statusCode(200);

    product(id)
        .body("area", is("HEAT"))
        .body("answer", is("NOT_NEEDED"))
        .body("followsHousehold", is(true));
    save(2, 7);
    product(id).body("targetQuantity", is(28f));
  }

  @ParameterizedTest
  @EnumSource(Answer.class)
  void everyAnswerCanBeSavedAndRemoved(Answer answer) {
    int id = create(RADIO);
    answer(id, "\"" + answer + "\"").body("answer", is(answer.name()));
    answer(id, "null").body("answer", nullValue());
  }

  @ParameterizedTest
  @EnumSource(Area.class)
  void everyAreaCanBeSaved(Area area) {
    product(create(RADIO.replace("INFORMATION", area.name()))).body("area", is(area.name()));
  }

  @Test
  void answeringDoesNotMoveAProductInTheList() {
    int first = create(RADIO);
    int second = create(RADIO);
    answer(first, "\"HAVE\"");
    as("user").get("/products").then().body("id", contains(first, second));
  }

  @Test
  void answeringAMissingProductIsNotFound() {
    as("admin").body("{\"answer\":\"HAVE\"}").put("/products/999999/answer").then().statusCode(404);
  }

  @Test
  void lowStockLeavesOutWhatIsNotNeeded() {
    int needed = create(amount(10, null));
    int notNeeded = create(amount(10, null));
    answer(notNeeded, "\"NOT_NEEDED\"");
    as("user")
        .get("/stock/low")
        .then()
        .body("id", hasItem(needed))
        .body("id", not(hasItem(notNeeded)));
  }

  private static String amount(double target, Boolean follows) {
    return "{\"name\":\"Vegetables\",\"category\":\"PRESERVED_FOOD\",\"unit\":\"KG\",\"targetQuantity\":%s%s}"
        .formatted(target, follows == null ? "" : ",\"followsHousehold\":" + follows);
  }

  private static RequestSpecification as(String user) {
    return given().auth().preemptive().basic(user, user).contentType("application/json");
  }

  private static ValidatableResponse save(int people, int days) {
    return as("admin")
        .body("{\"people\":%d,\"days\":%d}".formatted(people, days))
        .put("/household")
        .then()
        .statusCode(200);
  }

  private static int create(String body) {
    return as("admin").body(body).post("/products").then().statusCode(200).extract().path("id");
  }

  private static ValidatableResponse answer(int id, String answer) {
    return as("admin")
        .body("{\"answer\":%s}".formatted(answer))
        .put("/products/" + id + "/answer")
        .then()
        .statusCode(200);
  }

  private static ValidatableResponse product(int id) {
    return as("user").get("/products/" + id).then().statusCode(200);
  }
}
