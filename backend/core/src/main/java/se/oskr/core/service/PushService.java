package se.oskr.core.service;

import com.fasterxml.jackson.core.JsonProcessingException;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.interaso.webpush.VapidKeys;
import com.interaso.webpush.WebPush;
import io.quarkus.logging.Log;
import jakarta.enterprise.context.ApplicationScoped;
import jakarta.inject.Inject;
import jakarta.persistence.EntityManager;
import jakarta.transaction.Transactional;
import java.time.Duration;
import java.util.Base64;
import java.util.List;
import java.util.Optional;
import java.util.regex.Pattern;
import org.eclipse.microprofile.config.inject.ConfigProperty;
import se.oskr.core.domain.Access;
import se.oskr.core.domain.PushSubscription;

/** Notifications on phones and in browsers that have asked for them. */
@ApplicationScoped
public class PushService {

  /** How long the push service keeps a message for a phone that is off. */
  private static final int KEEP_SECONDS = (int) Duration.ofDays(7).toSeconds();

  private static final int P256DH_BYTES = 65;
  private static final int AUTH_BYTES = 16;

  @Inject EntityManager entityManager;

  @Inject ObjectMapper objectMapper;

  @Inject PushClient client;

  /** Tells the push services who to contact about misbehaving messages. */
  @ConfigProperty(name = "app.push.subject")
  String subject;

  /** The server calls these addresses, so it must not be possible to register just any. */
  @ConfigProperty(name = "app.push.endpoints")
  Pattern allowedEndpoints;

  @Transactional
  public String publicKey() {
    return encode(keys().getApplicationServerKey());
  }

  @Transactional
  public void subscribe(long userId, String endpoint, String p256dh, String auth, String language) {
    if (!allowedEndpoints.matcher(endpoint).matches()) {
      throw new IllegalArgumentException("Unknown push service");
    }
    if (decode(p256dh).length != P256DH_BYTES || decode(auth).length != AUTH_BYTES) {
      throw new IllegalArgumentException("Invalid push keys");
    }
    try {
      // Fails if the key is not a point on the curve
      new WebPush(subject, keys()).getBody(new byte[0], decode(p256dh), decode(auth));
    } catch (Exception e) {
      throw new IllegalArgumentException("Invalid push keys", e);
    }
    entityManager
        .createNativeQuery(
            """
            INSERT INTO pushsubscription (endpoint, p256dh, auth, language, user_id)
            VALUES (:endpoint, :p256dh, :auth, :language, :user)
            ON CONFLICT (endpoint) DO UPDATE
            SET p256dh = excluded.p256dh, auth = excluded.auth, language = excluded.language,
                user_id = excluded.user_id\
            """)
        .setParameter("endpoint", endpoint)
        .setParameter("p256dh", p256dh)
        .setParameter("auth", auth)
        .setParameter("language", language)
        .setParameter("user", userId)
        .executeUpdate();
  }

  @Transactional
  public void unsubscribe(String endpoint) {
    PushSubscription.deleteById(endpoint);
  }

  /**
   * @return whether the push service took the message, or nothing if there is no such subscription
   */
  @Transactional
  public Optional<Boolean> sendTest(String endpoint) {
    return PushSubscription.<PushSubscription>findByIdOptional(endpoint)
        .map(s -> send(s, PushMessage.of(PushMessage.Type.TEST, null, null)));
  }

  /**
   * @return whether anyone got it
   */
  @Transactional
  public boolean sendToAll(PushMessage message) {
    return send(PushSubscription.listAll(), message);
  }

  /**
   * @return whether anyone got it
   */
  @Transactional
  public boolean sendToManagers(PushMessage message) {
    return send(
        PushSubscription.list("userId IN (SELECT id FROM User WHERE access = ?1)", Access.MANAGE),
        message);
  }

  private boolean send(List<PushSubscription> subscriptions, PushMessage message) {
    boolean isSent = false;
    for (PushSubscription subscription : subscriptions) {
      isSent |= send(subscription, message);
    }
    return isSent;
  }

  private boolean send(PushSubscription subscription, PushMessage message) {
    WebPush webPush = new WebPush(subject, keys());
    int status;
    try {
      byte[] body =
          webPush.getBody(
              objectMapper.writeValueAsBytes(message.in(subscription.language)),
              decode(subscription.p256dh),
              decode(subscription.auth));
      status =
          client.post(
              subscription.endpoint,
              webPush.getHeaders(subscription.endpoint, KEEP_SECONDS, null, WebPush.Urgency.Normal),
              body);
    } catch (JsonProcessingException e) {
      throw new IllegalStateException(e);
    } catch (Exception e) {
      // One bad subscription must not keep the others from being told. The library is written in
      // Kotlin, so it can throw checked exceptions that it does not declare.
      Log.warn("Could not send a push message", e);
      return false;
    }
    if (status == 404 || status == 410) {
      Log.info("Removed a push subscription that has ended");
      subscription.delete();
    } else if (status >= 300) {
      Log.warnf("The push service answered %d", status);
    }
    return status < 300;
  }

  private VapidKeys keys() {
    List<?> found = findKeys();
    if (found.isEmpty()) {
      VapidKeys keys = VapidKeys.generate();
      entityManager
          .createNativeQuery(
              """
              INSERT INTO pushkey (id, publickey, privatekey) VALUES (1, :public, :private)
              ON CONFLICT DO NOTHING\
              """)
          .setParameter("public", keys.getX509PublicKey())
          .setParameter("private", keys.getPkcs8PrivateKey())
          .executeUpdate();
      found = findKeys();
    }
    Object[] row = (Object[]) found.getFirst();
    return VapidKeys.create((String) row[0], (String) row[1]);
  }

  private List<?> findKeys() {
    return entityManager
        .createNativeQuery("SELECT publickey, privatekey FROM pushkey")
        .getResultList();
  }

  private static String encode(byte[] bytes) {
    return Base64.getUrlEncoder().withoutPadding().encodeToString(bytes);
  }

  private static byte[] decode(String text) {
    return Base64.getUrlDecoder().decode(text);
  }
}
