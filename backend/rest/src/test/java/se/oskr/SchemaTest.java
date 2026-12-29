package se.oskr;

import static io.restassured.RestAssured.given;

import io.quarkus.test.junit.QuarkusTest;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.EnumSource;
import se.oskr.model.Category;
import se.oskr.model.Unit;

/** The database must accept everything the API does. Hibernate's validation does not check that. */
@QuarkusTest
class SchemaTest {

  @ParameterizedTest
  @EnumSource(Category.class)
  void everyCategoryCanBeSaved(Category category) {
    createAndDelete(category, Unit.KG);
  }

  @ParameterizedTest
  @EnumSource(Unit.class)
  void everyUnitCanBeSaved(Unit unit) {
    createAndDelete(Category.OTHER, unit);
  }

  private static void createAndDelete(Category category, Unit unit) {
    int id =
        write(
                "/products",
                "{\"name\":\"Schema test\",\"category\":\"%s\",\"unit\":\"%s\",\"targetQuantity\":1}"
                    .formatted(category, unit))
            .extract()
            .path("id");

    // Only the required fields
    write("/products/" + id + "/stock", "{\"quantity\":1,\"expiryDate\":\"2099-01-01\"}");

    given().auth().preemptive().basic("admin", "admin").delete("/products/" + id);
  }

  private static io.restassured.response.ValidatableResponse write(String path, String body) {
    return given()
        .auth()
        .preemptive()
        .basic("admin", "admin")
        .contentType("application/json")
        .body(body)
        .post(path)
        .then()
        .statusCode(200);
  }
}
