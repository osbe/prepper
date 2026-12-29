package se.oskr;

import io.quarkus.security.identity.SecurityIdentity;
import jakarta.annotation.security.RolesAllowed;
import jakarta.enterprise.context.ApplicationScoped;
import jakarta.inject.Inject;
import jakarta.ws.rs.NotFoundException;
import jakarta.ws.rs.WebApplicationException;
import jakarta.ws.rs.core.Response;
import se.oskr.api.PushApi;
import se.oskr.core.service.PushService;
import se.oskr.model.PushEndpoint;
import se.oskr.model.PushKey;
import se.oskr.model.PushSubscription;

/** Everyone may choose reminders for their own phone, also those who can only read. */
@ApplicationScoped
@RolesAllowed({"user", "admin"})
public class PushResource implements PushApi {

  @Inject PushService pushService;

  @Inject SecurityIdentity identity;

  @Override
  public PushKey getPushKey() {
    PushKey dto = new PushKey();
    dto.setPublicKey(pushService.publicKey());
    return dto;
  }

  @Override
  public void subscribeToPush(PushSubscription body) {
    pushService.subscribe(
        identity.<Long>getAttribute(Identities.USER_ID),
        body.getEndpoint(),
        body.getP256dh(),
        body.getAuth(),
        body.getLanguage().value());
  }

  @Override
  public void unsubscribeFromPush(PushEndpoint body) {
    pushService.unsubscribe(body.getEndpoint());
  }

  @Override
  public void sendTestPush(PushEndpoint body) {
    boolean isSent = pushService.sendTest(body.getEndpoint()).orElseThrow(NotFoundException::new);
    if (!isSent) throw new WebApplicationException(Response.Status.BAD_GATEWAY);
  }
}
