package se.oskr;

import static io.restassured.RestAssured.given;
import static org.hamcrest.CoreMatchers.is;
import static org.hamcrest.CoreMatchers.nullValue;

import io.quarkus.test.junit.QuarkusTest;
import io.restassured.http.Cookie;
import io.restassured.http.Cookies;
import io.restassured.specification.RequestSpecification;
import org.junit.jupiter.api.Assertions;
import org.junit.jupiter.api.Test;

/** The web app's cookie login, and the origin check as seen from behind an HTTPS proxy. */
@QuarkusTest
class SessionTest {

  private static final String COOKIE = "prepper-session";

  @Test
  void loginSetsACookieScriptsCannotRead() {
    Cookie cookie = login("admin", "admin");

    Assertions.assertTrue(cookie.isHttpOnly());
    Assertions.assertEquals("Strict", cookie.getSameSite());
    Assertions.assertTrue(cookie.isSecured(), "Secure when the proxy says HTTPS");
    Assertions.assertTrue(cookie.getMaxAge() > 0, "survives closing the browser");
  }

  @Test
  void cookieCarriesTheUsersRoles() {
    withCookie(login("admin", "admin")).get("/me").then().body("canWrite", is(true));
    withCookie(login("user", "user")).get("/me").then().body("canWrite", is(false));
  }

  @Test
  void cookieOfReadOnlyUserCannotWrite() {
    withCookie(login("user", "user"))
        .contentType("application/json")
        .body(PRODUCT)
        .post("/products")
        .then()
        .statusCode(403);
  }

  @Test
  void wrongPasswordIsRejectedWithoutACookie() {
    behindProxy()
        .formParam("j_username", "admin")
        .formParam("j_password", "wrong")
        .post("/login")
        .then()
        .statusCode(401)
        .header("Set-Cookie", nullValue())
        .header("WWW-Authenticate", nullValue());
  }

  @Test
  void forgedCookieIsRejected() {
    given().cookie(COOKIE, "bm90IGEgcmVhbCBzZXNzaW9u").get("/me").then().statusCode(401);
  }

  @Test
  void logoutExpiresTheCookie() {
    Cookies cookies =
        withCookie(login("admin", "admin"))
            .post("/logout")
            .then()
            .statusCode(204)
            .extract()
            .detailedCookies();

    // The session may be renewed in the same response; the last cookie wins in a browser.
    Cookie last = cookies.getList(COOKIE).get(cookies.getList(COOKIE).size() - 1);
    Assertions.assertEquals(0, last.getMaxAge());
    Assertions.assertEquals("/", last.getPath());
  }

  @Test
  void logoutWithoutASessionIsHarmless() {
    given().post("/logout").then().statusCode(204);
  }

  @Test
  void ownOriginMayWriteBehindAnHttpsProxy() {
    int id = write("https://prepper.example.com").statusCode(200).extract().path("id");

    withCookie(login("admin", "admin")).delete("/products/" + id).then().statusCode(204);
  }

  @Test
  void foreignOriginIsRejected() {
    write("https://evil.example.com").statusCode(403);
    write("http://prepper.example.com").statusCode(403);
  }

  private static final String PRODUCT =
      """
      {"name": "Session test", "category": "OTHER", "unit": "PIECES", "targetQuantity": 1}\
      """;

  private static io.restassured.response.ValidatableResponse write(String origin) {
    return withCookie(login("admin", "admin"))
        .header("Origin", origin)
        .contentType("application/json")
        .body(PRODUCT)
        .post("/products")
        .then();
  }

  private static RequestSpecification behindProxy() {
    return given().header("Host", "prepper.example.com").header("X-Forwarded-Proto", "https");
  }

  private static RequestSpecification withCookie(Cookie cookie) {
    return behindProxy().cookie(COOKIE, cookie.getValue());
  }

  private static Cookie login(String username, String password) {
    return behindProxy()
        .formParam("j_username", username)
        .formParam("j_password", password)
        .post("/login")
        .then()
        .statusCode(200)
        .extract()
        .detailedCookie(COOKIE);
  }
}
