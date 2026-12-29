package se.oskr;

import static io.restassured.RestAssured.given;
import static org.hamcrest.Matchers.hasSize;
import static org.hamcrest.Matchers.is;
import static org.hamcrest.Matchers.notNullValue;
import static org.hamcrest.Matchers.nullValue;
import static org.junit.jupiter.api.Assertions.assertEquals;

import io.quarkus.narayana.jta.QuarkusTransaction;
import io.quarkus.test.junit.QuarkusMock;
import io.quarkus.test.junit.QuarkusTest;
import io.restassured.response.ValidatableResponse;
import io.restassured.specification.RequestSpecification;
import jakarta.inject.Inject;
import java.io.IOException;
import java.time.LocalDate;
import java.util.ArrayList;
import java.util.List;
import java.util.Map;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.ValueSource;
import se.oskr.core.domain.Backup;
import se.oskr.core.domain.Household;
import se.oskr.core.domain.Product;
import se.oskr.core.domain.PushSubscription;
import se.oskr.core.domain.ReminderState;
import se.oskr.core.domain.StockEntry;
import se.oskr.core.domain.User;
import se.oskr.core.service.PushClient;
import se.oskr.core.service.ReminderService;

@QuarkusTest
class ChecksAndRemindersTest {

  private static final LocalDate TODAY = LocalDate.now();
  private static final String PHONE = "https://fcm.googleapis.com/fcm/send/phone";
  private static final String TABLET = "https://web.push.apple.com/tablet";

  @Inject ReminderService reminders;

  private final Receiver receiver = new Receiver();
  private final FakePushServices pushServices = new FakePushServices();
  private int need;

  /** Stands in for Google and Apple. */
  private final class FakePushServices extends PushClient {
    final List<String> messages = new ArrayList<>();
    final List<String> endpoints = new ArrayList<>();
    int status = 201;

    @Override
    public int post(String endpoint, Map<String, String> headers, byte[] body) throws IOException {
      if (status == 0) throw new IOException("No connection");
      endpoints.add(endpoint);
      messages.add(receiver.decrypt(body));
      return status;
    }
  }

  @BeforeEach
  void setUp() {
    clear();
    QuarkusMock.installMockForType(pushServices, PushClient.class);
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
              Household.deleteAll();
              PushSubscription.deleteAll();
              ReminderState.update("checkSentOn = null, expirySentOn = null, backupSentOn = null");
              setLastBackup("NULL");
            });
  }

  // Checks

  @Test
  void whatIsAddedCountsAsCheckedToday() {
    add("Corn", TODAY.plusYears(2));
    stock().body("[0].checkedOn", is(TODAY.toString()));
  }

  @Test
  void keepsTheLatestCheckWhateverOrderTheyArriveIn() {
    int id = add("Corn", TODAY.plusYears(2));
    setCheckedOn(id, null);
    stock().body("[0].checkedOn", nullValue());

    check(id, TODAY.minusDays(2)).body("checkedOn", is(TODAY.minusDays(2).toString()));
    check(id, TODAY.minusDays(9)).body("checkedOn", is(TODAY.minusDays(2).toString()));
    check(id, TODAY.plusDays(1)).body("checkedOn", is(TODAY.toString()));
  }

  @Test
  void onlySomeoneWhoCanWriteChecks() {
    int id = add("Corn", TODAY.plusYears(2));
    String body = "{\"checkedOn\":\"%s\"}".formatted(TODAY);
    as("user").body(body).put("/stock/" + id + "/check").then().statusCode(403);
    as("admin").body(body).put("/stock/0/check").then().statusCode(404);
    as("admin").body("{}").put("/stock/" + id + "/check").then().statusCode(400);
  }

  @Test
  void theIntervalStaysWhenAnOlderClientSavesTheHousehold() {
    saveHousehold("").body("checkEveryMonths", is(6));
    saveHousehold(",\"checkEveryMonths\":3").body("checkEveryMonths", is(3));
    saveHousehold("").body("checkEveryMonths", is(3));
    as("admin")
        .body("{\"people\":2,\"days\":7,\"checkEveryMonths\":0}")
        .put("/household")
        .then()
        .statusCode(400);
  }

  // Reminders

  @Test
  void remindsOfACheckOnceAMonthUntilItIsDone() {
    subscribe(PHONE, "sv").statusCode(204);
    int id = add("Corn", TODAY.plusYears(2));
    remindOn(TODAY);
    assertMessages();

    setCheckedOn(id, TODAY.minusMonths(6));
    remindOn(TODAY);
    remindOn(TODAY.plusDays(29));
    assertMessages("{\"type\":\"CHECK_DUE\",\"count\":1,\"language\":\"sv\"}");
    remindOn(TODAY.plusDays(30));
    assertEquals(2, pushServices.messages.size());

    check(id, TODAY);
    remindOn(TODAY.plusDays(60));
    assertEquals(2, pushServices.messages.size());
  }

  @Test
  void followsTheIntervalOfTheHousehold() {
    subscribe(PHONE, "sv");
    setCheckedOn(add("Corn", TODAY.plusYears(2)), TODAY.minusMonths(7));
    saveHousehold(",\"checkEveryMonths\":12");
    remindOn(TODAY);
    assertMessages();
  }

  @Test
  void remindsOfEachExpiryDateOnceAndGathersThem() {
    subscribe(PHONE, "en");
    int corn = add("Corn", TODAY.plusDays(30));
    add("Peas", TODAY.plusDays(33));
    add("Beans", TODAY.plusDays(34));
    add("Old", TODAY.minusDays(1));

    remindOn(TODAY);
    assertMessages("{\"type\":\"EXPIRING\",\"count\":1,\"names\":[\"Corn\"],\"language\":\"en\"}");

    pushServices.messages.clear();
    remindOn(TODAY.plusDays(4));
    assertMessages();
    remindOn(TODAY.plusDays(7));
    assertMessages(
        "{\"type\":\"EXPIRING\",\"count\":2,\"names\":[\"Peas\",\"Beans\"],\"language\":\"en\"}");

    pushServices.messages.clear();
    remindOn(TODAY.plusDays(14));
    assertMessages();
    QuarkusTransaction.requiringNew()
        .run(() -> StockEntry.<StockEntry>findById((long) corn).expiryDate = TODAY.plusDays(31));
    remindOn(TODAY.plusDays(14));
    assertEquals(1, pushServices.messages.size());
  }

  @Test
  void triesAgainTheNextDayWhenNobodyCouldBeTold() {
    add("Corn", TODAY.plusDays(20));
    remindOn(TODAY);
    subscribe(PHONE, "sv");
    pushServices.status = 0;
    remindOn(TODAY);
    pushServices.status = 500;
    remindOn(TODAY);
    pushServices.messages.clear();

    pushServices.status = 201;
    remindOn(TODAY.plusDays(1));
    assertEquals(1, pushServices.messages.size());
  }

  @Test
  void forgetsPhonesThatHaveTurnedNotificationsOff() {
    subscribe(PHONE, "sv");
    subscribe(TABLET, "en");
    pushServices.status = 410;
    setCheckedOn(add("Corn", TODAY.plusYears(2)), null);
    remindOn(TODAY);
    assertEquals(2, pushServices.endpoints.size());

    pushServices.status = 201;
    remindOn(TODAY.plusDays(1));
    assertEquals(2, pushServices.endpoints.size());
  }

  // Backups

  @Test
  void warnsThoseWhoManageOnceADayWhileBackupsAreLate() {
    subscribe(PHONE, "sv");
    subscribeAs("admin", TABLET, "en").statusCode(204);
    remindOn(TODAY);
    lastBackup().body("finishedAt", nullValue()).body("isLate", is(false));
    backUp("47 hours");
    remindOn(TODAY);
    lastBackup().body("finishedAt", notNullValue()).body("isLate", is(false));
    assertMessages();

    backUp("61 hours");
    lastBackup().body("isLate", is(true));
    remindOn(TODAY);
    remindOn(TODAY);
    assertMessages("{\"type\":\"BACKUP_LATE\",\"count\":2,\"language\":\"en\"}");
    assertEquals(List.of(TABLET), pushServices.endpoints);
    remindOn(TODAY.plusDays(1));
    assertEquals(2, pushServices.messages.size());

    backUp("1 hour");
    remindOn(TODAY.plusDays(2));
    assertEquals(2, pushServices.messages.size());
  }

  @Test
  void onlyThoseWhoManageSeeTheBackup() {
    as("user").get("/backup").then().statusCode(403);
  }

  // Subscriptions

  @Test
  void sendsATestToOnePhoneOnly() {
    subscribe(PHONE, "sv");
    subscribe(TABLET, "sv");
    subscribe(TABLET, "en").statusCode(204);
    forEndpoint("test", TABLET).statusCode(204);
    assertEquals(List.of(TABLET), pushServices.endpoints);
    assertMessages("{\"type\":\"TEST\",\"language\":\"en\"}");

    pushServices.status = 500;
    forEndpoint("test", TABLET).statusCode(502);
    forEndpoint("unsubscribe", TABLET).statusCode(204);
    forEndpoint("unsubscribe", TABLET).statusCode(204);
    forEndpoint("test", TABLET).statusCode(404);
  }

  @Test
  void refusesKeysThatCannotBeUsed() {
    String notOnTheCurve = "B" + "A".repeat(86);
    as("user")
        .body(
            "{\"endpoint\":\"%s\",\"p256dh\":\"%s\",\"auth\":\"%s\",\"language\":\"sv\"}"
                .formatted(TABLET, notOnTheCurve, receiver.auth()))
        .post("/push/subscribe")
        .then()
        .statusCode(400);
  }

  @Test
  void oneBadSubscriptionDoesNotStopTheOthers() {
    QuarkusTransaction.requiringNew()
        .run(
            () -> {
              PushSubscription bad = new PushSubscription();
              bad.endpoint = TABLET;
              bad.p256dh = "B" + "A".repeat(86);
              bad.auth = receiver.auth();
              bad.language = "sv";
              bad.userId = User.<User>find("username", "admin").firstResult().id;
              bad.persist();
            });
    subscribe(PHONE, "sv");
    add("Corn", TODAY.plusDays(20));
    remindOn(TODAY);
    assertEquals(List.of(PHONE), pushServices.endpoints);
  }

  @Test
  void theKeyStaysTheSame() {
    String key = publicKey();
    assertEquals(87, key.length());
    assertEquals(key, publicKey());
    given().get("/push/key").then().statusCode(401);
  }

  @ParameterizedTest
  @ValueSource(
      strings = {
        "https://fcm.googleapis.com/x",
        "https://updates.push.services.mozilla.com/x",
        "https://web.push.apple.com/x",
        "https://wns2-par02p.notify.windows.com/x"
      })
  void acceptsKnownPushServices(String endpoint) {
    subscribe(endpoint, "sv").statusCode(204);
  }

  @ParameterizedTest
  @ValueSource(
      strings = {
        "http://fcm.googleapis.com/x",
        "https://localhost:5432/",
        "https://fcm.googleapis.com.example.com/x",
        "https://example.com/https://fcm.googleapis.com/x",
        "https://fcm.googleapis.com@example.com/x",
        "https://notpush.apple.com/x"
      })
  void refusesOtherAddresses(String endpoint) {
    subscribe(endpoint, "sv").statusCode(400);
  }

  private void remindOn(LocalDate day) {
    reminders.remind(day);
  }

  private void assertMessages(String... expected) {
    assertEquals(List.of(expected), pushServices.messages);
  }

  private static RequestSpecification as(String user) {
    return given().auth().preemptive().basic(user, user).contentType("application/json");
  }

  private int add(String name, LocalDate expiry) {
    return as("admin")
        .body("{\"subType\":\"%s\",\"quantity\":1,\"expiryDate\":\"%s\"}".formatted(name, expiry))
        .post("/products/" + need + "/stock")
        .then()
        .statusCode(200)
        .extract()
        .path("id");
  }

  private static void setCheckedOn(int id, LocalDate date) {
    QuarkusTransaction.requiringNew()
        .run(() -> StockEntry.<StockEntry>findById((long) id).checkedOn = date);
  }

  private static ValidatableResponse check(int id, LocalDate date) {
    return as("admin")
        .body("{\"checkedOn\":\"%s\"}".formatted(date))
        .put("/stock/" + id + "/check")
        .then()
        .statusCode(200);
  }

  private static ValidatableResponse saveHousehold(String more) {
    return as("admin")
        .body("{\"people\":2,\"days\":7%s}".formatted(more))
        .put("/household")
        .then()
        .statusCode(200);
  }

  private ValidatableResponse stock() {
    return as("user").get("/products/" + need + "/stock").then().body("", hasSize(1));
  }

  /** Does what the backup job does. */
  private static void backUp(String ago) {
    QuarkusTransaction.requiringNew()
        .run(() -> setLastBackup("now() - interval '%s'".formatted(ago)));
  }

  private static void setLastBackup(String when) {
    Backup.getEntityManager()
        .createNativeQuery("UPDATE backup SET finishedat = " + when)
        .executeUpdate();
  }

  private static ValidatableResponse lastBackup() {
    return as("admin").get("/backup").then().statusCode(200);
  }

  private ValidatableResponse subscribe(String endpoint, String language) {
    return subscribeAs("user", endpoint, language);
  }

  private ValidatableResponse subscribeAs(String user, String endpoint, String language) {
    return as(user)
        .body(
            "{\"endpoint\":\"%s\",\"p256dh\":\"%s\",\"auth\":\"%s\",\"language\":\"%s\"}"
                .formatted(endpoint, receiver.p256dh(), receiver.auth(), language))
        .post("/push/subscribe")
        .then();
  }

  private static ValidatableResponse forEndpoint(String action, String endpoint) {
    return as("user")
        .body("{\"endpoint\":\"%s\"}".formatted(endpoint))
        .post("/push/" + action)
        .then();
  }

  private static String publicKey() {
    return as("user").get("/push/key").then().statusCode(200).extract().path("publicKey");
  }
}
