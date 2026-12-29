package se.oskr;

import static io.restassured.RestAssured.given;
import static org.hamcrest.Matchers.contains;
import static org.hamcrest.Matchers.hasItem;
import static org.hamcrest.Matchers.is;
import static org.hamcrest.Matchers.not;
import static org.hamcrest.Matchers.notNullValue;
import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertNotEquals;

import io.quarkus.narayana.jta.QuarkusTransaction;
import io.quarkus.test.junit.QuarkusTest;
import io.restassured.path.json.JsonPath;
import io.restassured.response.ValidatableResponse;
import io.restassured.specification.RequestSpecification;
import jakarta.inject.Inject;
import java.nio.charset.StandardCharsets;
import java.time.Instant;
import java.util.Base64;
import java.util.List;
import java.util.concurrent.Callable;
import java.util.concurrent.Executors;
import java.util.concurrent.Future;
import java.util.concurrent.atomic.AtomicInteger;
import java.util.stream.IntStream;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.RepeatedTest;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.ValueSource;
import se.oskr.core.domain.PushSubscription;
import se.oskr.core.domain.User;
import se.oskr.core.service.UserService;

@QuarkusTest
class AccountsTest {

  private static final String PASSWORD = "a long password";
  private static final String PHONE = "https://fcm.googleapis.com/fcm/send/accounts";
  private static final Receiver RECEIVER = new Receiver();

  private static final AtomicInteger COUNTER = new AtomicInteger();

  @Inject UserService users;

  /** Wrong passwords are counted per address, so no test may disturb another. */
  private final String address = "2001:db8:0:%x::1".formatted(COUNTER.incrementAndGet());

  @AfterEach
  void clear() {
    QuarkusTransaction.requiringNew()
        .run(
            () -> {
              PushSubscription.deleteAll();
              User.delete("username not in ('admin', 'user')");
              users.ensureAdmin("admin");
            });
  }

  @Test
  void anInvitedPersonChoosesAPasswordAndLogsIn() {
    JsonPath invite = add("Anna", "WRITE");
    String token = invite.getString("token");

    post("/invites/find", "{\"token\":\"%s\"}".formatted(token))
        .statusCode(200)
        .body("username", is("Anna"));
    accept(token, PASSWORD).statusCode(204);

    withCookie(login("anna", PASSWORD))
        .get("/me")
        .then()
        .body("username", is("Anna"))
        .body("roles", contains("admin", "user"))
        .body("canWrite", is(true))
        .body("canManage", is(false))
        .body("isBuiltIn", is(false));
  }

  @Test
  void anInviteWorksOnce() {
    String token = add("Anna", "READ").getString("token");
    accept(token, PASSWORD).statusCode(204);

    accept(token, "another password").statusCode(404);
    post("/invites/find", "{\"token\":\"%s\"}".formatted(token)).statusCode(404);
    login("Anna", PASSWORD);
  }

  @Test
  void anInviteUsedTwiceAtOnceSetsOnePassword() throws Exception {
    String token = add("Anna", "READ").getString("token");
    try (var threads = Executors.newFixedThreadPool(4)) {
      List<Callable<Integer>> tries =
          IntStream.range(0, 4)
              .<Callable<Integer>>mapToObj(
                  i -> () -> accept(token, "password number " + i).extract().statusCode())
              .toList();
      int accepted = 0;
      for (Future<Integer> answer : threads.invokeAll(tries)) {
        if (answer.get() == 204) accepted++;
      }
      assertEquals(1, accepted);
    }
  }

  @Test
  void anOldInviteDoesNotWork() {
    String token = add("Anna", "READ").getString("token");
    QuarkusTransaction.requiringNew()
        .run(
            () ->
                User.update(
                    "inviteExpires = ?1 WHERE username = 'Anna'", Instant.now().minusSeconds(1)));

    accept(token, PASSWORD).statusCode(404);
  }

  @Test
  void nobodyCanLogInBeforeUsingTheInvite() {
    add("Anna", "READ");

    tryLogin("Anna", "").statusCode(401);
    tryLogin("Anna", PASSWORD).statusCode(401);
    asAdmin()
        .get("/accounts")
        .then()
        .body("find { it.username == 'Anna' }.hasPassword", is(false))
        .body("find { it.username == 'admin' }.isBuiltIn", is(true));
  }

  @ParameterizedTest
  @ValueSource(strings = {"too short", ""})
  void aShortPasswordIsRefused(String password) {
    accept(add("Anna", "READ").getString("token"), password).statusCode(400);
  }

  @Test
  void aPasswordThatWouldBeCutOffIsRefused() {
    accept(add("Anna", "READ").getString("token"), "å".repeat(40)).statusCode(400);
  }

  @Test
  void aNewInviteReplacesAForgottenPassword() {
    long id = join("Anna", "WRITE");
    String cookie = login("Anna", PASSWORD);
    String first = invite(id);
    String second = invite(id);
    login("Anna", PASSWORD);

    accept(first, "another password").statusCode(404);
    accept(second, "another password").statusCode(204);

    tryLogin("Anna", PASSWORD).statusCode(401);
    login("Anna", "another password");
    withCookie(cookie).get("/me").then().statusCode(401);
  }

  @ParameterizedTest
  @ValueSource(strings = {"anna", " ANNA ", "Admin"})
  void aNameIsOnlyUsedOnce(String name) {
    add("Anna", "READ");
    asAdmin().body(person(name, "READ")).post("/accounts").then().statusCode(409);
  }

  @ParameterizedTest
  @ValueSource(strings = {"", "  ", "a:b"})
  void aNameMustWorkForLoggingIn(String name) {
    asAdmin().body(person(name, "READ")).post("/accounts").then().statusCode(400);
  }

  @Test
  void aNameWithSwedishLettersWorksBothWays() {
    join("Åsa Öberg", "READ");

    withCookie(login("Åsa Öberg", PASSWORD)).get("/me").then().body("username", is("Åsa Öberg"));
    // REST Assured's own Basic loses the letters
    String credentials =
        Base64.getEncoder()
            .encodeToString(("Åsa Öberg:" + PASSWORD).getBytes(StandardCharsets.UTF_8));
    request()
        .header("Authorization", "Basic " + credentials)
        .get("/me")
        .then()
        .statusCode(200)
        .body("username", is("Åsa Öberg"));
  }

  @Test
  void onlyManagersSeeAndChangePeople() {
    long id = join("Anna", "WRITE");
    String cookie = login("Anna", PASSWORD);

    withCookie(cookie).get("/accounts").then().statusCode(403);
    withCookie(cookie).body(person("Bo", "MANAGE")).post("/accounts").then().statusCode(403);
    withCookie(cookie).post("/accounts/" + id + "/invite").then().statusCode(403);
    withCookie(cookie).delete("/accounts/" + id).then().statusCode(403);
    withCookie(cookie)
        .body("{\"access\":\"MANAGE\"}")
        .put("/accounts/" + id + "/access")
        .then()
        .statusCode(403);
    given().get("/accounts").then().statusCode(401);

    // The change applies to the login that is already there
    asAdmin()
        .body("{\"access\":\"MANAGE\"}")
        .put("/accounts/" + id + "/access")
        .then()
        .statusCode(200)
        .body("access", is("MANAGE"));
    withCookie(cookie).get("/accounts").then().statusCode(200);
  }

  @Test
  void aRemovedPersonIsLoggedOutAndGetsNoReminders() {
    long id = join("Anna", "WRITE");
    String cookie = login("Anna", PASSWORD);
    subscribe(cookie);

    asAdmin().delete("/accounts/" + id).then().statusCode(204);

    withCookie(cookie).get("/me").then().statusCode(401);
    tryLogin("Anna", PASSWORD).statusCode(401);
    assertEquals(0, subscriptions());

    // Someone new with the same name is someone else
    join("Anna", "READ");
    withCookie(cookie).get("/me").then().statusCode(401);
  }

  @Test
  void theSpareKeyCannotBeChangedHere() {
    long id =
        asAdmin()
            .get("/accounts")
            .then()
            .extract()
            .jsonPath()
            .getLong("find { it.username == 'admin' }.id");

    asAdmin().delete("/accounts/" + id).then().statusCode(409);
    asAdmin().post("/accounts/" + id + "/invite").then().statusCode(409);
    asAdmin()
        .body("{\"access\":\"READ\"}")
        .put("/accounts/" + id + "/access")
        .then()
        .statusCode(409);
    changePassword(login("admin", "admin"), "admin", PASSWORD).statusCode(409);
  }

  @Test
  void changingThePasswordEndsAllLogins() {
    join("Anna", "WRITE");
    String phone = login("Anna", PASSWORD);
    String computer = login("Anna", PASSWORD);

    changePassword(phone, "wrong", "another password").statusCode(403);
    changePassword(phone, PASSWORD, "short").statusCode(400);
    withCookie(computer).get("/me").then().statusCode(200);
    changePassword(phone, PASSWORD, "another password").statusCode(204);

    withCookie(phone).get("/me").then().statusCode(401);
    withCookie(computer).get("/me").then().statusCode(401);
    login("Anna", "another password");
  }

  /** The change of password is slow, so the other one happens in the middle of it. */
  @RepeatedTest(5)
  void changesAtTheSameTimeDoNotUndoEachOther() throws Exception {
    long id = join("Anna", "WRITE");
    String cookie = login("Anna", PASSWORD);
    try (var threads = Executors.newFixedThreadPool(2)) {
      var password =
          threads.submit(
              () -> changePassword(cookie, PASSWORD, "another password").statusCode(204));
      var access =
          threads.submit(
              () -> {
                Thread.sleep(50);
                return asAdmin()
                    .body("{\"access\":\"READ\"}")
                    .put("/accounts/" + id + "/access")
                    .then()
                    .statusCode(200);
              });
      password.get();
      access.get();
    }

    withCookie(cookie).get("/me").then().statusCode(401);
    withCookie(login("Anna", "another password")).get("/me").then().body("canWrite", is(false));
  }

  @Test
  void loggingOutEverywhereAlsoEndsRemindersButOnlyOnesOwn() {
    join("Anna", "READ");
    join("Bo", "READ");
    String anna = login("Anna", PASSWORD);
    String bo = login("Bo", PASSWORD);
    subscribe(anna);

    withCookie(bo).post("/me/logout-everywhere").then().statusCode(204);
    withCookie(anna).get("/me").then().statusCode(200);
    assertEquals(1, subscriptions());

    withCookie(anna).post("/me/logout-everywhere").then().statusCode(204);
    withCookie(anna).get("/me").then().statusCode(401);
    assertEquals(0, subscriptions());
    login("Anna", PASSWORD);
  }

  @Test
  void theNextPersonOnAPhoneTakesOverItsReminders() {
    long anna = join("Anna", "READ");
    join("Bo", "READ");
    subscribe(login("Anna", PASSWORD));
    subscribe(login("Bo", PASSWORD));

    asAdmin().delete("/accounts/" + anna).then().statusCode(204);
    assertEquals(1, subscriptions());
  }

  @Test
  void aRestartKeepsPeopleAndANewAdminPasswordEndsItsLogins() {
    join("Anna", "WRITE");
    String anna = login("Anna", PASSWORD);
    String admin = login("admin", "admin");

    users.ensureAdmin("admin");
    withCookie(admin).get("/me").then().statusCode(200);

    users.ensureAdmin("a new one");
    withCookie(admin).get("/me").then().statusCode(401);
    withCookie(anna).get("/me").then().statusCode(200);
    tryLogin("admin", "admin").statusCode(401);
    login("admin", "a new one");
  }

  @Test
  void loginsFromBeforePersonalAccountsStillWork() {
    // What the migration leaves behind
    QuarkusTransaction.requiringNew()
        .run(() -> User.update("sessionKey = 'admin' WHERE username = 'admin'"));
    String cookie = login("admin", "admin");
    withCookie(cookie).get("/me").then().statusCode(200).body("username", is("admin"));
    QuarkusTransaction.requiringNew()
        .run(() -> User.update("sessionKey = 'changed' WHERE username = 'admin'"));
    withCookie(cookie).get("/me").then().statusCode(401);
  }

  @Test
  void guessingPasswordsIsStoppedForThatAddressOnly() {
    String cookie = login("admin", "admin");
    for (int i = 0; i < 10; i++) tryLogin("admin", "guess " + i).statusCode(401);

    tryLogin("admin", "admin").statusCode(429).header("Retry-After", notNullValue());
    basic("admin", "admin").get("/me").then().statusCode(429);
    changePassword(cookie, "guess", PASSWORD).statusCode(429);
    withCookie(cookie).get("/me").then().statusCode(200);
    given()
        .header("X-Forwarded-For", "203.0.113.7")
        .auth()
        .preemptive()
        .basic("admin", "admin")
        .get("/me")
        .then()
        .statusCode(200);
  }

  @Test
  void guessingOnesPasswordFromALoginIsCountedToo() {
    join("Anna", "READ");
    String cookie = login("Anna", PASSWORD);
    for (int i = 0; i < 10; i++) changePassword(cookie, "no", "another password").statusCode(403);

    changePassword(cookie, PASSWORD, "another password").statusCode(429);
  }

  @Test
  void addressesOfOneCustomerAreCountedTogether() {
    assertEquals(
        LoginLimiter.network("2001:db8:1:2::1"), LoginLimiter.network("2001:db8:1:2:aa:bb:cc:dd"));
    assertNotEquals(
        LoginLimiter.network("2001:db8:1:2::1"), LoginLimiter.network("2001:db8:1:3::1"));
    assertNotEquals(LoginLimiter.network("192.0.2.1"), LoginLimiter.network("192.0.2.2"));
  }

  @Test
  void theListNeverHoldsSecrets() {
    join("Anna", "READ");
    asAdmin()
        .get("/accounts")
        .then()
        .body("username", hasItem("Anna"))
        .body("[0].keySet()", not(hasItem("password")))
        .body("[0].keySet()", not(hasItem("token")));
  }

  private JsonPath add(String name, String access) {
    return asAdmin()
        .body(person(name, access))
        .post("/accounts")
        .then()
        .statusCode(200)
        .extract()
        .jsonPath();
  }

  private long join(String name, String access) {
    accept(add(name, access).getString("token"), PASSWORD).statusCode(204);
    return asAdmin()
        .get("/accounts")
        .then()
        .extract()
        .jsonPath()
        .getLong("find { it.username == '%s' }.id".formatted(name));
  }

  private String invite(long id) {
    return asAdmin()
        .post("/accounts/" + id + "/invite")
        .then()
        .statusCode(200)
        .extract()
        .path("token");
  }

  private ValidatableResponse accept(String token, String password) {
    return post(
        "/invites/accept", "{\"token\":\"%s\",\"password\":\"%s\"}".formatted(token, password));
  }

  private ValidatableResponse changePassword(String cookie, String current, String next) {
    return withCookie(cookie)
        .body("{\"currentPassword\":\"%s\",\"newPassword\":\"%s\"}".formatted(current, next))
        .put("/me/password")
        .then();
  }

  private void subscribe(String cookie) {
    withCookie(cookie)
        .body(
            "{\"endpoint\":\"%s\",\"p256dh\":\"%s\",\"auth\":\"%s\",\"language\":\"sv\"}"
                .formatted(PHONE, RECEIVER.p256dh(), RECEIVER.auth()))
        .post("/push/subscribe")
        .then()
        .statusCode(204);
  }

  private static long subscriptions() {
    return QuarkusTransaction.requiringNew().call(() -> PushSubscription.count());
  }

  private static String person(String name, String access) {
    return "{\"username\":\"%s\",\"access\":\"%s\"}".formatted(name, access);
  }

  private String login(String username, String password) {
    return tryLogin(username, password).statusCode(200).extract().cookie("prepper-session");
  }

  private ValidatableResponse tryLogin(String username, String password) {
    return request()
        .contentType("application/x-www-form-urlencoded; charset=UTF-8")
        .formParam("j_username", username)
        .formParam("j_password", password)
        .post("/login")
        .then();
  }

  private ValidatableResponse post(String path, String body) {
    return json().body(body).post(path).then();
  }

  private RequestSpecification asAdmin() {
    return given().contentType("application/json").auth().preemptive().basic("admin", "admin");
  }

  private RequestSpecification basic(String username, String password) {
    return request().auth().preemptive().basic(username, password);
  }

  private RequestSpecification withCookie(String cookie) {
    return json().cookie("prepper-session", cookie);
  }

  private RequestSpecification json() {
    return request().contentType("application/json");
  }

  private RequestSpecification request() {
    return given().header("X-Forwarded-For", address);
  }
}
